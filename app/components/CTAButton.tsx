import Link from 'next/link';
import styles from '@/app/unicorn.module.css';

interface CTAButtonProps {
  href: string;
  label: string;
}

export function CTAButton({ href, label }: CTAButtonProps) {
  return (
    <Link href={href} className={styles.primaryButton}>
      {label}
    </Link>
  );
}
