import { NextResponse } from 'next/server';
import { filterJobs } from '@/lib/job-unicorn';

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as {
      jobs?: Record<string, unknown>[];
      filters?: Record<string, unknown>;
    };

    const result = filterJobs({ jobs: payload.jobs, filters: payload.filters });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({
      ok: false,
      mode: 'demo',
      provider_state_after: 'failed',
      error: {
        code: 'filter_runtime_error',
        message: error instanceof Error ? error.message : 'Filter request failed',
      },
      fallback: { jobs: [] },
    });
  }
}
