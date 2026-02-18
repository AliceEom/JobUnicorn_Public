import styles from './landing.module.css';

const PAIN_STEPS = [
  {
    icon: '📬',
    title: 'Email Overload',
    desc: '50+ job alert emails flooding your inbox daily',
  },
  {
    icon: '🔍',
    title: 'Manual Filtering',
    desc: 'Reading each posting to check requirements',
  },
  {
    icon: '📋',
    title: 'Copy to Notion',
    desc: 'Manually adding qualified jobs to your tracker',
  },
  {
    icon: '📅',
    title: 'Deadline Tracking',
    desc: 'Keeping track of which ones to apply to first',
  },
];

export function ProblemSection() {
  return (
    <section className={`${styles.section} ${styles.problem}`}>
      <div className={styles.sectionInner}>
        <span className={`${styles.sectionLabel} ${styles.problemLabel}`}>
          The Problem
        </span>
        <h2 className={styles.sectionTitle}>
          Stop spending time every day just to find jobs you can apply to.
        </h2>
        <p className={styles.sectionSubtitle}>
          Every day, job seekers repeat the same exhausting cycle:
          <br />
          digging through emails.
          <br />
          checking requirements.
          <br />
          manually organizing everything.
        </p>

        <div className={styles.problemFlow}>
          {PAIN_STEPS.map((step, i) => (
            <div key={i} className={styles.problemFlowCard}>
              <div className={styles.problemFlowIcon}>{step.icon}</div>
              <div className={styles.problemFlowTitle}>{step.title}</div>
              <div className={styles.problemFlowDesc}>{step.desc}</div>
            </div>
          ))}
        </div>

        <div className={styles.problemStat}>
          <div className={styles.problemStatNumber}>2-3 hrs</div>
          <div className={styles.problemStatLabel}>
            spent daily on repetitive job search tasks
          </div>
        </div>

        <div className={styles.problemTransition}>
          There&apos;s a better way...
        </div>
        <div className={styles.problemArrow} aria-hidden>&#8595;</div>
      </div>
    </section>
  );
}
