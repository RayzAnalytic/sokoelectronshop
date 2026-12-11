import type { SupportCategory } from '@/lib/api';

export interface HelpArticleItem {
  id: string;
  question: string;
  answer: string;
  keywords: string;
  relatedLabel?: string;
  relatedHref?: string;
  isPopular?: boolean;
}

export interface HelpCategoryBlock {
  slug: string;
  name: string;
  faqGroup:
    | 'shopping'
    | 'orders'
    | 'payments'
    | 'delivery'
    | 'returns'
    | 'warranty'
    | 'accounts'
    | 'technical';
  description: string;
  iconName:
    | 'ShoppingBag'
    | 'CreditCard'
    | 'Truck'
    | 'RotateCcw'
    | 'ShieldCheck'
    | 'UserCheck'
    | 'Cpu'
    | 'Wrench';
  items: HelpArticleItem[];
}

export const VERIFIED_STORE_CONTACT = {
  name: 'RAZE STORE',
  phoneDisplay: '0116 103 872',
  phoneHref: 'tel:+254116103872',
  whatsappDigits: '254116103872',
  email: 'support@razestore.co.ke',
  address: "Batian Building, Gakere Street (Opp. Safaricom / Bhai's Pub), Nyeri, Kenya",
  hours: 'Mon – Sat: 8:00 AM – 7:00 PM (Sunday: Closed)',
};

export const ORDER_ISSUE_OPTIONS = [
  {
    id: 'confirmation_issue',
    label: 'Order confirmation issue',
    description: 'Placed an order but did not receive confirmation details or email.',
    category: 'orders' as SupportCategory,
  },
  {
    id: 'pending_order',
    label: 'Pending order',
    description: 'Order status has remained pending longer than expected.',
    category: 'orders' as SupportCategory,
  },
  {
    id: 'failed_payment',
    label: 'Failed payment / M-Pesa issue',
    description: 'STK Push timed out, failed, or funds were deducted without confirmation.',
    category: 'payments' as SupportCategory,
  },
  {
    id: 'delayed_delivery',
    label: 'Delayed delivery',
    description: 'Shipment has passed the estimated delivery timeframe.',
    category: 'delivery' as SupportCategory,
  },
  {
    id: 'missing_order',
    label: 'Missing order or item',
    description: 'Order marked delivered or items missing from your parcel.',
    category: 'delivery' as SupportCategory,
  },
  {
    id: 'incorrect_product',
    label: 'Incorrect product received',
    description: 'Received a different product, specification, or variant than ordered.',
    category: 'returns' as SupportCategory,
  },
  {
    id: 'damaged_product',
    label: 'Damaged product on arrival',
    description: 'Parcel or device arrived physically damaged during transit.',
    category: 'returns' as SupportCategory,
  },
];

export const WARRANTY_OPTIONS = [
  {
    id: 'defective_product',
    label: 'Report a defective product',
    description: 'Device developed a hardware or manufacturing fault under normal use.',
    category: 'warranty' as SupportCategory,
  },
  {
    id: 'warranty_assistance',
    label: 'Request warranty assistance',
    description: 'Submit a manufacturer or store warranty claim with proof of purchase.',
    category: 'warranty' as SupportCategory,
  },
  {
    id: 'repair_assessment',
    label: 'Request a repair assessment',
    description: 'Arrange an inspection or technical repair assessment for your device.',
    category: 'repairs' as SupportCategory,
  },
  {
    id: 'missing_accessories',
    label: 'Report missing accessories',
    description: 'Box arrived missing standard accessories, manuals, or power cable.',
    category: 'warranty' as SupportCategory,
  },
];

export const SUPPORT_CATEGORY_LABELS: { value: SupportCategory; label: string }[] = [
  { value: 'orders', label: 'Orders & Purchases' },
  { value: 'payments', label: 'Payments & M-Pesa' },
  { value: 'delivery', label: 'Shipping & Delivery' },
  { value: 'returns', label: 'Returns & Refunds' },
  { value: 'warranty', label: 'Warranty Claims' },
  { value: 'repairs', label: 'Repairs & Technical Support' },
  { value: 'account', label: 'Account Assistance' },
  { value: 'products', label: 'Products & Specifications' },
  { value: 'website', label: 'Website & Technical Issues' },
  { value: 'other', label: 'Other' },
];

