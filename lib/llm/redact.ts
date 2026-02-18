const EMAIL_PATTERN = /\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+?\d[\d().\-\s]{7,}\d)/g;
const LONG_ID_PATTERN = /\b\d{6,}\b/g;
const URL_QUERY_TOKEN_PATTERN = /([?&](?:token|auth|key|code|session|sid)=)([^&#]+)/gi;

const NAME_LABEL_PATTERN = /(name|full name|candidate|applicant)\s*:\s*([^\n]+)/gi;

export interface RedactionResult {
  text: string;
  redacted: boolean;
}

export function redactSensitiveText(input: string): RedactionResult {
  let text = input;
  let redacted = false;

  const apply = (pattern: RegExp, replacement: string) => {
    const next = text.replace(pattern, replacement);
    if (next !== text) redacted = true;
    text = next;
  };

  apply(EMAIL_PATTERN, '[REDACTED_EMAIL]');
  apply(PHONE_PATTERN, '[REDACTED_PHONE]');
  apply(LONG_ID_PATTERN, '[REDACTED_ID]');
  apply(URL_QUERY_TOKEN_PATTERN, '$1[REDACTED_SECRET]');
  apply(NAME_LABEL_PATTERN, '$1: [REDACTED_NAME]');

  return { text, redacted };
}

export function truncateText(input: string, maxChars = 1800): string {
  if (input.length <= maxChars) return input;
  return `${input.slice(0, maxChars)}...`;
}
