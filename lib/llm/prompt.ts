export type PromptVersion = 'v1' | 'v2';
export type FitScore = 'MUST_APPLY' | 'MAYBE' | 'SKIP';

export interface LlmScoreOutput {
  fit_score: FitScore;
  reasons: string[];
  confidence: number;
  missing_fields: string[];
}

interface PromptJobInput {
  role: string | null;
  company: string | null;
  location: string | null;
  education: string | null;
  experience: string | null;
  skills: string[];
  experienceKeywords: string[];
  startDate: string | null;
  deadline: string | null;
  posted: string | null;
  url: string | null;
  source_type?: 'email' | 'link_enriched';
  baseline_fit_score: FitScore;
  baseline_reasons: string[];
  baseline_missing_fields: string[];
  context_excerpt: string | null;
}

interface PromptInput {
  version: PromptVersion;
  job: PromptJobInput;
  filters: Record<string, unknown>;
}

function systemPrompt(version: PromptVersion): string {
  if (version === 'v1') {
    return [
      'You are a hiring relevance scorer for a job-seeking assistant.',
      'Decide one fit score: MUST_APPLY, MAYBE, or SKIP.',
      'Respond in JSON only.',
      'Keep reasons concise and evidence-based.',
    ].join(' ');
  }

  return [
    'You are a strict evaluator for job-matching relevance.',
    'Return valid JSON only.',
    'Do not invent missing facts. If uncertain, downgrade confidence and/or fit.',
    'Use only evidence from provided fields and context excerpt.',
    'If key timeline fields are missing, reflect that in missing_fields and reasons.',
    'Output schema must be exactly: { fit_score, reasons, confidence, missing_fields }.',
  ].join(' ');
}

export function buildScoringPrompt(input: PromptInput): { system: string; user: string } {
  const user = JSON.stringify(
    {
      task: 'Score job fit for the candidate filters.',
      instructions: {
        valid_fit_scores: ['MUST_APPLY', 'MAYBE', 'SKIP'],
        confidence_range: [0, 1],
        reason_count: '1 to 4',
        output_json_only: true,
      },
      filters: input.filters,
      job: input.job,
    },
    null,
    2,
  );

  return {
    system: systemPrompt(input.version),
    user,
  };
}

function normalizeReasons(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0)
    .slice(0, 4);
}

function normalizeMissingFields(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0)
    .slice(0, 8);
}

function parseJsonContent(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]+)\s*```$/i);
  const candidate = fenced ? fenced[1] : trimmed;
  return JSON.parse(candidate);
}

export function parseLlmScoreOutput(raw: string): LlmScoreOutput | null {
  try {
    const parsed = parseJsonContent(raw) as Record<string, unknown>;
    const fit = parsed.fit_score;
    const confidence = parsed.confidence;
    if (fit !== 'MUST_APPLY' && fit !== 'MAYBE' && fit !== 'SKIP') return null;
    if (typeof confidence !== 'number' || !Number.isFinite(confidence)) return null;

    return {
      fit_score: fit,
      reasons: normalizeReasons(parsed.reasons),
      confidence: Math.max(0, Math.min(1, confidence)),
      missing_fields: normalizeMissingFields(parsed.missing_fields),
    };
  } catch {
    return null;
  }
}
