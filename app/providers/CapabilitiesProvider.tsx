'use client';
import React, { createContext, useContext, useState, ReactNode } from 'react';
import type { CapabilitiesState } from '@/lib/capabilities';

interface CapabilitiesContextValue {
  state: CapabilitiesState;
  refresh: () => Promise<void>;
}

const CapabilitiesContext = createContext<CapabilitiesContextValue | undefined>(undefined);

export function useCapabilities() {
  const ctx = useContext(CapabilitiesContext);
  if (!ctx) throw new Error('CapabilitiesContext not found');
  return ctx;
}

export function CapabilitiesProvider({ initialState, children }: { initialState: CapabilitiesState; children: ReactNode }) {
  const [state, setState] = useState<CapabilitiesState>(initialState);

  const refresh = async () => {
    try {
      const res = await fetch('/api/capabilities', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as CapabilitiesState;
      setState(json);
    } catch (err) {
      console.warn('[capabilities] refresh failed, keeping previous state', err);
    }
  };

  return (
    <CapabilitiesContext.Provider value={{ state, refresh }}>
      {children}
    </CapabilitiesContext.Provider>
  );
}
