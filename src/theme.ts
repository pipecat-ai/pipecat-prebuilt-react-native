import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

import { Session, type SessionState } from './model/session';
import { useStore } from './model/store';

export type Theme = {
  dark: boolean;
  background: string;
  surface: string;
  surfaceRaised: string;
  text: string;
  secondaryText: string;
  border: string;
  accent: string;
  onAccent: string;
  danger: string;
  success: string;
  warning: string;
  inactive: string;
};

const light: Theme = {
  dark: false,
  background: '#f2f2f7',
  surface: '#ffffff',
  surfaceRaised: '#e9e9ef',
  text: '#111111',
  secondaryText: '#6b6b73',
  border: '#d6d6dc',
  accent: '#2563eb',
  onAccent: '#ffffff',
  danger: '#dc2626',
  success: '#16a34a',
  warning: '#f59e0b',
  inactive: '#4b5563',
};

const dark: Theme = {
  dark: true,
  background: '#000000',
  surface: '#1c1c1e',
  surfaceRaised: '#2c2c2e',
  text: '#f5f5f7',
  secondaryText: '#a1a1aa',
  border: '#3a3a3c',
  accent: '#3b82f6',
  onAccent: '#ffffff',
  danger: '#ef4444',
  success: '#22c55e',
  warning: '#f59e0b',
  inactive: '#52525b',
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession outside SessionContext');
  return session;
}

/** A piece of the session's state, re-rendering when it changes. */
export function useSessionState<S>(select: (state: SessionState) => S): S {
  return useStore(useSession().store, select);
}
