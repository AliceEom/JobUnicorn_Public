import { buildFailure, buildSuccess, type ApiResult } from '@/lib/api-result';

export interface GmailSyncInput {
  accessToken?: string | null;
  senderPatterns?: string[];
  subjectPatterns?: string[];
  hours?: number;
  max?: number;
  forceDemo?: boolean;
}

export interface GmailMessage {
  id: string;
  threadId?: string;
  from?: string;
  subject?: string;
  date?: string;
  snippet?: string;
  body?: string;
  urls: string[];
}

export interface EmailListingCandidate {
  sourceEmailId: string | null;
  listingIndex: number;
  rawBlockText: string;
  url: string | null;
  company: string | null;
  role: string | null;
  location: string | null;
  postedRaw: string | null;
  deadlineRaw: string | null;
  snippet: string | null;
  link_enriched: boolean;
  source_type: 'email' | 'link_enriched';
}

export interface LinkFetchResult {
  url: string;
  status: 'success' | 'failed' | 'timeout' | 'blocked';
  httpStatus?: number;
  errorCode?: string;
  extractedFields?: {
    company?: string | null;
    role?: string | null;
    location?: string | null;
    postedRaw?: string | null;
    deadlineRaw?: string | null;
    description?: string | null;
  };
}

export interface JobRecord {
  company: string | null;
  role: string | null;
  startDate: string | null;
  location: string | null;
  education: string | null;
  experience: string | null;
  skills: string[];
  experienceKeywords: string[];
  deadline: string | null;
  posted: string | null;
  url: string | null;
  sourceEmailId: string | null;
  fit_score: 'MUST_APPLY' | 'MAYBE' | 'SKIP';
  reasons: string[];
  missing_fields: string[];
  dedup_key: string;
  notion_url: string | null;
  source_type?: 'email' | 'link_enriched';
}

interface FilterInput {
  jobs?: unknown[];
  filters?: Record<string, unknown>;
}

interface LinkEnrichmentSummary {
  listings: EmailListingCandidate[];
  failedLinks: { url: string; reason: string }[];
  linksAttempted: number;
  linksSucceeded: number;
  linksFailed: number;
  timedOutCount: number;
}

interface SyncPayload {
  messages: GmailMessage[];
  listings: EmailListingCandidate[];
  scanned: number;
  matchedEmails: number;
  listingsDetected: number;
  scanWindowFrom: string;
  scanWindowTo: string;
  failedLinks: { url: string; reason: string }[];
  linksAttempted: number;
  linksSucceeded: number;
  linksFailed: number;
  timedOutCount: number;
}

const DEMO_MESSAGES: GmailMessage[] = [
  {
    id: 'demo-1',
    threadId: 'demo-thread-1',
    from: 'jobs@linkedin.com',
    subject: 'Associate Product Manager - Acme',
    date: '2026-02-11T09:30:00.000Z',
    snippet: 'Acme is hiring an Associate Product Manager in Seattle. Apply by Feb 28.',
    body: 'Company: Microsoft\nRole: Associate Product Manager\nLocation: Seattle, WA\nExperience: 0-2 years\nEducation: Bachelor\nSkills: SQL, Python, Product Strategy\nDeadline: 2026-02-28\nPosted: 2026-02-10\nJD URL: https://careers.microsoft.com/v2/global/en/home.html',
    urls: ['https://careers.microsoft.com/v2/global/en/home.html'],
  },
  {
    id: 'demo-2',
    threadId: 'demo-thread-2',
    from: 'noreply@indeed.com',
    subject: 'Product Associate - Stripe',
    date: '2026-02-11T11:15:00.000Z',
    snippet: 'Remote Product Specialist role with unclear deadline.',
    body: 'Company: Stripe\nRole: Product Associate\nLocation: Remote\nExperience: 3+ years\nJD URL: https://stripe.com/jobs/search?query=product',
    urls: ['https://stripe.com/jobs/search?query=product'],
  },
];

const SKILL_DICTIONARY = [
  'sql',
  'python',
  'excel',
  'react',
  'typescript',
  'node',
  'product strategy',
  'a/b testing',
  'analytics',
  '파이썬',
  '데이터 분석',
  '제품 전략',
  '프로덕트 전략',
  '리액트',
  '타입스크립트',
  '엑셀',
];
const EXPERIENCE_KEYWORD_DICTIONARY = [
  'roadmap',
  'stakeholder',
  'launch',
  'experimentation',
  'growth',
  'api',
  'dashboard',
  '로드맵',
  '이해관계자',
  '출시',
  '실험',
  '성장',
  '협업',
  '기획',
  '대시보드',
];
const HARD_CAP_LINKS_PER_EMAIL = 50;
const LINK_TIMEOUT_MS = 3000;
const KOREAN_REMOTE_KEYWORDS = ['원격', '재택', '리모트'];
const US_ANYWHERE_TOKENS = new Set(['us(anywhere)', 'usa(anywhere)', 'unitedstates(anywhere)', 'usanywhere', 'usaanywhere']);
const KOREA_ANYWHERE_TOKENS = new Set(['korea(anywhere)', 'southkorea(anywhere)', 'kr(anywhere)', 'koreaanywhere']);
const US_STATE_CODES = new Set([
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DC', 'DE', 'FL', 'GA', 'HI', 'IA', 'ID', 'IL', 'IN', 'KS', 'KY', 'LA',
  'MA', 'MD', 'ME', 'MI', 'MN', 'MO', 'MS', 'MT', 'NC', 'ND', 'NE', 'NH', 'NJ', 'NM', 'NV', 'NY', 'OH', 'OK', 'OR',
  'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VA', 'VT', 'WA', 'WI', 'WV', 'WY',
]);
const US_STATE_NAME_PATTERN =
  /\b(alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|district of columbia)\b/i;
const KOREA_LOCATION_PATTERN =
  /\b(south korea|republic of korea|korea)\b|대한민국|한국|서울|seoul|busan|incheon|daejeon|daegu|gwangju|ulsan|suwon|jeju|판교|성남/i;
const NON_JOB_SIGNAL_PATTERN =
  /(verify your email|email verification|welcome to|receipt of your|application received|status update|market pay report|newsletter|field notes|unsubscribe|manage email settings|security alert|password reset|역량검사|결과 안내|뉴스레터|수신거부|인증|비밀번호|설문)/i;
const JOB_SIGNAL_PATTERN =
  /(job alert|is hiring|open role|position|product manager|associate product manager|apm|pm\b|po\b|consultant|engineer|채용|공고|포지션|인턴|신입|경력)/i;
const ROLE_TITLE_PATTERN =
  /(manager|product|owner|consultant|engineer|developer|designer|analyst|scientist|lead|specialist|associate|intern|officer|coordinator|채용|공고|매니저|개발|디자이너|분석|인턴|컨설턴트|기획|운영)/i;
const TRACKING_URL_PARAM_KEYS = [
  'url',
  'u',
  'q',
  'target',
  'dest',
  'destination',
  'redirect',
  'redirect_url',
  'redir',
  'continue',
  'to',
  'link',
];

function normalizeArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '');
}

function parseKeywordList(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(/[,\n/|·]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function containsAny(text: string, patterns: string[]): boolean {
  if (!patterns.length) return true;
  const normalized = normalizeToken(text);
  return patterns.some((pattern) => normalized.includes(normalizeToken(pattern)));
}

function looksLikeNonJobCommunication(text: string): boolean {
  return NON_JOB_SIGNAL_PATTERN.test(text);
}

function looksLikeJobContent(text: string): boolean {
  return JOB_SIGNAL_PATTERN.test(text);
}

function isRoleLikeJobTitle(role: string | null | undefined): boolean {
  if (!role) return false;
  return ROLE_TITLE_PATTERN.test(role);
}

function extractEmailAddresses(text: string): string[] {
  const matches = text.toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g);
  if (!matches) return [];
  return [...new Set(matches)];
}

function senderMatches(from: string, senderPatterns: string[]): boolean {
  if (!senderPatterns.length) return true;

  const normalizedFrom = normalizeToken(from.toLowerCase());
  const fromEmails = extractEmailAddresses(from);
  const fromDomains = fromEmails.map((email) => email.split('@')[1] ?? '').filter((domain) => domain.length > 0);

  return senderPatterns.some((patternRaw) => {
    const pattern = patternRaw.trim().toLowerCase();
    if (!pattern) return false;

    if (normalizedFrom.includes(normalizeToken(pattern))) return true;

    const patternEmail = pattern.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/)?.[0] ?? null;
    if (patternEmail) {
      const patternDomain = patternEmail.split('@')[1] ?? '';
      if (!patternDomain) return false;
      return fromDomains.some((domain) => domain === patternDomain || domain.endsWith(`.${patternDomain}`));
    }

    // Domain fragment fallback (e.g. "indeed.com" should match jobalert.indeed.com).
    if (pattern.includes('.') && !pattern.includes('@')) {
      return fromDomains.some((domain) => domain === pattern || domain.endsWith(`.${pattern}`));
    }

    return normalizedFrom.includes(normalizeToken(pattern));
  });
}

