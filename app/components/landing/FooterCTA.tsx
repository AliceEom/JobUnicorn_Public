import Link from 'next/link';
import styles from './landing.module.css';

export function FooterCTA() {
  return (
    <section className={`${styles.section} ${styles.footerCta}`}>
      <div className={styles.sectionInner}>
        <h2 className={styles.footerCtaTitle}>
          Let the unicorn do the heavy lifting.
          <br />
          Wake up to jobs you can apply to right away.
        </h2>
        <p className={styles.footerCtaSubtitle}>
          Set up in minutes.
          <br />
          Start applying to best-fit jobs today.
        </p>
        <div className={styles.footerCtaBtns}>
          <Link href="/setup/step1" className={styles.btnPrimaryWhite}>
            Get Started Free
          </Link>
          <Link href="/demo" className={styles.btnOutlineWhite}>
            Try Demo First
          </Link>
        </div>
      </div>
    </section>
  );
}
