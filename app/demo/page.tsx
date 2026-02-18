'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useDemoMode } from '@/app/components/DemoModeContext';
import { saveSetup } from '@/app/components/setupStorage';
import type { SetupData } from '@/app/components/types';

const DEMO_SETUP: SetupData = {
  gmailAddress: 'demo@jobseeker.com',
  senderPatterns: [
    'jobs@linkedin.com',
    'noreply@indeed.com',
    'alerts@glassdoor.com',
  ],
  subjectPatterns: ['job alert', 'new jobs', 'careers'],
  scanHours: 168,
  scanMax: 200,
  filter: {
    companyKeywords: [],
    roleKeywords: ['Product Manager', 'Associate Product Manager', 'APM', 'Software Engineer'],
    startDate: '',
    locations: ['Seattle, WA', 'Remote (anywhere)', 'San Francisco, CA'],
    customLocations: [],
    educationLevels: ["Bachelor's degree"],
    experienceLevels: ['0-3 years'],
    skills: ['SQL', 'Python', 'Product Strategy', 'Data Analysis'],
    experienceKeywords: ['product', 'agile', 'roadmap'],
    deadlineFrom: '',
    deadlineTo: '',
    postedFrom: '',
    postedTo: '',
    postedWithin: '7d',
    jdUrlKeywords: [],
    excludeKeywords: ['Senior', 'Director', 'Staff', 'Principal'],
  },
  notion: {
    token: 'demo-token',
    databaseId: 'demo-db-1',
    parentPageId: '',
    connected: true,
    templateColumns: [
      'Role', 'Company', 'Location', 'Experience',
      'Education', 'Skills', 'Deadline', 'Posted', 'JD URL', 'Status',
    ],
  },
  analysis: {
    mode: 'llm_hybrid',
    promptVersion: 'v2',
  },
  scheduleMode: 'manual',
  scheduleTime: '09:00',
};

export default function DemoEntryPage() {
  const router = useRouter();
  const { enterDemo } = useDemoMode();

  useEffect(() => {
    enterDemo();
    saveSetup(DEMO_SETUP);
    router.replace('/setup/step1');
  }, [enterDemo, router]);

  return (
    <main style={{
      minHeight: '60vh',
      display: 'grid',
      placeItems: 'center',
      fontFamily: 'var(--ju-font-heading)',
      fontSize: 20,
      color: 'var(--ju-muted)',
    }}>
      Loading demo mode...
    </main>
  );
}
