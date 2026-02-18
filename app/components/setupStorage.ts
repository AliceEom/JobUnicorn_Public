'use client';

import type { RunResult, SetupData } from '@/app/components/types';

const SETUP_KEY = 'job_unicorn_setup_v1';
const RUN_KEY = 'job_unicorn_run_v1';

export const DEFAULT_SETUP: SetupData = {
  gmailAddress: '',
  senderPatterns: [
    'jobs@linkedin.com',
    'noreply@indeed.com',
    'donotreply@jobalert.indeed.com',
    'alerts@glassdoor.com',
    'noreply@glassdoor.com',
    'tim@bandana.com',
    'careerbrew@substack.com',
    'daniel@bandana.com',
    'noreply@oracle.com',
    'pacificgas-jobnotification@noreply.jobs2web.com',
  ],
  subjectPatterns: ['job alert', 'new jobs', 'careers'],
  scanHours: 168,
  scanMax: 200,
  filter: {
    companyKeywords: [],
    roleKeywords: ['Product Manager', 'Associate Product Manager', 'APM'],
    startDate: '',
    locations: ['Seattle, WA', 'Remote (anywhere)'],
    customLocations: [],
    educationLevels: [],
    experienceLevels: ['0-3 years'],
    skills: [],
    experienceKeywords: [],
    deadlineFrom: '',
    deadlineTo: '',
    postedFrom: '',
    postedTo: '',
    postedWithin: 'any',
    jdUrlKeywords: [],
    excludeKeywords: ['Senior', 'Director'],
  },
  notion: {
    token: '',
    databaseId: '',
    parentPageId: '',
    connected: false,
    templateColumns: [],
  },
  analysis: {
    mode: 'llm_hybrid',
    promptVersion: 'v2',
  },
  scheduleMode: 'manual',
  scheduleTime: '09:00',
};

export function loadSetup(): SetupData {
  if (typeof window === 'undefined') return DEFAULT_SETUP;
  try {
    const raw = window.localStorage.getItem(SETUP_KEY) ?? window.sessionStorage.getItem(SETUP_KEY);
    if (!raw) return DEFAULT_SETUP;
    const parsed = JSON.parse(raw) as SetupData;
    const parsedScanHours = typeof parsed.scanHours === 'number' && Number.isFinite(parsed.scanHours)
      ? Math.max(1, Math.min(168, Math.round(parsed.scanHours)))
      : DEFAULT_SETUP.scanHours;
    const parsedScanMax = typeof parsed.scanMax === 'number' && Number.isFinite(parsed.scanMax)
      ? Math.max(1, Math.min(500, Math.round(parsed.scanMax)))
      : DEFAULT_SETUP.scanMax;
    const parsedAnalysisMode = parsed.analysis?.mode === 'rules' ? 'rules' : 'llm_hybrid';
    const parsedPromptVersion = parsed.analysis?.promptVersion === 'v1' ? 'v1' : 'v2';
    return {
      ...DEFAULT_SETUP,
      ...parsed,
      scanHours: parsedScanHours,
      // Prefer the upgraded default unless the user had explicitly raised it higher.
      scanMax: Math.max(DEFAULT_SETUP.scanMax, parsedScanMax),
      filter: { ...DEFAULT_SETUP.filter, ...(parsed.filter ?? {}) },
      notion: { ...DEFAULT_SETUP.notion, ...(parsed.notion ?? {}) },
      analysis: {
        ...DEFAULT_SETUP.analysis,
        ...(parsed.analysis ?? {}),
        mode: parsedAnalysisMode,
        promptVersion: parsedPromptVersion,
      },
    };
  } catch {
    return DEFAULT_SETUP;
  }
}

export function saveSetup(data: SetupData): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SETUP_KEY, JSON.stringify(data));
  window.sessionStorage.setItem(SETUP_KEY, JSON.stringify(data));
}

export function clearRunResult(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(RUN_KEY);
  window.sessionStorage.removeItem(RUN_KEY);
}

export function saveRunResult(result: RunResult): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(RUN_KEY, JSON.stringify(result));
  window.sessionStorage.setItem(RUN_KEY, JSON.stringify(result));
}

export function loadRunResult(): RunResult | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(RUN_KEY) ?? window.sessionStorage.getItem(RUN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RunResult;
  } catch {
    return null;
  }
}
