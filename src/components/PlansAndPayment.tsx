import { useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  QrCode,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { SUPPORTED_LANGUAGES, getLanguageMeta } from '../lib/languages';
import {
  ASTROLOGY_PLANS,
  PHONEPE_PAYEE_NAME,
  PHONEPE_QR_IMAGE_URL,
  formatOrderReceiptText,
  generateOrderRef,
  loadOrderIntents,
  saveOrderIntents,
  type AstrologyPlan,
  type OrderIntentRecord,
} from '../lib/plans';
import type { ReportLanguage } from '../lib/types';

interface PlansSectionProps {
  activeProfileName: string;
  defaultLanguage: ReportLanguage;
  onOpenFreeKundli: () => void;
  compact?: boolean;
}

export function PlansSection({
  activeProfileName,
  defaultLanguage,
  onOpenFreeKundli,
  compact = false,
}: PlansSectionProps) {
  const [selectedPlan, setSelectedPlan] = useState<AstrologyPlan | null>(null);
  const [orders, setOrders] = useState<OrderIntentRecord[]>(() => loadOrderIntents());
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  const handleOrderCreated = (record: OrderIntentRecord) => {
    setOrders((prev) => {
      const next = [record, ...prev];
      saveOrderIntents(next);
      return next;
    });
  };

  const handleDeleteOrder = (orderRef: string) => {
    setOrders((prev) => {
      const next = prev.filter((item) => item.orderRef !== orderRef);
      saveOrderIntents(next);
      return next;
    });
  };

  const handleCopyReceipt = async (order: OrderIntentRecord) => {
    try {
      await navigator.clipboard.writeText(formatOrderReceiptText(order));
      setCopiedRef(order.orderRef);
      window.setTimeout(() => setCopiedRef(null), 2200);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  return (
    <div id="plans-pricing-section" className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E293B] pb-4">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#E5A93C] uppercase">
            Reports &amp; Membership · PhonePe Scan &amp; Pay
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-[#F8FAFC]">
            Choose Your Kundli &amp; Astrology Plan
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#94A3B8]">
            Explore your free Sidereal Lagna chart immediately, or create a PhonePe Scan &amp; Pay order intent for personalised PDF reports, compatibility analysis, or monthly transit access.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-md border border-[#1E293B] bg-[#0B0F17] px-3 py-2 text-xs text-[#CBD5E1]">
          <QrCode className="h-4 w-4 text-[#A78BFA]" />
          <span>
            Payee: <strong className="text-[#F8FAFC]">{PHONEPE_PAYEE_NAME}</strong> (PhonePe / UPI)
          </span>
        </div>
      </div>

      {/* 5-Plan Responsive Editorial Grid */}
      <div
        className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
          compact ? 'lg:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-5'
        }`}
      >
        {ASTROLOGY_PLANS.map((plan) => (
          <div
            key={plan.id}
            className={`flex h-full flex-col rounded-lg border p-5 transition-colors ${
              plan.highlighted
                ? 'border-[#E5A93C]/70 bg-[#0F1522]'
                : 'border-[#1E293B] bg-[#0B0F17] hover:border-[#334155]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#94A3B8]">{plan.audience}</p>
              {plan.highlighted && (
                <span className="font-mono text-[10px] font-semibold tracking-wide text-[#E5A93C] uppercase">
                  Popular
                </span>
              )}
            </div>

            <h3 className="mt-2 text-lg font-semibold text-[#F8FAFC]">{plan.name}</h3>

            <div className="mt-3 flex items-baseline gap-2 border-b border-[#1E293B] pb-3">
              <span className="font-mono text-2xl font-bold tabular-nums text-[#F8FAFC]">
                {plan.priceLabel}
              </span>
              <span className="text-xs text-[#94A3B8]">{plan.billingLabel}</span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#CBD5E1]">{plan.description}</p>

            <ul className="mt-4 flex-1 space-y-2 text-xs text-[#E8ECF2]">
              {plan.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5A93C]" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>

            <button
              type="button"
              onClick={() => {
                if (plan.isFree) {
                  onOpenFreeKundli();
                } else {
                  setSelectedPlan(plan);
                }
              }}
              className={`mt-5 w-full rounded-md px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                plan.isFree
                  ? 'border border-[#334155] bg-[#070A10] text-[#F8FAFC] hover:border-[#475569] hover:bg-[#131A26]'
                  : plan.highlighted
                  ? 'bg-[#E5A93C] text-[#070A10] hover:bg-[#F0B952]'
                  : 'border border-[#E5A93C]/50 bg-[#070A10] text-[#E5A93C] hover:border-[#E5A93C] hover:bg-[#E5A93C]/10'
              }`}
            >
              {plan.ctaLabel}
            </button>
          </div>
        ))}
      </div>

      {/* Saved Order Intents Ledger */}
      {orders.length > 0 && (
        <div className="rounded-lg border border-[#1E293B] bg-[#0B0F17] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E293B] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F8FAFC]">
                My Order Intents ({orders.length})
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Saved locally in this browser pending manual PhonePe verification by {PHONEPE_PAYEE_NAME}.
              </p>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E293B] text-[11px] text-[#64748B]">
                  <th className="py-2 pr-3 font-medium">Order Ref</th>
                  <th className="py-2 pr-3 font-medium">Plan</th>
                  <th className="py-2 pr-3 font-medium">Amount</th>
                  <th className="py-2 pr-3 font-medium">UTR Reference</th>
                  <th className="py-2 pr-3 font-medium">Profile</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.orderRef} className="border-b border-[#1E293B]/60 last:border-b-0">
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-[#F8FAFC]">
                      {order.orderRef}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-[#E8ECF2]">{order.planName}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-[#E5A93C]">
                      {order.priceLabel}
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-[#CBD5E1]">
                      {order.utrReference}
                    </td>
                    <td className="py-2.5 pr-3 text-[#94A3B8]">{order.profileName}</td>
                    <td className="py-2.5 pr-3 text-[#FBBF24]">Pending Verification</td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyReceipt(order)}
                          className="inline-flex items-center gap-1 rounded border border-[#334155] px-2 py-1 text-[11px] text-[#CBD5E1] hover:border-[#475569] hover:text-[#F8FAFC]"
                        >
                          <Copy className="h-3 w-3" />
                          {copiedRef === order.orderRef ? 'Copied' : 'Copy'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOrder(order.orderRef)}
                          aria-label={`Remove order ${order.orderRef}`}
                          className="rounded border border-[#1E293B] p-1 text-[#64748B] hover:border-rose-900 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedPlan && (
        <PhonePeCheckoutModal
          plan={selectedPlan}
          activeProfileName={activeProfileName}
          defaultLanguage={defaultLanguage}
          onClose={() => setSelectedPlan(null)}
          onOrderCreated={handleOrderCreated}
        />
      )}
    </div>
  );
}

interface PhonePeCheckoutModalProps {
  plan: AstrologyPlan;
  activeProfileName: string;
  defaultLanguage: ReportLanguage;
  onClose: () => void;
  onOrderCreated: (record: OrderIntentRecord) => void;
}

function PhonePeCheckoutModal({
  plan,
  activeProfileName,
  defaultLanguage,
  onClose,
  onOrderCreated,
}: PhonePeCheckoutModalProps) {
  const orderRef = useMemo(() => generateOrderRef(), []);
  const [buyerName, setBuyerName] = useState(activeProfileName || '');
  const [contact, setContact] = useState('');
  const [partnerDetails, setPartnerDetails] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<ReportLanguage>(defaultLanguage);
  const [utrReference, setUtrReference] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] = useState<OrderIntentRecord | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = buyerName.trim();
    const cleanContact = contact.trim();
    const cleanUtr = utrReference.trim().replace(/\s+/g, '');

    if (cleanName.length < 2) {
      setError('Please enter your full name for the order receipt.');
      return;
    }
    if (cleanContact.length < 5) {
      setError('Please enter a valid WhatsApp/phone number or email for report delivery.');
      return;
    }
    if (plan.requiresPartner && partnerDetails.trim().length < 5) {
      setError('Please enter partner name and birth date/time/place for the Love Compatibility report.');
      return;
    }
    if (!/^[A-Za-z0-9]{6,26}$/.test(cleanUtr)) {
      setError('Please enter your PhonePe / UPI transaction ID or 12-digit UTR reference.');
      return;
    }

    setError(null);
    const langMeta = getLanguageMeta(preferredLanguage);
    const record: OrderIntentRecord = {
      orderRef,
      planId: plan.id,
      planName: plan.name,
      amountInr: plan.priceInr,
      priceLabel: plan.priceLabel,
      billingLabel: plan.billingLabel,
      buyerName: cleanName,
      contact: cleanContact,
      profileName: activeProfileName,
      partnerDetails: plan.requiresPartner ? partnerDetails.trim() : undefined,
      preferredLanguage: langMeta.isIndian
        ? `${langMeta.nativeName} (${langMeta.englishName})`
        : langMeta.nativeName,
      utrReference: cleanUtr.toUpperCase(),
      paymentMethod: 'PhonePe Scan & Pay',
      payeeName: PHONEPE_PAYEE_NAME,
      status: 'pending_verification',
      createdAt: new Date().toISOString(),
    };
    onOrderCreated(record);
    setSubmittedOrder(record);
  };

  const handleCopy = async () => {
    if (!submittedOrder) return;
    try {
      await navigator.clipboard.writeText(formatOrderReceiptText(submittedOrder));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore restricted clipboard error
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070A10]/90 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`PhonePe Scan and Pay for ${plan.name}`}
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-[#1E293B] bg-[#0B0F17] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#1E293B] px-6 py-4">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#A78BFA] uppercase">
              PhonePe Scan &amp; Pay · Order Intent {orderRef}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-[#F8FAFC]">
              {plan.name} — <span className="font-mono text-[#E5A93C]">{plan.priceLabel}</span>{' '}
              <span className="text-xs font-normal text-[#94A3B8]">({plan.billingLabel})</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PhonePe checkout"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#1E293B] text-[#94A3B8] hover:border-[#334155] hover:text-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submittedOrder ? (
          <div className="space-y-5 p-6">
            <div className="flex items-start gap-3 rounded-lg border border-emerald-800/60 bg-emerald-950/30 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-[#F8FAFC]">
                  Order Intent Created — {submittedOrder.orderRef}
                </p>
                <p className="text-xs leading-relaxed text-[#CBD5E1]">
                  Your request for <strong>{submittedOrder.planName}</strong> ({submittedOrder.priceLabel}) with PhonePe UTR{' '}
                  <strong className="font-mono text-[#E5A93C]">{submittedOrder.utrReference}</strong> is saved locally pending manual verification by <strong>{PHONEPE_PAYEE_NAME}</strong>.
                </p>
              </div>
            </div>

            <pre className="overflow-x-auto rounded-md border border-[#1E293B] bg-[#070A10] p-4 font-mono text-xs leading-relaxed text-[#E8ECF2]">
              {formatOrderReceiptText(submittedOrder)}
            </pre>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-[#94A3B8]">
                Copy this order summary and share it along with your payment screenshot if needed for faster manual confirmation.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#334155] bg-[#070A10] px-3.5 py-2 text-xs font-medium text-[#F8FAFC] hover:border-[#475569]"
                >
                  <Copy className="h-3.5 w-3.5 text-[#E5A93C]" />
                  {copied ? 'Copied Summary' : 'Copy Order Summary'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#070A10] hover:bg-[#F0B952]"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-12">
            {/* Left: Attached PhonePe QR */}
            <div className="flex flex-col items-center md:col-span-5">
              <div className="w-full max-w-[270px] overflow-hidden rounded-lg border border-[#334155] bg-white p-3 shadow-lg">
                <img
                  src={PHONEPE_QR_IMAGE_URL}
                  alt={`PhonePe Scan and Pay QR Code for ${PHONEPE_PAYEE_NAME}`}
                  className="h-auto w-full rounded object-contain"
                />
              </div>

              <div className="mt-3 w-full max-w-[270px] rounded-md border border-[#1E293B] bg-[#070A10] p-3 text-center">
                <p className="text-[11px] text-[#94A3B8]">Pay exact amount via PhonePe</p>
                <p className="mt-0.5 font-mono text-xl font-bold text-[#E5A93C]">
                  ₹{plan.priceInr}
                  {plan.isSubscription ? '/mo' : ''}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#F8FAFC]">
                  To: {PHONEPE_PAYEE_NAME}
                </p>
                <a
                  href={PHONEPE_QR_IMAGE_URL}
                  download={`phonepe-qr-${plan.id}.jpeg`}
                  className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded border border-[#334155] px-3 py-1.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-[#475569] hover:text-[#F8FAFC]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save QR Image
                </a>
              </div>
            </div>

            {/* Right: Order Intent Details Form */}
            <form onSubmit={handleSubmit} className="space-y-4 md:col-span-7">
              <ol className="space-y-1 rounded-md border border-[#1E293B] bg-[#070A10] px-3.5 py-2.5 text-[11px] text-[#CBD5E1]">
                <li>1. Open <strong>PhonePe</strong> (or any UPI app) and scan the QR code to pay <strong>₹{plan.priceInr}</strong> to <strong>{PHONEPE_PAYEE_NAME}</strong>.</li>
                <li>2. Copy the <strong>12-digit UTR / Transaction ID</strong> from your PhonePe receipt.</li>
                <li>3. Submit the form below to record your Order Intent for delivery.</li>
              </ol>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="mb-1 block text-[#CBD5E1]">Full Name *</span>
                  <input
                    type="text"
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-md border border-[#334155] bg-[#070A10] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                  />
                </label>

                <label className="block text-xs">
                  <span className="mb-1 block text-[#CBD5E1]">Phone / WhatsApp or Email *</span>
                  <input
                    type="text"
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="+91 98XXXXXXXX or email"
                    className="w-full rounded-md border border-[#334155] bg-[#070A10] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs">
                  <span className="mb-1 block text-[#CBD5E1]">Report Language</span>
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value as ReportLanguage)}
                    className="w-full rounded-md border border-[#334155] bg-[#070A10] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#E5A93C] focus:outline-none"
                  >
                    {SUPPORTED_LANGUAGES.map((item) => (
                      <option key={item.code} value={item.code} className="bg-[#0B0F17] text-[#F8FAFC]">
                        {item.isIndian ? `${item.nativeName} — ${item.englishName}` : item.nativeName}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="block text-xs">
                  <span className="mb-1 block text-[#CBD5E1]">Linked Birth Profile</span>
                  <div className="truncate rounded-md border border-[#1E293B] bg-[#070A10] px-3 py-2 text-xs text-[#94A3B8]">
                    {activeProfileName}
                  </div>
                </div>
              </div>

              {plan.requiresPartner && (
                <label className="block text-xs">
                  <span className="mb-1 block text-[#CBD5E1]">
                    Partner Name &amp; Birth Details (Date, Time, Place) *
                  </span>
                  <textarea
                    rows={2}
                    required
                    value={partnerDetails}
                    onChange={(e) => setPartnerDetails(e.target.value)}
                    placeholder="e.g., Priya Sharma, 1995-08-14, 09:30 AM, Jaipur, India"
                    className="w-full rounded-md border border-[#334155] bg-[#070A10] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                  />
                </label>
              )}

              <label className="block text-xs">
                <span className="mb-1 block text-[#CBD5E1]">
                  PhonePe / UPI UTR Transaction Reference *
                </span>
                <input
                  type="text"
                  required
                  value={utrReference}
                  onChange={(e) => setUtrReference(e.target.value)}
                  placeholder="Enter 12-digit UTR (e.g., 435912345678)"
                  className="w-full rounded-md border border-[#334155] bg-[#070A10] px-3 py-2 font-mono text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#E5A93C] focus:outline-none"
                />
              </label>

              {error && (
                <p className="rounded border border-rose-900/60 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                  {error}
                </p>
              )}

              <div className="flex items-start gap-2 rounded-md border border-[#1E293B] bg-[#070A10] p-2.5 text-[11px] leading-relaxed text-[#94A3B8]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5A93C]" />
                <span>
                  Manual verification notice: Submitting records your order intent in this browser with status <strong>Pending Verification</strong>. No automatic payment gateway confirmation is performed.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-[#334155] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#475569] hover:text-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-[#E5A93C] px-4 py-2 text-xs font-semibold text-[#070A10] hover:bg-[#F0B952]"
                >
                  Submit Order Intent ({plan.priceLabel})
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

interface PlansModalProps {
  open: boolean;
  onClose: () => void;
  activeProfileName: string;
  defaultLanguage: ReportLanguage;
  onOpenFreeKundli: () => void;
}

export function PlansModal({
  open,
  onClose,
  activeProfileName,
  defaultLanguage,
  onOpenFreeKundli,
}: PlansModalProps) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070A10]/90 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Kundli and Astrology Plans"
    >
      <div className="relative max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-lg border border-[#1E293B] bg-[#070A10] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close plans modal"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-md border border-[#1E293B] bg-[#0B0F17] text-[#94A3B8] hover:border-[#334155] hover:text-[#F8FAFC]"
        >
          <X className="h-4 w-4" />
        </button>
        <PlansSection
          compact
          activeProfileName={activeProfileName}
          defaultLanguage={defaultLanguage}
          onOpenFreeKundli={() => {
            onClose();
            onOpenFreeKundli();
          }}
        />
      </div>
    </div>
  );
}
