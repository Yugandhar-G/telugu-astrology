import { describe, expect, it } from 'vitest';
import { AUTH_MESSAGES, loginErrorMessage, loginFormView, safeNextPath } from '@/lib/auth/messages';

describe('login client helpers', () => {
  it('maps login statuses to the specified messages', () => {
    expect(loginErrorMessage(401)).toBe('Invalid email or password');
    expect(loginErrorMessage(429)).toBe('Too many attempts. Try again later.');
    expect(loginErrorMessage(503)).toBe('Login is not configured on this server.');
    expect(loginErrorMessage(500)).toBe('Login failed');
    expect(loginErrorMessage(0)).toBe('Login failed');
  });

  it.each([
    ['/dashboard/saved', '/dashboard/saved'],
    ['/dashboard/kundali?x=1', '/dashboard/kundali?x=1'],
    [null, '/dashboard/panchang'],
    ['', '/dashboard/panchang'],
    ['https://evil.example/dashboard', '/dashboard/panchang'],
    ['//evil.example', '/dashboard/panchang'],
    ['/dashboard//evil.example', '/dashboard/panchang'],
    ['/dashboard\\evil', '/dashboard/panchang'],
    ['/login', '/dashboard/panchang'],
  ])('safeNextPath(%j) -> %s', (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it('login form: not configured disables submit and does not repeat the banner text (UX M2)', () => {
    const notConfigured = AUTH_MESSAGES.notConfigured.en;
    expect(loginFormView({ sessionLoading: false, configured: false, error: null })).toEqual({
      showNotConfigured: true,
      submitDisabled: true,
      error: null,
    });
    // A 503 from an earlier submit sets the same text as the banner: shown once.
    expect(loginFormView({ sessionLoading: false, configured: false, error: notConfigured }).error).toBeNull();
    // While the session check runs, nothing is disabled and no banner flashes in.
    expect(loginFormView({ sessionLoading: true, configured: true, error: null })).toEqual({
      showNotConfigured: false,
      submitDisabled: false,
      error: null,
    });
    expect(loginFormView({ sessionLoading: false, configured: true, error: 'Invalid email or password' })).toEqual({
      showNotConfigured: false,
      submitDisabled: false,
      error: 'Invalid email or password',
    });
  });
});
