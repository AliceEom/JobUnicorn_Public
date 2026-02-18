export type ProviderMode = 'real' | 'demo';
export type ProviderStateValue = 'connected' | 'failed' | 'demo' | 'disconnected';

export interface ApiErrorInfo {
  code: string;
  message: string;
}

export interface ApiResult<T> {
  ok: boolean;
  mode: ProviderMode; // data source for THIS action
  data?: T;
  fallback?: unknown;
  error?: ApiErrorInfo;
  provider_state_after: ProviderStateValue;
}

export function buildSuccess<T>(data: T, mode: ProviderMode, state: ProviderStateValue): ApiResult<T> {
  return { ok: true, mode, data, provider_state_after: state };
}

export function buildFailure<T>(
  error: ApiErrorInfo,
  mode: ProviderMode,
  state: ProviderStateValue,
  fallback?: unknown,
): ApiResult<T> {
  return { ok: false, mode, error, fallback, provider_state_after: state };
}
