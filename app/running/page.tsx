'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { callApi } from '@/app/components/apiClient';
import { useDemoMode } from '@/app/components/DemoModeContext';
import { DEFAULT_SETUP, loadSetup, saveRunResult } from '@/app/components/setupStorage';
import type { ApiResult, RunResult, SetupData } from '@/app/components/types';
import styles from '@/app/unicorn.module.css';

const LOADING_JOKES = [
  'Tip: Apply early when a posting is fresh.',
  'Tip: Keep your resume title aligned with the role title.',
  'Tip: Save at least one tailored bullet per top posting.',
  'The unicorn is sorting your inbox chaos into a clean shortlist.',
  'Small daily consistency beats one huge weekly sprint.',
  'Tip: Prioritize by deadline and role fit, not just brand name.',
  'Quote: Success is where preparation meets opportunity.',
];

type StepStatus = 'waiting' | 'running' | 'done' | 'failed';

interface ProgressStep {
  id: 'scrape' | 'filter' | 'notion';
  label: string;
  status: StepStatus;
  detail: string;
}

function stepStatus(result: ApiResult | undefined): StepStatus {
  if (!result) return 'waiting';
  return result.ok ? 'done' : 'failed';
}

function readNumber(record: unknown, key: string): number | null {
  if (!record || typeof record !== 'object') return null;
  const value = (record as Record<string, unknown>)[key];
  return typeof value === 'number' ? value : null;
}

function scrapeLinkSummary(scrape: ApiResult | undefined): string | null {
  const data = scrape?.data;
  const attempted = readNumber(data, 'linksAttempted');
  const success = readNumber(data, 'linksSucceeded');
  const failed = readNumber(data, 'linksFailed');

  if (attempted === null || success === null || failed === null) {
    return null;
  }

  return `Links: ${attempted} attempted / ${success} success / ${failed} failed`;
}

