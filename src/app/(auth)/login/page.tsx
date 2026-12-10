'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { AUTH_MESSAGES, loginFormView, safeNextPath, teluguFor } from '@/lib/auth/messages';
import { Button } from '@/components/shared/Button';
import { TELUGU_LABELS } from '@/lib/constants/telugu-labels';
import { TeluguText } from '@/components/shared/TeluguText';

export default function LoginPage() {
  const { signIn, configured, loading: sessionLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const view = loginFormView({ sessionLoading, configured, error });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (view.submitDisabled) return;
    setError(null);
    setLoading(true);

    try {
      await signIn(email, password);
      // Read ?next= here (not useSearchParams) so the page needs no Suspense boundary.
      const next = new URLSearchParams(window.location.search).get('next');
      window.location.assign(safeNextPath(next));
    } catch (err) {
      setError(err instanceof Error ? err.message : AUTH_MESSAGES.loginFailed.en);
      setLoading(false);
    }
  }

  return (
    <div className="max-w-md w-full space-y-8">
      <div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
          <TeluguText>{TELUGU_LABELS.auth.login}</TeluguText>
        </h2>
      </div>
      <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
        {view.showNotConfigured && (
          <div role="alert" className="bg-yellow-50 border border-yellow-300 text-yellow-800 px-4 py-3 rounded">
            <p>
              <TeluguText>{AUTH_MESSAGES.notConfigured.te}</TeluguText>
            </p>
            <p className="text-sm">{AUTH_MESSAGES.notConfigured.en}</p>
          </div>
        )}
        {view.error && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {teluguFor(view.error) && (
              <p>
                <TeluguText>{teluguFor(view.error)}</TeluguText>
              </p>
            )}
            <p className="text-sm">{view.error}</p>
          </div>
        )}
        <div className="rounded-md shadow-sm -space-y-px">
          <div>
            <label htmlFor="email" className="sr-only">
              {TELUGU_LABELS.auth.email}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 focus:z-10 sm:text-sm"
              placeholder={TELUGU_LABELS.auth.email}
            />
          </div>
          <div>
            <label htmlFor="password" className="sr-only">
              {TELUGU_LABELS.auth.password}
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="appearance-none rounded-none relative block w-full px-3 py-2 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-b-md focus:outline-none focus:ring-primary-500 focus:border-primary-500 focus:z-10 sm:text-sm"
              placeholder={TELUGU_LABELS.auth.password}
            />
          </div>
        </div>

        <div>
          <Button
            type="submit"
            variant="primary"
            className="w-full"
            isLoading={loading}
            disabled={view.submitDisabled}
          >
            <TeluguText>{TELUGU_LABELS.auth.login}</TeluguText>
          </Button>
        </div>

        <div className="text-center">
          <p className="text-sm text-gray-600">
            <TeluguText>For account access, please contact the administrator.</TeluguText>
          </p>
        </div>
      </form>
    </div>
  );
}