function parseHeader(payload: unknown, name: string): string | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const headers = (payload as { headers?: { name?: string; value?: string }[] }).headers;
  if (!Array.isArray(headers)) return undefined;
  const header = headers.find((item) => item.name?.toLowerCase() === name.toLowerCase());
  return header?.value;
}

function decodeBase64Url(value?: string): string {
  if (!value) return '';
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  try {
    return Buffer.from(normalized, 'base64').toString('utf8');
  } catch {
    return '';
  }
}

interface MessageBodies {
  plain: string;
  html: string;
}

function extractBodies(payload: unknown): MessageBodies {
  const plainParts: string[] = [];
  const htmlParts: string[] = [];

  const visit = (nodeValue: unknown) => {
    if (!nodeValue || typeof nodeValue !== 'object') return;
    const node = nodeValue as {
      mimeType?: string;
      body?: { data?: string };
      parts?: unknown[];
    };

    const mimeType = (node.mimeType ?? '').toLowerCase();
    const ownBody = decodeBase64Url(node.body?.data);

    if (ownBody.trim()) {
      if (mimeType.includes('text/html')) {
        htmlParts.push(ownBody);
      } else {
        plainParts.push(ownBody);
      }
    }

    if (Array.isArray(node.parts)) {
      for (const part of node.parts) {
        visit(part);
      }
    }
  };

  visit(payload);

  return {
    plain: plainParts.join('\n').trim(),
    html: htmlParts.join('\n').trim(),
  };
}

function decodeQuotedPrintable(input: string): string {
  const normalized = input.replace(/=\r?\n/g, '');
  const latin1 = normalized.replace(/=([A-Fa-f0-9]{2})/g, (_, hex: string) => {
    try {
      return String.fromCharCode(parseInt(hex, 16));
    } catch {
      return '';
    }
  });

  try {
    return Buffer.from(latin1, 'latin1').toString('utf8');
  } catch {
    return latin1;
  }
}

function cleanEmailText(input: string): string {
  return decodeQuotedPrintable(input).replace(/\r/g, '');
}

function extractUrlsFromHtml(html: string): string[] {
  const cleaned = cleanEmailText(html);
  const results: string[] = [];
  const hrefRegex = /href=["'](https?:\/\/[^"']+)["']/gi;
  let match = hrefRegex.exec(cleaned);
  while (match) {
    const url = normalizeUrl(match[1] ?? '');
    if (url) results.push(url);
    match = hrefRegex.exec(cleaned);
  }
  return [...new Set(results)];
}

function extractUrls(text: string): string[] {
  const cleaned = cleanEmailText(text);
  const matches = cleaned.match(/https?:\/\/[^\s)]+/g);
  if (!matches) return [];
  return [...new Set(matches.map(normalizeUrl).filter((item) => item.length > 0))];
}

function canonicalizeJobUrl(url: URL): URL {
  const hostname = url.hostname.toLowerCase();
  const pathname = url.pathname.toLowerCase();

  if (hostname.endsWith('indeed.com')) {
    const jobKey = url.searchParams.get('jk');
    if ((pathname.includes('/rc/clk/dl') || pathname.includes('/pagead/clk/dl')) && jobKey) {
      return new URL(`https://www.indeed.com/viewjob?jk=${encodeURIComponent(jobKey)}`);
    }
  }

  return url;
}

function decodePossibleUrl(value: string | null): string | null {
  if (!value) return null;
  let decoded = value.trim();
  if (!decoded) return null;

  for (let i = 0; i < 2; i += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      break;
    }
  }

  if (!/^https?:\/\//i.test(decoded)) return null;
  return decoded;
}

function unwrapTrackingUrl(url: URL): URL {
  let current = url;

  for (let i = 0; i < 3; i += 1) {
    let candidate: string | null = null;
    const host = current.hostname.toLowerCase();
    const path = current.pathname.toLowerCase();

    if (host.endsWith('google.com') && path === '/url') {
      candidate = current.searchParams.get('q') ?? current.searchParams.get('url');
    }

    if (!candidate) {
      for (const key of TRACKING_URL_PARAM_KEYS) {
        const value = current.searchParams.get(key);
        if (value && /https?:\/\//i.test(value)) {
          candidate = value;
          break;
        }
      }
    }

    const decoded = decodePossibleUrl(candidate);
    if (!decoded) break;

    try {
      const next = new URL(decoded);
      if (next.toString() === current.toString()) break;
      current = next;
    } catch {
      break;
    }
  }

  return current;
}

function normalizeUrl(url: string): string {
  const cleaned = url.replace(/[)>,;]+$/g, '').trim();
  try {
    const unwrapped = unwrapTrackingUrl(new URL(cleaned));
    return canonicalizeJobUrl(unwrapped).toString();
  } catch {
    return cleaned;
  }
}

function isJobCandidateUrl(url: string): boolean {
  const lower = normalizeUrl(url).toLowerCase();

  if (!lower.startsWith('http')) return false;

  const denyPatterns = [
    'unsubscribe',
    'subscriptions.indeed.com',
    'manage email settings',
    'support.indeed.com',
    '/legal',
    '/messages',
    '/notifications',
    '/help',
    '/privacy',
    '/terms',
    '/settings',
    '/notifications',
    '/messages',
    '/legal',
    'community.indeed.com',
    '/career-advice',
    'substack.com',
  ];

  if (denyPatterns.some((pattern) => lower.includes(pattern))) return false;

  if (lower.includes('indeed.com/viewjob')) return true;
  if (lower.includes('indeed.com/rc/clk/dl')) return true;
  if (lower.includes('indeed.com/pagead/clk/dl')) return true;
  if (lower.includes('linkedin.com/jobs/view')) return true;
  if (lower.includes('boards.greenhouse.io')) return true;
  if (lower.includes('greenhouse.io/jobs')) return true;
  if (lower.includes('jobs.lever.co')) return true;
  if (lower.includes('myworkdayjobs.com')) return true;
  if (lower.includes('smartrecruiters.com')) return true;
  if (lower.includes('jobvite.com/job')) return true;
  if (lower.includes('apply.workable.com')) return true;
  if (lower.includes('ashbyhq.com')) return true;

  if (lower.includes('/careers/') || lower.includes('/jobs/') || lower.includes('/job/')) {
    if (lower.includes('/jobs?')) return false;
    if (lower.includes('/blog/') || lower.includes('/news/') || lower.includes('/events/')) return false;
    return true;
  }

  return false;
}

function findBlockStart(lines: string[], urlIndex: number): number {
  for (let i = urlIndex - 1; i >= 0; i -= 1) {
    if (!lines[i]) {
      return i + 1;
    }
  }
  return 0;
}

function isPostedLine(line: string): boolean {
  return /just posted|\d+\s+(minute|hour|day|week|month)s?\s+ago|방금|오늘|\d+\s*(분|시간|일|주|개월)\s*전/i.test(line);
}

function normalizeCandidateText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : null;
}

function isLikelyUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return /^https?:\/\//i.test(trimmed) || /https?:\/\/\S+/i.test(trimmed);
}

function isLikelyDateString(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  if (isPostedLine(trimmed)) return true;
  if (/^\d{4}-\d{2}-\d{2}(?:[ t]\d{2}:\d{2}(?::\d{2})?)?$/i.test(trimmed)) return true;
  if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(trimmed)) return true;
  if (/^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{4}$/i.test(trimmed)) return true;

  return false;
}

function isLikelyMetaLine(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return true;

  if (
    /^(posted|deadline|jd url|source email id|status|reasons|missing fields|dedup key)\s*[:：]/i.test(normalized) ||
    /^(company|role|location|experience|education|skills|start date)\s*[:：]/i.test(normalized) ||
    normalized.startsWith('indeed job alert') ||
    normalized.startsWith('jobs ') ||
    normalized.includes('see matching results') ||
    normalized.includes('new product manager jobs') ||
    normalized.includes('view all jobs') ||
    normalized.includes('verify your email') ||
    normalized.includes('welcome to') ||
    normalized.includes('newsletter') ||
    normalized.includes('market pay report') ||
    normalized.includes('result') ||
    normalized.includes('결과 안내') ||
    normalized.includes('manage email settings') ||
    normalized.includes('unsubscribe')
  ) {
    return true;
  }

  return false;
}

