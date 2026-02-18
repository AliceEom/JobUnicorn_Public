import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

await import('ts-node/register');
const { refineJobsWithLlm } = await import('../lib/llm/scorer.ts');
const { config } = await import('../lib/config.ts');

const INPUT_PATH = path.join(process.cwd(), 'benchmarks', 'hw2_cases.json');
const OUTPUT_PATH = path.join(process.cwd(), 'benchmarks', 'hw2_last_run.json');

function pct(numerator, denominator) {
  if (denominator === 0) return '0.0%';
  return `${((numerator / denominator) * 100).toFixed(1)}%`;
}

function readLabel(text, label) {
  const pattern = new RegExp(`${label}\\s*:\\s*([^\\n]+)`, 'i');
  const match = text.match(pattern);
  return match?.[1]?.trim() ?? null;
}

function toIso(value) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
}

function containsAny(text, patterns) {
  if (!patterns.length) return true;
  const lower = text.toLowerCase();
  return patterns.some((pattern) => lower.includes(String(pattern).toLowerCase()));
}

function buildRuleBaseline(testCase) {
  const subject = String(testCase.job?.subject ?? '');
  const body = String(testCase.job?.body ?? '');
  const content = `${subject}\n${body}`;

  const role = readLabel(body, 'Role');
  const company = readLabel(body, 'Company');
  const location = readLabel(body, 'Location');
  const education = readLabel(body, 'Education');
  const experience = readLabel(body, 'Experience');
  const deadline = toIso(readLabel(body, 'Deadline'));
  const posted = toIso(readLabel(body, 'Posted'));
  const url =
    (Array.isArray(testCase.job?.urls) ? testCase.job.urls.find((item) => typeof item === 'string') : null) ??
    readLabel(body, 'JD URL');

  const missingFields = [];
  if (!role) missingFields.push('Role');
  if (!location) missingFields.push('Location');
  if (!deadline) missingFields.push('Deadline');
  if (!posted) missingFields.push('Posted');

  const reasons = [];
  let fit = 'MUST_APPLY';

  const looksLikeNonJob = /newsletter|unsubscribe|security update|market pay report/i.test(content);
  const hasJobSignal = /job|hiring|role|apm|product manager/i.test(content) || !!url;
  if (looksLikeNonJob || !hasJobSignal) {
    fit = 'SKIP';
    reasons.push('Non-job communication detected');
  }

  const roleFilters = Array.isArray(testCase.filters?.job_titles) ? testCase.filters.job_titles : [];
  if (fit !== 'SKIP' && roleFilters.length && role && !containsAny(role, roleFilters)) {
    fit = 'MAYBE';
    reasons.push('Role mismatch with preferred titles');
  }

  const locationFilters = Array.isArray(testCase.filters?.locations) ? testCase.filters.locations : [];
  if (fit !== 'SKIP' && locationFilters.length && location && !containsAny(location, locationFilters)) {
    fit = 'SKIP';
    reasons.push('Location mismatch');
  }

  const excludeKeywords = Array.isArray(testCase.filters?.exclude_keywords) ? testCase.filters.exclude_keywords : [];
  if (fit !== 'SKIP' && excludeKeywords.length && containsAny(content, excludeKeywords)) {
    fit = 'SKIP';
    reasons.push('Excluded keyword matched');
  }

  if (fit !== 'SKIP' && (!deadline || !posted)) {
    fit = 'MAYBE';
    reasons.push('Missing important timeline fields');
  }

  if (fit !== 'SKIP' && testCase.filters?.posted_within === '7d' && posted) {
    const postedMs = Date.parse(`${posted}T00:00:00Z`);
    if (Number.isFinite(postedMs)) {
      const threshold = Date.now() - 7 * 24 * 3600 * 1000;
      if (postedMs < threshold) {
        fit = 'SKIP';
        reasons.push('Posted date is outside last 7d');
      }
    }
  }

  if (!reasons.length) reasons.push('Scored with baseline rules');

  return {
    company,
    role,
    startDate: null,
    location,
    education,
    experience,
    skills: [],
    experienceKeywords: [],
    deadline,
    posted,
    url,
    sourceEmailId: `benchmark-${testCase.id}`,
    fit_score: fit,
    reasons,
    missing_fields: missingFields,
    dedup_key: `${testCase.id}:${url ?? role ?? 'unknown'}`,
    notion_url: null,
    source_type: 'email',
  };
}

