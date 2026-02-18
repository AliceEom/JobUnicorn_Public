import { ApiResult, buildFailure, buildSuccess } from './api-result.ts';
import { getValidGoogleAccessToken } from './google-auth.ts';
import { upsertProviderState } from './provider-state.ts';
import { prisma } from './prisma.ts';

interface GmailMessage {
  id: string;
  threadId?: string;
  snippet?: string;
  internalDate?: string;
  payload?: unknown;
}

interface GmailListResponse { messages?: { id: string; threadId?: string }[] }

const LIST_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
const MESSAGE_URL = (id: string) => `https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=full`;

const DEMO_MESSAGES = [
  {
    id: 'demo-1',
    threadId: 'demo-thread-1',
    snippet: 'Acme hiring SWE for platform team, apply by Feb 28',
    subject: 'Acme SWE - Platform',
    body: 'We are hiring a Software Engineer for our platform team. Responsibilities include API development and reliability. Apply by Feb 28 at https://acme.jobs/swe',
    urls: ['https://acme.jobs/swe'],
  },
  {
    id: 'demo-2',
    threadId: 'demo-thread-2',
    snippet: 'Data Engineer role (remote-friendly)',
    subject: 'Data Engineer - Remote',
    body: 'Data pipelines with Python/SQL. Remote friendly. https://data.example/jobs/de-123',
    urls: ['https://data.example/jobs/de-123'],
  },
];

function decodeBase64Url(data?: string): string {
  if (!data) return '';
  const normalized = data.replace(/-/g, '+').replace(/_/g, '/');
  try {
    return Buffer.from(normalized, 'base64').toString('utf8');
  } catch {
    return '';
  }
}

function extractBody(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const obj = payload as { body?: { data?: string }; parts?: unknown[] };
  if (obj.body?.data) return decodeBase64Url(obj.body.data);
  if (obj.parts && Array.isArray(obj.parts)) {
    for (const part of obj.parts) {
      const text = extractBody(part);
      if (text) return text;
    }
  }
  return '';
}

function extractSubject(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const obj = payload as { headers?: { name?: string; value?: string }[]; payload?: { headers?: { name?: string; value?: string }[] } };
  const headers = obj.headers ?? obj.payload?.headers ?? [];
  const subject = headers.find((h) => h.name?.toLowerCase() === 'subject');
  return subject?.value;
}

function extractUrls(text: string): string[] {
  const regex = /(https?:\/\/[^\s]+)/g;
  const matches = text.match(regex);
  return matches ? Array.from(new Set(matches.map((m) => m.trim()))) : [];
}

async function upsertInboxAndJob(
  labelId: string,
  msg: GmailMessage,
  body: string,
  userId: number | null
): Promise<{ created: boolean }> {
  const subject = extractSubject(msg.payload);
  const urls = extractUrls(body);
  const needsJdText = body.trim().length < 80;

  const existingInbox = await prisma.inboxItem.findFirst({
    where: { messageId: msg.id },
  });

  const inbox = existingInbox
    ? await prisma.inboxItem.update({
        where: { id: existingInbox.id },
        data: {
          label: labelId,
          rawMeta: JSON.stringify({ messageId: msg.id, threadId: msg.threadId }),
          snippet: msg.snippet,
          internalDate: msg.internalDate ? new Date(Number(msg.internalDate)) : undefined,
          extracted: body,
          syncedAt: new Date(),
        },
      })
    : await prisma.inboxItem.create({
        data: {
          source: 'gmail',
          label: labelId,
          messageId: msg.id,
          threadId: msg.threadId,
          rawMeta: JSON.stringify({ messageId: msg.id, threadId: msg.threadId }),
          snippet: msg.snippet,
          internalDate: msg.internalDate ? new Date(Number(msg.internalDate)) : undefined,
          extracted: body,
          syncedAt: new Date(),
          userId: userId ?? undefined,
        },
      });

  const existingJob = await prisma.jobPosting.findFirst({
    where: {
      OR: [{ externalId: msg.id }, { inboxItemId: inbox.id }],
    },
  });
  if (existingJob) return { created: false };

  await prisma.jobPosting.create({
    data: {
      externalId: msg.id,
      sourceLabel: labelId,
      channel: 'gmail',
      title: subject ?? msg.snippet ?? 'Untitled',
      company: null,
      description: body || msg.snippet,
      urls: urls.length ? JSON.stringify(urls) : null,
      needsJdText,
      inboxItemId: inbox.id,
      userId: userId ?? undefined,
    },
  });
  return { created: true };
}

