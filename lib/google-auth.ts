import { prisma } from './prisma.ts';
import { upsertProviderState } from './provider-state.ts';

const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

export interface GoogleAccount {
  id: number;
  accessToken: string;
  refreshToken: string | null;
  expiresAt: Date | null;
  userId: number;
}

function isExpired(expiresAt: Date | null) {
  if (!expiresAt) return false;
  return expiresAt.getTime() < Date.now() - 60_000; // 1분 여유
}

export async function getGoogleAccount(userId: number | null): Promise<GoogleAccount | null> {
  const account = await prisma.oAuthAccount.findFirst({
    where: { provider: 'google', userId: userId ?? undefined },
  });
  if (!account) return null;
  return {
    id: account.id,
    accessToken: account.accessToken,
    refreshToken: account.refreshToken,
    expiresAt: account.expiresAt,
    userId: account.userId,
  };
}

async function refreshAccessToken(account: GoogleAccount): Promise<GoogleAccount | null> {
  if (!account.refreshToken) return null;
  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? '',
    client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
    refresh_token: account.refreshToken,
    grant_type: 'refresh_token',
  });
  const res = await fetch(TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { access_token?: string; expires_in?: number; scope?: string };
  if (!json.access_token) return null;
  const expiresAt = json.expires_in ? new Date(Date.now() + json.expires_in * 1000) : null;
  await prisma.oAuthAccount.update({
    where: { id: account.id },
    data: {
      accessToken: json.access_token,
      expiresAt,
      scope: json.scope ?? undefined,
    },
  });
  return { ...account, accessToken: json.access_token, expiresAt };
}

export async function getValidGoogleAccessToken(
  userId: number | null,
  opts?: { providerOnFail?: 'gmail' | 'gcal'; forceDemo?: boolean }
): Promise<{ token: string | null; account: GoogleAccount | null }> {
  const acct = await getGoogleAccount(userId);
  if (!acct) {
    if (opts?.providerOnFail) {
      await upsertProviderState(opts.providerOnFail, 'failed', userId, {
        lastError: { code: 'no_token', message: 'No Google token stored' },
      });
    }
    return { token: null, account: null };
  }
  if (isExpired(acct.expiresAt)) {
    const refreshed = await refreshAccessToken(acct);
    if (!refreshed) {
      if (opts?.providerOnFail) {
        await upsertProviderState(opts.providerOnFail, 'failed', userId, {
          lastError: { code: 'refresh_failed', message: 'Failed to refresh Google token' },
        });
      }
      return { token: null, account: acct };
    }
    return { token: refreshed.accessToken, account: refreshed };
  }
  return { token: acct.accessToken, account: acct };
}
