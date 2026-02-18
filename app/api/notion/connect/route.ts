import { NextResponse } from 'next/server';
import { connectNotion } from '@/lib/job-unicorn';

interface ConnectBody {
  token?: string;
  databaseId?: string;
}

export async function POST(request: Request) {
  let body: ConnectBody = {};
  try {
    body = (await request.json()) as ConnectBody;
  } catch {
    body = {};
  }

  const result = await connectNotion(body.token?.trim() ?? '', body.databaseId?.trim() ?? undefined);
  return NextResponse.json(result);
}
