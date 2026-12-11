import type { Metadata } from 'next';
import TermsClient from '@/components/legal/TermsClient';

export const metadata: Metadata = {
  title: 'Terms & Conditions',
  description:
    'Read the Terms & Conditions governing website use, customer accounts, orders, M-Pesa and COD payments, and purchases under Kenyan law.',
  alternates: {
    canonical: '/terms-and-conditions/',
  },
};

export default function TermsAndConditionsPage() {
  return <TermsClient />;
}
