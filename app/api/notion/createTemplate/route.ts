import { NextResponse } from 'next/server';
import { createNotionTemplate } from '@/lib/job-unicorn';

interface TemplateBody {
  token?: string;
  parentPageId?: string;
}

export async function POST(request: Request) {
  let body: TemplateBody = {};
  try {
    body = (await request.json()) as TemplateBody;
  } catch {
    body = {};
  }

  const result = await createNotionTemplate(body.token?.trim() ?? '', body.parentPageId?.trim() ?? null);

  if (result.ok && result.data?.databaseId) {
    return NextResponse.json({
      ...result,
      data: {
        dbId: result.data.databaseId,
        databaseId: result.data.databaseId,
        columns: result.data.columns,
      },
    });
  }

  return NextResponse.json(result);
}
