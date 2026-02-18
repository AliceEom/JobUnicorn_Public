'use client';

import { useDemoMode } from '@/app/components/DemoModeContext';
import styles from './demoBanner.module.css';

export function DemoBanner() {
  const { isDemoMode, exitDemo } = useDemoMode();

  if (!isDemoMode) return null;

  return (
    <div className={styles.banner}>
      <span className={styles.bannerIcon}>&#9888;</span>
      <span className={styles.bannerText}>
        You are in <strong>Demo Mode</strong>.
        <br />
        Any input will still show sample results so you can test the full flow safely.
      </span>
      <button type="button" className={styles.bannerExit} onClick={exitDemo}>
        Exit Demo
      </button>
    </div>
  );
}