export default function RunningPage() {
  const router = useRouter();
  const { isDemoMode } = useDemoMode();
  const [hydrated, setHydrated] = useState(false);
  const [setup, setSetup] = useState<SetupData>(DEFAULT_SETUP);
  const logsRef = useRef<string[]>([]);
  const [jokeIndex, setJokeIndex] = useState(0);
  const [starScore, setStarScore] = useState(0);
  const [fallingStars, setFallingStars] = useState<{ id: number; x: number; icon: string; caught: boolean }[]>([]);
  const starIdRef = useRef(0);

  const [steps, setSteps] = useState<ProgressStep[]>([
    { id: 'scrape', label: 'Scanning emails...', status: 'running', detail: 'Starting Gmail scrape...' },
    { id: 'filter', label: 'Filtering jobs...', status: 'waiting', detail: 'Waiting' },
    { id: 'notion', label: 'Adding to Notion...', status: 'waiting', detail: 'Waiting' },
  ]);
  const [, setLogs] = useState<string[]>([]);

  useEffect(() => {
    const initial = loadSetup();
    setSetup(initial);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setInterval(() => {
      setJokeIndex((prev) => (prev + 1) % LOADING_JOKES.length);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [hydrated]);

  // Spawn falling stars for mini-game
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setInterval(() => {
      starIdRef.current += 1;
      const newStar = {
        id: starIdRef.current,
        x: Math.random() * 90 + 5,
        icon: Math.random() > 0.5 ? '\u2B50' : '\u2728',
        caught: false,
      };
      setFallingStars((prev) => [...prev.slice(-12), newStar]);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hydrated]);

  // Auto-remove old stars
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setInterval(() => {
      setFallingStars((prev) => prev.filter((s) => !s.caught).slice(-8));
    }, 3000);
    return () => window.clearInterval(timer);
  }, [hydrated]);

  const catchStar = (id: number) => {
    setFallingStars((prev) => prev.map((s) => s.id === id ? { ...s, caught: true } : s));
    setStarScore((prev) => prev + 1);
  };

  const starTitle = starScore >= 15 ? 'Job Magnet' : starScore >= 8 ? 'Star Collector' : starScore >= 3 ? 'Unicorn Apprentice' : 'Tap the stars!';

  // Demo mode: simulate pipeline
  useEffect(() => {
    if (!hydrated || !isDemoMode) return;
    let active = true;

    const runDemo = async () => {
      await new Promise((r) => setTimeout(r, 1000));
      if (!active) return;
      setSteps((prev) => prev.map((s) => s.id === 'scrape' ? { ...s, status: 'done', detail: '47 emails scanned' } : s.id === 'filter' ? { ...s, status: 'running', detail: 'Analyzing with AI...' } : s));

      await new Promise((r) => setTimeout(r, 1500));
      if (!active) return;
      setSteps((prev) => prev.map((s) => s.id === 'filter' ? { ...s, status: 'done', detail: '15 jobs matched' } : s.id === 'notion' ? { ...s, status: 'running', detail: 'Writing to Notion...' } : s));

      await new Promise((r) => setTimeout(r, 1200));
      if (!active) return;
      setSteps((prev) => prev.map((s) => s.id === 'notion' ? { ...s, status: 'done', detail: '11 added to Notion' } : s));

      // Load demo results
      const res = await fetch('/fixtures/demo_run_result.json');
      const demoData = await res.json();
      const resultPayload: RunResult = {
        setup,
        summary: demoData.summary,
        jobs: demoData.jobs,
        notion: demoData.notion,
        raw: { sync: undefined, filter: undefined, notion: undefined },
        logs: [],
        completedAt: demoData.completedAt,
      };
      saveRunResult(resultPayload);
      await new Promise((r) => setTimeout(r, 800));
      if (active) router.replace('/results');
    };

    runDemo();
    return () => { active = false; };
  }, [hydrated, isDemoMode, router, setup]);

  useEffect(() => {
    if (!hydrated || isDemoMode) return;
    let active = true;

    const pushLog = (line: string) => {
      const nextLine = `${new Date().toLocaleTimeString()}  ${line}`;
      logsRef.current = [...logsRef.current, nextLine];
      if (active) setLogs(logsRef.current);
    };

    const run = async () => {
      pushLog('Run started.');

      const runResult = await callApi<{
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
        jobs: unknown[];
      notion: { dbId?: string; links?: string[]; csv?: string; markdown?: string };
      steps: { scrape?: ApiResult; filter?: ApiResult; notion?: ApiResult };
      logs?: string[];
      completedAt: string;
      }>('/api/run-unicorn', {
        method: 'POST',
        body: JSON.stringify({
          emailConfig: {
            senderPatterns: setup.senderPatterns,
            subjectPatterns: setup.subjectPatterns,
            hours: setup.scanHours,
            max: setup.scanMax,
            forceDemo: false,
          },
          filterConfig: {
            company_keywords: setup.filter.companyKeywords,
            job_titles: setup.filter.roleKeywords,
            exclude_keywords: setup.filter.excludeKeywords,
            locations: setup.filter.locations,
            education_level: setup.filter.educationLevels,
            experience_level: setup.filter.experienceLevels,
            skills: setup.filter.skills,
            experience_keywords: setup.filter.experienceKeywords,
            start_date: setup.filter.startDate,
            deadline_from: setup.filter.deadlineFrom,
            deadline_to: setup.filter.deadlineTo,
            posted_from: setup.filter.postedFrom,
            posted_to: setup.filter.postedTo,
            posted_within: setup.filter.postedWithin,
            jd_url_keywords: setup.filter.jdUrlKeywords,
          },
          notionConfig: {
            token: setup.notion.token,
            databaseId: setup.notion.databaseId,
            forceDemo: false,
          },
          analysisConfig: {
            mode: setup.analysis.mode,
            promptVersion: setup.analysis.promptVersion,
          },
        }),
      });

      if (!active) return;

      if (!runResult.ok || !runResult.data) {
        pushLog(`Pipeline error: ${runResult.error?.message ?? 'unknown error'}`);
        setSteps([
          { id: 'scrape', label: 'Scanning emails...', status: 'failed', detail: 'Pipeline failed' },
          { id: 'filter', label: 'Filtering jobs...', status: 'failed', detail: 'Pipeline failed' },
          { id: 'notion', label: 'Adding to Notion...', status: 'failed', detail: 'Pipeline failed' },
        ]);

        const fallbackPayload: RunResult = {
          setup,
        summary: {
          scanned: 0,
          matchedEmails: 0,
          listingsDetected: 0,
          scanWindowFrom: null,
          scanWindowTo: null,
          matched: 0,
          mustApply: 0,
            maybe: 0,
            skip: 0,
            addedToNotion: 0,
            fallbackUsed: true,
            linksAttempted: 0,
            linksSucceeded: 0,
            linksFailed: 0,
            timedOutCount: 0,
            scoringMethod: setup.analysis.mode,
            promptVersion: setup.analysis.promptVersion,
            llmUsed: false,
            llmFallback: true,
            llmLatencyMs: 0,
          },
          jobs: [],
        notion: {
          dbId: setup.notion.databaseId || '',
          links: [],
          csv: '',
          markdown: runResult.error?.message ?? 'Pipeline failed',
          },
          raw: {
            sync: undefined,
            filter: undefined,
            notion: runResult,
          },
          logs: logsRef.current,
          completedAt: new Date().toISOString(),
        };

        saveRunResult(fallbackPayload);
        window.setTimeout(() => router.replace('/results'), 800);
        return;
      }

      const stepResult = runResult.data.steps;
      const linkSummary = scrapeLinkSummary(stepResult.scrape);

      setSteps([
        {
          id: 'scrape',
          label: 'Scanning emails...',
          status: stepStatus(stepResult.scrape),
          detail: stepResult.scrape?.ok
            ? linkSummary ?? 'Done'
            : `Fallback: ${stepResult.scrape?.error?.message ?? 'demo inbox'}`,
        },
        {
          id: 'filter',
          label: 'Filtering jobs...',
          status: stepStatus(stepResult.filter),
          detail: stepResult.filter?.ok ? 'Done' : `Fallback: ${stepResult.filter?.error?.message ?? 'rule fallback'}`,
        },
        {
          id: 'notion',
          label: 'Adding to Notion...',
          status: stepStatus(stepResult.notion),
          detail: stepResult.notion?.ok ? 'Done' : `Fallback: ${stepResult.notion?.error?.message ?? 'csv/markdown'}`,
        },
      ]);

      pushLog('Pipeline completed. Preparing result screen...');

      const resultPayload: RunResult = {
        setup,
        summary: runResult.data.summary,
        jobs: (runResult.data.jobs as RunResult['jobs']) ?? [],
        notion: {
          dbId: runResult.data.notion.dbId ?? setup.notion.databaseId ?? '',
          links: runResult.data.notion.links ?? [],
          csv: runResult.data.notion.csv,
          markdown: runResult.data.notion.markdown,
        },
        raw: {
          sync: runResult.data.steps.scrape,
          filter: runResult.data.steps.filter,
          notion: runResult.data.steps.notion,
        },
        logs: [...logsRef.current, ...(runResult.data.logs ?? [])],
        completedAt: runResult.data.completedAt,
      };

      saveRunResult(resultPayload);
      window.setTimeout(() => router.replace('/results'), 800);
    };

    run();

    return () => {
      active = false;
    };
  }, [hydrated, router, setup]);

  const doneCount = steps.filter((step) => step.status === 'done').length;
  const progress = Math.max(20, Math.round((doneCount / steps.length) * 100));

  if (!hydrated) {
    return (
      <main className={styles.pageWrap}>
        <section className={styles.runningCard}>
          <h1 className={styles.stepPageTitle} style={{ textAlign: 'center' }}>Loading pipeline...</h1>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.pageWrap}>
      <section className={styles.runningCard}>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <Image
            src="/images/unicorn-running.svg"
            alt="Unicorn running"
            width={160}
            height={120}
            style={{ animation: 'float 2s ease-in-out infinite' }}
          />
        </div>

        <h1 className={styles.stepPageTitle} style={{ textAlign: 'center' }}>Finding your perfect jobs...</h1>
        <p className={styles.loadingJoke}>{LOADING_JOKES[jokeIndex]}</p>

        <section className={styles.progressList}>
          {steps.map((step) => (
            <article key={step.id} className={styles.progressItem}>
              <div>
                <strong>{step.label}</strong>
                <div style={{ color: 'var(--ju-muted)', fontSize: 13 }}>{step.detail}</div>
              </div>
              <span
                className={styles.progressBadge}
                style={{
                  background: step.status === 'done' ? 'var(--ju-green-50)' : step.status === 'running' ? 'var(--ju-purple-50)' : 'var(--ju-gray-50)',
                  color: step.status === 'done' ? 'var(--ju-green-700)' : step.status === 'running' ? 'var(--ju-purple)' : 'var(--ju-gray-400)',
                  borderColor: step.status === 'done' ? 'var(--ju-green-100)' : step.status === 'running' ? 'var(--ju-purple-100)' : 'var(--ju-gray-200)',
                }}
              >
                {step.status === 'done' ? '\u2713 Done' : step.status === 'running' ? 'Running...' : 'Waiting'}
              </span>
            </article>
          ))}
        </section>

        <section className={styles.hintBox} style={{ marginTop: 14 }}>
          <div className={styles.progressBarTrack} aria-label="Run progress">
            <div className={styles.progressBarFill} style={{ width: `${progress}%` }} />
          </div>
          <div style={{ marginTop: 8, textAlign: 'center', fontWeight: 600 }}>Progress: {progress}%</div>
        </section>

        <section className={styles.miniGameCard}>
          <div style={{ fontWeight: 700, marginBottom: 8, textAlign: 'center', fontFamily: 'var(--ju-font-heading)' }}>
            Catch the falling stars while you wait!
          </div>
          <div style={{ position: 'relative', height: 260, overflow: 'hidden', borderRadius: 12, background: 'linear-gradient(180deg, #f0e6ff, #fff)' }}>
            {fallingStars.filter((s) => !s.caught).map((star) => (
              <button
                key={star.id}
                type="button"
                onClick={() => catchStar(star.id)}
                style={{
                  position: 'absolute',
                  left: `${star.x}%`,
                  top: 0,
                  fontSize: 34,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  animation: 'starFall 3s linear forwards',
                  padding: 4,
                }}
                aria-label="Catch star"
              >
                {star.icon}
              </button>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 8 }}>
            <span style={{ fontWeight: 700, color: 'var(--ju-purple)', fontSize: 20 }}>{starScore}</span>
            <span style={{ color: 'var(--ju-muted)', marginLeft: 6, fontSize: 14 }}>stars caught</span>
            <span style={{ color: 'var(--ju-purple)', marginLeft: 12, fontWeight: 600, fontSize: 14 }}>{starTitle}</span>
          </div>
        </section>

        <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
          <Link href="/" className={styles.linkButton}>Back to Home</Link>
          <Link href="/setup/step1" className={styles.linkButton}>Back to Setup</Link>
        </div>
      </section>

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes starFall {
          0% { transform: translateY(-30px); opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translateY(220px); opacity: 0; }
        }
      `}</style>
    </main>
  );
}
