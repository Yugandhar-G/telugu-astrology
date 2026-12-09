import { describe, expect, it } from 'vitest';
import { loginErrorMessage, safeNextPath } from '@/lib/auth/messages';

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
});
