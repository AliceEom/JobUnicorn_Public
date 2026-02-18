import Link from 'next/link';
import Image from 'next/image';
import styles from './landing.module.css';

const DEMO_JOBS = [
  {
    company: 'Microsoft',
    logo: '/images/logo.png',
    title: 'Associate Product Manager',
    location: 'Seattle, WA',
    status: 'MUST APPLY',
    statusBg: '#d1fae5',
    statusColor: '#047857',
  },
  {
    company: 'Google',
    logo: '/images/logo.png',
    title: 'APM - New Grad',
    location: 'Mountain View, CA',
    status: 'MUST APPLY',
    statusBg: '#d1fae5',
    statusColor: '#047857',
  },
  {
    company: 'Stripe',
    logo: '/images/logo.png',
    title: 'Product Associate',
    location: 'Remote',
    status: 'MAYBE',
    statusBg: '#fef3c7',
    statusColor: '#92400e',
  },
  {
    company: 'Amazon',
    logo: '/images/logo.png',
    title: 'PM Intern - AWS',
    location: 'Seattle, WA',
    status: 'MUST APPLY',
    statusBg: '#d1fae5',
    statusColor: '#047857',
  },
];

export function DemoPreview() {
  return (
    <section className={`${styles.section} ${styles.demoPreview}`}>
      <div className={styles.sectionInner}>
        <div className={styles.demoContent}>
          <span className={`${styles.sectionLabel} ${styles.demoLabel}`}>
            See It In Action
          </span>
          <h2 className={styles.sectionTitle} style={{ textAlign: 'center' }}>
            Real results, zero setup
          </h2>
          <p className={styles.sectionSubtitle} style={{ textAlign: 'center', margin: '0 auto var(--ju-space-8)' }}>
            Try demo mode and preview the exact Notion-style tracker.
            <br />
            No OAuth setup required.
          </p>

          <div className={styles.demoMockup} style={{ background: '#191919', borderRadius: 12, overflow: 'hidden' }}>
            <div className={styles.demoMockupHeader}>
              <div className={styles.demoMockupDot} style={{ background: '#ff5f57' }} />
              <div className={styles.demoMockupDot} style={{ background: '#ffbd2e' }} />
              <div className={styles.demoMockupDot} style={{ background: '#28c840' }} />
            </div>
            <div style={{ display: 'flex', minHeight: 280 }}>
              {/* Notion-style sidebar */}
              <div style={{
                width: 180,
                background: '#202020',
                borderRight: '1px solid #2e2e2e',
                padding: '16px 12px',
                display: 'flex',
                flexDirection: 'column' as const,
                gap: 8,
                flexShrink: 0,
              }}>
                <div style={{ color: '#9b9b9b', fontSize: 11, fontWeight: 600, textTransform: 'uppercase' as const, letterSpacing: '0.05em', marginBottom: 4 }}>
                  Workspace
                </div>
                <div style={{ color: '#e0e0e0', fontSize: 13, padding: '4px 8px', borderRadius: 4, background: '#2e2e2e', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Image src="/images/logo.png" alt="" width={24} height={14} style={{ objectFit: 'contain' }} />
                  Job Unicorn Tracker
                </div>
                <div style={{ color: '#6b6b6b', fontSize: 13, padding: '4px 8px' }}>
                  All Jobs
                </div>
                <div style={{ color: '#6b6b6b', fontSize: 13, padding: '4px 8px' }}>
                  Must Apply
                </div>
                <div style={{ color: '#6b6b6b', fontSize: 13, padding: '4px 8px' }}>
                  Applied
                </div>
              </div>
              {/* Notion-style database view */}
              <div style={{ flex: 1, padding: '12px 16px' }}>
                {/* Column headers */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 120px 110px 100px',
                  gap: 8,
                  padding: '6px 8px',
                  borderBottom: '1px solid #2e2e2e',
                  color: '#6b6b6b',
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase' as const,
                  letterSpacing: '0.05em',
                }}>
                  <span>Role</span>
                  <span>Company</span>
                  <span>Location</span>
                  <span>Status</span>
                </div>
                {/* Job rows */}
                {DEMO_JOBS.map((job, i) => (
                  <div key={i} style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 120px 110px 100px',
                    gap: 8,
                    padding: '8px 8px',
                    borderBottom: '1px solid #2e2e2e',
                    alignItems: 'center',
                    fontSize: 13,
                  }}>
                    <span style={{ color: '#e0e0e0', fontWeight: 500 }}>{job.title}</span>
                    <span style={{ color: '#9b9b9b', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          width: 24,
                          height: 14,
                          borderRadius: 3,
                          backgroundImage: `url(${job.logo})`,
                          backgroundSize: 'contain',
                          backgroundRepeat: 'no-repeat',
                          backgroundPosition: 'center',
                          display: 'inline-block',
                        }}
                        aria-hidden
                      />
                      {job.company}
                    </span>
                    <span style={{ color: '#9b9b9b' }}>{job.location}</span>
                    <span
                      style={{
                        background: job.statusBg,
                        color: job.statusColor,
                        padding: '2px 8px',
                        borderRadius: 4,
                        fontSize: 11,
                        fontWeight: 600,
                        textAlign: 'center' as const,
                        whiteSpace: 'nowrap' as const,
                      }}
                    >
                      {job.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={styles.demoCta}>
            <Link href="/demo" className={styles.btnPrimary}>
              Try Demo Mode
            </Link>
          </div>
          <div className={styles.demoNote}>
            No signup required - see real results in 30 seconds
          </div>
        </div>
      </div>
    </section>
  );
}
