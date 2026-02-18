import styles from './landing.module.css';

const FEATURES = [
  {
    icon: '📧',
    bg: 'linear-gradient(135deg, var(--ju-purple-50), var(--ju-purple-100))',
    title: 'Auto-Scan Emails',
    desc: 'Connect Gmail and scan your job alert emails automatically.',
  },
  {
    icon: '🎯',
    bg: 'linear-gradient(135deg, var(--ju-pink-50), var(--ju-pink-100))',
    title: 'AI-Powered Filtering',
    desc: 'Filter each posting into MUST APPLY, MAYBE, or SKIP using your preferences.',
  },
  {
    icon: '📝',
    bg: 'linear-gradient(135deg, var(--ju-blue-50), var(--ju-blue-100))',
    title: 'Delivered to Notion',
    desc: 'Send ready-to-apply jobs into your Notion tracker automatically.',
  },
];

export function SolutionSection() {
  return (
    <section className={`${styles.section} ${styles.solution}`}>
      <div className={styles.sectionInner}>
        <span className={`${styles.sectionLabel} ${styles.solutionLabel}`}>
          The Solution
        </span>
        <h2 className={styles.sectionTitle}>
          Wake up to only the jobs you can apply to now.
          <br />
          The unicorn filters overnight.
          <br />
          Your Notion tracker is ready when you wake up.
        </h2>
        <p className={styles.sectionSubtitle}>
          You focus on applications.
          <br />
          Job Unicorn handles the repetitive work.
        </p>

        <div className={styles.solutionCompare}>
          <div className={styles.solutionBefore}>
            <span className={`${styles.solutionCompareLabel} ${styles.solutionBeforeLabel}`}>
              Before
            </span>
            <div className={styles.solutionCompareTime}>2-3 hours</div>
            <ul className={styles.solutionCompareList}>
              <li><span style={{ color: 'var(--ju-red-500)' }}>&#10007;</span> Manually checking 50+ emails</li>
              <li><span style={{ color: 'var(--ju-red-500)' }}>&#10007;</span> Reading every job description</li>
              <li><span style={{ color: 'var(--ju-red-500)' }}>&#10007;</span> Copy-pasting to Notion</li>
              <li><span style={{ color: 'var(--ju-red-500)' }}>&#10007;</span> Missing deadlines</li>
            </ul>
          </div>
          <div className={styles.solutionAfter}>
            <span className={`${styles.solutionCompareLabel} ${styles.solutionAfterLabel}`}>
              After
            </span>
            <div className={styles.solutionCompareTime} style={{ color: 'var(--ju-purple)' }}>
              5 minutes
            </div>
            <ul className={styles.solutionCompareList}>
              <li><span style={{ color: 'var(--ju-green-500)' }}>&#10003;</span> Auto-scanned inbox</li>
              <li><span style={{ color: 'var(--ju-green-500)' }}>&#10003;</span> AI-filtered results</li>
              <li><span style={{ color: 'var(--ju-green-500)' }}>&#10003;</span> Auto-added to Notion</li>
              <li><span style={{ color: 'var(--ju-green-500)' }}>&#10003;</span> Prioritized by deadline</li>
            </ul>
          </div>
        </div>

        <div className={styles.solutionFeatures}>
          {FEATURES.map((f, i) => (
            <div key={i} className={styles.solutionFeatureCard}>
              <div className={styles.solutionFeatureIcon} style={{ background: f.bg }}>
                <span role="img" aria-label={f.title}>{f.icon}</span>
              </div>
              <div className={styles.solutionFeatureTitle}>{f.title}</div>
              <div className={styles.solutionFeatureDesc}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