function sanitizeRoleCandidate(value: string | null | undefined): string | null {
  const normalized = normalizeCandidateText(value);
  if (!normalized) return null;

  const cleaned = normalized
    .replace(/^(role|직무|포지션)\s*[:：]\s*/i, '')
    .replace(/https?:\/\/\S+/gi, '')
    .trim();

  if (!cleaned) return null;
  if (isLikelyUrl(cleaned) || isLikelyMetaLine(cleaned) || isLikelyDateString(cleaned)) return null;
  if (!/[A-Za-z가-힣]/.test(cleaned)) return null;

  return cleaned;
}

function sanitizeCompanyCandidate(value: string | null | undefined): string | null {
  const normalized = normalizeCandidateText(value);
  if (!normalized) return null;

  const cleaned = normalized
    .replace(/^(company|회사|기업)\s*[:：]\s*/i, '')
    .replace(/https?:\/\/\S+/gi, '')
    .trim();

  if (!cleaned) return null;
  if (isLikelyUrl(cleaned) || isLikelyMetaLine(cleaned) || isLikelyDateString(cleaned)) return null;
  if (!/[A-Za-z가-힣]/.test(cleaned)) return null;

  return cleaned;
}

function isTitleLine(line: string): boolean {
  return sanitizeRoleCandidate(line) !== null;
}

function parseCompanyLocation(line: string | null): { company: string | null; location: string | null } {
  if (!line) return { company: null, location: null };
  const normalized = line.replace(/\s+/g, ' ').trim();

  const splitByDash = normalized.split(' - ');
  if (splitByDash.length >= 2) {
    return {
      company: splitByDash.slice(0, splitByDash.length - 1).join(' - ').trim() || null,
      location: splitByDash[splitByDash.length - 1]?.trim() || null,
    };
  }

  return { company: normalized || null, location: null };
}

function isLikelyJobListingCandidate(candidate: EmailListingCandidate, subject: string): boolean {
  const url = candidate.url ? normalizeUrl(candidate.url) : null;
  const hasJobUrl = !!url && isJobCandidateUrl(url);
  const role = sanitizeRoleCandidate(candidate.role ?? null);
  const company = sanitizeCompanyCandidate(candidate.company ?? null);
  const text = `${subject}\n${candidate.snippet ?? ''}\n${candidate.rawBlockText.slice(0, 800)}`;
  const hasNonJobSignals = looksLikeNonJobCommunication(text);
  const hasJobSignals = looksLikeJobContent(text);

  if (hasNonJobSignals && !hasJobUrl) return false;
  if (hasJobUrl && (isRoleLikeJobTitle(role) || !!company || hasJobSignals)) return true;
  if (!hasJobUrl && isRoleLikeJobTitle(role) && !!company) return true;

  return false;
}

function parseIndeedDigestListings(message: GmailMessage): EmailListingCandidate[] {
  const body = cleanEmailText(message.body ?? message.snippet ?? '');
  const lines = body.split('\n').map((line) => line.trim());
  const candidates: EmailListingCandidate[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.startsWith('http')) continue;

    const normalizedUrl = normalizeUrl(line);
    if (!isJobCandidateUrl(normalizedUrl)) continue;

    const blockStart = findBlockStart(lines, i);
    const blockLines = lines.slice(blockStart, i + 1).filter((value) => value.length > 0);
    const rawTitleLine = blockLines.find(isTitleLine) ?? message.subject ?? null;
    const titleLine = sanitizeRoleCandidate(rawTitleLine);
    const titleIndex = rawTitleLine ? blockLines.findIndex((value) => value === rawTitleLine) : -1;
    const companyLocationLine = titleIndex >= 0 && titleIndex + 1 < blockLines.length
      ? blockLines[titleIndex + 1]
      : null;

    const { company, location } = parseCompanyLocation(companyLocationLine);
    const sanitizedCompany = sanitizeCompanyCandidate(company);
    const postedRaw = blockLines.find(isPostedLine) ?? null;
    const deadlineRaw = blockLines.find((value) => /apply by|deadline/i.test(value)) ?? null;

    const snippetSource = blockLines
      .slice(Math.max(0, titleIndex + 1))
      .filter((value) => !value.startsWith('http'))
      .join(' ')
      .trim();

    candidates.push({
      sourceEmailId: message.id,
      listingIndex: candidates.length,
      rawBlockText: blockLines.join('\n'),
      url: normalizedUrl,
      company: sanitizedCompany,
      role: titleLine,
      location,
      postedRaw,
      deadlineRaw,
      snippet: snippetSource || message.snippet || null,
      link_enriched: false,
      source_type: 'email',
    });
  }

  const urlsFromBody = extractUrls(body).filter(isJobCandidateUrl);
  const seenUrls = new Set(
    candidates
      .map((candidate) => candidate.url ?? '')
      .filter((url) => url.length > 0),
  );

  for (const url of urlsFromBody) {
    if (seenUrls.has(url)) continue;
    seenUrls.add(url);

    const linkIndex = body.indexOf(url);
    const contextStart = linkIndex >= 0 ? Math.max(0, linkIndex - 500) : 0;
    const contextText = (linkIndex >= 0 ? body.slice(contextStart, linkIndex + url.length) : body).trim();
    const contextLines = contextText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const role = sanitizeRoleCandidate([...contextLines].reverse().find(isTitleLine) ?? message.subject ?? null);
    const companyLocationLine = contextLines.length >= 2 ? contextLines[contextLines.length - 2] : null;
    const { company, location } = parseCompanyLocation(companyLocationLine);
    const sanitizedCompany = sanitizeCompanyCandidate(company);
    const postedRaw = contextLines.find(isPostedLine) ?? null;
    const deadlineRaw = contextLines.find((value) => /apply by|deadline|마감/i.test(value)) ?? null;

    candidates.push({
      sourceEmailId: message.id,
      listingIndex: candidates.length,
      rawBlockText: contextText || body,
      url,
      company: sanitizedCompany,
      role,
      location,
      postedRaw,
      deadlineRaw,
      snippet: contextLines.slice(-3).join(' ') || message.snippet || null,
      link_enriched: false,
      source_type: 'email',
    });
  }

  return candidates;
}

function listingFromMessage(message: GmailMessage, listingIndex = 0): EmailListingCandidate {
  const sourceText = cleanEmailText(message.body ?? message.snippet ?? '');
  const firstUrl = message.urls.find(isJobCandidateUrl) ?? null;

  return {
    sourceEmailId: message.id,
    listingIndex,
    rawBlockText: sourceText,
    url: firstUrl,
    company: null,
    role: sanitizeRoleCandidate(message.subject ?? null),
    location: null,
    postedRaw: null,
    deadlineRaw: null,
    snippet: message.snippet ?? null,
    link_enriched: false,
    source_type: 'email',
  };
}

function demoListings(): EmailListingCandidate[] {
  return DEMO_MESSAGES.map((message, index) => {
    const parsed = parseIndeedDigestListings(message);
    if (parsed.length > 0) {
      return parsed[0];
    }
    return listingFromMessage(message, index);
  });
}

function parseRelativeDate(raw: string): Date | null {
  const normalized = raw.trim().toLowerCase();
  const now = Date.now();

  if (!normalized) return null;
  if (/(just posted|today|방금|오늘)/i.test(normalized)) {
    return new Date(now);
  }

  const english = normalized.match(/(\d+)\s*(minute|hour|day|week|month)s?\s*ago/);
  if (english) {
    const amount = Number(english[1]);
    const unit = english[2];
    if (unit === 'minute') return new Date(now - amount * 60_000);
    if (unit === 'hour') return new Date(now - amount * 3_600_000);
    if (unit === 'day') return new Date(now - amount * 86_400_000);
    if (unit === 'week') return new Date(now - amount * 7 * 86_400_000);
    if (unit === 'month') return new Date(now - amount * 30 * 86_400_000);
  }

  const korean = normalized.match(/(\d+)\s*(분|시간|일|주|개월)\s*전/);
  if (korean) {
    const amount = Number(korean[1]);
    const unit = korean[2];
    if (unit === '분') return new Date(now - amount * 60_000);
    if (unit === '시간') return new Date(now - amount * 3_600_000);
    if (unit === '일') return new Date(now - amount * 86_400_000);
    if (unit === '주') return new Date(now - amount * 7 * 86_400_000);
    if (unit === '개월') return new Date(now - amount * 30 * 86_400_000);
  }

  return null;
}

function toIsoDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const numeric = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(numeric)) return numeric;

  const relative = parseRelativeDate(numeric);
  if (relative) return relative.toISOString().slice(0, 10);

  const parsed = Date.parse(numeric);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toISOString().slice(0, 10);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractByLabel(text: string, label: string): string | null {
  const regex = new RegExp(`${escapeRegex(label)}\\s*[:：]\\s*(.+)`, 'i');
  const matched = text.match(regex);
  return matched?.[1]?.trim() ?? null;
}

