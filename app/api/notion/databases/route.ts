import { NextResponse } from 'next/server';
import { buildFailure, buildSuccess } from '@/lib/api-result';

const DEMO_DATABASES = [
  { id: 'template-demo-db', title: 'Job Unicorn Tracker (Demo)' },
  { id: 'demo-db-2', title: 'Applications' },
];

function extractTitle(title: unknown): string {
  if (!Array.isArray(title)) return 'Untitled';
  return title
    .map((item) => {
      if (!item || typeof item !== 'object') return '';
      const plainText = (item as { plain_text?: string }).plain_text;
      return plainText ?? '';
    })
    .join('')
    .trim() || 'Untitled';
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const forceDemo = url.searchParams.get('demo') === '1';
  const token = url.searchParams.get('token')?.trim();

  if (forceDemo || !token) {
    return NextResponse.json(buildSuccess({ databases: DEMO_DATABASES }, 'demo', 'demo'));
  }

  try {
    const response = await fetch('https://api.notion.com/v1/search', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ filter: { value: 'database', property: 'object' }, page_size: 20 }),
    });

    if (!response.ok) {
      const detail = await response.text();
      return NextResponse.json(
        buildFailure(
          { code: 'notion_search_failed', message: detail || 'Failed to list databases' },
          'demo',
          'failed',
          { databases: DEMO_DATABASES },
        ),
      );
    }

    const json = (await response.json()) as { results?: unknown[] };
    const databases = (json.results ?? [])
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const entry = item as { id?: string; title?: unknown };
        if (!entry.id) return null;
        return {
          id: entry.id,
          title: extractTitle(entry.title),
        };
      })
      .filter((item): item is { id: string; title: string } => item !== null);

    if (!databases.length) {
      return NextResponse.json(buildSuccess({ databases: DEMO_DATABASES }, 'demo', 'demo'));
    }

    return NextResponse.json(buildSuccess({ databases }, 'real', 'connected'));
  } catch (error) {
    return NextResponse.json(
      buildFailure(
        { code: 'notion_search_runtime', message: error instanceof Error ? error.message : 'Notion search failed' },
        'demo',
        'failed',
        { databases: DEMO_DATABASES },
      ),
    );
  }
}
