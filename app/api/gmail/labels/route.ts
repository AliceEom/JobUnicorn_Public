import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { buildFailure, buildSuccess } from '@/lib/api-result';

const DEMO_LABELS = [
  { id: 'demo', name: 'Demo Inbox' },
  { id: 'linkedin-alerts', name: 'LinkedIn Alerts' },
  { id: 'indeed-alerts', name: 'Indeed Alerts' },
];

interface RefreshedGoogleToken {
  accessToken: string;
  expiresAtMs: number;
  scope?: string;
  refreshToken?: string;
}

async function refreshGoogleAccessToken(refreshToken: string): Promise<RefreshedGoogleToken | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
    scope?: string;
    refresh_token?: string;
  };
  if (!payload.access_token) return null;

  const expiresIn = Math.max(60, payload.expires_in ?? 3600);
  return {
    accessToken: payload.access_token,
    expiresAtMs: Date.now() + expiresIn * 1000,
    scope: payload.scope,
    refreshToken: payload.refresh_token,
  };
}

function applyGoogleCookies(response: NextResponse, refreshed: RefreshedGoogleToken) {
  const isSecureCookie = process.env.NODE_ENV === 'production';
  response.cookies.set('ju_google_access_token', refreshed.accessToken, {
    httpOnly: true,
    secure: isSecureCookie,
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor((refreshed.expiresAtMs - Date.now()) / 1000),
  });
  response.cookies.set('ju_google_expires_at', String(refreshed.expiresAtMs), {
    httpOnly: true,
    secure: isSecureCookie,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  if (refreshed.scope) {
    response.cookies.set('ju_google_scope', refreshed.scope, {
      httpOnly: true,
      secure: isSecureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  if (refreshed.refreshToken) {
    response.cookies.set('ju_google_refresh_token', refreshed.refreshToken, {
      httpOnly: true,
      secure: isSecureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 90,
    });
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const forceDemo = url.searchParams.get('demo') === '1';

  if (forceDemo) {
    return NextResponse.json(buildSuccess({ labels: DEMO_LABELS }, 'demo', 'demo'));
  }

  const cookieStore = await cookies();
  let accessToken = cookieStore.get('ju_google_access_token')?.value ?? null;
  const refreshToken = cookieStore.get('ju_google_refresh_token')?.value ?? null;
  const expiresAtRaw = cookieStore.get('ju_google_expires_at')?.value;
  const expiresAtMs = expiresAtRaw ? Number(expiresAtRaw) : null;

  const shouldRefresh =
    !!refreshToken &&
    (!accessToken || (typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs) && Date.now() >= expiresAtMs - 60_000));

  let refreshedToken: RefreshedGoogleToken | null = null;
  if (shouldRefresh && refreshToken) {
    refreshedToken = await refreshGoogleAccessToken(refreshToken);
    if (refreshedToken) accessToken = refreshedToken.accessToken;
  }

  if (!accessToken) {
    return NextResponse.json(
      buildFailure(
        { code: 'missing_google_token', message: 'Google OAuth not connected. Using demo labels.' },
        'demo',
        'demo',
        { labels: DEMO_LABELS },
      ),
    );
  }

  try {
    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/labels', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!response.ok) {
      const detail = await response.text();
      return NextResponse.json(
        buildFailure(
          { code: 'gmail_labels_failed', message: detail || 'Failed to read Gmail labels' },
          'demo',
          'failed',
          { labels: DEMO_LABELS },
        ),
      );
    }

    const json = (await response.json()) as { labels?: { id?: string; name?: string }[] };
    const labels = (json.labels ?? [])
      .filter((item) => item.id && item.name)
      .map((item) => ({ id: item.id as string, name: item.name as string }));

    if (!labels.length) {
      return NextResponse.json(buildSuccess({ labels: DEMO_LABELS }, 'demo', 'demo'));
    }

    const responseJson = NextResponse.json(buildSuccess({ labels }, 'real', 'connected'));
    if (refreshedToken) applyGoogleCookies(responseJson, refreshedToken);
    return responseJson;
  } catch (error) {
    return NextResponse.json(
      buildFailure(
        { code: 'gmail_labels_runtime', message: error instanceof Error ? error.message : 'Failed to load labels' },
        'demo',
        'failed',
        { labels: DEMO_LABELS },
      ),
    );
  }
}
