export type PlanId =
  | 'free-kundli'
  | 'basic-kundli-pdf'
  | 'love-compatibility'
  | 'premium-astrology-report'
  | 'qastra-premium';

export interface AstrologyPlan {
  id: PlanId;
  audience: string;
  name: string;
  priceInr: number;
  priceLabel: string;
  billingLabel: string;
  description: string;
  features: [string, string, string];
  ctaLabel: string;
  isFree: boolean;
  isSubscription?: boolean;
  requiresPartner?: boolean;
  highlighted?: boolean;
}

export const PHONEPE_QR_IMAGE_URL =
  '/assets/aistudio/WhatsApp_Image_2026-12-25_at_15.11.09_84b4dbe3.jpeg';
export const PHONEPE_PAYEE_NAME = 'ANUPAM JOSHI';

export const ASTROLOGY_PLANS: ReadonlyArray<AstrologyPlan> = [
  {
    id: 'free-kundli',
    audience: 'For first-time visitors',
    name: 'Free Kundli',
    priceInr: 0,
    priceLabel: '₹0',
    billingLabel: 'Always free',
    description: 'Birth chart preview and basic Lahiri sidereal planetary positions.',
    features: [
      'North Indian Lagna chart',
      '9 planet degrees & signs',
      'Janma Nakshatra & Pada',
    ],
    ctaLabel: 'Open Free Kundli',
    isFree: true,
  },
  {
    id: 'basic-kundli-pdf',
    audience: 'For personal clarity',
    name: 'Basic Kundli PDF',
    priceInr: 99,
    priceLabel: '₹99',
    billingLabel: 'One-time report',
    description: 'Personalised downloadable bilingual Kundli report.',
    features: [
      'Full Rashi & house breakdown',
      'Starting Mahadasha balance',
      'Hindi + English summary',
    ],
    ctaLabel: 'Create Order Intent',
    isFree: false,
  },
  {
    id: 'love-compatibility',
    audience: 'For couples & matches',
    name: 'Love Compatibility',
    priceInr: 149,
    priceLabel: '₹149',
    billingLabel: 'One-time report',
    description: 'Two-chart compatibility report focused on emotional and communication harmony.',
    features: [
      'Moon & Venus synergy review',
      'Nakshatra temperament guide',
      'Practical reflection notes',
    ],
    ctaLabel: 'Create Order Intent',
    isFree: false,
    requiresPartner: true,
  },
  {
    id: 'premium-astrology-report',
    audience: 'For deep life planning',
    name: 'Premium Astrology Report',
    priceInr: 499,
    priceLabel: '₹499',
    billingLabel: 'One-time report',
    description: 'Career, relationships, Vimshottari Dasha, Yogas, and Nakshatra reading.',
    features: [
      'Career & 10th house study',
      'Dasha timeline themes',
      'Major Yogas explained',
    ],
    ctaLabel: 'Create Order Intent',
    isFree: false,
    highlighted: true,
  },
  {
    id: 'qastra-premium',
    audience: 'For returning readers',
    name: 'QASTRA Premium',
    priceInr: 199,
    priceLabel: '₹199/mo',
    billingLabel: 'Monthly membership',
    description: 'Monthly transit guides, exclusive bilingual content, and member reports.',
    features: [
      'Monthly personal transit memo',
      'Priority FAQ responses',
      'Member-only carousel guides',
    ],
    ctaLabel: 'Create Order Intent',
    isFree: false,
    isSubscription: true,
  },
];

export type OrderIntentStatus = 'pending_verification';

export interface OrderIntentRecord {
  orderRef: string;
  planId: PlanId;
  planName: string;
  amountInr: number;
  priceLabel: string;
  billingLabel: string;
  buyerName: string;
  contact: string; // phone or email
  profileName: string;
  partnerDetails?: string;
  preferredLanguage: string;
  utrReference: string;
  paymentMethod: 'PhonePe Scan & Pay';
  payeeName: string;
  status: OrderIntentStatus;
  createdAt: string;
}

const ORDER_INTENTS_STORAGE_KEY = 'sidereal_order_intents_v1';

export function generateOrderRef(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(
    d.getDate()
  ).padStart(2, '0')}`;
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `QST-${stamp}-${rand}`;
}

export function loadOrderIntents(): OrderIntentRecord[] {
  try {
    const raw = localStorage.getItem(ORDER_INTENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OrderIntentRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveOrderIntents(items: OrderIntentRecord[]): void {
  try {
    localStorage.setItem(ORDER_INTENTS_STORAGE_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatOrderReceiptText(order: OrderIntentRecord): string {
  const lines = [
    `Order Reference: ${order.orderRef}`,
    `Plan: ${order.planName} (${order.priceLabel} · ${order.billingLabel})`,
    `Payment: ${order.paymentMethod} to ${order.payeeName}`,
    `UPI / PhonePe UTR: ${order.utrReference}`,
    `Buyer: ${order.buyerName}`,
    `Contact: ${order.contact}`,
    `Birth Profile: ${order.profileName}`,
    `Language: ${order.preferredLanguage}`,
  ];
  if (order.partnerDetails) {
    lines.push(`Partner Details: ${order.partnerDetails}`);
  }
  lines.push(`Created: ${order.createdAt.slice(0, 16).replace('T', ' ')} UTC`);
  lines.push('Status: Pending manual verification');
  return lines.join('\n');
}
