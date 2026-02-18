import Image from 'next/image';
import styles from './landing.module.css';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerBrand}>
          <Image
            src="/images/logo.png"
            alt=""
            width={60}
            height={34}
            className={styles.footerBrandIcon}
          />
          Job Unicorn
        </div>

        <div className={styles.footerLinks}>
          <a href="https://github.com" target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href="https://www.linkedin.com/in/aliceeom" target="_blank" rel="noreferrer">
            www.linkedin.com/in/aliceeom
          </a>
          <a href="#privacy">Privacy</a>
          <a href="#contact">Contact</a>
        </div>
      </div>
      <div className={styles.footerCopy}>
        Built with magic by Job Unicorn.
      </div>
    </footer>
  );
}
