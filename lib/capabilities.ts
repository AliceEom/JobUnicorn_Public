export type ProviderKey = 'gmail' | 'notion' | 'gcal';

export type ProviderStateValue = 'connected' | 'failed' | 'demo' | 'disconnected';

export interface CapabilityFlags {
  enableGmail: boolean;
  enableNotion: boolean;
  enableGcal: boolean;
  enableDemoFixtures: boolean;
  cacheMode: boolean; // true if cache mode is on (e.g., "on"/"true"), false otherwise
}

export interface CapabilitiesState {
  flags: CapabilityFlags;
  providers: Record<ProviderKey, {
    state: ProviderStateValue;
    lastError?: { code: string; message: string };
    lastSyncAt?: string; // ISO string
  }>;
}

const toBool = (val: string | undefined, defaultVal = false) => {
  if (val === undefined || val === null) return defaultVal;
  return ['1', 'true', 'on', 'yes'].includes(val.toLowerCase());
};

export function parseFlagsFromEnv(env = process.env): CapabilityFlags {
  return {
    enableGmail: toBool(env.ENABLE_GMAIL, true),
    enableNotion: toBool(env.ENABLE_NOTION, true),
    enableGcal: toBool(env.ENABLE_GCAL, true),
    enableDemoFixtures: toBool(env.ENABLE_DEMO_FIXTURES, true),
    cacheMode: toBool(env.CACHE_MODE, false),
  };
}