function extractByLabels(text: string, labels: string[]): string | null {
  for (const label of labels) {
    const found = extractByLabel(text, label);
    if (found) return found;
  }
  return null;
}

function detectSkills(text: string): string[] {
  const normalized = text.toLowerCase();
  return SKILL_DICTIONARY.filter((skill) => normalized.includes(skill));
}

function detectExperienceKeywords(text: string): string[] {
  const normalized = text.toLowerCase();
  return EXPERIENCE_KEYWORD_DICTIONARY.filter((keyword) => normalized.includes(keyword));
}

function pickCompany(subject: string, body: string): string | null {
  const fromLabel = extractByLabels(body, ['Company', '회사', '기업']);
  if (fromLabel) return fromLabel;
  const byDash = subject.split('-').map((token) => token.trim());
  if (byDash.length >= 2) return byDash[1] || null;
  return null;
}

function pickRole(subject: string, body: string): string | null {
  const fromLabel = extractByLabels(body, ['Role', '직무', '포지션']);
  if (fromLabel) return fromLabel;
  const byDash = subject.split('-').map((token) => token.trim());
  return byDash[0] || subject || null;
}

function experienceNumber(raw: string | null): number | null {
  if (!raw) return null;
  const match = raw.match(/(\d+)\s*\+?\s*(year|yr)/i);
  if (!match) return null;
  return Number(match[1]);
}

function dedupKey(url: string | null, company: string | null, role: string | null, sourceEmailId: string | null): string {
  if (url) return url;
  return `${(company ?? '').toLowerCase()}::${(role ?? '').toLowerCase()}::${sourceEmailId ?? 'unknown'}`;
}

function isUsAnywhereLocation(rawLocation: string): boolean {
  if (/\b(united states|usa|u\.s\.a\.?|u\.s\.)\b/i.test(rawLocation)) return true;
  if (US_STATE_NAME_PATTERN.test(rawLocation)) return true;

  const stateCodeMatch = rawLocation.toUpperCase().match(/,\s*([A-Z]{2})(?:\b|$)/);
  if (stateCodeMatch?.[1] && US_STATE_CODES.has(stateCodeMatch[1])) {
    return true;
  }

  return false;
}

function isKoreaAnywhereLocation(rawLocation: string): boolean {
  if (KOREA_LOCATION_PATTERN.test(rawLocation)) return true;
  if (/,?\s*KR\b/i.test(rawLocation)) return true;
  if (/,?\s*KOR\b/i.test(rawLocation)) return true;
  return false;
}

function matchesLocationPreference(location: string, preferred: string): boolean {
  const normalizedLocation = normalizeToken(location);
  const normalizedPreferred = normalizeToken(preferred);

  if (!normalizedPreferred || normalizedPreferred === 'any') return true;
  if (US_ANYWHERE_TOKENS.has(normalizedPreferred)) {
    return isUsAnywhereLocation(location);
  }
  if (KOREA_ANYWHERE_TOKENS.has(normalizedPreferred)) {
    return isKoreaAnywhereLocation(location);
  }
  if (normalizedPreferred.includes('remote')) {
    return normalizedLocation.includes('remote') || KOREAN_REMOTE_KEYWORDS.some((keyword) => normalizedLocation.includes(normalizeToken(keyword)));
  }

  return normalizedLocation.includes(normalizedPreferred);
}

function ensureReasons(reasons: string[], fallback: string): string[] {
  if (!reasons.length) return [fallback];
  return reasons.slice(0, 5);
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function stripHtmlTags(value: string): string {
  return decodeHtmlEntities(value.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function findJobPosting(value: unknown): Record<string, unknown> | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findJobPosting(item);
      if (found) return found;
    }
    return null;
  }

  const record = asRecord(value);
  if (!record) return null;

  const rawType = record['@type'];
  if (typeof rawType === 'string' && rawType.toLowerCase().includes('jobposting')) {
    return record;
  }

  if (Array.isArray(rawType) && rawType.some((item) => typeof item === 'string' && item.toLowerCase().includes('jobposting'))) {
    return record;
  }

  for (const child of Object.values(record)) {
    const found = findJobPosting(child);
    if (found) return found;
  }

  return null;
}

function extractLocationFromJobPosting(jobPosting: Record<string, unknown>): string | null {
  const jobLocation = jobPosting.jobLocation;

  const readLocation = (value: unknown): string | null => {
    const locationRecord = asRecord(value);
    if (!locationRecord) return null;

    const address = asRecord(locationRecord.address);
    if (!address) return null;

    const city = typeof address.addressLocality === 'string' ? address.addressLocality : '';
    const region = typeof address.addressRegion === 'string' ? address.addressRegion : '';
    const country = typeof address.addressCountry === 'string' ? address.addressCountry : '';

    const pieces = [city, region, country].filter((item) => item.length > 0);
    return pieces.length ? pieces.join(', ') : null;
  };

  if (Array.isArray(jobLocation)) {
    for (const item of jobLocation) {
      const location = readLocation(item);
      if (location) return location;
    }
    return null;
  }

  return readLocation(jobLocation);
}

function extractJobPostingFromHtml(html: string): LinkFetchResult['extractedFields'] | null {
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const scripts: string[] = [];
  let match = scriptRegex.exec(html);
  while (match) {
    scripts.push(match[1] ?? '');
    match = scriptRegex.exec(html);
  }

  for (const script of scripts) {
    try {
      const parsed = JSON.parse(script.trim()) as unknown;
      const jobPosting = findJobPosting(parsed);
      if (!jobPosting) continue;

      const title = typeof jobPosting.title === 'string' ? stripHtmlTags(jobPosting.title) : null;

      const organization = asRecord(jobPosting.hiringOrganization);
      const company = organization && typeof organization.name === 'string'
        ? stripHtmlTags(organization.name)
        : null;

      const description = typeof jobPosting.description === 'string'
        ? stripHtmlTags(jobPosting.description)
        : null;

      const postedRaw = typeof jobPosting.datePosted === 'string' ? jobPosting.datePosted : null;
      const deadlineRaw = typeof jobPosting.validThrough === 'string' ? jobPosting.validThrough : null;
      const location = extractLocationFromJobPosting(jobPosting);

      return {
        role: title,
        company,
        location,
        postedRaw,
        deadlineRaw,
        description,
      };
    } catch {
      continue;
    }
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch?.[1]) {
    return {
      role: stripHtmlTags(titleMatch[1]),
      description: null,
      company: null,
      location: null,
      postedRaw: null,
      deadlineRaw: null,
    };
  }

  return null;
}

