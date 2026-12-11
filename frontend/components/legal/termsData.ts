export interface TermsSection {
  id: string;
  number: number;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  linkLabel?: string;
  linkHref?: string;
}

export const TERMS_META = {
  version: '1.0',
  lastUpdated: '11 December 2026',
  governingJurisdiction: 'Republic of Kenya',
};

export function buildTermsSections(store: {
  name: string;
  email: string;
  phone: string;
  address: string;
  currency: string;
}): TermsSection[] {
  return [
    {
      id: 'introduction',
      number: 1,
      title: 'Introduction',
      paragraphs: [
        `These Terms & Conditions ("Terms") govern your access to and use of the ${store.name} website, online storefront, and related shopping services (together, the "Website"). ${store.name} operates as an electronics and technology retailer based at ${store.address}.`,
        `These Terms set out the legal rules that apply when you browse the Website, create a customer account, place an order, make a payment, or contact our customer support team. By using the Website, you agree to be bound by these Terms alongside our Policies and Cookie & Session Policy.`,
      ],
    },
    {
      id: 'acceptance-of-terms',
      number: 2,
      title: 'Acceptance of Terms',
      paragraphs: [
        `By accessing, browsing, registering an account on, or placing an order through the Website, you confirm that you have read, understood, and agree to comply with these Terms.`,
        `You are responsible for ensuring that anyone accessing the Website through your device or internet connection is aware of and complies with these Terms. If you do not agree with any part of these Terms, please discontinue use of the Website.`,
        `We may update these Terms from time to time. Updated versions take effect when published on this page with an updated version number and effective date.`,
      ],
    },
    {
      id: 'eligibility',
      number: 3,
      title: 'Eligibility',
      paragraphs: [
        `To register an account or place an order on ${store.name}, you must be at least 18 years of age and legally capable of entering into binding contracts under the laws of Kenya, or be accessing the Website under the supervision and consent of a parent or legal guardian.`,
        `When registering an account or checking out as a guest, you must provide accurate, current, and complete contact and delivery details so that we can process orders, issue receipts, and communicate order updates.`,
      ],
    },
    {
      id: 'customer-accounts',
      number: 4,
      title: 'Customer Accounts',
      paragraphs: [
        `You may shop either as a registered customer or through guest checkout where available. Creating an account lets you view order history, manage delivery addresses, save wishlist items, and claim eligible guest orders placed with the same email address.`,
      ],
      bullets: [
        'Account security: You are responsible for maintaining the confidentiality of your password and verification codes, and for all activity conducted under your account.',
        'Unauthorized access: Notify us immediately via our Customer Support page if you suspect unauthorized access to your account.',
        'Account updates: Keep your email address, phone number, and delivery addresses accurate in My Account -> Settings.',
        'Suspension & deletion: We reserve the right to suspend or restrict accounts involved in fraudulent activity, abuse, or breach of these Terms. You may request account deletion through your account settings or by contacting support, subject to lawful record-retention obligations.',
      ],
    },
    {
      id: 'products-descriptions',
      number: 5,
      title: 'Products and Descriptions',
      paragraphs: [
        `We take reasonable care to display accurate product names, technical specifications, brand details, pricing, stock indicators, and photographs across our electronics catalog.`,
      ],
      bullets: [
        'Product photographs: Images are provided for illustration; minor differences in packaging or appearance may occur depending on manufacturer batches or display settings.',
        'Manufacturer specifications: Technical specifications are based on manufacturer documentation and verified product information.',
        'Availability & variations: Stock indicators (such as In Stock, Low Stock, or Out of Stock) reflect current inventory, and availability may change rapidly between cart addition and checkout.',
        'Product condition: Products are supplied in accordance with their stated condition and applicable product-specific warranty and authenticity commitments.',
      ],
    },
    {
      id: 'pricing-taxes',
      number: 6,
      title: 'Pricing and Taxes',
      paragraphs: [
        `All product prices on the Website are listed in ${store.currency} (Kenyan Shillings). Applicable Value Added Tax (VAT) and tax invoicing (including eTIMS where enabled by store configuration) are handled in accordance with Kenyan tax law and our active checkout tax settings.`,
      ],
      bullets: [
        'Delivery charges: Any applicable delivery or shipping fees are calculated based on your chosen delivery method and destination zone and are clearly displayed prior to order confirmation.',
        'Price changes & promotions: Product prices and promotional offers may change without prior notice before an order is accepted. Price changes do not affect orders already accepted.',
        'Pricing errors: If an obvious typographical or system pricing error occurs, we will notify you as soon as possible and give you the option to confirm the order at the correct price or cancel it for a full refund of any amount paid.',
      ],
    },
    {
      id: 'orders-purchases',
      number: 7,
      title: 'Orders and Purchases',
      paragraphs: [
        `Your submission of an order at checkout constitutes an offer to purchase the selected products under these Terms. Receipt of an automated order reference (e.g., ORD-XXXXXXXXXX) or payment prompt is an acknowledgement that we have received your order request—not final acceptance.`,
        `An order becomes legally accepted and binding only when we confirm the order after verifying product availability, pricing, and (for prepaid M-Pesa orders) successful payment confirmation, or upon our confirmation of dispatch/readiness for pickup.`,
      ],
      bullets: [
        'Order processing & status updates: You can follow status updates (Pending, Confirmed, Processing, Shipped, Delivered, Cancelled) under My Account -> Orders.',
        'Order rejection or stock unavailability: If an ordered item becomes unavailable or fails verification, we may decline or cancel the order and refund any payment already received.',
        'Order cancellation: You may request cancellation before dispatch via Customer Support. Once dispatched, our Returns & Refunds Policy applies.',
      ],
      linkLabel: 'View Cancellation Policy',
      linkHref: '/policies#cancellation',
    },
    {
      id: 'payments',
      number: 8,
      title: 'Payments',
      paragraphs: [
        `We only process payments through the payment methods actively integrated into ${store.name}: M-Pesa (STK Push and Buy Goods / Till) and Cash on Delivery (COD) where eligible at checkout.`,
      ],
      bullets: [
        'Payment authorization & confirmation: M-Pesa STK Push requests require your PIN authorization on your mobile device. Orders are marked Paid only once safaricom/M-Pesa callback confirmation is received.',
        'Failed or pending transactions: If an M-Pesa prompt times out or fails, your order remains unpaid and may be retried or cancelled.',
        'Duplicate transactions: If you believe you were charged more than once for the same order, contact Customer Support immediately with your order reference and M-Pesa transaction receipts for verification and reconciliation.',
        'Refund processing & security: Approved refunds are processed back to the original payment method or an agreed refund channel in line with our Returns & Refunds Policy. We do not collect or store payment card numbers on this Website.',
      ],
    },
    {
      id: 'shipping-delivery',
      number: 9,
      title: 'Shipping and Delivery',
      paragraphs: [
        `We offer delivery options configured at checkout—including Standard Delivery, Express Delivery, and in-store Pickup at our Nyeri flagship store—depending on your location and order eligibility. Delivery fees, active coverage regions across Kenya, dispatch procedures, and handling of delayed or missing shipments are governed by our Shipping & Delivery Policy.`,
      ],
      linkLabel: 'Read Shipping & Delivery Policy',
      linkHref: '/policies#shipping-delivery',
    },
    {
      id: 'returns-refunds',
      number: 10,
      title: 'Returns and Refunds',
      paragraphs: [
        `Returns, exchanges, and refunds are governed by our Returns and Refunds Policy and Exchange Policy, alongside your mandatory statutory rights under the Kenya Consumer Protection Act, 2012. Nothing in these Terms limits or excludes your statutory remedies for defective, unsafe, damaged, or misdescribed goods.`,
      ],
      linkLabel: 'Read Returns & Refunds Policy',
      linkHref: '/policies#returns-refunds',
    },
    {
      id: 'warranty',
      number: 11,
      title: 'Warranty',
      paragraphs: [
        `Warranty coverage is product-specific and varies by manufacturer, item category, and supplier terms (some accessories may carry no separate warranty). Applicable warranty durations are shown on product details and order records. Full claim procedures, exclusions, and repair assessments are detailed in our Warranty Policy.`,
      ],
      linkLabel: 'Read Warranty Policy',
      linkHref: '/policies#warranty',
    },
    {
      id: 'promotions-discounts',
      number: 12,
      title: 'Promotions and Discounts',
      paragraphs: [
        `Promotional offers, coupon codes, clearance items, and flash deals are subject to their stated start and end dates, minimum order values, usage caps, and stock availability.`,
      ],
      bullets: [
        'Eligibility & validity: Coupon codes must be applied at checkout before order placement and cannot normally be stacked unless expressly stated.',
        'Offer misuse: We reserve the right to cancel orders or revoke promotional discounts in cases of abuse, duplicate fake accounts, or automated exploitation.',
      ],
    },
    {
      id: 'prohibited-activities',
      number: 13,
      title: 'Prohibited Activities',
      paragraphs: [
        `You agree not to misuse the Website or engage in any unlawful, abusive, or disruptive behavior, including:`,
      ],
      bullets: [
        'Submitting fraudulent orders, false payment confirmations, or inaccurate identity/contact information.',
        'Attempting unauthorized access to customer accounts, admin dashboards, APIs, or underlying server infrastructure.',
        'Introducing malware, automated scraping bots, denial-of-service traffic, or interfering with Website security and availability.',
        'Using automated tools to harvest product data, customer reviews, or personal information.',
      ],
    },
    {
      id: 'intellectual-property',
      number: 14,
      title: 'Intellectual Property',
      paragraphs: [
        `All original Website design, layout, trade names, logos, graphics, text, product photography created by ${store.name}, and software code remain the intellectual property of ${store.name} or its licensors. Manufacturer trademarks, brand names, and official product specifications remain the property of their respective owners.`,
        `You may view and print portions of the Website solely for personal, non-commercial shopping or legal reference. You may not reproduce, republish, sell, or exploit Website content for commercial purposes without prior written permission.`,
      ],
    },
    {
      id: 'website-availability',
      number: 15,
      title: 'Website Availability',
      paragraphs: [
        `We strive to keep the Website reliable and accessible, but we do not guarantee uninterrupted or error-free operation. Access may occasionally be suspended or restricted for scheduled maintenance, security updates, hosting outages, or third-party telecommunications disruptions (such as M-Pesa gateway downtime).`,
      ],
    },
    {
      id: 'limitation-of-liability',
      number: 16,
      title: 'Limitation of Liability',
      paragraphs: [
        `Nothing in these Terms excludes or limits our liability where it would be unlawful to do so under Kenyan law—including liability for death or personal injury caused by negligence, fraud or fraudulent misrepresentation, or mandatory consumer rights and remedies under the Consumer Protection Act, 2012 and the Data Protection Act, 2019.`,
        `Subject to the paragraph above, to the extent permitted by law, ${store.name} shall not be liable for indirect or consequential losses (such as loss of business profit, data loss caused by customer misuse, or third-party network failures) arising from your use of the Website, and our aggregate contractual liability in relation to any specific order shall not exceed the total amount paid by you for that order.`,
      ],
    },
    {
      id: 'complaints-disputes',
      number: 17,
      title: 'Complaints and Disputes',
      paragraphs: [
        `If you have a complaint regarding an order, delivery, product quality, warranty claim, or service issue, please submit it through our Customer Support page or contact us by email or telephone with your order reference.`,
        `We aim to acknowledge and review customer complaints fairly and promptly. If a dispute cannot be resolved directly with our support team, either party may pursue lawful mediation, consumer protection remedies, or court proceedings in Kenya.`,
      ],
      linkLabel: 'Submit a Complaint via Customer Support',
      linkHref: '/customer-support#contact-support',
    },
    {
      id: 'governing-law',
      number: 18,
      title: 'Governing Law',
      paragraphs: [
        `These Terms & Conditions and any dispute or claim arising out of or in connection with them or your use of the Website are governed by and construed in accordance with the laws of the Republic of Kenya, subject to any mandatory consumer protection provisions applicable by law.`,
      ],
    },
    {
      id: 'amendments',
      number: 19,
      title: 'Amendments',
      paragraphs: [
        `We may revise these Terms & Conditions to reflect operational, technical, or regulatory changes. Each published update includes a revised Version number and Last Updated date at the top of this page. For material changes affecting active customer accounts or pending obligations, we may also provide notice via email or prominent Website notice.`,
        `This document has been prepared to align with store operations and Kenyan statutory principles, and remains subject to periodic review by qualified legal counsel.`,
      ],
    },
    {
      id: 'contact-information',
      number: 20,
      title: 'Contact Information',
      paragraphs: [
        `For questions about these Terms & Conditions, please contact ${store.name} using our verified details below:`,
      ],
      bullets: [
        `Store Name: ${store.name}`,
        `Physical Address: ${store.address}`,
        `Telephone / WhatsApp: ${store.phone}`,
        `Email: ${store.email}`,
        `Support Portal: /customer-support`,
      ],
      linkLabel: 'Visit Customer Support',
      linkHref: '/customer-support',
    },
  ];
}
