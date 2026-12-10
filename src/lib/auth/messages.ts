// User-facing auth messages (Telugu + English). Client-safe: no imports.
// The spec places the Telugu strings under TELUGU_LABELS.auth; that file is
// owned by another unit, so they live here until the orchestrator moves them.

export const AUTH_MESSAGES = {
  invalidCredentials: { te: 'ఇమెయిల్ లేదా పాస్‌వర్డ్ తప్పు', en: 'Invalid email or password' },
  tooManyAttempts: {
    te: 'చాలా ఎక్కువ ప్రయత్నాలు. కొద్దిసేపటి తర్వాత మళ్ళీ ప్రయత్నించండి.',
    en: 'Too many attempts. Try again later.',
  },
  notConfigured: { te: 'ఈ సర్వర్‌లో లాగిన్ ఇంకా సెటప్ చేయలేదు.', en: 'Login is not configured on this server.' },
  loginFailed: { te: 'లాగిన్ విఫలమైంది', en: 'Login failed' },
  sessionExpired: {
    te: 'సెషన్ ముగిసింది. దయచేసి మళ్ళీ లాగిన్ అవ్వండి.',
    en: 'Session expired - please log in again.',
  },
} as const;

/** English message for a failed POST /api/auth/login, by HTTP status (R-SEC-10). */
export function loginErrorMessage(status: number): string {
  switch (status) {
    case 401:
      return AUTH_MESSAGES.invalidCredentials.en;
    case 429:
      return AUTH_MESSAGES.tooManyAttempts.en;
    case 503:
      return AUTH_MESSAGES.notConfigured.en;
    default:
      return AUTH_MESSAGES.loginFailed.en;
  }
}

/** Telugu counterpart of an English AUTH_MESSAGES text, or null. */
export function teluguFor(en: string): string | null {
  const entry = Object.values(AUTH_MESSAGES).find((m) => m.en === en);
  return entry ? entry.te : null;
}

export const DEFAULT_AFTER_LOGIN = '/dashboard/panchang';

/**
 * Post-login destination from a `?next=` value. Only same-site dashboard paths
 * are accepted (no `//` or `\`, which browsers may treat as another origin).
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/dashboard') || next.includes('//') || next.includes('\\')) {
    return DEFAULT_AFTER_LOGIN;
  }
  return next;
}

/** Login page URL that returns to `path` (a dashboard path) after login. */
export function loginUrlFor(path: string): string {
  return `/login?next=${encodeURIComponent(safeNextPath(path))}`;
}

/**
 * What the login form shows. When the server has no auth env vars the banner
 * explains it, the submit button is disabled, and a "not configured" error from
 * an earlier submit is not repeated in a second alert.
 */
export function loginFormView(state: { sessionLoading: boolean; configured: boolean; error: string | null }): {
  showNotConfigured: boolean;
  submitDisabled: boolean;
  error: string | null;
} {
  const showNotConfigured = !state.sessionLoading && !state.configured;
  const duplicate = showNotConfigured && state.error === AUTH_MESSAGES.notConfigured.en;
  return { showNotConfigured, submitDisabled: showNotConfigured, error: duplicate ? null : state.error };
}
