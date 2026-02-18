import styles from './landing.module.css';

const TESTIMONIALS = [
  {
    quote: "I used to spend 3 hours every morning going through job emails. Now Job Unicorn does it in under a minute. I just open Notion and start applying!",
    name: 'Sarah K.',
    role: 'Recent CS Graduate, Seattle',
    avatarBg: 'var(--ju-purple)',
    initial: 'S',
  },
  {
    quote: "The MUST APPLY vs MAYBE filtering is genius. It helped me prioritize and I landed interviews at 3 companies in my first week using it.",
    name: 'James L.',
    role: 'Career Switcher, San Francisco',
    avatarBg: 'var(--ju-pink)',
    initial: 'J',
  },
  {
    quote: "Setting up took less than 5 minutes. Connected my Gmail, set my preferences, and boom - a perfectly organized job list in my Notion. Magic!",
    name: 'Mia C.',
    role: 'MBA Student, New York',
    avatarBg: 'var(--ju-blue)',
    initial: 'M',
  },
];

export function TestimonialsSection() {
  return (
    <section className={`${styles.section} ${styles.testimonials}`}>
      <div className={styles.sectionInner}>
        <div style={{ textAlign: 'center' }}>
          <span className={`${styles.sectionLabel} ${styles.testimonialsLabel}`}>
            What People Say
          </span>
          <h2 className={styles.sectionTitle} style={{ textAlign: 'center' }}>
            Loved by job seekers
          </h2>
          <p className={styles.sectionSubtitle} style={{ textAlign: 'center', margin: '0 auto var(--ju-space-10)' }}>
            Join hundreds of job seekers who save hours every day with Job Unicorn.
          </p>
        </div>

        <div className={styles.testimonialsGrid}>
          {TESTIMONIALS.map((t, i) => (
            <div key={i} className={styles.testimonialCard}>
              <div className={styles.testimonialStars}>
                &#9733;&#9733;&#9733;&#9733;&#9733;
              </div>
              <div className={styles.testimonialQuote}>
                &ldquo;{t.quote}&rdquo;
              </div>
              <div className={styles.testimonialAuthor}>
                <div className={styles.testimonialAvatar} style={{ background: t.avatarBg }}>
                  {t.initial}
                </div>
                <div>
                  <div className={styles.testimonialName}>{t.name}</div>
                  <div className={styles.testimonialRole}>{t.role}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
