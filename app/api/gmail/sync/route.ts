import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { buildFailure } from '@/lib/api-result';
import { syncGmailInbox } from '@/lib/job-unicorn';

interface SyncBody {
  senderPatterns?: string[];
  subjectPatterns?: string[];
  hours?: number;
  max?: number;
  forceDemo?: boolean;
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

export async function POST(request: Request) {
  let body: SyncBody = {};
  try {
    body = (await request.json()) as SyncBody;
  } catch {
    body = {};
  }

  try {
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
      if (refreshedToken) {
        accessToken = refreshedToken.accessToken;
      }
    }

    const result = await syncGmailInbox({
      accessToken: accessToken ?? undefined,
      senderPatterns: body.senderPatterns,
      subjectPatterns: body.subjectPatterns,
      hours: body.hours,
      max: body.max,
      forceDemo: body.forceDemo,
    });

    if (!result.ok && result.fallback && typeof result.fallback === 'object') {
      const fallback = result.fallback as {
        messages?: unknown[];
        listings?: unknown[];
        scanned?: number;
        matchedEmails?: number;
        listingsDetected?: number;
        scanWindowFrom?: string | null;
        scanWindowTo?: string | null;
        failedLinks?: { url: string; reason: string }[];
        linksAttempted?: number;
        linksSucceeded?: number;
        linksFailed?: number;
        timedOutCount?: number;
      };

      const response = NextResponse.json({
        ...result,
        data: {
          messages: Array.isArray(fallback.messages) ? fallback.messages : [],
          listings: Array.isArray(fallback.listings) ? fallback.listings : [],
          scanned: typeof fallback.scanned === 'number' ? fallback.scanned : 0,
          matchedEmails: typeof fallback.matchedEmails === 'number' ? fallback.matchedEmails : 0,
          listingsDetected: typeof fallback.listingsDetected === 'number' ? fallback.listingsDetected : 0,
          scanWindowFrom: typeof fallback.scanWindowFrom === 'string' ? fallback.scanWindowFrom : null,
          scanWindowTo: typeof fallback.scanWindowTo === 'string' ? fallback.scanWindowTo : null,
          failedLinks: Array.isArray(fallback.failedLinks) ? fallback.failedLinks : [],
          linksAttempted: typeof fallback.linksAttempted === 'number' ? fallback.linksAttempted : 0,
          linksSucceeded: typeof fallback.linksSucceeded === 'number' ? fallback.linksSucceeded : 0,
          linksFailed: typeof fallback.linksFailed === 'number' ? fallback.linksFailed : 0,
          timedOutCount: typeof fallback.timedOutCount === 'number' ? fallback.timedOutCount : 0,
        },
      });
      if (refreshedToken) applyGoogleCookies(response, refreshedToken);
      return response;
    }

    const response = NextResponse.json(result);
    if (refreshedToken) applyGoogleCookies(response, refreshedToken);
    return response;
  } catch (error) {
    return NextResponse.json(
      buildFailure(
        { code: 'gmail_sync_error', message: error instanceof Error ? error.message : 'Gmail sync failed' },
        'demo',
        'failed',
        { messages: [], listings: [], scanned: 0, matchedEmails: 0, listingsDetected: 0, scanWindowFrom: null, scanWindowTo: null, failedLinks: [] },
      ),
    );
  }
}