async function loadDemoFixtures(userId: number | null) {
  let created = 0;
  for (const demo of DEMO_MESSAGES) {
    const exists = await prisma.inboxItem.findFirst({ where: { messageId: demo.id } });
    let inboxId: number;
    if (exists) {
      inboxId = exists.id;
    } else {
      const inbox = await prisma.inboxItem.create({
        data: {
          source: 'gmail',
          label: 'demo',
          messageId: demo.id,
          threadId: demo.threadId,
          rawMeta: JSON.stringify({ messageId: demo.id, threadId: demo.threadId }),
          snippet: demo.snippet,
          extracted: demo.body,
          syncedAt: new Date(),
          userId: userId ?? undefined,
        },
      });
      inboxId = inbox.id;
    }
    const existingJob = await prisma.jobPosting.findFirst({ where: { externalId: demo.id } });
    if (!existingJob) {
      await prisma.jobPosting.create({
        data: {
          externalId: demo.id,
          sourceLabel: 'demo',
          channel: 'gmail',
          title: demo.subject,
          description: demo.body,
          urls: JSON.stringify(demo.urls),
          needsJdText: false,
          inboxItemId: inboxId,
          userId: userId ?? undefined,
        },
      });
      created += 1;
    }
  }
  return { ingested: DEMO_MESSAGES.length, created };
}

export async function syncGmail(
  userId: number | null,
  labelId: string,
  max: number,
  opts?: { forceDemo?: boolean }
): Promise<ApiResult<{ ingested: number; created: number; fallback?: unknown }>> {
  if (opts?.forceDemo) {
    await upsertProviderState('gmail', 'demo', userId);
    const demo = await loadDemoFixtures(userId);
    return buildSuccess({ ...demo }, 'demo', 'demo');
  }

  try {
    const { token } = await getValidGoogleAccessToken(userId, { providerOnFail: 'gmail' });
    if (!token) {
      const demo = await loadDemoFixtures(userId);
      return buildFailure(
        { code: 'no_token', message: 'No Gmail token' },
        'demo',
        'failed',
        { demo }
      );
    }

    const listUrl = `${LIST_URL}?${new URLSearchParams({
      labelIds: labelId,
      maxResults: String(max ?? 10),
    }).toString()}`;

    const listRes = await fetch(listUrl, { headers: { Authorization: `Bearer ${token}` } });
    if (!listRes.ok) {
      const text = await listRes.text();
      await upsertProviderState('gmail', 'failed', userId, { lastError: { code: 'gmail_api_error', message: text } });
      const demo = await loadDemoFixtures(userId);
      return buildFailure(
        { code: 'gmail_api_error', message: text },
        'demo',
        'failed',
        { demo }
      );
    }

    const listJson = (await listRes.json()) as GmailListResponse;
    const messages = listJson.messages ?? [];

    let ingested = 0;
    let created = 0;
    for (const meta of messages) {
      try {
        const msgRes = await fetch(MESSAGE_URL(meta.id), { headers: { Authorization: `Bearer ${token}` } });
        if (!msgRes.ok) continue;
        const full = (await msgRes.json()) as GmailMessage;
        ingested += 1;
        const body = extractBody(full.payload);
        const result = await upsertInboxAndJob(labelId, full, body || full.snippet || '', userId);
        if (result.created) created += 1;
      } catch (innerErr) {
        console.error('[syncGmail] message error', innerErr);
      }
    }

    await upsertProviderState('gmail', 'connected', userId, { lastSyncAt: new Date() });
    return buildSuccess({ ingested, created }, 'real', 'connected');
  } catch (err) {
    console.error('[syncGmail] error', err);
    await upsertProviderState('gmail', 'failed', userId, { lastError: { code: 'unexpected', message: 'Gmail sync failed' } });
    const demo = await loadDemoFixtures(userId);
    return buildFailure(
      { code: 'unexpected', message: 'Gmail sync failed' },
      'demo',
      'failed',
      { demo }
    );
  }
}
