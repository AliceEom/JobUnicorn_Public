export interface ApiError {
  code: string;
  message: string;
}

export interface ApiResult<T = unknown> {
  ok: boolean;
  mode: 'real' | 'demo';
  data?: T;
  fallback?: unknown;
  error?: ApiError;
  provider_state_after?: 'connected' | 'failed' | 'demo' | 'disconnected';
}

export interface FilterConfig {
  companyKeywords: string[];
  roleKeywords: string[];
  startDate: string;
  locations: string[];
  customLocations: string[];
  educationLevels: string[];
  experienceLevels: string[];
  skills: string[];
  experienceKeywords: string[];
  deadlineFrom: string;
  deadlineTo: string;
  postedFrom: string;
  postedTo: string;
  postedWithin: 'any' | '24h' | '72h' | '7d' | '14d';
  jdUrlKeywords: string[];
  excludeKeywords: string[];
}

export interface NotionConfig {
  token: string;
  databaseId: string;
  parentPageId: string;
  connected: boolean;
  templateColumns: string[];
}

export interface AnalysisConfig {
  mode: 'rules' | 'llm_hybrid';
  promptVersion: 'v1' | 'v2';
}

export interface SetupData {
  gmailAddress: string;
  senderPatterns: string[];
  subjectPatterns: string[];
  scanHours: number;
  scanMax: number;
  filter: FilterConfig;
  notion: NotionConfig;
  analysis: AnalysisConfig;
  scheduleMode: 'manual' | 'daily' | 'twice';
  scheduleTime: string;
}

export interface JobResult {
  company?: string | null;
  role?: string | null;
  location?: string | null;
  education?: string | null;
  experience?: string | null;
  skills?: string[] | null;
  experienceKeywords?: string[] | null;
  startDate?: string | null;
  deadline?: string | null;
  posted?: string | null;
  url?: string | null;
  sourceEmailId?: string | null;
  fit_score: 'MUST_APPLY' | 'MAYBE' | 'SKIP';
  reasons: string[];
  missing_fields: string[];
  dedup_key: string;
  notion_url?: string | null;
  source_type?: 'email' | 'link_enriched';
}

export interface RunResult {
  setup: SetupData;
  summary: {
    scanned: number;
    matchedEmails?: number;
    listingsDetected?: number;
    scanWindowFrom?: string | null;
    scanWindowTo?: string | null;
    matched: number;
    mustApply: number;
    maybe: number;
    skip: number;
    addedToNotion: number;
    fallbackUsed: boolean;
    linksAttempted?: number;
    linksSucceeded?: number;
    linksFailed?: number;
    timedOutCount?: number;
    scoringMethod?: 'rules' | 'llm_hybrid';
    promptVersion?: 'v1' | 'v2';
    llmUsed?: boolean;
    llmFallback?: boolean;
    llmLatencyMs?: number;
  };
  jobs: JobResult[];
  notion: {
    dbId: string;
    links: string[];
    csv?: string;
    markdown?: string;
  };
  raw: {
    sync?: ApiResult;
    filter?: ApiResult;
    notion?: ApiResult;
  };
  logs: string[];
  completedAt: string;
}
