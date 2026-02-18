import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';

export async function GET() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get('ju_google_access_token')?.value ?? null;
  const refreshToken = cookieStore.get('ju_google_refresh_token')?.value ?? null;
  const expiresAtRaw = cookieStore.get('ju_google_expires_at')?.value ?? null;
  const scope = cookieStore.get('ju_google_scope')?.value ?? null;

  const expiresAtMs = expiresAtRaw ? Number(expiresAtRaw) : null;
  const isExpired = typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs)
    ? Date.now() >= expiresAtMs
    : false;
  const connected = !!accessToken || !!refreshToken;

  return NextResponse.json({
    ok: true,
    mode: connected ? 'real' : 'demo',
    data: {
      connected,
      hasAccessToken: !!accessToken,
      hasRefreshToken: !!refreshToken,
      isExpired,
      expiresAt: typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs)
        ? new Date(expiresAtMs).toISOString()
        : null,
      scope,
    },
  });
}
