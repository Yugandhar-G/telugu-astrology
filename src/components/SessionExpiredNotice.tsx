import React from 'react';
import { AUTH_MESSAGES, loginUrlFor } from '@/lib/auth/messages';

/** Shown when a drive call returns 401: the only useful action is to log in again. */
export function SessionExpiredNotice({ returnTo }: { returnTo: string }) {
  return (
    <div role="alert" className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded mb-4">
      <p className="font-telugu">{AUTH_MESSAGES.sessionExpired.te}</p>
      <p>{AUTH_MESSAGES.sessionExpired.en}</p>
      <a
        href={loginUrlFor(returnTo)}
        className="inline-block mt-2 font-semibold text-primary-600 underline focus:outline-none focus:ring-2 focus:ring-primary-500"
      >
        <span className="font-telugu">లాగిన్</span> / Log in
      </a>
    </div>
  );
}
