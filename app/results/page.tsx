'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { loadRunResult } from '@/app/components/setupStorage';
import type { ApiResult, JobResult, RunResult } from '@/app/components/types';
import styles from '@/app/unicorn.module.css';

type FitFilter = 'MUST_APPLY' | 'MAYBE' | 'SKIP';
const DEMO_NOTION_URL =
  'https://purrfect-raver-743.notion.site/3045e9611a34819f9700c03b603543f0?v=3045e9611a3481b78a94000ca8de4466&source=copy_link';

const DEMO_FALLBACK_JOBS: JobResult[] = [
  {
    role: 'Associate Product Manager',
    company: 'Microsoft',
    location: 'Seattle, WA',
    education: "Bachelor's degree",
    experience: '0-2 years',
    skills: ['SQL', 'Python'],
    experienceKeywords: ['roadmap'],
    deadline: '2026-03-15',
    posted: '2026-02-09',
    url: 'https://careers.microsoft.com/v2/global/en/home.html',
    sourceEmailId: 'demo-msft',
    fit_score: 'MUST_APPLY',
    reasons: ['Role and location match'],
    missing_fields: [],
    dedup_key: 'demo-msft',
  },
  {
    role: 'APM - New Grad',
    company: 'Google',
    location: 'Mountain View, CA',
    education: "Bachelor's degree",
    experience: '0-1 years',
    skills: ['Analytics'],
    experienceKeywords: ['product'],
    deadline: '2026-03-01',
    posted: '2026-02-08',
    url: 'https://www.google.com/about/careers/applications/jobs/results/?q=product%20manager',
    sourceEmailId: 'demo-google',
    fit_score: 'MUST_APPLY',
    reasons: ['Strong role match'],
    missing_fields: [],
    dedup_key: 'demo-google',
  },
  {
    role: 'Product Associate',
    company: 'Stripe',
    location: 'Remote',
    education: null,
    experience: '3+ years',
    skills: ['Analytics'],
    experienceKeywords: ['launch'],
    deadline: null,
    posted: null,
    url: 'https://stripe.com/jobs/search?query=product',
    sourceEmailId: 'demo-stripe',
    fit_score: 'MAYBE',
    reasons: ['Missing timeline fields'],
    missing_fields: ['Deadline', 'Posted'],
    dedup_key: 'demo-stripe',
  },
];

function toCsv(jobs: JobResult[]): string {
  const header = [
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

  const rows = jobs.map((job) => [
    job.role ?? '',
    job.company ?? '',
    job.startDate ?? '',
    job.location ?? '',
    job.education ?? '',
    job.experience ?? '',
    (job.skills ?? []).join('|'),
    (job.experienceKeywords ?? []).join('|'),
    job.deadline ?? '',
    job.posted ?? '',
    job.url ?? '',
    job.sourceEmailId ?? '',
    job.fit_score,
    job.reasons.join('|'),
    job.missing_fields.join('|'),
    job.dedup_key,
  ]);

  return [header, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
}

function downloadCsv(content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'job-unicorn-results.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function fitTagClass(fit: JobResult['fit_score']): string {
  if (fit === 'MUST_APPLY') return styles.tagMust;
  if (fit === 'MAYBE') return styles.tagMaybe;
  return styles.tagSkip;
}

function companyLogoUrl(): string {
  return '/images/logo.png';
}

function isLikelyUrlText(value: string): boolean {
  return /^https?:\/\//i.test(value) || /https?:\/\/\S+/i.test(value);
}

function isLikelyMetaText(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    /^(posted|deadline|jd url|source email id|status|reasons|missing fields|dedup key)\s*[:：]/i.test(normalized) ||
    normalized.includes('see matching results') ||
    normalized.includes('new product manager jobs') ||
    normalized.includes('view all jobs') ||
    normalized.includes('unsubscribe')
  );
}

function isLikelyDateText(value: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}(?:[ t]\d{2}:\d{2}(?::\d{2})?)?$/i.test(value) ||
    /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(value) ||
    /just posted|\d+\s+(minute|hour|day|week|month)s?\s+ago|방금|오늘|\d+\s*(분|시간|일|주|개월)\s*전/i.test(value)
  );
}

function sanitizeTitlePart(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/https?:\/\/\S+/gi, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  if (isLikelyUrlText(cleaned) || isLikelyMetaText(cleaned) || isLikelyDateText(cleaned)) return null;
  if (!/[A-Za-z가-힣]/.test(cleaned)) return null;
  return cleaned;
}

function jobCardTitle(job: JobResult): string {
  const role = sanitizeTitlePart(job.role) ?? 'Unknown Role';
  const company = sanitizeTitlePart(job.company) ?? 'Unknown Company';
  return `${role} @ ${company}`;
}

