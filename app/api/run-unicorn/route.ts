import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { buildSuccess } from '@/lib/api-result';
import { filterJobs, pushJobsToNotion, syncGmailInbox, type JobRecord } from '@/lib/job-unicorn';
import { config as flags } from '@/lib/config';
import { refineJobsWithLlm, type ScoringMode } from '@/lib/llm/scorer';

interface RunBody {
  emailConfig?: {
    senderPatterns?: string[];
    subjectPatterns?: string[];
    hours?: number;
    max?: number;
    forceDemo?: boolean;
  };
  filterConfig?: Record<string, unknown>;
  notionConfig?: {
    token?: string;
    databaseId?: string;
    forceDemo?: boolean;
  };
  analysisConfig?: {
    mode?: ScoringMode;
    promptVersion?: 'v1' | 'v2';
  };
}

interface SyncDataLike {
  messages?: unknown[];
  listings?: unknown[];
  scanned?: number;
  matchedEmails?: number;
  listingsDetected?: number;
  scanWindowFrom?: string | null;
  scanWindowTo?: string | null;
  linksAttempted?: number;
  linksSucceeded?: number;
  linksFailed?: number;
  timedOutCount?: number;
}

interface RefreshedGoogleToken {
  accessToken: string;
  expiresAtMs: number;
  scope?: string;
  refreshToken?: string;
}

async function refreshGoogleAccessToken(refreshToken: string): Promise<RefreshedGoogleToken | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    scope?: string;
    refresh_token?: string;
  };
  if (!payload.access_token) return null;

  const expiresIn = Math.max(60, payload.expires_in ?? 3600);
  return {
    accessToken: payload.access_token,
    expiresAtMs: Date.now() + expiresIn * 1000,
    scope: payload.scope,
    refreshToken: payload.refresh_token,
  };
}

