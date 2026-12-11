import type { Metadata } from 'next';
import CustomerSupportClient from '@/components/support/CustomerSupportClient';

export const metadata: Metadata = {
  title: 'Customer Support',
  description:
    'Get customer assistance for orders, M-Pesa payments, shipping across Kenya, returns, warranty claims, repairs, and FAQs.',
  alternates: {
    canonical: '/customer-support/',
  },
};

export default function CustomerSupportPage() {
  return <CustomerSupportClient />;
}
