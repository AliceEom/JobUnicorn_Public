import type { ApiResult } from './api-result.ts';
import { buildFailure, buildSuccess } from './api-result.ts';
import { getValidGoogleAccessToken } from './google-auth.ts';
import { upsertProviderState } from './provider-state.ts';

const GCAL_EVENTS_URL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

export function buildIcs(title: string, startIso: string, endIso?: string, description?: string) {
  const dtStart = startIso.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const dtEnd = (endIso ?? startIso).replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JobPilot//EN',
    'BEGIN:VEVENT',
    `UID:${Date.now()}@jobpilot`,
    `DTSTAMP:${dtStart}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${title}`,
    description ? `DESCRIPTION:${description}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
}

export interface CreateEventInput {
  title: string;
  start: string; // ISO
  end?: string; // ISO
  description?: string;
}

export async function createGcalEvent(
  userId: number | null,
  input: CreateEventInput,
  opts?: { forceDemo?: boolean }
): Promise<ApiResult<{ eventId?: string; ics?: string }>> {
  const fallback = { ics: buildIcs(input.title, input.start, input.end, input.description) };

  if (opts?.forceDemo) {
    await upsertProviderState('gcal', 'demo', userId);
    return buildSuccess(fallback, 'demo', 'demo');
  }

  try {
    const { token } = await getValidGoogleAccessToken(userId, { providerOnFail: 'gcal' });
    if (!token) {
      await upsertProviderState('gcal', 'failed', userId, {
        lastError: { code: 'no_token', message: 'No Google token' },
      });
      return buildFailure({ code: 'no_token', message: 'No Google token' }, 'demo', 'failed', fallback);
    }

    const res = await fetch(GCAL_EVENTS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: input.title,
        description: input.description,
        start: { dateTime: input.start },
        end: { dateTime: input.end ?? input.start },
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      await upsertProviderState('gcal', 'failed', userId, { lastError: { code: 'gcal_error', message: text } });
      return buildFailure({ code: 'gcal_error', message: text }, 'demo', 'failed', fallback);
    }

    const json = (await res.json()) as { id?: string };
    await upsertProviderState('gcal', 'connected', userId, { lastSyncAt: new Date() });
    return buildSuccess({ eventId: json.id }, 'real', 'connected');
  } catch (err) {
    console.error('[createGcalEvent] error', err);
    await upsertProviderState('gcal', 'failed', userId, { lastError: { code: 'unexpected', message: 'GCal create failed' } });
    return buildFailure({ code: 'unexpected', message: 'GCal create failed' }, 'demo', 'failed', fallback);
  }
}
