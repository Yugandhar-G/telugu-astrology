import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSessionSecret } from '@/lib/auth/config';
import { SESSION_COOKIE, verifySession } from '@/lib/auth/session';

// Server-side gate (defense in depth behind src/middleware.ts).
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const secret = getSessionSecret();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!secret || !(await verifySession(token, secret))) redirect('/login');

  return <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">{children}</div>;
}
