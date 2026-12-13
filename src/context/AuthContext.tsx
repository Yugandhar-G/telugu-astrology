'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { loginErrorMessage } from '@/lib/auth/messages';

// Thin client over the server session (httpOnly cookie). It never sees a
// credential or token; it only asks /api/auth/session what the state is.

interface SessionUser {
  id: 'owner';
}

interface AuthContextType {
  user: SessionUser | null;
  /** false when the server has no auth env vars (login cannot work). */
  configured: boolean;
  loading: boolean;
  /** Resolves on success; throws Error with a user-facing message otherwise. */
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface SessionResponse {
  success?: boolean;
  data?: { configured?: boolean; authenticated?: boolean };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((res) => res.json() as Promise<SessionResponse>)
      .then((body) => {
        if (cancelled) return;
        setConfigured(body.data?.configured !== false);
        setUser(body.data?.authenticated ? { id: 'owner' } : null);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    let res: Response;
    try {
      res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
        cache: 'no-store',
      });
    } catch {
      throw new Error(loginErrorMessage(0));
    }
    if (!res.ok) {
      if (res.status === 503) setConfigured(false);
      throw new Error(loginErrorMessage(res.status));
    }
    setUser({ id: 'owner' });
  }, []);

  const signOut = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST', cache: 'no-store' });
    } finally {
      setUser(null);
      window.location.assign('/login');
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, configured, loading, signIn, signOut }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
