import type { ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import styles from '@/app/unicorn.module.css';

interface StepLayoutProps {
  step: number;
  title: string;
  subtitle: string;
  children: ReactNode;
  backHref?: string;
  nextHref?: string;
  nextLabel?: string;
  nextDisabled?: boolean;
  onNextClick?: () => void;
  showSkip?: boolean;
}

const STEP_LABELS = ['Email', 'Preferences', 'Notion', 'Launch'];

export function StepLayout({
  step,
  title,
  subtitle,
  children,
  backHref,
  nextHref,
  nextLabel = 'Next Step',
  nextDisabled = false,
  onNextClick,
  showSkip,
}: StepLayoutProps) {
  return (
    <main className={styles.pageWrap}>
      <section className={styles.stepShell}>
        <header className={styles.stepHeader}>
          <Link href="/" className={styles.stepBrand}>
            <Image
              src="/images/logo.png"
              alt=""
              width={64}
              height={36}
              style={{ objectFit: 'contain' }}
            />
            <span>Job Unicorn</span>
          </Link>
          <div className={styles.stepProgress}>
            {STEP_LABELS.map((label, i) => {
              const stepNum = i + 1;
              const isActive = stepNum === step;
              const isDone = stepNum < step;
              return (
                <div key={label} className={styles.stepDotGroup}>
                  <div
                    className={`${styles.stepDot} ${isDone ? styles.stepDotDone : ''} ${isActive ? styles.stepDotActive : ''}`}
                  >
                    {isDone ? '\u2713' : stepNum}
                  </div>
                  <span className={`${styles.stepDotLabel} ${isActive ? styles.stepDotLabelActive : ''}`}>
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </header>

        <div className={styles.stepBodyWrap}>
          <h1 className={styles.stepPageTitle}>{title}</h1>
          <p className={styles.speechBubble}>{subtitle}</p>
          {children}

          <div className={styles.navRow}>
            {showSkip ? (
              <Link href={nextHref ?? '/setup/step4'} className={styles.linkButton}>
                Skip This Step
              </Link>
            ) : (
              <Link href="/" className={styles.linkButton}>
                Home
              </Link>
            )}
            {backHref ? (
              <Link href={backHref} className={styles.ghostButton}>
                &larr; Back
              </Link>
            ) : (
              <span />
            )}
            {nextHref ? (
              <Link
                href={nextHref}
                className={`${styles.primaryButton} ${nextDisabled ? styles.disabled : ''}`}
                onClick={onNextClick}
                aria-disabled={nextDisabled}
                tabIndex={nextDisabled ? -1 : 0}
              >
                {nextLabel} &rarr;
              </Link>
            ) : null}
          </div>
        </div>
      </section>
    </main>
  );
}