export const HELP_CENTRE_CATEGORIES: HelpCategoryBlock[] = [
  {
    slug: 'orders-and-purchases',
    name: 'Orders and Purchases',
    faqGroup: 'orders',
    description: 'Placing orders, order confirmation, guest checkout, and status updates.',
    iconName: 'ShoppingBag',
    items: [
      {
        id: 'ord-1',
        question: 'How do I place an order online?',
        answer:
          'Add your chosen items to your cart and proceed to checkout. You can check out as a signed-in customer or as a guest, select your delivery or Nyeri store pickup method, and pay via M-Pesa or Cash on Delivery where available.',
        keywords: 'buy, checkout, guest, place order, purchase',
        relatedLabel: 'Ordering & Purchasing Terms',
        relatedHref: '/terms-and-conditions#orders-purchases',
        isPopular: true,
      },
      {
        id: 'ord-2',
        question: 'How do I track my order status?',
        answer:
          'Signed-in customers can view real-time status updates under My Account -> Orders or directly in the Order Assistance section on this page using their order reference (e.g., ORD-XXXXXXXXXX) and courier tracking number when dispatched.',
        keywords: 'track order, status, ORD, reference, courier',
        relatedLabel: 'Shipping & Delivery Policy',
        relatedHref: '/policies#shipping-delivery',
        isPopular: true,
      },
      {
        id: 'ord-3',
        question: 'Can I cancel or change my order after placing it?',
        answer:
          'If your order has not yet been dispatched, contact Customer Support immediately with your order reference. Once dispatched, cancellation may no longer be possible and our Returns & Exchanges process applies.',
        keywords: 'cancel order, edit order, modify',
        relatedLabel: 'Cancellation Policy',
        relatedHref: '/policies#cancellation',
      },
    ],
  },
  {
    slug: 'payments-and-transactions',
    name: 'Payments and Transactions',
    faqGroup: 'payments',
    description: 'M-Pesa STK Push, Buy Goods/Till, Cash on Delivery, and receipts.',
    iconName: 'CreditCard',
    items: [
      {
        id: 'pay-1',
        question: 'What payment methods are accepted?',
        answer:
          'We currently accept M-Pesa (STK Push and Buy Goods / Till) and Cash on Delivery (COD) for eligible orders. All product prices are displayed in Kenyan Shillings (KES).',
        keywords: 'mpesa, m-pesa, cash on delivery, cod, payment methods',
        relatedLabel: 'Payment Terms',
        relatedHref: '/terms-and-conditions#payments',
        isPopular: true,
      },
      {
        id: 'pay-2',
        question: 'My M-Pesa STK Push prompt failed or timed out. What should I do?',
        answer:
          'Make sure your phone screen is unlocked, you have cellular network coverage, and your M-Pesa balance covers the order total. If funds were deducted without your order confirming, submit an Order Assistance enquiry with your order reference and M-Pesa receipt code.',
        keywords: 'stk push, timeout, failed payment, deducted, duplicate',
        relatedLabel: 'Payment Terms',
        relatedHref: '/terms-and-conditions#payments',
        isPopular: true,
      },
    ],
  },
  {
    slug: 'shipping-and-delivery',
    name: 'Shipping and Delivery',
    faqGroup: 'delivery',
    description: 'Standard, Express, nationwide Kenya delivery zones, and Nyeri store pickup.',
    iconName: 'Truck',
    items: [
      {
        id: 'del-1',
        question: 'Which delivery and pickup options are available?',
        answer:
          'Depending on your county and checkout availability, we support Standard Delivery, Express Delivery, and in-store Pickup at our flagship store (Batian Building, Gakere Street, Nyeri). Applicable delivery charges and estimates are displayed at checkout.',
        keywords: 'delivery, shipping, pickup, nyeri, nationwide, express, standard',
        relatedLabel: 'Shipping & Delivery Policy',
        relatedHref: '/policies#shipping-delivery',
        isPopular: true,
      },
      {
        id: 'del-2',
        question: 'What if my delivery is delayed or missing?',
        answer:
          'First check your order status and courier tracking details under My Account -> Orders. If the delivery window has passed or items are missing, select Delayed Delivery or Missing Order under Order Assistance below, or call 0116 103 872.',
        keywords: 'delayed, late, missing package, courier',
        relatedLabel: 'Shipping & Delivery Policy',
        relatedHref: '/policies#shipping-delivery',
      },
    ],
  },
  {
    slug: 'returns-and-refunds',
    name: 'Returns and Refunds',
    faqGroup: 'returns',
    description: 'Return eligibility, damaged or incorrect items, inspection, and refunds.',
    iconName: 'RotateCcw',
    items: [
      {
        id: 'ret-1',
        question: 'How do returns and refunds work?',
        answer:
          'Return eligibility is governed by the product’s stated return window, item condition, and applicable Kenyan consumer protection law. Keep original packaging, accessories, and proof of purchase, and contact support with your order reference to start an assessment.',
        keywords: 'return, refund, exchange, eligibility',
        relatedLabel: 'Returns & Refunds Policy',
        relatedHref: '/policies#returns-refunds',
        isPopular: true,
      },
      {
        id: 'ret-2',
        question: 'I received a damaged, defective, or incorrect product. What should I do?',
        answer:
          'Keep all original packaging and accessories, take clear photos, and submit a support enquiry below with your order number and attached photos so we can inspect and arrange a replacement, repair, or refund.',
        keywords: 'damaged, defective, incorrect, wrong item',
        relatedLabel: 'Exchange Policy',
        relatedHref: '/policies#exchange',
      },
    ],
  },
  {
    slug: 'warranty-and-repairs',
    name: 'Warranty and Repairs',
    faqGroup: 'warranty',
    description: 'Product-specific warranties, serial/IMEI records, and repair assessments.',
    iconName: 'ShieldCheck',
    items: [
      {
        id: 'war-1',
        question: 'Are all electronics covered by warranty?',
        answer:
          'Warranty duration is product-specific and noted on individual product pages and order records (certain accessories may not carry a separate warranty). Keep your order receipt and serial/IMEI number when submitting a warranty or repair request.',
        keywords: 'warranty, months, manufacturer, repair, serial, imei',
        relatedLabel: 'Warranty Policy',
        relatedHref: '/policies#warranty',
        isPopular: true,
      },
      {
        id: 'war-2',
        question: 'What is generally excluded from warranty coverage?',
        answer:
          'Manufacturer and store warranties generally cover hardware and manufacturing defects under normal use. Accidental damage, liquid spills, power surge damage, unauthorized repairs, and misuse are typically excluded, subject to statutory consumer rights.',
        keywords: 'exclusions, liquid damage, screen crack, misuse',
        relatedLabel: 'Warranty Policy',
        relatedHref: '/policies#warranty',
      },
    ],
  },
  {
    slug: 'customer-accounts',
    name: 'Customer Accounts',
    faqGroup: 'accounts',
    description: 'Registration, email verification, password resets, and claiming guest orders.',
    iconName: 'UserCheck',
    items: [
      {
        id: 'acc-1',
        question: 'How do I reset my password or verify my email?',
        answer:
          'Select Forgot Password on the Sign In page to receive a password reset link, or request a new 6-digit verification code if your email verification is pending.',
        keywords: 'password, reset, login, verification, otp',
        relatedLabel: 'Customer Account Terms',
        relatedHref: '/terms-and-conditions#customer-accounts',
      },
      {
        id: 'acc-2',
        question: 'Can I link a guest order to my account?',
        answer:
          'Yes. Sign in using the same email address used at checkout and visit My Account -> Orders to claim eligible guest orders into your order history.',
        keywords: 'guest order, claim order, link account',
        relatedLabel: 'Privacy Policy',
        relatedHref: '/policies#privacy',
      },
    ],
  },
  {
    slug: 'products-and-specifications',
    name: 'Products and Specifications',
    faqGroup: 'shopping',
    description: 'Product authenticity, stock availability, and Nyeri showroom demonstrations.',
    iconName: 'Cpu',
    items: [
      {
        id: 'prd-1',
        question: 'Can I inspect or test a product in person before buying?',
        answer:
          'Yes. Visit our flagship store at Batian Building, Gakere Street, Nyeri (Mon – Sat, 8:00 AM – 7:00 PM) for product demonstrations and advice, or message us on WhatsApp before ordering.',
        keywords: 'demo, showroom, specs, authentic, genuine, nyeri',
        relatedLabel: 'Product Authenticity Policy',
        relatedHref: '/policies#authenticity',
      },
      {
        id: 'prd-2',
        question: 'How do I check stock availability or product specs?',
        answer:
          'Each product page shows live stock status (In Stock, Low Stock, or Out of Stock) and technical specifications. If you need confirmation on compatibility or accessories, contact our team via WhatsApp or the enquiry form below.',
        keywords: 'stock, specifications, availability, compatibility',
        relatedLabel: 'Products & Descriptions Terms',
        relatedHref: '/terms-and-conditions#products-descriptions',
      },
    ],
  },
  {
    slug: 'technical-and-website-assistance',
    name: 'Technical and Website Assistance',
    faqGroup: 'technical',
    description: 'Browser sessions, cart continuity, cookie preferences, and checkout errors.',
    iconName: 'Wrench',
    items: [
      {
        id: 'tec-1',
        question: 'Why did my login session or cart reset?',
        answer:
          'For security, access tokens and sessions expire according to our configured session lifetimes. Make sure essential browser storage and cookies are enabled, and review details on our Cookie & Session Policy page.',
        keywords: 'session, cookies, login expired, cart, browser',
        relatedLabel: 'Cookie & Session Policy',
        relatedHref: '/cookie-session-policy',
      },
      {
        id: 'tec-2',
        question: 'How do I report a website or checkout error?',
        answer:
          'If a page or checkout step fails to load, take a screenshot if possible and submit it via the Contact Support form below under Website & Technical Issues.',
        keywords: 'bug, error, checkout error, website issue',
        relatedLabel: 'Website Availability Terms',
        relatedHref: '/terms-and-conditions#website-availability',
      },
    ],
  },
];