function applyGoogleCookies(response: NextResponse, refreshed: RefreshedGoogleToken) {
  const isSecureCookie = process.env.NODE_ENV === 'production';
  response.cookies.set('ju_google_access_token', refreshed.accessToken, {
    httpOnly: true,
    secure: isSecureCookie,
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor((refreshed.expiresAtMs - Date.now()) / 1000),
  });
  response.cookies.set('ju_google_expires_at', String(refreshed.expiresAtMs), {
    httpOnly: true,
    secure: isSecureCookie,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  if (refreshed.scope) {
    response.cookies.set('ju_google_scope', refreshed.scope, {
      httpOnly: true,
      secure: isSecureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  if (refreshed.refreshToken) {
    response.cookies.set('ju_google_refresh_token', refreshed.refreshToken, {
      httpOnly: true,
      secure: isSecureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 90,
    });
  }
}

function toSyncData(value: unknown): SyncDataLike {
  if (!value || typeof value !== 'object') return {};
  return value as SyncDataLike;
}

export async function POST(request: Request) {
  let body: RunBody = {};
  try {
    body = (await request.json()) as RunBody;
  } catch {
    body = {};
  }

  const cookieStore = await cookies();
  let accessToken = cookieStore.get('ju_google_access_token')?.value ?? null;
  const refreshToken = cookieStore.get('ju_google_refresh_token')?.value ?? null;
  const expiresAtRaw = cookieStore.get('ju_google_expires_at')?.value;
  const expiresAtMs = expiresAtRaw ? Number(expiresAtRaw) : null;

  const shouldRefresh =
    !!refreshToken &&
    (!accessToken || (typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs) && Date.now() >= expiresAtMs - 60_000));

  let refreshedToken: RefreshedGoogleToken | null = null;
  if (shouldRefresh && refreshToken) {
    refreshedToken = await refreshGoogleAccessToken(refreshToken);
    if (refreshedToken) accessToken = refreshedToken.accessToken;
  }

  const emailConfig = body.emailConfig ?? {};
  const notionConfig = body.notionConfig ?? {};
  const analysisConfig = body.analysisConfig ?? {};
  const scoringMode: ScoringMode = analysisConfig.mode === 'rules' ? 'rules' : 'llm_hybrid';
  const promptVersion: 'v1' | 'v2' = analysisConfig.promptVersion === 'v1' ? 'v1' : 'v2';

  const logs: string[] = [];
  logs.push(`Scoring mode: ${scoringMode} (prompt ${promptVersion})`);

  const syncResult = await syncGmailInbox({
    accessToken: accessToken ?? undefined,
    senderPatterns: emailConfig.senderPatterns,
    subjectPatterns: emailConfig.subjectPatterns,
    hours: emailConfig.hours,
    max: emailConfig.max,
    forceDemo: emailConfig.forceDemo,
  });

  logs.push(`Scrape: ${syncResult.ok ? 'ok' : 'fallback'} (${syncResult.mode})`);

  const syncData = toSyncData(syncResult.ok ? syncResult.data : syncResult.fallback);

  const syncMessages = Array.isArray(syncData.messages) ? syncData.messages : [];
  const syncListings = Array.isArray(syncData.listings) && syncData.listings.length > 0
    ? syncData.listings
    : syncMessages;

  const scanned = typeof syncData.scanned === 'number' ? syncData.scanned : syncMessages.length;
  const matchedEmails = typeof syncData.matchedEmails === 'number' ? syncData.matchedEmails : syncMessages.length;
  const listingsDetected = typeof syncData.listingsDetected === 'number' ? syncData.listingsDetected : syncListings.length;
  const scanWindowFrom = typeof syncData.scanWindowFrom === 'string' ? syncData.scanWindowFrom : null;
  const scanWindowTo = typeof syncData.scanWindowTo === 'string' ? syncData.scanWindowTo : null;
  const linksAttempted = typeof syncData.linksAttempted === 'number' ? syncData.linksAttempted : 0;
  const linksSucceeded = typeof syncData.linksSucceeded === 'number' ? syncData.linksSucceeded : 0;
  const linksFailed = typeof syncData.linksFailed === 'number' ? syncData.linksFailed : 0;
  const timedOutCount = typeof syncData.timedOutCount === 'number' ? syncData.timedOutCount : 0;

  const filterResult = filterJobs({
    jobs: syncListings,
    filters: body.filterConfig,
  });

  logs.push(`Filter: ${filterResult.ok ? 'ok' : 'fallback'} (${filterResult.mode})`);

  const filteredJobs = (filterResult.data?.jobs ?? []) as JobRecord[];
  const llmResult = await refineJobsWithLlm({
    jobs: filteredJobs,
    filters: body.filterConfig ?? {},
    mode: scoringMode,
    promptVersion,
    enabled: flags.enableLlmScoring,
    apiKey: process.env.OPENAI_API_KEY,
    baseUrl: flags.openaiBaseUrl,
    model: flags.openaiModel,
    timeoutMs: flags.openaiTimeoutMs,
    maxJobs: flags.openaiMaxJobs,
    confidenceThreshold: 0.8,
  });
  logs.push(...llmResult.logs);
  const scoredJobs = llmResult.jobs;

  const notionResult = await pushJobsToNotion({
    token: notionConfig.token,
    databaseId: notionConfig.databaseId,
    jobs: scoredJobs,
    forceDemo: notionConfig.forceDemo,
  });

  logs.push(`Notion: ${notionResult.ok ? 'ok' : 'fallback'} (${notionResult.mode})`);

  const notionLinksByDedup = notionResult.ok ? (notionResult.data?.jobLinks ?? {}) : {};
  const jobsWithNotion = scoredJobs.map((job) => {
    const notionUrl = notionLinksByDedup[job.dedup_key];
    return notionUrl ? { ...job, notion_url: notionUrl } : job;
  });

  const mustApply = jobsWithNotion.filter((job) => job.fit_score === 'MUST_APPLY').length;
  const maybe = jobsWithNotion.filter((job) => job.fit_score === 'MAYBE').length;
  const skip = jobsWithNotion.filter((job) => job.fit_score === 'SKIP').length;

  const fallback = notionResult.fallback && typeof notionResult.fallback === 'object'
    ? (notionResult.fallback as Record<string, unknown>)
    : {};

  const response = buildSuccess(
    {
      summary: {
        scanned,
        matchedEmails,
        listingsDetected,
        scanWindowFrom,
        scanWindowTo,
        matched: jobsWithNotion.length,
        mustApply,
        maybe,
        skip,
        addedToNotion: notionResult.ok ? notionResult.data?.pushed ?? 0 : 0,
        fallbackUsed: !syncResult.ok || !filterResult.ok || !notionResult.ok || llmResult.meta.llmFallback,
        linksAttempted,
        linksSucceeded,
        linksFailed,
        timedOutCount,
        scoringMethod: llmResult.meta.scoringMethod,
        promptVersion: llmResult.meta.promptVersion,
        llmUsed: llmResult.meta.llmUsed,
        llmFallback: llmResult.meta.llmFallback,
        llmLatencyMs: llmResult.meta.llmLatencyMs,
      },
      steps: {
        scrape: syncResult,
        filter: filterResult,
        notion: notionResult,
      },
      jobs: jobsWithNotion,
      notion: {
        dbId: notionConfig.databaseId ?? '',
        links: notionResult.ok ? notionResult.data?.links ?? [] : [],
        csv: typeof fallback.csv === 'string' ? fallback.csv : notionResult.data?.csv,
        markdown: typeof fallback.markdown === 'string' ? fallback.markdown : notionResult.data?.markdown,
      },
      logs,
      completedAt: new Date().toISOString(),
    },
    !syncResult.ok || !notionResult.ok ? 'demo' : 'real',
    !syncResult.ok || !notionResult.ok ? 'demo' : 'connected',
  );

  const nextResponse = NextResponse.json(response);
  if (refreshedToken) applyGoogleCookies(nextResponse, refreshedToken);
  return nextResponse;
}
