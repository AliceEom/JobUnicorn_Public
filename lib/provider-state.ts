import { prisma } from './prisma.ts';
import type { ProviderStateValue } from './capabilities.ts';

export async function upsertProviderState(
  provider: 'gmail' | 'notion' | 'gcal',
  state: ProviderStateValue,
  userId: number | null = null,
  opts?: { lastError?: { code: string; message: string }; lastSyncAt?: Date | null }
) {
  const lastErrorStr = opts?.lastError ? JSON.stringify(opts.lastError) : null;
  const lastSyncAt = opts?.lastSyncAt ?? null;
  const resolvedUserId: number | null = userId === null ? null : userId ?? null;

  if (resolvedUserId === null) {
    const existing = await prisma.providerState.findFirst({
      where: { provider, userId: null },
    });
    if (existing) {
      await prisma.providerState.update({
        where: { id: existing.id },
        data: { state, lastError: lastErrorStr, lastSyncAt },
      });
    } else {
      await prisma.providerState.create({
        data: { provider, state, userId: null, lastError: lastErrorStr, lastSyncAt },
      });
    }
    return;
  }

  await prisma.providerState.upsert({
    where: {
      provider_userId: {
        provider,
        userId: resolvedUserId,
      },
    },
    create: {
      provider,
      state,
      userId: resolvedUserId,
      lastError: lastErrorStr,
      lastSyncAt,
    },
    update: {
      state,
      lastError: lastErrorStr,
      lastSyncAt,
    },
  });
}