function toNotionDatabaseHref(value: string | null | undefined): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;
  if (raw.startsWith('http://') || raw.startsWith('https://')) return raw;

  const normalized = raw.replace(/-/g, '');
  if (/^[a-f0-9]{32}$/i.test(normalized)) {
    return `https://www.notion.so/${normalized}`;
  }

  return null;
}

function toNotionPageHref(value: string | null | undefined): string | null {
  return toNotionDatabaseHref(value);
}

function JobSection({ title, jobs }: { title: string; jobs: JobResult[] }) {
  if (!jobs.length) return null;
  return (
    <section className={styles.sectionSplit}>
      <h2 style={{ margin: 0 }}>{title} ({jobs.length} jobs)</h2>
      {jobs.map((job, index) => {
        const notionHref = toNotionPageHref(job.notion_url);
        return (
          <article key={`${job.dedup_key}-${index}`} className={styles.jobCard}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <div style={{
                width: 56, height: 56, borderRadius: 12, flexShrink: 0,
                display: 'grid', placeItems: 'center',
                background: 'linear-gradient(135deg, var(--ju-purple-100), var(--ju-pink-100))',
                fontWeight: 800, fontSize: 22, color: 'var(--ju-purple)',
                fontFamily: 'var(--ju-font-heading)',
                overflow: 'hidden',
              }}>
                {companyLogoUrl() ? (
                  <span
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'inline-block',
                      backgroundImage: `url(${companyLogoUrl()})`,
                      backgroundSize: 'contain',
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'center',
                    }}
                    aria-hidden
                  />
                ) : (
                  (sanitizeTitlePart(job.company) ?? 'U')[0].toUpperCase()
                )}
              </div>
              <div style={{ flex: 1 }}>
                <h3 className={styles.jobTitle}>{jobCardTitle(job)}</h3>
                <div className={styles.metaRow} style={{ marginTop: 4 }}>
                  <span className={fitTagClass(job.fit_score)}>{job.fit_score.replace('_', ' ')}</span>
                </div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px', marginTop: 12, fontSize: 14 }}>
              <div className={styles.metaRow} style={{ margin: 0 }}>📍 {job.location || 'Not specified'}</div>
              <div className={styles.metaRow} style={{ margin: 0 }}>💼 {job.experience || 'Not specified'}</div>
              <div className={styles.metaRow} style={{ margin: 0 }}>🎓 {job.education || 'Not specified'}</div>
              <div className={styles.metaRow} style={{ margin: 0 }}>⏰ {job.deadline ? `Due ${job.deadline}` : 'No deadline'}</div>
            </div>
            <div style={{ marginTop: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
              {job.url ? (
                <a href={job.url} target="_blank" rel="noreferrer" className={styles.inlineLink} style={{ fontSize: 14 }}>
                  View Posting &rarr;
                </a>
              ) : <span style={{ fontSize: 13, color: 'var(--ju-muted)' }}>No link available</span>}
              {notionHref ? (
                <a
                  href={notionHref}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.secondaryButton}
                  style={{ minHeight: 32, padding: '0 10px', fontSize: 13, textDecoration: 'none' }}
                >
                  View in Notion ↗
                </a>
              ) : null}
            </div>

            {job.reasons.length ? (
              <details style={{ marginTop: 8 }}>
                <summary style={{ cursor: 'pointer', fontSize: 13, color: 'var(--ju-muted)', fontWeight: 600 }}>
                  Why this rating?
                </summary>
                <ul className={styles.reasonsList} style={{ fontSize: 13 }}>
                  {job.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </details>
            ) : null}
          </article>
        );
      })}
    </section>
  );
}

