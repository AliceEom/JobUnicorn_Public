import 'server-only';
import type { CapabilitiesState, ProviderKey, ProviderStateValue } from './capabilities.ts';
import { parseFlagsFromEnv } from './capabilities.ts';
import { prisma } from './prisma.ts';

// In-memory cache keyed per userId (or 'demo')
interface CacheEntry {
  value: CapabilitiesState;
  expiresAt: number;
}
const capabilitiesCache = new Map<string, CacheEntry>();
const TTL_MS = 60_000; // 60 seconds

type FallbackState = 'disconnected' | 'demo';

function cacheKey(userId?: number | null) {
  return userId ? `user:${userId}` : 'user:demo';
}

function getCached(userId?: number | null): CapabilitiesState | null {
  const key = cacheKey(userId);
  const entry = capabilitiesCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    capabilitiesCache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(value: CapabilitiesState, userId?: number | null) {
  const key = cacheKey(userId);
  capabilitiesCache.set(key, { value, expiresAt: Date.now() + TTL_MS });
}

async function fetchProviderState(
  provider: ProviderKey,
  userId: number | null | undefined,
  fallbackOnError: FallbackState,
): Promise<{ state: ProviderStateValue; lastError?: { code: string; message: string }; lastSyncAt?: string }> {
  try {
    const dbState =
      userId === null || userId === undefined
        ? await prisma.providerState.findFirst({
            where: { provider, userId: null },
          })
        : await prisma.providerState.findUnique({
            where: {
              provider_userId: {
                provider,
                userId,
              },
            },
          });

    if (!dbState) return { state: 'disconnected' };

    let parsedError: { code: string; message: string } | undefined;
    if (dbState.lastError) {
      try {
        parsedError = JSON.parse(dbState.lastError);
      } catch {
        parsedError = { code: 'parse_error', message: 'Failed to parse lastError JSON' };
      }
    }

    return {
      state: dbState.state as ProviderStateValue,
      lastError: parsedError,
      lastSyncAt: dbState.lastSyncAt?.toISOString(),
    };
  } catch (err) {
    console.error('[capabilities] fetchProviderState error', provider, err);
    return {
      state: fallbackOnError,
      lastError: { code: 'db_error', message: 'Could not read provider state' },
    };
  }
}

export async function getCapabilitiesState(userId: number | null = null): Promise<CapabilitiesState> {
  const cached = getCached(userId);
  if (cached) return cached;

  const flags = parseFlagsFromEnv();
  const fallbackState: FallbackState = flags.enableDemoFixtures ? 'demo' : 'disconnected';

  const providers: CapabilitiesState['providers'] = {
    gmail: { state: 'disconnected' },
    notion: { state: 'disconnected' },
    gcal: { state: 'disconnected' },
  };

  try {
    const [gmail, notion, gcal] = await Promise.all([
      fetchProviderState('gmail', userId, fallbackState),
      fetchProviderState('notion', userId, fallbackState),
      fetchProviderState('gcal', userId, fallbackState),
    ]);
    providers.gmail = gmail;
    providers.notion = notion;
    providers.gcal = gcal;
  } catch (err) {
    console.error('[capabilities] getCapabilitiesState error', err);
  }

  const payload: CapabilitiesState = { flags, providers };
  setCached(payload, userId);
  return payload;
}
