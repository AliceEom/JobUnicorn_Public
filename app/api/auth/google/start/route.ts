import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'openid',
  'email',
  'profile',
];

function requiredEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;
  if (!clientId || !redirectUri) return null;
  return { clientId, redirectUri };
}

export async function GET(request: Request) {
  const env = requiredEnv();
  if (!env) {
    return NextResponse.json(
      {
        ok: false,
        mode: 'demo',
        error: {
          code: 'google_env_missing',
          message: 'Set GOOGLE_CLIENT_ID and GOOGLE_REDIRECT_URI in environment variables.',
        },
      },
      { status: 500 },
    );
  }

  const state = randomUUID();
  const cookieStore = await cookies();
  const hasRefreshToken = !!cookieStore.get('ju_google_refresh_token')?.value;
  const isSecureCookie = process.env.NODE_ENV === 'production';

  const params = new URLSearchParams({
    client_id: env.clientId,
    redirect_uri: env.redirectUri,
    response_type: 'code',
    access_type: 'offline',
    scope: SCOPES.join(' '),
    include_granted_scopes: 'true',
    state,
  });
  if (!hasRefreshToken) {
    params.set('prompt', 'consent');
  }

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  const url = new URL(request.url);
  const wantsJson = url.searchParams.get('format') === 'json';

  if (wantsJson) {
    const response = NextResponse.json({ ok: true, mode: 'real', data: { authUrl } });
    response.cookies.set('ju_google_oauth_state', state, {
      httpOnly: true,
      secure: isSecureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 10,
    });
    return response;
  }

  const response = NextResponse.redirect(authUrl);
  response.cookies.set('ju_google_oauth_state', state, {
    httpOnly: true,
    secure: isSecureCookie,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 10,
  });
  return response;
}
