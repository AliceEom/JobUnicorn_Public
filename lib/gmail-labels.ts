import { buildFailure, buildSuccess, ApiResult } from './api-result.ts';
import { upsertProviderState } from './provider-state.ts';
import { getValidGoogleAccessToken } from './google-auth.ts';

const LABELS_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/labels';

const DEMO_LABELS = [{ id: 'demo', name: 'JobPilot Demo' }];

interface GmailLabel { id: string; name: string }

export async function fetchGmailLabels(
  userId: number | null,
  opts?: { forceDemo?: boolean }
): Promise<ApiResult<{ labels: GmailLabel[] }>> {
  if (opts?.forceDemo) {
    await upsertProviderState('gmail', 'demo', userId);
    return buildSuccess({ labels: DEMO_LABELS }, 'demo', 'demo');
  }

  try {
    const { token } = await getValidGoogleAccessToken(userId, { providerOnFail: 'gmail' });
    if (!token) {
      await upsertProviderState('gmail', 'failed', userId, { lastError: { code: 'no_token', message: 'No Gmail token' } });
      return buildFailure(
        { code: 'no_token', message: 'No Gmail token' },
        'demo',
        'failed',
        { labels: DEMO_LABELS }
      );
    }

    const res = await fetch(LABELS_URL, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      const text = await res.text();
      await upsertProviderState('gmail', 'failed', userId, { lastError: { code: 'gmail_api_error', message: text } });
      return buildFailure(
        { code: 'gmail_api_error', message: text },
        'demo',
        'failed',
        { labels: DEMO_LABELS }
      );
    }

    const json = (await res.json()) as { labels?: GmailLabel[] };
    const labels = json.labels?.map((l) => ({ id: l.id, name: l.name })) ?? [];
    await upsertProviderState('gmail', 'connected', userId, { lastSyncAt: new Date() });
    return buildSuccess({ labels }, 'real', 'connected');
  } catch (err: unknown) {
    console.error('[fetchGmailLabels] error', err);
    await upsertProviderState('gmail', 'failed', userId, { lastError: { code: 'unexpected', message: 'Label fetch failed' } });
    return buildFailure(
      { code: 'unexpected', message: 'Label fetch failed' },
      'demo',
      'failed',
      { labels: DEMO_LABELS }
    );
  }
}
