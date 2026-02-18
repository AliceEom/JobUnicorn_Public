import assert from 'node:assert/strict';

await import('ts-node/register');
const { redactSensitiveText } = await import('../lib/llm/redact.ts');
const { parseLlmScoreOutput } = await import('../lib/llm/prompt.ts');

function testRedaction() {
  const source = 'Contact me at jane.doe@example.com or +1 (206) 555-1122. https://example.com/apply?token=abc123xyz';
  const result = redactSensitiveText(source);
  assert.equal(result.redacted, true);
  assert(!result.text.includes('jane.doe@example.com'));
  assert(!result.text.includes('555-1122'));
  assert(!result.text.includes('abc123xyz'));
}

function testParserSuccess() {
  const raw = JSON.stringify({
    fit_score: 'MUST_APPLY',
    reasons: ['Role matches', 'Location matches'],
    confidence: 0.92,
    missing_fields: [],
  });
  const parsed = parseLlmScoreOutput(raw);
  assert(parsed);
  assert.equal(parsed.fit_score, 'MUST_APPLY');
  assert.equal(parsed.confidence, 0.92);
}

function testParserFailure() {
  const malformed = '{"fit_score":"MUST_APPLY","confidence":"high"}';
  const parsed = parseLlmScoreOutput(malformed);
  assert.equal(parsed, null);
}

function run() {
  testRedaction();
  testParserSuccess();
  testParserFailure();
  console.log('test-llm-utils passed');
}

run();