function mdTable(rows) {
  const header = '| Case | Expected | Rules | Hybrid | Hybrid Applied | Notes |';
  const sep = '| --- | --- | --- | --- | --- | --- |';
  const body = rows
    .map((row) => `| ${row.id} | ${row.expected} | ${row.rulesFit} | ${row.hybridFit} | ${row.hybridApplied ? 'Yes' : 'No'} | ${row.note} |`)
    .join('\n');
  return `${header}\n${sep}\n${body}`;
}

async function run() {
  const raw = await fs.readFile(INPUT_PATH, 'utf8');
  const cases = JSON.parse(raw);
  assert(Array.isArray(cases), 'Benchmark cases must be an array');

  const rows = [];
  let rulesCorrect = 0;
  let hybridCorrect = 0;
  const runStartedAt = new Date().toISOString();

  for (const testCase of cases) {
    const ruleJob = buildRuleBaseline(testCase);
    const expected = testCase.expectedFit;
    const hybridStartedAt = Date.now();
    const hybrid = await refineJobsWithLlm({
      jobs: [ruleJob],
      filters: testCase.filters ?? {},
      mode: 'llm_hybrid',
      promptVersion: 'v2',
      enabled: config.enableLlmScoring,
      apiKey: process.env.OPENAI_API_KEY,
      baseUrl: config.openaiBaseUrl,
      model: config.openaiModel,
      timeoutMs: config.openaiTimeoutMs,
      maxJobs: 1,
      confidenceThreshold: 0.8,
    });
    const hybridLatencyMs = Date.now() - hybridStartedAt;
    const hybridJob = hybrid.jobs[0] ?? ruleJob;

    const rulesHit = ruleJob.fit_score === expected;
    const hybridHit = hybridJob.fit_score === expected;
    if (rulesHit) rulesCorrect += 1;
    if (hybridHit) hybridCorrect += 1;

    const noteParts = [`lat=${hybridLatencyMs}ms`];
    if (hybrid.meta.llmFallback) noteParts.push(`fallback:${hybrid.meta.fallbackReason ?? 'unknown'}`);
    if (!config.enableLlmScoring) noteParts.push('ENABLE_LLM_SCORING=false');
    if (!process.env.OPENAI_API_KEY) noteParts.push('OPENAI_API_KEY missing');

    rows.push({
      id: testCase.id,
      expected,
      rulesFit: ruleJob.fit_score,
      hybridFit: hybridJob.fit_score,
      hybridApplied: hybrid.meta.llmApplied > 0,
      note: noteParts.join(', '),
    });
  }

  const total = rows.length;
  const summary = {
    runStartedAt,
    runFinishedAt: new Date().toISOString(),
    totalCases: total,
    rulesCorrect,
    hybridCorrect,
    rulesAccuracy: pct(rulesCorrect, total),
    hybridAccuracy: pct(hybridCorrect, total),
    llmEnabled: config.enableLlmScoring,
    baseUrl: config.openaiBaseUrl ?? '(default)',
    model: config.openaiModel,
  };

  const output = {
    summary,
    rows,
    markdownTable: mdTable(rows),
  };

  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2));

  console.log('HW2 Benchmark Summary');
  console.log(JSON.stringify(summary, null, 2));
  console.log('\nCase Table');
  console.log(output.markdownTable);
  console.log(`\nSaved: ${OUTPUT_PATH}`);
}

run().catch((err) => {
  console.error('benchmark-hw2 failed:', err);
  process.exit(1);
});
