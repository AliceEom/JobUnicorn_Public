'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import styles from './header.module.css';

export function Header() {
  const pathname = usePathname();
  const isLanding = pathname === '/';

  return (
    <header className={`${styles.header} ${isLanding ? styles.headerTransparent : ''}`}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.brand}>
          <Image
            src="/images/logo.png"
            alt=""
            width={72}
            height={40}
            className={styles.brandIcon}
          />
          <span className={styles.brandText}>Job Unicorn</span>
        </Link>

        <nav className={styles.nav}>
          <Link href="/" className={styles.navLink}>
            Home
          </Link>
          <Link href="/demo" className={styles.navLinkDemo}>
            Try Demo
          </Link>
          <Link href="/setup/step1" className={styles.navCta}>
            Get Started
          </Link>
        </nav>
      </div>
    </header>
  );
}
