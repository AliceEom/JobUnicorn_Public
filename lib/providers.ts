export type ProviderName = 'gmail' | 'notion' | 'gcal';

export type ProviderState = 'connected' | 'failed' | 'demo';

export interface ProviderStatus {
  name: ProviderName;
  state: ProviderState;
  message?: string;
}

export const toProviderStatus = (
  name: ProviderName,
  opts?: { connected?: boolean; failed?: boolean; demoFallback?: boolean; message?: string }
): ProviderStatus => {
  if (opts?.failed) return { name, state: 'failed', message: opts?.message };
  if (opts?.connected) return { name, state: 'connected', message: opts?.message };
  return { name, state: 'demo', message: opts?.message };
};
