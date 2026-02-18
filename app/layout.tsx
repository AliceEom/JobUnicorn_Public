import type { Metadata } from 'next';
import { DemoModeProvider } from '@/app/components/DemoModeContext';
import { DemoBanner } from '@/app/components/DemoBanner';
import { Header } from '@/app/components/Header';
import './globals.css';

export const metadata: Metadata = {
  title: 'Job Unicorn - Your Magical Job Hunt Companion',
  description:
    'Stop spending hours searching for jobs. Job Unicorn filters your inbox and delivers ready-to-apply roles to your Notion.',
  openGraph: {
    title: 'Job Unicorn',
    description: 'Your magical job hunting companion',
    siteName: 'Job Unicorn',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DemoModeProvider>
          <DemoBanner />
          <Header />
          {children}
        </DemoModeProvider>
      </body>
    </html>
  );
}
