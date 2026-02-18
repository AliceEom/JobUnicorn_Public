import OpenAI from 'openai';
import type { JobRecord } from '../job-unicorn.ts';
import { buildScoringPrompt, parseLlmScoreOutput, type PromptVersion } from './prompt.ts';
import { redactSensitiveText, truncateText } from './redact.ts';

export type ScoringMode = 'rules' | 'llm_hybrid';

export interface LlmRefineInput {
  jobs: JobRecord[];
  filters: Record<string, unknown>;
  mode: ScoringMode;
  promptVersion: PromptVersion;
  enabled: boolean;
  apiKey?: string;
  baseUrl?: string;
  model: string;
  timeoutMs: number;
  maxJobs: number;
  confidenceThreshold?: number;
}

export interface LlmRefineMeta {
  scoringMethod: ScoringMode;
  promptVersion: PromptVersion;
  llmUsed: boolean;
  llmFallback: boolean;
  llmLatencyMs?: number;
  llmAttempted: number;
  llmApplied: number;
  llmFailures: number;
  fallbackReason?: string;
}

export interface LlmRefineResult {
  jobs: JobRecord[];
  meta: LlmRefineMeta;
  logs: string[];
}

const CONFIDENCE_THRESHOLD_DEFAULT = 0.8;
const MAX_CONTEXT_CHARS = 1800;

function redactOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  return redactSensitiveText(value).text;
}

function buildContextExcerpt(job: JobRecord): string | null {
  const details = [
    job.role ? `Role: ${job.role}` : '',
    job.company ? `Company: ${job.company}` : '',
    job.location ? `Location: ${job.location}` : '',
    job.experience ? `Experience: ${job.experience}` : '',
    job.education ? `Education: ${job.education}` : '',
    job.deadline ? `Deadline: ${job.deadline}` : '',
    job.posted ? `Posted: ${job.posted}` : '',
    job.url ? `URL: ${job.url}` : '',
    job.reasons.length ? `Rule reasons: ${job.reasons.join('; ')}` : '',
  ]
    .filter((item) => item.length > 0)
    .join('\n');

  if (!details) return null;
  return truncateText(redactSensitiveText(details).text, MAX_CONTEXT_CHARS);
}

function mergedJob(ruleJob: JobRecord, output: { fit_score: JobRecord['fit_score']; reasons: string[]; missing_fields: string[] }): JobRecord {
  return {
    ...ruleJob,
    fit_score: output.fit_score,
    reasons: output.reasons.length > 0 ? output.reasons : ruleJob.reasons,
    missing_fields: output.missing_fields.length > 0 ? output.missing_fields : ruleJob.missing_fields,
  };
}

async function scoreSingleJob(
  client: OpenAI,
  model: string,
  timeoutMs: number,
  promptVersion: PromptVersion,
  filters: Record<string, unknown>,
  job: JobRecord,
): Promise<{
  fit_score: JobRecord['fit_score'];
  reasons: string[];
  confidence: number;
  missing_fields: string[];
} | null> {
  const prompt = buildScoringPrompt({
    version: promptVersion,
    filters,
    job: {
      role: redactOrNull(job.role),
      company: redactOrNull(job.company),
      location: redactOrNull(job.location),
      education: redactOrNull(job.education),
      experience: redactOrNull(job.experience),
      skills: job.skills.slice(0, 20).map((item) => redactSensitiveText(item).text),
      experienceKeywords: job.experienceKeywords.slice(0, 20).map((item) => redactSensitiveText(item).text),
      startDate: job.startDate,
      deadline: job.deadline,
      posted: job.posted,
      url: redactOrNull(job.url),
      source_type: job.source_type,
      baseline_fit_score: job.fit_score,
      baseline_reasons: job.reasons.slice(0, 6).map((item) => redactSensitiveText(item).text),
      baseline_missing_fields: job.missing_fields,
      context_excerpt: buildContextExcerpt(job),
    },
  });

  const response = await client.chat.completions.create(
    {
      model,
      temperature: 0.1,
      max_tokens: 350,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ],
    },
    { timeout: timeoutMs },
  );

  const raw = response.choices[0]?.message?.content;
  if (!raw) return null;
  const parsed = parseLlmScoreOutput(raw);
  if (!parsed) return null;

  return {
    fit_score: parsed.fit_score,
    reasons: parsed.reasons,
    confidence: parsed.confidence,
    missing_fields: parsed.missing_fields,
  };
}