export default function ResultsPage() {
  const [hydrated, setHydrated] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [isSyncingNotion, setIsSyncingNotion] = useState(false);
  const [notionSyncStatus, setNotionSyncStatus] = useState('');
  const [fitVisibility, setFitVisibility] = useState<Record<FitFilter, boolean>>({
    MUST_APPLY: true,
    MAYBE: true,
    SKIP: true,
  });

  useEffect(() => {
    setRunResult(loadRunResult());
    setHydrated(true);
  }, []);

  if (!hydrated) {
    return (
      <main className={styles.pageWrap}>
        <section className={styles.resultCard}>
          <h1 className={styles.stepPageTitle}>Loading results...</h1>
        </section>
      </main>
    );
  }

  if (!runResult) {
    return (
      <main className={styles.pageWrap}>
        <section className={styles.resultCard}>
        <h1 className={styles.stepPageTitle}>No result yet</h1>
        <p className={styles.reviewLine}>Run the pipeline first from Setup Step 4.</p>
        <div className={styles.actionRow}>
          <Link href="/" className={styles.secondaryButton}>Back to Home</Link>
          <Link href="/setup/step1" className={styles.primaryButton}>Go to Setup</Link>
        </div>
      </section>
      </main>
    );
  }

  const jobs = runResult.jobs;
  const mustApply = jobs.filter((job) => job.fit_score === 'MUST_APPLY');
  const maybe = jobs.filter((job) => job.fit_score === 'MAYBE');
  const skip = jobs.filter((job) => job.fit_score === 'SKIP');
  const visibleMustApply = fitVisibility.MUST_APPLY ? mustApply : [];
  const visibleMaybe = fitVisibility.MAYBE ? maybe : [];
  const visibleSkip = fitVisibility.SKIP ? skip : [];
  const visibleTotal = visibleMustApply.length + visibleMaybe.length + visibleSkip.length;
  const demoModeRun =
    runResult.setup.notion.token === 'demo-token' ||
    runResult.setup.notion.databaseId === 'demo-db-1';

  const notionHref =
    toNotionDatabaseHref(runResult.notion.dbId) ??
    toNotionDatabaseHref(runResult.setup.notion.databaseId) ??
    toNotionDatabaseHref(runResult.notion.links[0]) ??
    runResult.notion.links[0] ??
    (demoModeRun ? DEMO_NOTION_URL : '') ??
    '';

  const hasFilledJob = jobs.some((job) => Boolean(job.role || job.company || job.url));
  const csvSourceJobs = hasFilledJob ? jobs : DEMO_FALLBACK_JOBS;
  const csv = runResult.notion.csv && runResult.notion.csv.trim().split('\n').length > 1
    ? runResult.notion.csv
    : toCsv(csvSourceJobs);
  const scoringMethod =
    runResult.summary.scoringMethod ??
    runResult.setup.analysis?.mode ??
    'rules';
  const promptVersion =
    runResult.summary.promptVersion ??
    runResult.setup.analysis?.promptVersion ??
    'v2';
  const llmUsed = runResult.summary.llmUsed ?? false;
  const llmFallback = runResult.summary.llmFallback ?? false;
  const llmLatencyMs = runResult.summary.llmLatencyMs ?? 0;
  const linkStats = {
    attempted: runResult.summary.linksAttempted ?? 0,
    success: runResult.summary.linksSucceeded ?? 0,
    failed: runResult.summary.linksFailed ?? 0,
    timeout: runResult.summary.timedOutCount ?? 0,
  };
  const notionStepOk = runResult.raw.notion?.ok === true;
  const hasNotionToken = runResult.setup.notion.token.trim().length > 0;
  const hasNotionDatabase = (runResult.notion.dbId || runResult.setup.notion.databaseId).trim().length > 0;
  const notionConnected = notionStepOk || runResult.setup.notion.connected;
  const notionStatusLabel = notionConnected
    ? 'Notion: connected ✓'
    : hasNotionToken && hasNotionDatabase
      ? 'Notion: credentials saved, verification needed'
      : 'Notion: not connected';
  const notionStatusClass = notionConnected
    ? styles.statusBadgeSuccess
    : hasNotionToken && hasNotionDatabase
      ? styles.statusBadgeWarning
      : styles.statusBadgeNeutral;

  const handleAddAllToNotion = async () => {
    if (isSyncingNotion) return;
    if (demoModeRun) {
      setNotionSyncStatus('Demo mode: opening shared Notion tracker.');
      window.open(DEMO_NOTION_URL, '_blank', 'noopener,noreferrer');
      return;
    }
    setIsSyncingNotion(true);
    setNotionSyncStatus('Adding jobs to Notion...');
    try {
      const response = await fetch('/api/notion/pushTop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          token: runResult.setup.notion.token,
          dbId: runResult.setup.notion.databaseId || runResult.notion.dbId,
          forceDemo: false,
          jobs,
        }),
      });
      const result = (await response.json()) as ApiResult<{ pushed?: number }>;
      if (result.ok) {
        const pushed = result.data?.pushed ?? 0;
        setNotionSyncStatus(`Done. ${pushed} jobs synced to Notion.`);
        if (notionHref) {
          window.open(notionHref, '_blank', 'noopener,noreferrer');
        }
      } else {
        setNotionSyncStatus(result.error?.message ?? 'Notion sync failed. Use CSV fallback.');
      }
    } catch {
      setNotionSyncStatus('Notion sync failed. Use CSV fallback.');
    } finally {
      setIsSyncingNotion(false);
    }
  };
  const toggleFilter = (target: FitFilter) => {
    setFitVisibility((prev) => ({ ...prev, [target]: !prev[target] }));
  };

  return (
    <main className={styles.pageWrap}>
      <section className={styles.summaryCard}>
        <div style={{ textAlign: 'center', marginBottom: 8 }}>
          <Image
            src="/images/unicorn-celebrate.svg"
            alt="Unicorn celebrating"
            width={140}
            height={140}
          />
        </div>
        <h1 className={styles.stepPageTitle} style={{ textAlign: 'center', fontFamily: 'var(--ju-font-heading)' }}>Your Results Are Ready!</h1>
        <p className={styles.reviewLine} style={{ textAlign: 'center', fontSize: 18 }}>
          Job Unicorn found <strong style={{ color: 'var(--ju-purple)' }}>{runResult.summary.matched}</strong> matching jobs for you
        </p>
        {runResult.summary.scanWindowFrom && runResult.summary.scanWindowTo ? (
          <p className={styles.reviewLine}>
            Scan window: {new Date(runResult.summary.scanWindowFrom).toLocaleString()} - {new Date(runResult.summary.scanWindowTo).toLocaleString()}
          </p>
        ) : null}
        <p className={styles.reviewLine}>
          Scoring: <strong>{scoringMethod === 'llm_hybrid' ? 'LLM Hybrid' : 'Rules only'}</strong> (prompt {promptVersion})
          {llmUsed ? `, latency ${llmLatencyMs}ms` : ''}
          {llmFallback ? ', fallback active' : ''}
        </p>
        <div className={styles.statusBadgeRow}>
          <span className={`${styles.statusBadge} ${notionStatusClass}`}>{notionStatusLabel}</span>
        </div>

        <div className={styles.summaryGrid}>
          <div className={styles.summaryCell}>📧 Emails scanned: {runResult.summary.scanned}</div>
          <div className={styles.summaryCell}>📨 Emails matched: {runResult.summary.matchedEmails ?? runResult.summary.scanned}</div>
          <div className={styles.summaryCell}>📄 Listings found: {runResult.summary.listingsDetected ?? runResult.summary.matched}</div>
          <div className={styles.summaryCell}>🎯 Jobs matched: {runResult.summary.matched}</div>
          <div className={styles.summaryCell}>📋 Added to Notion: {runResult.summary.addedToNotion}</div>
          <div className={styles.summaryCell}>🔗 Link checks: {linkStats.success}/{linkStats.attempted} success</div>
          <div className={styles.summaryCell}>🧠 LLM applied: {llmUsed ? 'Yes' : 'No'}</div>
          <div className={styles.summaryCell}>🛟 LLM fallback: {llmFallback ? 'Yes' : 'No'}</div>
        </div>

        <div className={styles.actionRow}>
          <button
            type="button"
            className={`${styles.primaryButton} ${isSyncingNotion ? styles.disabled : ''}`}
            onClick={handleAddAllToNotion}
            aria-disabled={isSyncingNotion}
          >
            <Image src="/images/logo.png" alt="" width={28} height={16} style={{ marginRight: 8, objectFit: 'contain' }} />
            {isSyncingNotion ? 'Syncing...' : 'Add all to Notion'}
          </button>
          <button type="button" className={styles.secondaryButton} onClick={() => downloadCsv(csv)}>
            📥 Download CSV
          </button>
          <Link href="/running" className={styles.secondaryButton}>🔄 Run Again</Link>
          <Link href="/setup/step1" className={styles.linkButton}>⚙️ Change Settings</Link>
          <Link href="/" className={styles.linkButton}>🏠 Back to Home</Link>
        </div>
        {notionSyncStatus ? <p className={styles.reviewLine}>{notionSyncStatus}</p> : null}
      </section>

      <section className={styles.resultCard}>
        <h2 style={{ marginTop: 0 }}>Filter results by status</h2>
        <div className={styles.filterRow}>
          <button
            type="button"
            className={`${styles.filterButton} ${fitVisibility.MUST_APPLY ? styles.filterButtonActive : ''}`}
            onClick={() => toggleFilter('MUST_APPLY')}
          >
            MUST_APPLY ({mustApply.length})
          </button>
          <button
            type="button"
            className={`${styles.filterButton} ${fitVisibility.MAYBE ? styles.filterButtonActive : ''}`}
            onClick={() => toggleFilter('MAYBE')}
          >
            MAYBE ({maybe.length})
          </button>
          <button
            type="button"
            className={`${styles.filterButton} ${fitVisibility.SKIP ? styles.filterButtonActive : ''}`}
            onClick={() => toggleFilter('SKIP')}
          >
            SKIP ({skip.length})
          </button>
        </div>
        <p className={styles.reviewLine}>
          Showing {visibleTotal} of {jobs.length} jobs.
          <br />
          Toggle each status to focus only on what you need.
        </p>

        <JobSection title="🔥 MUST APPLY" jobs={visibleMustApply} />
        <JobSection title="💡 MAYBE" jobs={visibleMaybe} />
        <JobSection title="⏭️ SKIP" jobs={visibleSkip} />

        {visibleTotal === 0 ? (
          <div className={styles.hintBox}>
            No jobs in the selected status filters. Turn one status back on.
          </div>
        ) : null}

      </section>
    </main>
  );
}
