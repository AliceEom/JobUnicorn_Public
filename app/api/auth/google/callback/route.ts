import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

function getBaseUrl(request: Request): URL {
  return new URL(request.url);
}

export async function GET(request: Request) {
  const requestUrl = getBaseUrl(request);
  const code = requestUrl.searchParams.get('code');
  const state = requestUrl.searchParams.get('state');
  const error = requestUrl.searchParams.get('error');

  if (error) {
    return NextResponse.redirect(new URL(`/setup/step1?gmail=${encodeURIComponent(error)}`, requestUrl));
  }

  if (!code || !state) {
    return NextResponse.redirect(new URL('/setup/step1?gmail=missing_code', requestUrl));
  }

  const cookieStore = await cookies();
  const stateCookie = cookieStore.get('ju_google_oauth_state')?.value;
  if (!stateCookie || stateCookie !== state) {
    return NextResponse.redirect(new URL('/setup/step1?gmail=invalid_state', requestUrl));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    return NextResponse.redirect(new URL('/setup/step1?gmail=missing_env', requestUrl));
  }
  const isSecureCookie = process.env.NODE_ENV === 'production';

  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      const detail = await tokenResponse.text();
      return NextResponse.redirect(new URL(`/setup/step1?gmail=token_error&detail=${encodeURIComponent(detail)}`, requestUrl));
    }

    const tokenJson = (await tokenResponse.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
    };

    if (!tokenJson.access_token) {
      return NextResponse.redirect(new URL('/setup/step1?gmail=no_access_token', requestUrl));
    }

    const redirect = NextResponse.redirect(new URL('/setup/step1?gmail=connected', requestUrl));
    redirect.cookies.set('ju_google_access_token', tokenJson.access_token, {
      httpOnly: true,
      secure: isSecureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: tokenJson.expires_in ?? 3600,
    });

    if (tokenJson.refresh_token) {
      redirect.cookies.set('ju_google_refresh_token', tokenJson.refresh_token, {
        httpOnly: true,
        secure: isSecureCookie,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 90,
      });
    }

    if (tokenJson.expires_in) {
      const expiresAtMs = Date.now() + tokenJson.expires_in * 1000;
      redirect.cookies.set('ju_google_expires_at', String(expiresAtMs), {
        httpOnly: true,
        secure: isSecureCookie,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 90,
      });
    }

    if (tokenJson.scope) {
      redirect.cookies.set('ju_google_scope', tokenJson.scope, {
        httpOnly: true,
        secure: isSecureCookie,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 90,
      });
    }

    redirect.cookies.set('ju_google_oauth_state', '', {
      httpOnly: true,
      secure: isSecureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    return redirect;
  } catch (runtimeError) {
    return NextResponse.redirect(
      new URL(`/setup/step1?gmail=runtime_error&detail=${encodeURIComponent(runtimeError instanceof Error ? runtimeError.message : 'unknown')}`, requestUrl),
    );
  }
}
