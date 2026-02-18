'use client';

import type { ApiResult } from '@/app/components/types';

export async function callApi<T = unknown>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      cache: 'no-store',
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      const text = await response.text();
      return {
        ok: false,
        mode: 'demo',
        error: { code: 'invalid_response', message: text || 'Expected JSON response' },
      };
    }

    return (await response.json()) as ApiResult<T>;
  } catch (error) {
    return {
      ok: false,
      mode: 'demo',
      error: { code: 'network_error', message: error instanceof Error ? error.message : 'Network error' },
    };
  }
}
