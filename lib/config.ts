const toBool = (val: string | undefined, defaultVal = false) => {
  if (val === undefined) return defaultVal;
  return ['1', 'true', 'yes', 'on'].includes(val.toLowerCase());
};

function toInt(
  val: string | undefined,
  defaultVal: number,
  min: number,
  max: number,
): number {
  if (!val) return defaultVal;
  const parsed = Number(val);
  if (!Number.isFinite(parsed)) return defaultVal;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

export const config = {
  enableGmail: toBool(process.env.ENABLE_GMAIL, true),
  enableNotion: toBool(process.env.ENABLE_NOTION, true),
  enableGcal: toBool(process.env.ENABLE_GCAL, true),
  enableDemoFixtures: toBool(process.env.ENABLE_DEMO_FIXTURES, true),
  cacheMode: process.env.CACHE_MODE ?? 'off',
  enableLlmScoring: toBool(process.env.ENABLE_LLM_SCORING, false),
  openaiBaseUrl: process.env.OPENAI_BASE_URL?.trim() || undefined,
  openaiModel:
    process.env.OPENAI_MODEL?.trim() ||
    ((process.env.OPENAI_BASE_URL ?? '').includes('generativelanguage.googleapis.com')
      ? 'gemini-2.5-flash-lite'
      : 'gpt-4o-mini'),
  openaiTimeoutMs: toInt(process.env.OPENAI_TIMEOUT_MS, 8_000, 2_000, 60_000),
  openaiMaxJobs: toInt(process.env.OPENAI_MAX_JOBS, 30, 1, 200),
};
