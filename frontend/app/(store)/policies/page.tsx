import type { Metadata } from 'next';
import PoliciesClient from '@/components/legal/PoliciesClient';

export const metadata: Metadata = {
  title: 'Store Policies',
  description:
    'Read our Privacy & Data Protection, Warranty, Returns & Refunds, Shipping & Delivery, Cancellation, Exchange, and Product Authenticity policies.',
  alternates: {
    canonical: '/policies/',
  },
};

export default function PoliciesPage() {
  return <PoliciesClient />;
}