async function fetchHtmlWithTimeout(url: string, timeoutMs: number): Promise<{ kind: 'ok'; html: string; status: number } | { kind: 'timeout' } | { kind: 'http_error'; status: number } | { kind: 'error'; reason: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; JobUnicornMVP/1.0)',
      },
    });

    if (!response.ok) {
      return { kind: 'http_error', status: response.status };
    }

    const html = await response.text();
    return { kind: 'ok', html, status: response.status };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { kind: 'timeout' };
    }
    return {
      kind: 'error',
      reason: error instanceof Error ? error.message : 'link_fetch_failed',
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function enrichListingsFromLinks(candidates: EmailListingCandidate[]): Promise<LinkEnrichmentSummary> {
  const listings = [...candidates];
  const failedLinks: { url: string; reason: string }[] = [];
  const processedCountByEmail = new Map<string, number>();

  let linksAttempted = 0;
  let linksSucceeded = 0;
  let linksFailed = 0;
  let timedOutCount = 0;

  for (let index = 0; index < listings.length; index += 1) {
    const listing = listings[index];
    if (!listing.url) continue;

    const emailKey = listing.sourceEmailId ?? 'unknown';
    const currentCount = processedCountByEmail.get(emailKey) ?? 0;
    if (currentCount >= HARD_CAP_LINKS_PER_EMAIL) {
      linksFailed += 1;
      failedLinks.push({ url: listing.url, reason: 'safety_cap_exceeded' });
      continue;
    }
    processedCountByEmail.set(emailKey, currentCount + 1);

    if (!isJobCandidateUrl(listing.url)) {
      linksFailed += 1;
      failedLinks.push({ url: listing.url, reason: 'excluded_non_job_link' });
      continue;
    }

    linksAttempted += 1;
    const fetched = await fetchHtmlWithTimeout(listing.url, LINK_TIMEOUT_MS);

    if (fetched.kind === 'timeout') {
      timedOutCount += 1;
      linksFailed += 1;
      failedLinks.push({ url: listing.url, reason: 'timeout_3s' });
      continue;
    }

    if (fetched.kind === 'http_error') {
      linksFailed += 1;
      const blocked = fetched.status === 401 || fetched.status === 403 || fetched.status === 429;
      failedLinks.push({
        url: listing.url,
        reason: blocked ? `blocked_http_${fetched.status}` : `http_${fetched.status}`,
      });
      continue;
    }

    if (fetched.kind === 'error') {
      linksFailed += 1;
      failedLinks.push({ url: listing.url, reason: fetched.reason });
      continue;
    }

    const extracted = extractJobPostingFromHtml(fetched.html);
    if (!extracted) {
      linksFailed += 1;
      failedLinks.push({ url: listing.url, reason: 'no_extractable_fields' });
      continue;
    }

    linksSucceeded += 1;
    const mergedRole = sanitizeRoleCandidate(extracted.role ?? null) ?? sanitizeRoleCandidate(listing.role ?? null);
    const mergedCompany = sanitizeCompanyCandidate(extracted.company ?? null) ?? sanitizeCompanyCandidate(listing.company ?? null);

    listings[index] = {
      ...listing,
      role: mergedRole,
      company: mergedCompany,
      location: extracted.location ?? listing.location,
      postedRaw: extracted.postedRaw ?? listing.postedRaw,
      deadlineRaw: extracted.deadlineRaw ?? listing.deadlineRaw,
      rawBlockText: [listing.rawBlockText, extracted.description ?? ''].filter((item) => item.length > 0).join('\n'),
      snippet: extracted.description ?? listing.snippet,
      link_enriched: true,
      source_type: 'link_enriched',
    };
  }

  return {
    listings,
    failedLinks,
    linksAttempted,
    linksSucceeded,
    linksFailed,
    timedOutCount,
  };
}

function buildDemoPayload(hours = 168): SyncPayload {
  const scanWindowTo = new Date().toISOString();
  const scanWindowFrom = new Date(Date.now() - Math.max(1, Math.min(168, hours)) * 3600 * 1000).toISOString();
  const listings = demoListings();
  return {
    messages: DEMO_MESSAGES,
    listings,
    scanned: DEMO_MESSAGES.length,
    matchedEmails: DEMO_MESSAGES.length,
    listingsDetected: listings.length,
    scanWindowFrom,
    scanWindowTo,
    failedLinks: [],
    linksAttempted: 0,
    linksSucceeded: 0,
    linksFailed: 0,
    timedOutCount: 0,
  };
}

export async function syncGmailInbox(input: GmailSyncInput): Promise<ApiResult<SyncPayload>> {
  const max = Math.max(1, Math.min(500, input.max ?? 200));
  const hours = Math.max(1, Math.min(168, input.hours ?? 168));
  const senderPatterns = normalizeArray(input.senderPatterns);
  const subjectPatterns = normalizeArray(input.subjectPatterns);
  const scanWindowTo = new Date().toISOString();
  const scanWindowFrom = new Date(Date.now() - hours * 3600 * 1000).toISOString();

  if (input.forceDemo || !input.accessToken) {
    const demo = buildDemoPayload(hours);
    return buildFailure(
      { code: 'gmail_unavailable', message: 'No Gmail token available. Using demo inbox.' },
      'demo',
      'demo',
      demo,
    );
  }

  const afterEpoch = Math.floor(Date.now() / 1000) - hours * 3600;

  try {
    const metas: { id: string; threadId?: string }[] = [];
    let nextPageToken: string | undefined;

    while (metas.length < max) {
      const pageSize = Math.min(500, max - metas.length);
      const query = new URLSearchParams({
        maxResults: String(pageSize),
        q: `after:${afterEpoch}`,
      });
      if (nextPageToken) query.set('pageToken', nextPageToken);

      const listResponse = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${query.toString()}`, {
        headers: { Authorization: `Bearer ${input.accessToken}` },
      });

      if (!listResponse.ok) {
        const detail = await listResponse.text();
        return buildFailure(
          { code: 'gmail_list_failed', message: detail || 'Failed to list Gmail messages' },
          'demo',
          'failed',
          buildDemoPayload(hours),
        );
      }

      const listJson = (await listResponse.json()) as {
        messages?: { id: string; threadId?: string }[];
        nextPageToken?: string;
      };
      const pageMessages = listJson.messages ?? [];
      metas.push(...pageMessages);
      nextPageToken = listJson.nextPageToken;

      if (!nextPageToken || pageMessages.length === 0) break;
    }
    const results: GmailMessage[] = [];
    const listingCandidates: EmailListingCandidate[] = [];

    for (const meta of metas) {
      const messageUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages/${meta.id}?format=full`;
      const messageResponse = await fetch(messageUrl, {
        headers: { Authorization: `Bearer ${input.accessToken}` },
      });
      if (!messageResponse.ok) continue;

      const messageJson = (await messageResponse.json()) as {
        id: string;
        threadId?: string;
        snippet?: string;
        payload?: unknown;
      };

      const payload = messageJson.payload;
      const subject = parseHeader(payload, 'Subject') ?? '';
      const from = parseHeader(payload, 'From') ?? '';
      const date = parseHeader(payload, 'Date') ?? '';
      const decodedBodies = extractBodies(payload);
      const plainBody = cleanEmailText(decodedBodies.plain);
      const htmlBody = cleanEmailText(decodedBodies.html);
      const body = plainBody || stripHtmlTags(htmlBody) || messageJson.snippet || '';
      const urls = [
        ...extractUrls(plainBody),
        ...extractUrls(body),
        ...extractUrls(htmlBody),
        ...extractUrlsFromHtml(htmlBody),
      ];

      const senderMatch = senderMatches(from, senderPatterns);
      const subjectMatch = containsAny(subject, subjectPatterns);
      const hasJobCandidateUrl = urls.some((url) => isJobCandidateUrl(normalizeUrl(url)));
      const previewText = `${subject}\n${messageJson.snippet ?? ''}\n${body.slice(0, 1200)}`;
      const looksLikeJobAlert = looksLikeJobContent(previewText);
      const hasNonJobSignals = looksLikeNonJobCommunication(previewText);

      const hasSenderRules = senderPatterns.length > 0;
      const hasSubjectRules = subjectPatterns.length > 0;
      const shouldIncludeBySender = senderMatch && (hasJobCandidateUrl || looksLikeJobAlert || subjectMatch);
      const shouldIncludeBySubject = subjectMatch && (hasJobCandidateUrl || looksLikeJobAlert);
      const shouldIncludeByStrongSignal = hasJobCandidateUrl && looksLikeJobAlert;
      const shouldIncludeWithoutRules = !hasSenderRules && !hasSubjectRules && (hasJobCandidateUrl || looksLikeJobAlert);
      const shouldInclude = shouldIncludeBySender || shouldIncludeBySubject || shouldIncludeByStrongSignal || shouldIncludeWithoutRules;

      if (!shouldInclude || (hasNonJobSignals && !hasJobCandidateUrl)) {
        continue;
      }

      const message: GmailMessage = {
        id: messageJson.id,
        threadId: messageJson.threadId,
        from,
        subject,
        date,
        snippet: messageJson.snippet,
        body,
        urls: [...new Set(urls.map(normalizeUrl).filter((item) => item.length > 0))],
      };

      const parsedListings = parseIndeedDigestListings(message);
      const validListings = parsedListings.filter((candidate) => isLikelyJobListingCandidate(candidate, subject));
      let addedListing = false;
      if (validListings.length > 0) {
        listingCandidates.push(...validListings);
        addedListing = true;
      } else {
        const fallbackListing = listingFromMessage(message, 0);
        if (isLikelyJobListingCandidate(fallbackListing, subject)) {
          listingCandidates.push(fallbackListing);
          addedListing = true;
        }
      }

      if (addedListing) {
        results.push(message);
      }
    }

    if (!results.length || !listingCandidates.length) {
      return buildSuccess(
        {
          messages: [],
          listings: [],
          scanned: metas.length,
          matchedEmails: 0,
          listingsDetected: 0,
          scanWindowFrom,
          scanWindowTo,
          failedLinks: [],
          linksAttempted: 0,
          linksSucceeded: 0,
          linksFailed: 0,
          timedOutCount: 0,
        },
        'real',
        'connected',
      );
    }

    const enrichment = await enrichListingsFromLinks(listingCandidates);

    const payload: SyncPayload = {
      messages: results,
      listings: enrichment.listings,
      scanned: metas.length,
      matchedEmails: results.length,
      listingsDetected: enrichment.listings.length,
      scanWindowFrom,
      scanWindowTo,
      failedLinks: enrichment.failedLinks,
      linksAttempted: enrichment.linksAttempted,
      linksSucceeded: enrichment.linksSucceeded,
      linksFailed: enrichment.linksFailed,
      timedOutCount: enrichment.timedOutCount,
    };

    return buildSuccess(payload, 'real', 'connected');
  } catch (error) {
    return buildFailure(
      {
        code: 'gmail_runtime_error',
        message: error instanceof Error ? error.message : 'Gmail sync failed',
      },
      'demo',
      'failed',
      buildDemoPayload(hours),
    );
  }
}

export function filterJobs(input: FilterInput): ApiResult<{ jobs: JobRecord[] }> {
  const rawJobs = Array.isArray(input.jobs) ? input.jobs : [];
  const filters = input.filters ?? {};

  const companyKeywords = normalizeArray(filters.company_keywords ?? filters.companyKeywords);
  const roleKeywords = normalizeArray(filters.job_titles ?? filters.roleKeywords);
  const locations = normalizeArray(filters.locations);
  const skillsFilter = normalizeArray(filters.skills);
  const experienceKeywordFilter = normalizeArray(filters.experience_keywords ?? filters.experienceKeywords);
  const jdUrlKeywords = normalizeArray(filters.jd_url_keywords ?? filters.jdUrlKeywords);
  const educationLevels = normalizeArray(filters.education_level ?? filters.educationLevels);
  const experienceLevels = normalizeArray(filters.experience_level ?? filters.experienceLevels);
  const excludeKeywords = normalizeArray(filters.exclude_keywords ?? filters.excludeKeywords);
  const deadlineFrom = typeof filters.deadline_from === 'string' ? filters.deadline_from : typeof filters.deadlineFrom === 'string' ? filters.deadlineFrom : '';
  const deadlineTo = typeof filters.deadline_to === 'string' ? filters.deadline_to : typeof filters.deadlineTo === 'string' ? filters.deadlineTo : '';
  const postedFrom = typeof filters.posted_from === 'string' ? filters.posted_from : typeof filters.postedFrom === 'string' ? filters.postedFrom : '';
  const postedTo = typeof filters.posted_to === 'string' ? filters.posted_to : typeof filters.postedTo === 'string' ? filters.postedTo : '';
  const startDateFilter = typeof filters.start_date === 'string' ? filters.start_date : typeof filters.startDate === 'string' ? filters.startDate : '';
  const postedWithinRaw = typeof filters.posted_within === 'string'
    ? filters.posted_within
    : typeof filters.postedWithin === 'string'
      ? filters.postedWithin
      : 'any';
  const postedWithinHours = postedWithinRaw === '24h'
    ? 24
    : postedWithinRaw === '72h'
      ? 72
      : postedWithinRaw === '7d'
        ? 24 * 7
        : postedWithinRaw === '14d'
          ? 24 * 14
          : null;

  const jobs = rawJobs.map((raw): JobRecord => {
    const objectRaw = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

    const sourceText = typeof objectRaw.rawBlockText === 'string'
      ? objectRaw.rawBlockText
      : typeof objectRaw.body === 'string'
        ? objectRaw.body
        : '';

    const subject = typeof objectRaw.subject === 'string' ? objectRaw.subject : '';

    const roleCandidate = typeof objectRaw.role === 'string' && objectRaw.role.trim().length > 0
      ? objectRaw.role.trim()
      : pickRole(subject, sourceText);
    const role = sanitizeRoleCandidate(roleCandidate);

    const companyCandidate = typeof objectRaw.company === 'string' && objectRaw.company.trim().length > 0
      ? objectRaw.company.trim()
      : pickCompany(subject, sourceText);
    const company = sanitizeCompanyCandidate(companyCandidate);

    const location = typeof objectRaw.location === 'string' && objectRaw.location.trim().length > 0
      ? objectRaw.location.trim()
      : extractByLabels(sourceText, ['Location', '근무지', '근무 위치', '지역', '위치']);

    const education = typeof objectRaw.education === 'string' && objectRaw.education.trim().length > 0
      ? objectRaw.education.trim()
      : extractByLabels(sourceText, ['Education', '학력', '학위']);

    const experience = typeof objectRaw.experience === 'string' && objectRaw.experience.trim().length > 0
      ? objectRaw.experience.trim()
      : extractByLabels(sourceText, ['Experience', '경력', '경험']);

    const deadline = toIsoDate(
      (typeof objectRaw.deadlineRaw === 'string' ? objectRaw.deadlineRaw : null) ??
      (typeof objectRaw.deadline === 'string' ? objectRaw.deadline : null) ??
      extractByLabels(sourceText, ['Deadline', '지원 마감일', '마감일']),
    );

    const posted = toIsoDate(
      (typeof objectRaw.postedRaw === 'string' ? objectRaw.postedRaw : null) ??
      (typeof objectRaw.posted === 'string' ? objectRaw.posted : null) ??
      extractByLabels(sourceText, ['Posted', '공고 업로드일', '게시일', '등록일']),
    );

    const startDate = toIsoDate(
      (typeof objectRaw.startDate === 'string' ? objectRaw.startDate : null) ??
      extractByLabels(sourceText, ['Start Date', '근무 시작일', '시작일']),
    );

    const rawUrl = typeof objectRaw.url === 'string' && objectRaw.url.trim().length > 0
      ? objectRaw.url.trim()
      : extractByLabels(sourceText, ['JD URL', '공고 링크', '채용 링크', '링크']);

    const firstCandidateUrl = Array.isArray(objectRaw.urls)
      ? objectRaw.urls.find((item): item is string => typeof item === 'string' && isJobCandidateUrl(normalizeUrl(item)))
      : null;

    const normalizedRawUrl = rawUrl ? normalizeUrl(rawUrl) : null;
    const normalizedSafeRawUrl = normalizedRawUrl && isJobCandidateUrl(normalizedRawUrl) ? normalizedRawUrl : null;
    const normalizedCandidateUrl = firstCandidateUrl ? normalizeUrl(firstCandidateUrl) : null;
    const url = normalizedSafeRawUrl || normalizedCandidateUrl;

    const sourceEmailId = typeof objectRaw.sourceEmailId === 'string'
      ? objectRaw.sourceEmailId
      : typeof objectRaw.id === 'string'
        ? objectRaw.id
        : null;

    const combinedText = `${subject}\n${sourceText}`;
    const rawSkills = normalizeArray(objectRaw.skills);
    const rawSkillsFromLabel = parseKeywordList(extractByLabels(sourceText, ['Skills', '요구 스킬', '필수 스킬', '스킬']));
    const rawExperienceKeywords = normalizeArray(objectRaw.experienceKeywords);
    const rawExperienceKeywordsFromLabel = parseKeywordList(
      extractByLabels(sourceText, ['Experience Keywords', '요구 경험 키워드', '경험 키워드']),
    );

    const skills = rawSkills.length
      ? rawSkills
      : rawSkillsFromLabel.length
        ? rawSkillsFromLabel
        : detectSkills(combinedText);
    const experienceKeywords = rawExperienceKeywords.length
      ? rawExperienceKeywords
      : rawExperienceKeywordsFromLabel.length
        ? rawExperienceKeywordsFromLabel
        : detectExperienceKeywords(combinedText);

    const source_type: JobRecord['source_type'] = objectRaw.link_enriched === true || objectRaw.source_type === 'link_enriched'
      ? 'link_enriched'
      : 'email';

    const reasons: string[] = [];
    const missingFields: string[] = [];

    if (!role) missingFields.push('Role');
    if (!location) missingFields.push('Location');
    if (!experience) missingFields.push('Experience');
    if (!education) missingFields.push('Education');
    if (!deadline) missingFields.push('Deadline');
    if (!posted) missingFields.push('Posted');

    const normalizedForExclude = combinedText.toLowerCase();
    const nonJobCommunication = looksLikeNonJobCommunication(combinedText);
    const hasJobUrl = !!url && isJobCandidateUrl(url);
    const hasRoleSignal = isRoleLikeJobTitle(role);
    const hasCompanySignal = !!company;

    if (nonJobCommunication && !hasJobUrl) {
      reasons.push('Non-job communication detected');
      return {
        company,
        role,
        startDate,
        location,
        education,
        experience,
        skills,
        experienceKeywords,
        deadline,
        posted,
        url,
        sourceEmailId,
        fit_score: 'SKIP',
        reasons: ensureReasons(reasons, 'Skipped: likely non-job email'),
        missing_fields: missingFields,
        dedup_key: dedupKey(url, company, role, sourceEmailId),
        notion_url: null,
        source_type,
      };
    }

    if (!hasJobUrl && !hasRoleSignal && !hasCompanySignal) {
      reasons.push('Insufficient job signals');
      return {
        company,
        role,
        startDate,
        location,
        education,
        experience,
        skills,
        experienceKeywords,
        deadline,
        posted,
        url,
        sourceEmailId,
        fit_score: 'SKIP',
        reasons: ensureReasons(reasons, 'Skipped: not enough job metadata'),
        missing_fields: missingFields,
        dedup_key: dedupKey(url, company, role, sourceEmailId),
        notion_url: null,
        source_type,
      };
    }

    if (excludeKeywords.length && excludeKeywords.some((keyword) => normalizedForExclude.includes(keyword.toLowerCase()))) {
      reasons.push('Excluded keyword matched');
      return {
        company,
        role,
        startDate,
        location,
        education,
        experience,
        skills,
        experienceKeywords,
        deadline,
        posted,
        url,
        sourceEmailId,
        fit_score: 'SKIP',
        reasons: ensureReasons(reasons, 'Excluded by rule'),
        missing_fields: missingFields,
        dedup_key: dedupKey(url, company, role, sourceEmailId),
        notion_url: null,
        source_type,
      };
    }

    let hardMismatch = false;
    let softMismatch = false;

    const roleText = role ?? '';
    const locationText = location ?? '';
    const educationText = education ?? '';
    const companyText = company ?? '';
    const urlText = url ?? '';

    if (companyKeywords.length && companyText) {
      const companyMatched = companyKeywords.some((keyword) => containsAny(companyText, [keyword]));
      if (!companyMatched) {
        softMismatch = true;
        reasons.push('Company mismatch with preferred keywords');
      } else {
        reasons.push('Company matches preferred keywords');
      }
    }

    if (roleKeywords.length) {
      const roleMatched = roleText
        ? roleKeywords.some((keyword) => containsAny(roleText, [keyword]))
        : false;
      const contextMatched = roleKeywords.some((keyword) => containsAny(combinedText, [keyword]));

      if (!roleMatched && !contextMatched) {
        hardMismatch = true;
        reasons.push('Role mismatch with preferred titles');
      } else if (roleMatched) {
        reasons.push('Role matches preferred titles');
      } else {
        reasons.push('Role inferred from email text matches preferred titles');
      }
    }

    if (locations.length && !locations.some((entry) => normalizeToken(entry) === 'any') && locationText) {
      const locationMatched = locations.some((entry) => matchesLocationPreference(locationText, entry));
      if (!locationMatched) {
        hardMismatch = true;
        reasons.push('Location mismatch');
      } else {
        reasons.push('Location matches preference');
      }
    }

    if (educationLevels.length && !educationLevels.map((item) => normalizeToken(item)).includes('any') && educationText) {
      const educationMatched = educationLevels.some((entry) => containsAny(educationText, [entry]));
      if (!educationMatched) {
        softMismatch = true;
        reasons.push('Education mismatch');
      } else {
        reasons.push('Education matches preference');
      }
    }

    if (experienceLevels.length && !experienceLevels.map((item) => normalizeToken(item)).includes('anylevel') && experience) {
      const preferred = experienceLevels[0]?.toLowerCase() ?? '';
      const years = experienceNumber(experience);
      if (preferred.includes('entry') && years !== null && years > 3) {
        hardMismatch = true;
        reasons.push('Experience exceeds target range');
      } else if (preferred.includes('mid') && years !== null && years > 5) {
        softMismatch = true;
        reasons.push('Experience appears senior-heavy');
      } else {
        reasons.push('Experience within target range');
      }
    }

    if (skillsFilter.length) {
      const normalizedSkills = skills.map((item) => normalizeToken(item));
      const skillMatched = skillsFilter.some((keyword) => normalizedSkills.some((item) => item.includes(normalizeToken(keyword))));
      if (!skillMatched) {
        softMismatch = true;
        reasons.push('Skills mismatch');
      } else {
        reasons.push('Skills match preference');
      }
    }

    if (experienceKeywordFilter.length) {
      const normalizedKeywords = experienceKeywords.map((item) => normalizeToken(item));
      const keywordMatched = experienceKeywordFilter.some((keyword) =>
        normalizedKeywords.some((item) => item.includes(normalizeToken(keyword))),
      );
      if (!keywordMatched) {
        softMismatch = true;
        reasons.push('Experience keywords mismatch');
      } else {
        reasons.push('Experience keywords match preference');
      }
    }

    if (jdUrlKeywords.length && urlText) {
      const urlMatched = jdUrlKeywords.some((keyword) => containsAny(urlText, [keyword]));
      if (!urlMatched) {
        softMismatch = true;
        reasons.push('JD URL keyword mismatch');
      } else {
        reasons.push('JD URL keyword matches preference');
      }
    }

    if (startDateFilter) {
      if (!startDate) {
        softMismatch = true;
        reasons.push('Start date missing while filter is set');
      } else if (startDate < startDateFilter) {
        softMismatch = true;
        reasons.push('Start date earlier than preferred');
      } else {
        reasons.push('Start date matches preference');
      }
    }

    if (deadlineFrom && deadline && deadline < deadlineFrom) {
      hardMismatch = true;
      reasons.push('Deadline is earlier than preferred range');
    }
    if (deadlineTo && deadline && deadline > deadlineTo) {
      hardMismatch = true;
      reasons.push('Deadline is later than preferred range');
    }
    if ((deadlineFrom || deadlineTo) && !deadline) {
      softMismatch = true;
      reasons.push('Deadline missing while range is set');
    }

    if (postedFrom && posted && posted < postedFrom) {
      hardMismatch = true;
      reasons.push('Posted date is older than selected range');
    }
    if (postedTo && posted && posted > postedTo) {
      hardMismatch = true;
      reasons.push('Posted date is newer than selected range');
    }

    if (postedWithinHours !== null) {
      if (!posted) {
        softMismatch = true;
        reasons.push('Posted date missing while recency filter is set');
      } else {
        const postedAtMs = Date.parse(`${posted}T00:00:00Z`);
        const thresholdMs = Date.now() - postedWithinHours * 3_600_000;
        if (Number.isFinite(postedAtMs) && postedAtMs < thresholdMs) {
          hardMismatch = true;
          reasons.push(`Posted date is outside last ${postedWithinRaw}`);
        } else {
          reasons.push(`Posted within last ${postedWithinRaw}`);
        }
      }
    }

    if (!deadline || !posted) {
      softMismatch = true;
      reasons.push('Missing important timeline fields');
    }

    if (source_type === 'link_enriched') {
      reasons.push('Link enrichment succeeded');
    }

    const fit_score: JobRecord['fit_score'] = hardMismatch ? 'SKIP' : softMismatch ? 'MAYBE' : 'MUST_APPLY';

    return {
      company,
      role,
      startDate,
      location,
      education,
      experience,
      skills,
      experienceKeywords,
      deadline,
      posted,
      url,
      sourceEmailId,
      fit_score,
      reasons: ensureReasons(reasons, 'Scored with baseline matching rules'),
      missing_fields: missingFields,
      dedup_key: dedupKey(url, company, role, sourceEmailId),
      notion_url: null,
      source_type,
    };
  });

  return buildSuccess({ jobs }, 'real', 'connected');
}

function notionHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'Notion-Version': '2022-06-28',
    'Content-Type': 'application/json',
  };
}

