import type { Metadata } from 'next';
import CookieSessionClient from '@/components/legal/CookieSessionClient';

export const metadata: Metadata = {
  title: 'Cookie & Session Policy',
  description:
    'Understand how cookies, browser storage, authentication tokens, and login sessions work, and manage your cookie preferences.',
  alternates: {
    canonical: '/cookie-session-policy/',
  },
};

export default function CookieSessionPolicyPage() {
  return <CookieSessionClient />;
}
