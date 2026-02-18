import { NextResponse } from 'next/server';
import { pushJobsToNotion, type JobRecord } from '@/lib/job-unicorn';

interface PushBody {
  token?: string;
  dbId?: string;
  databaseId?: string;
  forceDemo?: boolean;
  jobs?: JobRecord[];
  jobIds?: number[];
}

function demoJobs(): JobRecord[] {
  return [
    {
      company: 'DemoCorp',
      role: 'Associate Product Manager',
      startDate: null,
      location: 'Seattle, WA',
      education: 'Bachelor',
      experience: '0-2 years',
      skills: ['sql', 'python'],
      experienceKeywords: ['roadmap', 'stakeholder'],
      deadline: '2026-02-28',
      posted: '2026-02-10',
      url: 'https://careers.microsoft.com/v2/global/en/home.html',
      sourceEmailId: 'demo-1',
      fit_score: 'MUST_APPLY',
      reasons: ['Role matches preferred titles', 'Location matches preference'],
      missing_fields: [],
      dedup_key: 'https://careers.microsoft.com/v2/global/en/home.html',
      notion_url: null,
    },
    {
      company: 'Stripe',
      role: 'Product Associate',
      startDate: null,
      location: 'Remote',
      education: null,
      experience: '3+ years',
      skills: ['analytics'],
      experienceKeywords: ['launch'],
      deadline: null,
      posted: null,
      url: 'https://stripe.com/jobs/search?query=product',
      sourceEmailId: 'demo-2',
      fit_score: 'MAYBE',
      reasons: ['Missing important timeline fields'],
      missing_fields: ['Deadline', 'Posted'],
      dedup_key: 'https://stripe.com/jobs/search?query=product',
      notion_url: null,
    },
  ];
}

export async function POST(request: Request) {
  let body: PushBody = {};
  try {
    body = (await request.json()) as PushBody;
  } catch {
    body = {};
  }

  const jobs = Array.isArray(body.jobs) && body.jobs.length > 0 ? body.jobs : demoJobs();

  const result = await pushJobsToNotion({
    token: body.token?.trim(),
    databaseId: body.databaseId?.trim() || body.dbId?.trim(),
    jobs,
    forceDemo: body.forceDemo,
  });

  return NextResponse.json(result);
}