export async function connectNotion(token: string, databaseId?: string): Promise<ApiResult<{ connected: boolean }>> {
  if (!token) {
    return buildFailure(
      { code: 'missing_token', message: 'Notion token is required' },
      'demo',
      'failed',
      { instruction: 'Enter a valid Notion integration token' },
    );
  }

  try {
    const meResponse = await fetch('https://api.notion.com/v1/users/me', {
      headers: notionHeaders(token),
    });

    if (!meResponse.ok) {
      const detail = await meResponse.text();
      return buildFailure(
        { code: 'notion_auth_failed', message: detail || 'Invalid Notion token' },
        'demo',
        'failed',
        { instruction: 'Check token and integration permissions' },
      );
    }

    if (databaseId) {
      const dbResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
        headers: notionHeaders(token),
      });

      if (!dbResponse.ok) {
        const detail = await dbResponse.text();
        return buildFailure(
          { code: 'notion_db_inaccessible', message: detail || 'Cannot access database' },
          'demo',
          'failed',
          { instruction: 'Share the database with your Notion integration' },
        );
      }
    }

    return buildSuccess({ connected: true }, 'real', 'connected');
  } catch (error) {
    return buildFailure(
      {
        code: 'notion_connect_error',
        message: error instanceof Error ? error.message : 'Notion connect failed',
      },
      'demo',
      'failed',
      { instruction: 'Use demo fallback and CSV export' },
    );
  }
}

