'use client';

import { useEffect, useState } from 'react';
import { StepLayout } from '@/app/components/StepLayout';
import { TagInput } from '@/app/components/TagInput';
import { callApi } from '@/app/components/apiClient';
import { DEFAULT_SETUP, loadSetup, saveSetup } from '@/app/components/setupStorage';
import styles from '@/app/unicorn.module.css';

function isValidEmail(value: string): boolean {
  if (!value) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

interface GoogleStatusData {
  connected?: boolean;
  hasAccessToken?: boolean;
  hasRefreshToken?: boolean;
  isExpired?: boolean;
  expiresAt?: string | null;
}

const SCAN_WINDOW_OPTIONS: { label: string; hours: number }[] = [
  { label: 'Last 24 hours', hours: 24 },
  { label: 'Last 72 hours', hours: 72 },
  { label: 'Last 7 days (Recommended)', hours: 168 },
];

export default function SetupStep1Page() {
  const [hydrated, setHydrated] = useState(false);
  const [gmailAddress, setGmailAddress] = useState(DEFAULT_SETUP.gmailAddress);
  const [senders, setSenders] = useState<string[]>(DEFAULT_SETUP.senderPatterns);
  const [subjects, setSubjects] = useState<string[]>(DEFAULT_SETUP.subjectPatterns);
  const [scanHours, setScanHours] = useState<number>(DEFAULT_SETUP.scanHours);
  const [error, setError] = useState<string>('');
  const [gmailStatus, setGmailStatus] = useState<string | null>(null);
  const [gmailConnection, setGmailConnection] = useState<GoogleStatusData | null>(null);

  useEffect(() => {
    const initial = loadSetup();
    setGmailAddress(initial.gmailAddress);
    setSenders(initial.senderPatterns);
    setSubjects(initial.subjectPatterns);
    setScanHours(initial.scanHours);
    setHydrated(true);

    const params = new URLSearchParams(window.location.search);
    setGmailStatus(params.get('gmail'));

    const loadStatus = async () => {
      const result = await callApi<GoogleStatusData>('/api/auth/google/status');
      if (result.ok) {
        setGmailConnection(result.data ?? null);
      }
    };

    loadStatus();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const current = loadSetup();
    saveSetup({
      ...current,
      gmailAddress,
      senderPatterns: senders,
      subjectPatterns: subjects,
      scanHours,
    });
  }, [gmailAddress, hydrated, scanHours, senders, subjects]);

  const persist = () => {
    if (!isValidEmail(gmailAddress)) {
      setError('Email format looks unusual, but your input is still saved.');
      return;
    }
    setError('');
  };

  if (!hydrated) {
    return (
      <main className={styles.pageWrap}>
        <section className={styles.stepShell}>
          <header className={styles.stepHeader}>
            <div>🦄 Job Unicorn</div>
            <div>Step 1/4</div>
          </header>
          <div className={styles.stepBodyWrap}>
            <h1 className={styles.stepPageTitle}>📧 Connect Your Email</h1>
            <p className={styles.speechBubble}>Loading your setup...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <StepLayout
      step={1}
      title="📧 Connect Your Email"
      subtitle="Which emails send you job alerts?"
      nextHref="/setup/step2"
      backHref="/"
      showSkip
      onNextClick={persist}
    >
      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Quick Gmail OAuth (Recommended)</h3>
        <p className={styles.reviewLine}>
          New guests should start with Demo Mode first.
          <br />
          Gmail OAuth currently works for developer-approved test users only.
        </p>
        <p className={styles.reviewLine}>
          Gmail status:{' '}
          <strong>
            {gmailConnection?.connected
              ? gmailConnection.isExpired && gmailConnection.hasRefreshToken
                ? 'Connected (refreshing token automatically)'
                : 'Connected'
              : 'Not connected'}
          </strong>
        </p>
        <div className={styles.actionRow}>
          <a href="/api/auth/google/start" className={styles.primaryButton}>
            {gmailConnection?.connected ? 'Reconnect Gmail OAuth' : 'Connect Gmail OAuth'}
          </a>
          <a href="/demo" className={styles.secondaryButton}>
            Continue as Guest (Demo)
          </a>
        </div>
        <p className={styles.reviewLine}>
          If OAuth is blocked, continue with Demo Mode.
          <br />
          You can still test the full flow safely from start to results.
        </p>
        {gmailStatus ? <p className={styles.reviewLine}>Latest OAuth status: <strong>{gmailStatus}</strong></p> : null}
      </section>

      <div className={styles.fieldGroup}>
        <label className={styles.label}>Your Gmail address (Optional)</label>
        <input
          className={styles.input}
          placeholder="you@gmail.com"
          value={gmailAddress}
          onChange={(event) => setGmailAddress(event.target.value)}
        />
      </div>

      <TagInput
        label="Email Senders to Monitor (Required)"
        values={senders}
        onChange={setSenders}
        placeholder="jobs@linkedin.com"
        suggestions={[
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
        ]}
        helperText="Tip: you can type part of an address and pick from suggestions."
      />

      <TagInput
        label="Subject Keywords to Monitor (Optional)"
        values={subjects}
        onChange={setSubjects}
        placeholder="job alert"
        suggestions={['job alert', 'new jobs', 'careers', 'is hiring', '채용', '신입', '경력']}
      />

      <div className={styles.fieldGroup}>
        <label className={styles.label}>Scan Window (Required)</label>
        <select
          className={styles.select}
          value={String(scanHours)}
          onChange={(event) => {
            const parsed = Number(event.target.value);
            if (!Number.isFinite(parsed)) return;
            setScanHours(parsed);
          }}
        >
          {SCAN_WINDOW_OPTIONS.map((option) => (
            <option key={option.hours} value={String(option.hours)}>
              {option.label}
            </option>
          ))}
        </select>
        <p className={styles.reviewLine}>Emails Scanned = total fetched in this time window (before filtering).</p>
      </div>

      <div className={styles.hintBox}>
        <strong>How to fill this step</strong>
        <br />1) Add sender emails you trust for job alerts.
        <br />2) Keep scan window at 7 days for better coverage.
        <br />3) Click Next - your entries are saved automatically.
      </div>

      {error ? <p style={{ color: '#a73131', margin: 0 }}>{error}</p> : null}
    </StepLayout>
  );
}
