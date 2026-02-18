import styles from './landing.module.css';

const STEPS = [
  {
    num: 'Step 1',
    bubbleClass: 'howStepBubble1',
    icon: '📧',
    title: 'Connect Gmail',
    desc: 'Tell us which senders deliver your job alerts.',
  },
  {
    num: 'Step 2',
    bubbleClass: 'howStepBubble2',
    icon: '🎯',
    title: 'Set Preferences',
    desc: 'Choose role, location, and experience targets.',
  },
  {
    num: 'Step 3',
    bubbleClass: 'howStepBubble3',
    icon: '📝',
    title: 'Link Notion',
    desc: 'Create your Notion tracker and keep every lead in one place.',
  },
  {
    num: 'Step 4',
    bubbleClass: 'howStepBubble4',
    icon: '✅',
    title: 'Get Results',
    desc: 'Run once and review your shortlist immediately.',
  },
];

export function HowItWorksRedesign() {
  return (
    <section className={`${styles.section} ${styles.howItWorks}`}>
      <div className={styles.sectionInner}>
        <div style={{ textAlign: 'center' }}>
          <span className={`${styles.sectionLabel} ${styles.howLabel}`}>
            How It Works
          </span>
          <h2 className={styles.sectionTitle} style={{ textAlign: 'center' }}>
            Up and running in 4 simple steps
          </h2>
          <p className={styles.sectionSubtitle} style={{ textAlign: 'center', margin: '0 auto var(--ju-space-10)' }}>
            From setup to your first curated job list in under 5 minutes.
          </p>
        </div>

        <div className={styles.howSteps}>
          {STEPS.map((step, i) => (
            <div key={i} className={styles.howStep}>
              <div className={`${styles.howStepBubble} ${styles[step.bubbleClass as keyof typeof styles]}`}>
                <span aria-hidden>{step.icon}</span>
              </div>
              <div className={styles.howStepNumber}>{step.num}</div>
              <div className={styles.howStepTitle}>{step.title}</div>
              <div className={styles.howStepDesc}>{step.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