const TEMPLATE_COLUMNS = [
  'Role',
  'Company',
  'Start Date',
  'Location',
  'Education',
  'Experience',
  'Skills',
  'Experience Keywords',
  'Deadline',
  'Posted',
  'JD URL',
  'Source Email ID',
  'Status',
  'Reasons',
  'Missing Fields',
  'Dedup Key',
];

function templateProperties() {
  return {
    Role: { title: {} },
    Company: { rich_text: {} },
    'Start Date': { date: {} },
    Location: { rich_text: {} },
    Education: { rich_text: {} },
    Experience: { rich_text: {} },
    Skills: { multi_select: {} },
    'Experience Keywords': { multi_select: {} },
    Deadline: { date: {} },
    Posted: { date: {} },
    'JD URL': { url: {} },
    'Source Email ID': { rich_text: {} },
    Status: {
      select: {
        options: [
          { name: 'MUST_APPLY', color: 'green' },
          { name: 'MAYBE', color: 'yellow' },
          { name: 'SKIP', color: 'red' },
        ],
      },
    },
    Reasons: { rich_text: {} },
    'Missing Fields': { rich_text: {} },
    'Dedup Key': { rich_text: {} },
  };
}

export async function createNotionTemplate(token: string, parentPageId: string | null): Promise<ApiResult<{ databaseId: string; columns: string[] }>> {
  if (!token) {
    return buildFailure(
      { code: 'missing_token', message: 'Notion token is required' },
      'demo',
      'failed',
      { columns: TEMPLATE_COLUMNS },
    );
  }

  if (!parentPageId) {
    return buildFailure(
      { code: 'missing_parent_page', message: 'Parent page ID is required to create template DB' },
      'demo',
      'failed',
      { columns: TEMPLATE_COLUMNS },
    );
  }

  try {
    const response = await fetch('https://api.notion.com/v1/databases', {
      method: 'POST',
      headers: notionHeaders(token),
      body: JSON.stringify({
        parent: { type: 'page_id', page_id: parentPageId },
        title: [
          {
            type: 'text',
            text: { content: 'Job Unicorn Tracker' },
          },
        ],
        properties: templateProperties(),
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      return buildFailure(
        { code: 'template_create_failed', message: detail || 'Failed to create Notion template DB' },
        'demo',
        'failed',
        { columns: TEMPLATE_COLUMNS },
      );
    }

    const json = (await response.json()) as { id?: string };
    const databaseId = json.id ?? '';

    if (!databaseId) {
      return buildFailure(
        { code: 'template_missing_id', message: 'Template DB created but id missing' },
        'demo',
        'failed',
        { columns: TEMPLATE_COLUMNS },
      );
    }

    return buildSuccess({ databaseId, columns: TEMPLATE_COLUMNS }, 'real', 'connected');
  } catch (error) {
    return buildFailure(
      { code: 'template_runtime_error', message: error instanceof Error ? error.message : 'Template creation failed' },
      'demo',
      'failed',
      { columns: TEMPLATE_COLUMNS },
    );
  }
}

function toCsv(jobs: JobRecord[]): string {
  const header = TEMPLATE_COLUMNS;
  const rows = jobs.map((job) => [
    job.role ?? '',
    job.company ?? '',
    job.startDate ?? '',
    job.location ?? '',
    job.education ?? '',
    job.experience ?? '',
    job.skills.join('|'),
    job.experienceKeywords.join('|'),
    job.deadline ?? '',
    job.posted ?? '',
    job.url ?? '',
    job.sourceEmailId ?? '',
    job.fit_score,
    job.reasons.join(' | '),
    job.missing_fields.join(' | '),
    job.dedup_key,
  ]);
  return [header, ...rows]
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

function toMarkdown(jobs: JobRecord[]): string {
  return jobs
    .map((job) => {
      const lines = [
        `- **${job.role ?? 'Untitled role'}** @ ${job.company ?? 'Unknown company'}`,
        `  - Source: ${job.source_type === 'link_enriched' ? 'Link enriched' : 'Email only'}`,
        `  - Location: ${job.location ?? 'Missing'}`,
        `  - Deadline: ${job.deadline ?? 'Missing'}`,
        `  - Posted: ${job.posted ?? 'Missing'}`,
        `  - Fit: ${job.fit_score}`,
        `  - Reasons: ${job.reasons.join('; ')}`,
      ];
      if (job.url) lines.push(`  - JD URL: ${job.url}`);
      return lines.join('\n');
    })
    .join('\n');
}

function notionPagePayload(databaseId: string, job: JobRecord) {
  return {
    parent: { database_id: databaseId },
    properties: {
      Role: { title: [{ text: { content: job.role ?? 'Untitled role' } }] },
      Company: { rich_text: [{ text: { content: job.company ?? '' } }] },
      'Start Date': job.startDate ? { date: { start: job.startDate } } : { date: null },
      Location: { rich_text: [{ text: { content: job.location ?? '' } }] },
      Education: { rich_text: [{ text: { content: job.education ?? '' } }] },
      Experience: { rich_text: [{ text: { content: job.experience ?? '' } }] },
      Skills: { multi_select: job.skills.map((skill) => ({ name: skill })) },
      'Experience Keywords': { multi_select: job.experienceKeywords.map((keyword) => ({ name: keyword })) },
      Deadline: job.deadline ? { date: { start: job.deadline } } : { date: null },
      Posted: job.posted ? { date: { start: job.posted } } : { date: null },
      'JD URL': job.url ? { url: job.url } : { url: null },
      'Source Email ID': { rich_text: [{ text: { content: job.sourceEmailId ?? '' } }] },
      Status: { select: { name: job.fit_score } },
      Reasons: { rich_text: [{ text: { content: job.reasons.join('; ') } }] },
      'Missing Fields': { rich_text: [{ text: { content: job.missing_fields.join(', ') } }] },
      'Dedup Key': { rich_text: [{ text: { content: job.dedup_key } }] },
    },
  };
}

interface NotionExistingPageResult {
  exists: boolean;
  url: string | null;
}

async function notionFindByDedupKey(token: string, databaseId: string, key: string): Promise<NotionExistingPageResult> {
  try {
    const response = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
      method: 'POST',
      headers: notionHeaders(token),
      body: JSON.stringify({
        filter: {
          property: 'Dedup Key',
          rich_text: { equals: key },
        },
        page_size: 1,
      }),
    });

    if (!response.ok) return { exists: false, url: null };
    const json = (await response.json()) as { results?: { url?: string }[] };
    const first = Array.isArray(json.results) ? json.results[0] : undefined;
    if (!first) return { exists: false, url: null };
    return {
      exists: true,
      url: typeof first.url === 'string' ? first.url : null,
    };
  } catch {
    return { exists: false, url: null };
  }
}

interface PushInput {
  token?: string;
  databaseId?: string;
  jobs: JobRecord[];
  forceDemo?: boolean;
}

export async function pushJobsToNotion(input: PushInput): Promise<ApiResult<{ pushed: number; links: string[]; csv: string; markdown: string; jobLinks: Record<string, string> }>> {
  const csv = toCsv(input.jobs);
  const markdown = toMarkdown(input.jobs);

  if (input.forceDemo || !input.token || !input.databaseId) {
    return buildFailure(
      { code: 'notion_unavailable', message: 'Notion token or database is missing. Using CSV/Markdown fallback.' },
      'demo',
      'demo',
      { csv, markdown },
    );
  }

  const uniqueByDedup = new Map<string, JobRecord>();
  for (const job of input.jobs) {
    if (!uniqueByDedup.has(job.dedup_key)) {
      uniqueByDedup.set(job.dedup_key, job);
    }
  }

  const dedupedJobs = [...uniqueByDedup.values()];
  const links: string[] = [];
  const jobLinks: Record<string, string> = {};
  let pushed = 0;

  try {
    for (const job of dedupedJobs) {
      const existing = await notionFindByDedupKey(input.token, input.databaseId, job.dedup_key);
      if (existing.exists) {
        if (existing.url) {
          jobLinks[job.dedup_key] = existing.url;
          if (!links.includes(existing.url)) links.push(existing.url);
        }
        continue;
      }

      const response = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers: notionHeaders(input.token),
        body: JSON.stringify(notionPagePayload(input.databaseId, job)),
      });

      if (!response.ok) {
        const detail = await response.text();
        return buildFailure(
          { code: 'notion_write_failed', message: detail || 'Failed writing a Notion page' },
          'real',
          'failed',
          { csv, markdown },
        );
      }

      const json = (await response.json()) as { url?: string };
      pushed += 1;
      if (json.url) {
        jobLinks[job.dedup_key] = json.url;
        links.push(json.url);
      }
    }

    return buildSuccess({ pushed, links, csv, markdown, jobLinks }, 'real', 'connected');
  } catch (error) {
    return buildFailure(
      { code: 'notion_runtime_error', message: error instanceof Error ? error.message : 'Notion write failed' },
      'real',
      'failed',
      { csv, markdown },
    );
  }
}

export function demoMessages(): GmailMessage[] {
  return DEMO_MESSAGES;
}
