import Link from 'next/link';
import Image from 'next/image';
import styles from './landing.module.css';

export function Hero() {
  return (
    <section className={styles.hero}>
      {/* Floating decorative blobs */}
      <div className={`${styles.heroDecor} ${styles.heroDecor1}`} />
      <div className={`${styles.heroDecor} ${styles.heroDecor2}`} />
      <div className={`${styles.heroDecor} ${styles.heroDecor3}`} />

      <div className={styles.heroInner}>
        <div className={styles.heroMascot}>
          <Image
            src="/images/logo.png"
            alt="Job Unicorn mascot"
            width={1834}
            height={1024}
            className={styles.heroMascotImage}
            priority
          />
        </div>

        <div className={styles.heroBrandText}>Job Unicorn</div>

        <h1 className={styles.heroTitle}>
          Stop chasing job posts.
          <br />
          <span className={styles.heroGradientText}>Let your unicorn bring them.</span>
        </h1>

        <p className={styles.heroSubtitle}>
          Stop spending hours searching for roles that do not fit.
          <br />
          Wake up to a Notion list of filtered roles you can apply to right now.
          <br />
          Focus on your growth and your applications.
          <br />
          The unicorn handles the repetitive search work.
        </p>

        <div className={styles.heroCtas}>
          <Link href="/setup/step1" className={styles.btnPrimary}>
            Get Started Free
          </Link>
          <Link href="/demo" className={styles.btnDemo}>
            Try Demo
          </Link>
        </div>
      </div>
    </section>
  );
}
