'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { StepLayout } from '@/app/components/StepLayout';
import { DEFAULT_SETUP, clearRunResult, loadSetup, saveSetup } from '@/app/components/setupStorage';
import styles from '@/app/unicorn.module.css';

function scanWindowLabel(hours: number): string {
  if (hours === 24) return 'Last 24 hours';
  if (hours === 72) return 'Last 72 hours';
  if (hours === 168) return 'Last 7 days';
  if (hours % 24 === 0) return `Last ${hours / 24} days`;
  return `Last ${hours} hours`;
}

export default function SetupStep4Page() {
  const [hydrated, setHydrated] = useState(false);
  const [setup, setSetup] = useState(DEFAULT_SETUP);
  const [scheduleMode, setScheduleMode] = useState(DEFAULT_SETUP.scheduleMode);
  const [analysisMode, setAnalysisMode] = useState(DEFAULT_SETUP.analysis.mode);
  const [promptVersion, setPromptVersion] = useState(DEFAULT_SETUP.analysis.promptVersion);
  const router = useRouter();

  useEffect(() => {
    const initial = loadSetup();
    setSetup(initial);
    setScheduleMode(initial.scheduleMode);
    setAnalysisMode(initial.analysis.mode);
    setPromptVersion(initial.analysis.promptVersion);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const current = loadSetup();
    const nextSetup = {
      ...current,
      scheduleMode,
      analysis: {
        mode: analysisMode,
        promptVersion,
      },
    };
    saveSetup(nextSetup);
    setSetup(nextSetup);
  }, [analysisMode, hydrated, promptVersion, scheduleMode]);

  const run = () => {
    const current = loadSetup();
    saveSetup({
      ...current,
      scheduleMode,
      analysis: {
        mode: analysisMode,
        promptVersion,
      },
    });
    clearRunResult();
    router.push('/running');
  };

  if (!hydrated) {
    return (
      <main className={styles.pageWrap}>
        <section className={styles.stepShell}>
          <div className={styles.stepBodyWrap}>
            <h1 className={styles.stepPageTitle}>Review and Launch</h1>
            <p className={styles.speechBubble}>Loading your setup...</p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <StepLayout
      step={4}
      title="Review and Launch"
      subtitle="Final check before run. Everything here can be edited."
      backHref="/setup/step3"
    >
      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Email Sources</h3>
        <p className={styles.reviewLine}>Senders saved: {setup.senderPatterns.length}</p>
        <p className={styles.reviewLine}>Scan window: {scanWindowLabel(setup.scanHours)}</p>
        <Link href="/setup/step1" className={styles.linkButton}>Edit Step 1</Link>
      </section>

      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Job Preferences</h3>
        <p className={styles.reviewLine}>Titles: {setup.filter.roleKeywords.join(', ') || 'Any'}</p>
        <p className={styles.reviewLine}>Locations: {setup.filter.locations.join(', ') || 'Any'}</p>
        <p className={styles.reviewLine}>Experience: {setup.filter.experienceLevels.join(', ') || 'Any'}</p>
        <Link href="/setup/step2" className={styles.linkButton}>Edit Step 2</Link>
      </section>

      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Notion Connection</h3>
        <p className={styles.reviewLine}>Status: {setup.notion.connected ? 'Connected' : 'Not connected yet'}</p>
        <p className={styles.reviewLine}>Database ID: {setup.notion.databaseId || 'Not set'}</p>
        <Link href="/setup/step3" className={styles.linkButton}>Edit Step 3</Link>
      </section>

      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Run Mode</h3>
        <div className={styles.radioRow}>
          <label className={styles.checkRow}>
            <input type="radio" checked={scheduleMode === 'manual'} onChange={() => setScheduleMode('manual')} />
            Run now
          </label>
          <label className={styles.checkRow}>
            <input type="radio" checked={scheduleMode === 'daily'} onChange={() => setScheduleMode('daily')} disabled />
            Daily schedule (coming soon)
          </label>
          <label className={styles.checkRow}>
            <input type="radio" checked={scheduleMode === 'twice'} onChange={() => setScheduleMode('twice')} disabled />
            Twice daily (coming soon)
          </label>
        </div>
      </section>

      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Scoring Strategy</h3>
        <div className={styles.radioRow}>
          <label className={styles.checkRow}>
            <input
              type="radio"
              checked={analysisMode === 'llm_hybrid'}
              onChange={() => setAnalysisMode('llm_hybrid')}
            />
            LLM Hybrid (LLM + Rules)
          </label>
          <label className={styles.checkRow}>
            <input
              type="radio"
              checked={analysisMode === 'rules'}
              onChange={() => setAnalysisMode('rules')}
            />
            Rules only (baseline)
          </label>
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Prompt Version</label>
          <select
            className={styles.select}
            value={promptVersion}
            onChange={(event) => setPromptVersion(event.target.value as 'v1' | 'v2')}
          >
            <option value="v2">v2 (recommended)</option>
            <option value="v1">v1 (baseline)</option>
          </select>
        </div>
      </section>

      <section className={styles.hintBox}>
        Estimated run time: about 30 seconds.
        <br />
        Results open automatically on the next page.
      </section>

      <button type="button" className={`${styles.primaryButton} ${styles.runButton}`} onClick={run}>
        Find My Perfect Jobs Now
      </button>
    </StepLayout>
  );
}
