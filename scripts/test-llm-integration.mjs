import assert from 'node:assert/strict';

await import('ts-node/register');
const { refineJobsWithLlm } = await import('../lib/llm/scorer.ts');
const { config } = await import('../lib/config.ts');

const BASE_JOB = {
  company: 'DemoCorp',
  role: 'Associate Product Manager',
  startDate: null,
  location: 'Seattle, WA',
  education: 'Bachelor',
  experience: '0-2 years',
  skills: ['sql', 'python'],
  experienceKeywords: ['roadmap', 'stakeholder'],
  deadline: '2026-02-28',
  posted: '2026-02-10',
  url: 'https://example.com/jobs/apm',
  sourceEmailId: 'demo-1',
  fit_score: 'MUST_APPLY',
  reasons: ['Role matches preferred titles', 'Location matches preference'],
  missing_fields: [],
  dedup_key: 'https://example.com/jobs/apm',
  notion_url: null,
  source_type: 'email',
};

async function run() {
  const rulesMode = await refineJobsWithLlm({
    jobs: [BASE_JOB],
    filters: {},
    mode: 'rules',
    promptVersion: 'v2',
    enabled: config.enableLlmScoring,
    apiKey: process.env.OPENAI_API_KEY,
    model: config.openaiModel,
    timeoutMs: config.openaiTimeoutMs,
    maxJobs: 1,
  });
  assert.equal(rulesMode.meta.scoringMethod, 'rules');
  assert.equal(rulesMode.meta.llmUsed, false);
  assert.equal(rulesMode.jobs[0].fit_score, BASE_JOB.fit_score);

  const hybridNoKey = await refineJobsWithLlm({
    jobs: [BASE_JOB],
    filters: {},
    mode: 'llm_hybrid',
    promptVersion: 'v2',
    enabled: true,
    apiKey: '',
    model: config.openaiModel,
    timeoutMs: config.openaiTimeoutMs,
    maxJobs: 1,
  });
  assert.equal(hybridNoKey.meta.llmUsed, false);
  assert.equal(hybridNoKey.meta.llmFallback, true);
  assert.equal(hybridNoKey.meta.fallbackReason, 'missing_api_key');
  assert.equal(hybridNoKey.jobs[0].fit_score, BASE_JOB.fit_score);

  console.log('test-llm-integration passed');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
