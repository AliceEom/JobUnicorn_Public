'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

const DEMO_MODE_KEY = 'job_unicorn_demo_mode';
const noop = () => undefined;

interface DemoModeValue {
  isDemoMode: boolean;
  enterDemo: () => void;
  exitDemo: () => void;
}

const DemoModeContext = createContext<DemoModeValue>({
  isDemoMode: false,
  enterDemo: noop,
  exitDemo: noop,
});

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const [isDemoMode, setIsDemoMode] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsDemoMode(window.localStorage.getItem(DEMO_MODE_KEY) === 'true');
    }
  }, []);

  const enterDemo = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(DEMO_MODE_KEY, 'true');
    }
    setIsDemoMode(true);
  }, []);

  const exitDemo = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(DEMO_MODE_KEY);
      // Clear demo run results
      window.localStorage.removeItem('job_unicorn_run_v1');
      window.sessionStorage.removeItem('job_unicorn_run_v1');
    }
    setIsDemoMode(false);
  }, []);

  const value = useMemo(() => ({ isDemoMode, enterDemo, exitDemo }), [isDemoMode, enterDemo, exitDemo]);

  return (
    <DemoModeContext.Provider value={value}>
      {children}
    </DemoModeContext.Provider>
  );
}

export function useDemoMode() {
  return useContext(DemoModeContext);
}