export async function refineJobsWithLlm(input: LlmRefineInput): Promise<LlmRefineResult> {
  const logs: string[] = [];
  const confidenceThreshold = input.confidenceThreshold ?? CONFIDENCE_THRESHOLD_DEFAULT;

  const baseMeta: LlmRefineMeta = {
    scoringMethod: input.mode,
    promptVersion: input.promptVersion,
    llmUsed: false,
    llmFallback: false,
    llmAttempted: 0,
    llmApplied: 0,
    llmFailures: 0,
  };

  if (input.mode === 'rules') {
    logs.push('LLM scoring skipped: rules mode.');
    return { jobs: input.jobs, meta: baseMeta, logs };
  }

  if (!input.enabled) {
    logs.push('LLM scoring skipped: ENABLE_LLM_SCORING is disabled.');
    return {
      jobs: input.jobs,
      meta: { ...baseMeta, llmFallback: true, fallbackReason: 'llm_disabled' },
      logs,
    };
  }

  if (!input.apiKey) {
    logs.push('LLM scoring skipped: OPENAI_API_KEY is missing.');
    return {
      jobs: input.jobs,
      meta: { ...baseMeta, llmFallback: true, fallbackReason: 'missing_api_key' },
      logs,
    };
  }

  if (input.jobs.length === 0) {
    logs.push('LLM scoring skipped: no jobs to score.');
    return { jobs: input.jobs, meta: baseMeta, logs };
  }

  const client = new OpenAI({
    apiKey: input.apiKey,
    ...(input.baseUrl ? { baseURL: input.baseUrl } : {}),
  });
  const maxJobs = Math.min(Math.max(input.maxJobs, 1), input.jobs.length);
  const nextJobs = [...input.jobs];
  const start = Date.now();

  let llmFailures = 0;
  let llmApplied = 0;

  for (let index = 0; index < maxJobs; index += 1) {
    const job = nextJobs[index];
    try {
      const scored = await scoreSingleJob(
        client,
        input.model,
        input.timeoutMs,
        input.promptVersion,
        input.filters,
        job,
      );

      if (!scored) {
        llmFailures += 1;
        logs.push(`LLM parse fallback on job[${index}] (${job.dedup_key}).`);
        continue;
      }

      if (scored.confidence < confidenceThreshold) {
        logs.push(
          `LLM low confidence fallback on job[${index}] (${job.dedup_key}) - confidence ${scored.confidence.toFixed(2)}.`,
        );
        continue;
      }

      nextJobs[index] = mergedJob(job, {
        fit_score: scored.fit_score,
        reasons: scored.reasons,
        missing_fields: scored.missing_fields,
      });
      llmApplied += 1;
    } catch (err) {
      llmFailures += 1;
      const message = err instanceof Error ? err.message : 'unknown_error';
      logs.push(`LLM request fallback on job[${index}] (${job.dedup_key}) - ${message}`);
    }
  }

  const llmLatencyMs = Date.now() - start;
  const attempted = maxJobs;
  const llmFallback = llmApplied === 0;

  const meta: LlmRefineMeta = {
    scoringMethod: input.mode,
    promptVersion: input.promptVersion,
    llmUsed: true,
    llmFallback,
    llmLatencyMs,
    llmAttempted: attempted,
    llmApplied,
    llmFailures,
    fallbackReason: llmFallback ? 'no_high_confidence_result' : undefined,
  };

  logs.push(`LLM scoring completed: attempted=${attempted}, applied=${llmApplied}, failures=${llmFailures}, latency=${llmLatencyMs}ms`);

  return { jobs: nextJobs, meta, logs };
}
