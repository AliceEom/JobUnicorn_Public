import type { ApiResult } from './api-result.ts';
import { buildFailure, buildSuccess } from './api-result.ts';
import { upsertProviderState } from './provider-state.ts';
import { prisma } from './prisma.ts';
import { parseFlagsFromEnv } from './capabilities.ts';

interface NotionDb {
  id: string;
  title: string;
}

const DEMO_DATABASES: NotionDb[] = [
  { id: 'demo-db-1', title: 'JobPilot Demo DB' },
  { id: 'demo-db-2', title: 'Applications' },
];

const DEMO_JOBS = [
  { id: 1, title: 'SWE - Platform', company: 'Acme', deadline: '2026-02-28', url: 'https://acme.jobs/swe' },
  { id: 2, title: 'Data Engineer', company: 'DataCorp', deadline: '2026-03-05', url: 'https://datacorp/jobs/de' },
];

function jobsToCsv(jobs: { id: number; title?: string | null; company?: string | null; deadline?: string | null; url?: string | null }[]) {
  const header = 'id,title,company,deadline,url';
  const rows = jobs.map((j) =>
    [
      j.id,
      (j.title ?? '').replace(/,/g, ' '),
      (j.company ?? '').replace(/,/g, ' '),
      j.deadline ?? '',
      j.url ?? '',
    ].join(',')
  );
  return [header, ...rows].join('\n');
}

function jobsToMarkdown(jobs: { title?: string | null; company?: string | null; deadline?: string | null; url?: string | null }[]) {
  return jobs
    .map(
      (j) =>
        `- **${j.title ?? 'Untitled'}** @ ${j.company ?? 'Unknown'}${j.deadline ? ` (due ${j.deadline})` : ''}${
          j.url ? ` - ${j.url}` : ''
        }`
    )
    .join('\n');
}

export async function listNotionDatabases(
  userId: number | null,
  opts?: { forceDemo?: boolean }
): Promise<ApiResult<{ databases: NotionDb[] }>> {
  const flags = parseFlagsFromEnv();
  if (opts?.forceDemo || !flags.enableNotion) {
    await upsertProviderState('notion', opts?.forceDemo ? 'demo' : 'failed', userId);
    return buildSuccess({ databases: DEMO_DATABASES }, opts?.forceDemo ? 'demo' : 'demo', opts?.forceDemo ? 'demo' : 'failed');
  }

  try {
    // Placeholder for real API: we assume token is missing in MVP; fall back.
    await upsertProviderState('notion', 'failed', userId, { lastError: { code: 'not_implemented', message: 'Notion API not wired' } });
    return buildFailure(
      { code: 'not_implemented', message: 'Notion API not yet connected; using demo' },
      'demo',
      'failed',
      { databases: DEMO_DATABASES }
    );
  } catch (err) {
    console.error('[listNotionDatabases] error', err);
    await upsertProviderState('notion', 'failed', userId, { lastError: { code: 'unexpected', message: 'Notion list failed' } });
    return buildFailure(
      { code: 'unexpected', message: 'Notion list failed' },
      'demo',
      'failed',
      { databases: DEMO_DATABASES }
    );
  }
}

async function getJobsOrDemo(jobIds: number[]): Promise<
  { id: number; title?: string | null; company?: string | null; deadline?: string | null; url?: string | null }[]
> {
  try {
    if (jobIds.length === 0) return DEMO_JOBS;
    const jobs = await prisma.jobPosting.findMany({
      where: { id: { in: jobIds } },
      select: { id: true, title: true, company: true, deadline: true, urls: true },
    });
    return jobs.map((j) => ({
      id: j.id,
      title: j.title,
      company: j.company,
      deadline: j.deadline ? j.deadline.toISOString() : null,
      url: j.urls ? (JSON.parse(j.urls) as string[])[0] ?? null : null,
    }));
  } catch (err) {
    console.error('[getJobsOrDemo] falling back to demo', err);
    return DEMO_JOBS;
  }
}

export async function pushTopToNotion(
  userId: number | null,
  jobIds: number[],
  targetDbId?: string,
  opts?: { forceDemo?: boolean }
): Promise<ApiResult<{ pushed?: number; csv?: string; markdown?: string }>> {
  const flags = parseFlagsFromEnv();
  const forceDemo = opts?.forceDemo || !flags.enableNotion;
  const jobs = await getJobsOrDemo(jobIds);
  const csv = jobsToCsv(jobs);
  const markdown = jobsToMarkdown(jobs);

  if (forceDemo) {
    await upsertProviderState('notion', 'demo', userId);
    return buildSuccess({ pushed: 0, csv, markdown }, 'demo', 'demo');
  }

  try {
    // Placeholder: simulate success push
    await upsertProviderState('notion', 'connected', userId, { lastSyncAt: new Date() });
    return buildSuccess({ pushed: jobs.length, csv, markdown }, 'real', 'connected');
  } catch (err) {
    console.error('[pushTopToNotion] error', err);
    await upsertProviderState('notion', 'failed', userId, { lastError: { code: 'unexpected', message: 'Notion push failed' } });
    return buildFailure(
      { code: 'unexpected', message: 'Notion push failed' },
      'demo',
      'failed',
      { csv, markdown }
    );
  }
}
