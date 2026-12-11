export interface PolicySubSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface PolicyDocument {
  id: string;
  shortTitle: string;
  title: string;
  version: string;
  lastUpdated: string;
  summary: string;
  subsections: PolicySubSection[];
  ctaLabel?: string;
  ctaHref?: string;
}

export interface StorePolicyContext {
  name: string;
  email: string;
  phone: string;
  address: string;
  currency: string;
}

export function buildPolicies(store: StorePolicyContext): PolicyDocument[] {
  return [
    {
      id: 'privacy',
      shortTitle: 'Privacy & Data Protection',
      title: 'A. Privacy & Data Protection Policy',
      version: '1.0',
      lastUpdated: '11 December 2026',
      summary:
        'How we collect, use, store, protect, and respect your personal data in alignment with the Kenya Data Protection Act, 2019.',
      ctaLabel: 'Manage Cookie Preferences',
      ctaHref: '/cookie-session-policy',
      subsections: [
        {
          heading: '1. Introduction & Scope',
          paragraphs: [
            `${store.name} ("we", "us", "our") respects your privacy and is committed to protecting personal data collected when you browse our website, create an account, place orders, or contact customer support.`,
            `This policy explains our actual data practices and your rights under the Kenya Data Protection Act, 2019 and applicable regulations. Publishing this policy supports transparency, and formal review by a qualified data protection professional is recommended before claiming full regulatory certification.`,
          ],
        },
        {
          heading: '2. Personal Information We Collect',
          paragraphs: [
            `Depending on how you interact with ${store.name}, we collect only the information reasonably required to operate the storefront, fulfill orders, and provide support:`,
          ],
          bullets: [
            'Customer account information: Email address, first and last name, phone number, account role/status, email verification timestamps, Google account identifier (only if you choose Google Sign-In), and your communication preferences (WhatsApp updates, email/SMS promotions, newsletter opt-in).',
            'Contact & enquiry information: Name, email, optional phone number, order reference, device serial/IMEI (when submitted for warranty/repairs), message content, and optional support attachments.',
            'Delivery & billing information: Saved address labels, recipient full name, phone number, street address, town, county, and postal code.',
            'Order & purchase history: Order references, purchased items, quantities, prices, discounts, delivery method, courier tracking details, return requests, and product reviews.',
            'Payment transaction references: M-Pesa phone number used for checkout, M-Pesa receipt number, and Daraja checkout/merchant request IDs. We do not collect or store payment card numbers on this website.',
            'Technical & security information: Login event metadata (IP address, browser user agent, device label, login timestamp), newsletter signup IP address, essential session/CSRF/staff cookies, and browser storage for cart, wishlist, and authentication tokens.',
          ],
        },
        {
          heading: '3. Purposes & Lawful Bases for Processing',
          paragraphs: [
            `Under the Kenya Data Protection Act, 2019, we process your personal data only on valid lawful bases:`,
          ],
          bullets: [
            'Performance of a contract: Creating and managing your account, processing checkout, confirming M-Pesa or Cash on Delivery orders, arranging delivery/pickup, and handling returns or warranty claims.',
            'Compliance with legal obligations: Tax and eTIMS invoicing records, accounting, statutory consumer protection duties, and lawful regulatory requests.',
            'Legitimate interests: Securing user accounts, preventing fraud and spam, maintaining login audit trails, and troubleshooting website performance.',
            'Consent: Sending promotional newsletters/marketing communications (where opted in) and enabling optional non-essential cookies if introduced in the future.',
          ],
        },
        {
          heading: '4. Data Sharing & Third-Party Service Providers',
          paragraphs: [
            `We do not sell your personal data. We share necessary data only with service providers and operational partners required to run the store:`,
          ],
          bullets: [
            'Payment processing: Safaricom M-Pesa APIs for STK Push and C2B payment verification.',
            'Delivery & couriers: Configured courier or rider partners (such as G4S Kenya, Fargo Courier, Sendy, or store riders) strictly to deliver your order.',
            'Email & messaging services: Brevo (transactional and opted-in newsletter emails) and WhatsApp (when you initiate a WhatsApp support or cart handoff).',
            'Authentication & hosting infrastructure: Google OAuth (only when you choose Google Sign-In) and our frontend/backend hosting providers (Vercel and Render).',
          ],
        },
        {
          heading: '5. Data Storage, Retention & Security',
          paragraphs: [
            `We apply technical and organizational safeguards including HTTPS transport encryption, hashed passwords, verification code hashing, HttpOnly/SameSite cookie protections where applicable, and role-based access controls for staff.`,
            `We retain account, order, transaction, and tax records only for as long as needed to fulfill your purchases, support warranties/returns, resolve disputes, and comply with Kenyan statutory accounting and tax retention periods.`,
          ],
        },
        {
          heading: '6. Your Data Protection Rights & Requests',
          paragraphs: [
            `Subject to exemptions under the Kenya Data Protection Act, 2019, you have the right to be informed about how your data is used, request access to your personal data, request correction of inaccurate details, object to or withdraw consent for marketing, and request deletion of your account/data where applicable.`,
          ],
          bullets: [
            'Access & correction: Update profile, addresses, and communication preferences anytime in My Account -> Settings, or contact Customer Support.',
            'Account deletion: Request deletion via Customer Support; note that completed order and tax records may be retained where required by Kenyan law.',
            'Marketing opt-out: Toggle promotional preferences in your account settings or click the one-click unsubscribe link in any newsletter email.',
            'Privacy complaints: Contact us first at ' + store.email + '. You also retain the right to lodge a complaint with the Office of the Data Protection Commissioner (ODPC) in Kenya.',
          ],
        },
      ],
    },
    {
      id: 'warranty',
      shortTitle: 'Warranty Policy',
      title: 'B. Warranty Policy',
      version: '1.0',
      lastUpdated: '11 December 2026',
      summary:
        'Product-specific warranty coverage, duration, exclusions, proof of purchase, and repair or replacement procedures for electronics.',
      ctaLabel: 'Submit a Warranty or Repair Request',
      ctaHref: '/customer-support#warranty-repairs',
      subsections: [
        {
          heading: '1. Meaning & Types of Warranty',
          paragraphs: [
            `Electronics sold by ${store.name} may carry a manufacturer warranty (backed by the manufacturer or its authorized Kenyan service centre) and/or a seller warranty where stated. A warranty covers qualifying manufacturing defects and hardware failures arising under normal, intended use.`,
            `Nothing in this Warranty Policy limits or excludes your mandatory consumer rights regarding product quality and fitness for purpose under the Kenya Consumer Protection Act, 2012.`,
          ],
        },
        {
          heading: '2. Product-Specific Warranty Duration & Commencement',
          paragraphs: [
            `Warranty periods are strictly product-specific—not every item carries a 12-month warranty. The applicable warranty duration (in months) is stated on the individual product listing and recorded on your order item where applicable. Certain consumables, cables, or promotional accessories may carry a shorter warranty or no separate commercial warranty (0 months).`,
            `Unless otherwise stated, the warranty period commences on the date of confirmed purchase or delivery.`,
          ],
        },
        {
          heading: '3. What Is Covered vs. Excluded',
          paragraphs: [
            `Subject to product terms and technical inspection, warranties cover internal hardware failures and manufacturing defects occurring under normal operating conditions.`,
          ],
          bullets: [
            'Common exclusions (non-exhaustive): Accidental drops, cracked screens, physical impact damage, liquid or moisture damage, power surge or improper voltage damage, normal battery/consumable wear, software tampering, and unauthorized third-party repairs or broken warranty seals.',
            'Misuse & negligence: Failures resulting from commercial misuse, improper installation, or failure to follow manufacturer care instructions are not covered.',
          ],
        },
        {
          heading: '4. Proof of Purchase & Claim Process',
          paragraphs: [
            `To initiate a warranty claim or repair assessment, retain your order reference (e.g., ORD-XXXXXXXXXX) or store receipt and, where applicable, the product serial number or IMEI.`,
          ],
          bullets: [
            'Submission: Submit a Warranty & Repair request on our Customer Support page with a clear description of the fault and photos/receipt if available.',
            'Assessment: Submitted devices undergo physical and technical inspection (in-store at Nyeri or via an authorized service centre) to verify the fault and check for physical/liquid damage.',
            'Resolution: Confirmed warranty claims are resolved through repair, replacement with an equivalent unit (subject to stock availability), or refund where repair/replacement is not feasible, and we keep you updated by email, phone, or WhatsApp throughout the process.',
          ],
        },
      ],
    },
    {
      id: 'returns-refunds',
      shortTitle: 'Returns & Refunds',
      title: 'C. Returns and Refunds Policy',
      version: '1.0',
      lastUpdated: '11 December 2026',
      summary:
        'Return eligibility, damaged/defective/incorrect items, inspection, refund methods, and statutory consumer rights.',
      ctaLabel: 'Start a Return via Order Assistance',
      ctaHref: '/customer-support#order-assistance',
      subsections: [
        {
          heading: '1. Return Eligibility & Statutory Rights',
          paragraphs: [
            `Product return windows are specified per product and in store settings, and operate alongside your mandatory rights under the Kenya Consumer Protection Act, 2012. We do not impose blanket "no return" rules that override statutory remedies for defective, damaged, unsafe, or misdescribed goods.`,
          ],
        },
        {
          heading: '2. Incorrect, Defective, Damaged & Missing-Accessory Items',
          paragraphs: [
            `Please inspect your parcel promptly upon delivery or store pickup and report issues immediately via Customer Support:`,
          ],
          bullets: [
            'Incorrect products: If you received the wrong item, model, or variant, keep it unused and sealed where possible so we can arrange collection/exchange.',
            'Defective or damaged on arrival: Report physical transit damage or out-of-the-box defects promptly with photos of the item and packaging.',
            'Missing accessories: Notify us with your order reference if standard inbox items or accessories are missing.',
          ],
        },
        {
          heading: '3. Condition Requirements & Inspection',
          paragraphs: [
            `For change-of-mind returns (where eligible under the product's return window), items must be returned in original, undamaged condition with all original packaging, manuals, seals, and accessories intact.`,
            `All returned items undergo inspection upon receipt to verify condition, serial/IMEI match, and completeness before a refund or replacement is finalized.`,
          ],
        },
        {
          heading: '4. Refund Eligibility, Methods & Delivery Costs',
          paragraphs: [
            `Once your return is approved and inspected, refunds are issued via the original payment method (e.g., M-Pesa) or, where agreed with you or required for Cash on Delivery orders, via store credit or bank/mobile transfer.`,
            `Refund completion depends on inspection and payment channel settlement; we will communicate clear status updates rather than quoting unverified fixed turnaround promises. Where an item was defective, damaged on arrival, or incorrectly supplied, return delivery charges are borne by ${store.name}.`,
          ],
        },
      ],
    },
    {
      id: 'shipping-delivery',
      shortTitle: 'Shipping & Delivery',
      title: 'D. Shipping and Delivery Policy',
      version: '1.0',
      lastUpdated: '11 December 2026',
      summary:
        'Delivery methods (Standard, Express, Store Pickup), Kenya coverage zones, tracking, delays, and collection.',
      ctaLabel: 'Check Order Delivery Status',
      ctaHref: '/pages/account/orders',
      subsections: [
        {
          heading: '1. Delivery Methods & Nyeri Store Pickup',
          paragraphs: [
            `Depending on your delivery county and active store configuration at checkout, ${store.name} supports Standard Delivery, Express Delivery, and in-store Pickup at our flagship store (${store.address}).`,
            `In-store pickup orders can be collected during business hours (Mon – Sat: 8:00 AM – 7:00 PM) once you receive confirmation that your order is ready for collection.`,
          ],
        },
        {
          heading: '2. Coverage, Delivery Charges & Estimates',
          paragraphs: [
            `Available delivery zones, applicable shipping charges (including any free-shipping threshold configured in store settings), and estimated delivery timeframes are calculated and displayed transparently at checkout before you confirm your order.`,
            `Orders are dispatched using enabled courier partners or store riders configured in our dispatch system. We do not invent fixed nationwide arrival times where external courier schedules apply.`,
          ],
        },
        {
          heading: '3. Order Processing, Dispatch & Tracking',
          paragraphs: [
            `Orders are processed once confirmed (and, for M-Pesa prepaid orders, once payment is verified). When dispatched, your order status updates to Shipped and any assigned courier name and tracking number appear in My Account -> Orders.`,
          ],
        },
        {
          heading: '4. Delays, Failed Deliveries, Lost or Damaged Parcels',
          paragraphs: [
            `Ensure your delivery address, town, county, and contact phone number are accurate at checkout. Incorrect addresses or unreachable phone numbers may delay or cause failed delivery attempts.`,
            `If a shipment is delayed beyond its checkout estimate, appears lost in transit, or arrives visibly damaged, contact Customer Support immediately with your order reference so we can investigate with the courier and arrange an appropriate resolution.`,
          ],
        },
      ],
    },
    {
      id: 'cancellation',
      shortTitle: 'Cancellation Policy',
      title: 'E. Cancellation Policy',
      version: '1.0',
      lastUpdated: '11 December 2026',
      summary:
        'How to cancel orders before or after dispatch, unpaid vs. paid orders, and special-order items.',
      ctaLabel: 'Request Order Cancellation',
      ctaHref: '/customer-support#order-assistance',
      subsections: [
        {
          heading: '1. Cancelling Before vs. After Dispatch',
          paragraphs: [
            `If you wish to cancel an order before it has been dispatched, contact Customer Support immediately with your order reference. Where dispatch has not yet occurred, we will cancel the order and notify you.`,
            `Once an order has already been handed to a courier or dispatched, it can no longer be cancelled prior to delivery; instead, you may request a return or exchange once delivered in accordance with our Returns & Refunds Policy.`,
          ],
        },
        {
          heading: '2. Unpaid Orders, Paid Orders & Special Orders',
          paragraphs: [
            `Unpaid or abandoned M-Pesa orders that fail authorization are not dispatched and may be cancelled automatically or on request.`,
            `For paid orders cancelled before dispatch, any confirmed payment will be refunded in line with our Returns & Refunds Policy. Special-order or custom-procured items may carry specific cancellation limitations disclosed prior to confirmation, without restricting your statutory rights if goods are faulty or delayed.`,
          ],
        },
      ],
    },
    {
      id: 'exchange',
      shortTitle: 'Exchange Policy',
      title: 'F. Exchange Policy',
      version: '1.0',
      lastUpdated: '11 December 2026',
      summary:
        'Eligibility and procedures for exchanging incorrect, defective, or eligible products.',
      ctaLabel: 'Request an Exchange',
      ctaHref: '/customer-support#order-assistance',
      subsections: [
        {
          heading: '1. Exchange Eligibility & Stock Availability',
          paragraphs: [
            `Exchanges are available for incorrect items delivered in error, eligible defective items confirmed upon inspection, or qualifying unopened/unused items within the product's return window.`,
            `Replacement is subject to current stock availability. If an exact replacement is out of stock, you may choose an alternative model (with any price difference settled) or a refund under our Returns & Refunds Policy.`,
          ],
        },
        {
          heading: '2. Exchange Request Procedure & Delivery',
          paragraphs: [
            `Submit an Exchange request via Customer Support with your order reference, reason for exchange, and photos if defective/incorrect. Returned items must include original packaging and all inbox accessories. Where the exchange results from our error or a confirmed defect, ${store.name} covers reasonable return and replacement delivery arrangements.`,
          ],
        },
      ],
    },
    {
      id: 'authenticity',
      shortTitle: 'Product Authenticity',
      title: 'G. Product Authenticity Policy',
      version: '1.0',
      lastUpdated: '11 December 2026',
      summary:
        'Our commitment to genuine electronics, accurate specifications, packaging, and reporting concerns.',
      ctaLabel: 'Report an Authenticity Concern',
      ctaHref: '/customer-support#contact-support',
      subsections: [
        {
          heading: '1. Genuine Products, Identification & Packaging',
          paragraphs: [
            `${store.name} sources electronics and technology products for retail sale with the aim of providing genuine goods matching published manufacturer specifications, standard packaging, and listed inbox accessories.`,
            `Where applicable to the device category, serial numbers and/or IMEI identifiers are recorded on order items to assist with authenticity verification and warranty support. Products are supplied in their stated condition and never knowingly sold as counterfeit.`,
          ],
        },
        {
          heading: '2. Reporting Suspected Counterfeit or Non-Conforming Items',
          paragraphs: [
            `If you ever suspect an item received from us does not match its manufacturer specifications, packaging, or serial/IMEI identification, do not continue using it—contact Customer Support immediately with your order reference and photos so we can investigate and take prompt corrective action.`,
          ],
        },
      ],
    },
  ];
}
