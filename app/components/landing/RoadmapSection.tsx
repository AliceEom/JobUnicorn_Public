import styles from './landing.module.css';

const PHASES = [
  {
    label: 'Available Now',
    labelColor: 'var(--ju-green-500)',
    title: 'MVP - Smart Email Filtering',
    dotActive: true,
    features: [
      { icon: '📧', text: 'Gmail scanning' },
      { icon: '🤖', text: 'AI-powered filtering' },
      { icon: '📋', text: 'Notion auto-export' },
      { icon: '🎯', text: 'MUST APPLY / MAYBE / SKIP' },
      { icon: '📥', text: 'CSV download' },
    ],
  },
  {
    label: 'Coming Soon',
    labelColor: 'var(--ju-purple)',
    title: 'Multi-Source Scraping',
    dotActive: false,
    features: [
      { icon: '🔗', text: 'LinkedIn direct integration' },
      { icon: '💼', text: 'Indeed & Glassdoor scraping' },
      { icon: '📮', text: 'Outlook & Naver mail' },
      { icon: '⏰', text: 'Scheduled daily auto-runs' },
    ],
  },
  {
    label: 'In Development',
    labelColor: 'var(--ju-pink)',
    title: 'Smart Dashboard & Learning',
    dotActive: false,
    features: [
      { icon: '📊', text: 'Built-in job tracker dashboard' },
      { icon: '📝', text: 'AI resume optimization per JD' },
      { icon: '🧠', text: 'Learns from your apply and skip behavior' },
      { icon: '🔧', text: 'Simpler Gmail and Notion connection for everyone' },
    ],
  },
  {
    label: 'Vision',
    labelColor: 'var(--ju-blue-500)',
    title: 'Full Automation & n8n',
    dotActive: false,
    features: [
      { icon: '🌏', text: 'All language support' },
      { icon: '👤', text: 'User accounts & profiles' },
      { icon: '🚀', text: 'One-click apply packages' },
      { icon: '⚙️', text: 'n8n workflow automation' },
    ],
  },
];

export function RoadmapSection() {
  return (
    <section className={`${styles.section} ${styles.roadmap}`}>
      <div className={styles.sectionInner}>
        <span className={`${styles.sectionLabel} ${styles.roadmapLabel}`}>
          Roadmap
        </span>
        <h2 className={styles.sectionTitle}>What&apos;s coming next</h2>
        <p className={styles.sectionSubtitle}>
          We&apos;re just getting started.
          <br />
          Here is the roadmap for smarter filtering and easier integrations.
        </p>

        <div className={styles.roadmapTimeline}>
          {PHASES.map((phase, i) => (
            <div key={i} className={styles.roadmapPhase}>
              <div
                className={`${styles.roadmapDot} ${phase.dotActive ? styles.roadmapDotActive : styles.roadmapDotFuture}`}
              />
              <div className={styles.roadmapPhaseLabel} style={{ color: phase.labelColor }}>
                {phase.label}
              </div>
              <div className={styles.roadmapPhaseTitle}>{phase.title}</div>
              <div className={styles.roadmapFeatures}>
                {phase.features.map((f, j) => (
                  <span key={j} className={styles.roadmapFeatureTag}>
                    {f.icon} {f.text}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
