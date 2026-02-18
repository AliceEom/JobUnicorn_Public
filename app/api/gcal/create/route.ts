import { NextRequest, NextResponse } from 'next/server';
import { parseFlagsFromEnv } from '@/lib/capabilities';
import { buildFailure } from '@/lib/api-result';
import { createGcalEvent, buildIcs } from '@/lib/gcal';

export async function POST(req: NextRequest) {
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    // ignore malformed JSON, will validate below
  }

  const b = body as { jobId?: number; title?: string; deadlineIso?: string; timezone?: string; forceDemo?: boolean } | undefined;

  const title: string | undefined = b?.title ?? (b?.jobId ? `Job ${b.jobId} deadline` : undefined);
  const start = b?.deadlineIso ?? new Date().toISOString();
  const description: string | undefined = b?.timezone ? `Timezone: ${b.timezone}` : undefined;
  const forceDemo = !!b?.forceDemo;

  if (!title) {
    const fallbackIcs = buildIcs('Job deadline', start, undefined, description);
    const res = buildFailure(
      { code: 'invalid_input', message: 'title or jobId is required' },
      'demo',
      'failed',
      { ics: fallbackIcs }
    );
    return NextResponse.json(res, { status: 400 });
  }

  const flags = parseFlagsFromEnv();
  const useDemo = forceDemo || !flags.enableGcal;

  try {
    const result = await createGcalEvent(
      null,
      { title, start, end: start, description },
      useDemo ? { forceDemo: true } : undefined
    );
    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err) {
    console.error('[gcal/create] unexpected', err);
    const fallbackIcs = buildIcs(title, start, undefined, description);
    const res = buildFailure(
      { code: 'unexpected', message: 'GCal create failed' },
      'demo',
      'failed',
      { ics: fallbackIcs }
    );
    return NextResponse.json(res, { status: 500 });
  }
}
