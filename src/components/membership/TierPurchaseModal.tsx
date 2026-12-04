"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Trophy,
  X,
  CheckCircle2,
  Lock,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
  CreditCard,
  MessageCircle,
  Award,
  Gem,
  Crown,
  Flame,
  Tag,
  Clock,
  Info,
  Loader2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { processRazorpayPayment } from "@/utils/razorpay";
import { API_BASE_URL, getImageUrl } from "@/config/api";
import { getComputedTierPricing, parseNumericPrice } from "@/utils/tierPricing";
import { trackingService } from "@/services/trackingService";

export interface TierInfo {
  code: string;
  name: string;
  thumbnail?: string | null;
  numericPrice: number;
  price: string;
  originalPrice: string;
  badgeColor: string;
  icon: string;
  description: string;
  benefits: string[];
  discountType?: "percentage" | "flat" | string | null;
  discountValue?: number | null;
  offerStartDate?: string | null;
  offerEndDate?: string | null;
  offerActive?: boolean;
  offerTitle?: string | null;
}

export const TIERS_CATALOG: TierInfo[] = [
  {
    code: "L0",
    name: "Fast Track",
    numericPrice: 499,
    price: "₹499",
    originalPrice: "₹2,499",
    badgeColor: "emerald",
    icon: "⚡",
    description: "Foundational resin chemistry, bubble-free mixing, and essential art setup.",
    benefits: [
      "Access to 3 foundational starter courses",
      "Resin safety & PPE guidelines",
      "Essential toolkit & ratio calculator",
      "Community Win Wall access"
    ]
  },
  {
    code: "L1",
    name: "Explore Membership",
    numericPrice: 4999,
    price: "₹4,999",
    originalPrice: "₹9,999",
    badgeColor: "slate",
    icon: "🥈",
    description: "Core casting techniques, marbling, lotus ponds, and first client sales.",
    benefits: [
      "All 5 Level 1 video masterclasses",
      "Coasters, keychains, marbling & beach theme",
      "Weekly live Q&A masterclasses with Vrajangna",
      "Client pricing calculators & order templates"
    ]
  },
  {
    code: "L2",
    name: "Master Membership",
    numericPrice: 19999,
    price: "₹19,999",
    originalPrice: "₹34,999",
    badgeColor: "amber",
    icon: "🏆",
    description: "High-ticket geode wall art, luxury clocks, and advanced 3D ripple ocean pours.",
    benefits: [
      "All Level 0, Level 1 & Level 2 masterclasses (12+ Courses)",
      "Crystal cluster geode art & gilding line work",
      "3D wave ripples & Tree of Life luxury clocks",
      "Priority portfolio reviews & critique vault"
    ]
  },
  {
    code: "L3",
    name: "Renaissance Certification",
    numericPrice: 59999,
    price: "₹59,999",
    originalPrice: "₹99,999",
    badgeColor: "cyan",
    icon: "💎",
    description: "Commercial business scaling to ₹3 Lakhs/month, river tables, and varmala preservation.",
    benefits: [
      "All 30 masterclasses unlocked across all tiers",
      "Wood river tables, varmala bridal flower preservation & 3D photo art",
      "Northstar Business Revenue & Goal Tracking engine",
      "Reels, Photography, YouTube & commercial brand blueprint"
    ]
  }
];

const PERIOD_LABELS: Record<string, string> = {
  weekly: "Weekly",
  biweekly: "Bi-Weekly",
  monthly: "Monthly",
  "2months": "Every 2 Months",
  "3months": "Every 3 Months",
  "6months": "Every 6 Months",
};

interface TierPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetTierCode?: string;
  preselectedTier?: string;
  currentLevel?: string;
  onUpgradeSuccess?: () => void;
  onSuccess?: () => void;
}

export const TierPurchaseModal = ({
  isOpen,
  onClose,
  targetTierCode = "L1",
  preselectedTier,
  currentLevel = "L0 Fast Track",
  onUpgradeSuccess,
  onSuccess,
}: TierPurchaseModalProps) => {
  const { user, token } = useAuth();
  const [selectedCode, setSelectedCode] = useState<string>(preselectedTier || targetTierCode);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [paymentMode, setPaymentMode] = useState<"full" | "installment">("full");
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [customPeriod, setCustomPeriod] = useState<string>("monthly");
  const [isProcessing, setIsProcessing] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [liveTiers, setLiveTiers] = useState<any[]>([]);
  const [campaignOffers, setCampaignOffers] = useState<any[]>([]);

  useEffect(() => {
    if (isOpen) {
      setSelectedCode(preselectedTier || targetTierCode);
      setPaymentMode("full");
      setSelectedPlanId(null);
      setCustomPeriod("monthly");
      fetch(`${API_BASE_URL}/dashboard/levels`)
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            setLiveTiers(data);
            const initialCode = preselectedTier || targetTierCode;
            const targetLive = data.find((lt: any) => (lt.code || lt.levelCode || "").toUpperCase() === initialCode.toUpperCase());
            if (targetLive && targetLive.isPublished === false) {
              const firstPublished = TIERS_CATALOG.find((t) => {
                const match = data.find((lt: any) => (lt.code || lt.levelCode || "").toUpperCase() === t.code.toUpperCase());
                return !match || match.isPublished !== false;
              });
              if (firstPublished) setSelectedCode(firstPublished.code);
            }
          }
        })
        .catch(() => {});

      // Fetch active offers using public dashboard endpoint or active admin offers
      fetch(`${API_BASE_URL}/dashboard/offers`)
        .then((r) => r.json())
        .then((data) => {
          if (Array.isArray(data)) setCampaignOffers(data);
          else if (data && Array.isArray(data.offers)) setCampaignOffers(data.offers);
        })
        .catch(() => {
          fetch(`${API_BASE_URL}/admin/offers/active`)
            .then((r) => r.json())
            .then((data) => {
              if (Array.isArray(data)) setCampaignOffers(data);
            })
            .catch(() => {});
        });
    }
  }, [isOpen, preselectedTier, targetTierCode]);

  const liveTierMatch = liveTiers.find(
    (lt) => (lt.code || lt.levelCode || "").toUpperCase() === selectedCode.toUpperCase()
  );
  const catalogMatch = TIERS_CATALOG.find(
    (t) => t.code.toUpperCase() === selectedCode.toUpperCase()
  );
  const baseTier: TierInfo = catalogMatch || {
    code: selectedCode.toUpperCase(),
    name: liveTierMatch?.name || `${selectedCode.toUpperCase()} Membership`,
    price: liveTierMatch?.price || "₹4,999",
    originalPrice: liveTierMatch?.originalPrice || liveTierMatch?.price || "₹4,999",
    numericPrice: parseNumericPrice(liveTierMatch?.price) || 4999,
    icon: liveTierMatch?.icon || "✨",
    badgeColor: "amber",
    description: liveTierMatch?.description || "Full access to all masterclasses included in this membership tier.",
    benefits: liveTierMatch?.description
      ? [liveTierMatch.description, "Lifetime or configured validity access", "Certificate eligibility upon completion"]
      : ["Full access to all masterclasses in this membership tier", "Instant auto-activation after payment"],
  };

  // Dynamic base price extracted from live database
  const dynamicBasePriceStr = liveTierMatch?.price || baseTier.price;
  const dynamicBaseNumericPrice = parseNumericPrice(dynamicBasePriceStr) || baseTier.numericPrice;
  const formattedBasePrice = `₹${dynamicBaseNumericPrice.toLocaleString("en-IN")}`;

  // Check separate offers module for ALL matching active campaign offers
  const now = new Date();
  const matchingOffers = campaignOffers.filter((co) => {
    if (!co || co.isActive === false) return false;
    const coLevel = (co.levelCode || "").toUpperCase();
    if (coLevel !== "ALL" && coLevel !== selectedCode.toUpperCase()) return false;
    if (co.startDate && new Date(co.startDate) > now) return false;
    if (co.endDate && new Date(co.endDate) < now) return false;
    if (!co.discountValue || parseFloat(co.discountValue) <= 0) return false;
    return true;
  });

  const activeCampaignOffer = selectedOfferId
    ? matchingOffers.find((o) => o.id === selectedOfferId) || matchingOffers[0]
    : matchingOffers[0];

  const mergedTier: TierInfo = {
    ...baseTier,
    name: liveTierMatch?.name || baseTier.name,
    thumbnail: liveTierMatch?.thumbnail || null,
    description: liveTierMatch?.description || baseTier.description,
    icon: liveTierMatch?.icon || baseTier.icon,
    price: formattedBasePrice,
    numericPrice: dynamicBaseNumericPrice,
    originalPrice: liveTierMatch?.originalPrice || baseTier.originalPrice || formattedBasePrice,
    discountType: activeCampaignOffer?.discountType || liveTierMatch?.discountType || baseTier.discountType,
    discountValue: activeCampaignOffer?.discountValue ? parseFloat(activeCampaignOffer.discountValue) : liveTierMatch?.discountValue || baseTier.discountValue,
    offerStartDate: activeCampaignOffer?.startDate || liveTierMatch?.offerStartDate || baseTier.offerStartDate,
    offerEndDate: activeCampaignOffer?.endDate || liveTierMatch?.offerEndDate || baseTier.offerEndDate,
    offerActive: activeCampaignOffer ? activeCampaignOffer.isActive : liveTierMatch ? liveTierMatch.offerActive : baseTier.offerActive,
    offerTitle: activeCampaignOffer?.title || liveTierMatch?.offerTitle || baseTier.offerTitle || "Special Level Offer 🔥",
  };

  // Compute discount offer
  const hasActiveOffer = Boolean(
    mergedTier.offerActive &&
    mergedTier.discountValue &&
    (!mergedTier.offerStartDate || new Date(mergedTier.offerStartDate) <= now) &&
    (!mergedTier.offerEndDate || new Date(mergedTier.offerEndDate) >= now)
  );

  let finalNumericPrice = mergedTier.numericPrice;
  let offerBadge: string | null = null;

  if (hasActiveOffer && mergedTier.discountValue && mergedTier.numericPrice > 0) {
    if (mergedTier.discountType === "percentage") {
      const disc = (mergedTier.numericPrice * mergedTier.discountValue) / 100;
      finalNumericPrice = Math.max(0, Math.round(mergedTier.numericPrice - disc));
      offerBadge = `${mergedTier.discountValue}% OFF`;
    } else {
      finalNumericPrice = Math.max(0, Math.round(mergedTier.numericPrice - mergedTier.discountValue));
      offerBadge = `₹${mergedTier.discountValue.toLocaleString("en-IN")} OFF`;
    }
  }

  // Installment plans resolution
  const hasInstallmentOption = Boolean(
    liveTierMatch
      ? liveTierMatch.installmentsEnabled === true
      : (selectedCode === "L3")
  );

  const enabledFrequencies = useMemo(() => {
    const plans = liveTierMatch?.installmentPlans;
    const defaultTotal = Math.max(2, Math.min(24, parseInt(String(liveTierMatch?.totalInstallments), 10) || 3));
    const defaultList = [
      { frequency: "biweekly", label: "Bi-Weekly", totalInstallments: defaultTotal },
      { frequency: "monthly", label: "Monthly", totalInstallments: defaultTotal },
      { frequency: "2months", label: "Every 2 Months", totalInstallments: defaultTotal },
      { frequency: "3months", label: "Every 3 Months", totalInstallments: defaultTotal },
    ];

    if (!Array.isArray(plans) || plans.length === 0) {
      return defaultList;
    }

    if (typeof plans[0] === "string") {
      const list = (plans as string[]).map((f) => ({
        frequency: f,
        label: PERIOD_LABELS[f] || f,
        totalInstallments: defaultTotal,
      }));
      return list.length > 0 ? list : defaultList;
    }

    const filtered = plans
      .filter((p: any) => p && (p.enabled === true || p.isActive !== false))
      .map((p: any) => ({
        frequency: p.frequency,
        label: p.label || p.frequencyLabel || PERIOD_LABELS[p.frequency] || p.frequency,
        totalInstallments: Math.max(
          2,
          Math.min(24, parseInt(String(p.totalInstallments || p.installments), 10) || defaultTotal)
        ),
      }));

    return filtered.length > 0 ? filtered : defaultList;
  }, [liveTierMatch]);

  useEffect(() => {
    if (enabledFrequencies.length > 0) {
      setCustomPeriod((prev) => {
        if (enabledFrequencies.some((f) => f.frequency === prev)) return prev;
        return enabledFrequencies[0].frequency;
      });
    }
  }, [enabledFrequencies]);

  const activePlan = useMemo(() => {
    return (
      enabledFrequencies.find((f) => f.frequency === customPeriod) ||
      enabledFrequencies[0] || {
        frequency: "monthly",
        label: "Monthly",
        totalInstallments: Math.max(2, Math.min(24, parseInt(String(liveTierMatch?.totalInstallments), 10) || 3)),
      }
    );
  }, [enabledFrequencies, customPeriod]);

  const adminTotalInstallments = Math.max(
    2,
    Math.min(24, parseInt(String(activePlan?.totalInstallments || liveTierMatch?.totalInstallments), 10) || 3)
  );
  const autoInstallmentExact = finalNumericPrice / adminTotalInstallments;
  const autoInstallmentRounded = Math.round(autoInstallmentExact);

  const getOrdinal = (n: number) => {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  const getPeriodOffsetLabel = (idx: number, period: string) => {
    if (idx === 0) return "DOP (Date of Purchase - Today)";
    const p = (period || "monthly").toLowerCase();
    switch (p) {
      case "weekly":
        return `DOP + ${idx} week${idx > 1 ? "s" : ""}`;
      case "biweekly":
        return `DOP + ${idx * 2} weeks`;
      case "monthly":
        return `DOP + ${idx} month${idx > 1 ? "s" : ""}`;
      case "2months":
        return `DOP + ${idx * 2} months`;
      case "3months":
        return `DOP + ${idx * 3} months`;
      case "6months":
        return `DOP + ${idx * 6} months`;
      default: {
        const daysMatch = p.match(/(\d+)\s*days?/);
        if (daysMatch) {
          const numDays = parseInt(daysMatch[1], 10);
          return `DOP + ${idx * numDays} days`;
        }
        const monthsMatch = p.match(/(\d+)\s*months?/);
        if (monthsMatch) {
          const numMonths = parseInt(monthsMatch[1], 10);
          return `DOP + ${idx * numMonths} months`;
        }
        return `DOP + ${idx} cycle${idx > 1 ? "s" : ""}`;
      }
    }
  };

  const isPayingInstallment = paymentMode === "installment" && hasInstallmentOption;
  const effectivePayAmount = isPayingInstallment ? autoInstallmentRounded : finalNumericPrice;

  const handleRazorpayPayment = () => {
    setIsProcessing(true);

    // Safely track InitiateCheckout
    try {
      trackingService.trackInitiateCheckout({
        id: mergedTier.code,
        name: `${mergedTier.name} (${mergedTier.code})`,
        value: effectivePayAmount,
        currency: "INR",
      });
    } catch (_) {}

    processRazorpayPayment({
      amount: effectivePayAmount,
      tierCode: mergedTier.code,
      tierName: mergedTier.name,
      email: user?.email,
      name: user?.name,
      phone: user?.phone,
      isInstallment: Boolean(isPayingInstallment),
      planId: `plan_${customPeriod}_${adminTotalInstallments}_${Date.now()}`,
      planName: `${adminTotalInstallments} Instalments (${PERIOD_LABELS[customPeriod] || "Monthly"})`,
      planFrequency: customPeriod,
      installmentAmount: autoInstallmentRounded,
      totalInstallments: adminTotalInstallments,
      onSuccess: (data) => {
        setIsProcessing(false);

        // Safely track verified Purchase conversion
        try {
          trackingService.trackPurchase({
            transactionId: (data as any)?.razorpay_payment_id || `txn_${Date.now()}`,
            value: effectivePayAmount,
            currency: "INR",
            items: [
              {
                id: mergedTier.code,
                name: mergedTier.name,
                price: effectivePayAmount,
              },
            ],
          });
        } catch (_) {}

        const msg = isPayingInstallment
          ? `🎉 1st installment paid! ${mergedTier.name} (${mergedTier.code}) is now unlocked.`
          : `🎉 Payment successful! ${mergedTier.name} (${mergedTier.code}) is now unlocked.`;
        setSuccessMsg(msg);
        if (onUpgradeSuccess) onUpgradeSuccess();
        if (onSuccess) onSuccess();
        setTimeout(() => {
          onClose();
          window.location.reload();
        }, 1800);
      },
      onFailure: (err) => {
        setIsProcessing(false);
        console.error("Payment failed or dismissed:", err);
      },
    });
  };

  const handleWhatsAppHelp = () => {
    const planText = isPayingInstallment
      ? ` (Installment Plan: ${adminTotalInstallments} Instalments of ₹${autoInstallmentRounded.toLocaleString("en-IN")}, ${PERIOD_LABELS[customPeriod] || "Monthly"})`
      : ` at *₹${effectivePayAmount.toLocaleString("en-IN")}*`;
    const text = encodeURIComponent(
      `Hello Vrajangna Ma'am / Team Ravishing Art Hub!\n\nI want to upgrade my LMS account to *${mergedTier.name} (${mergedTier.code})*${planText}.\n\nMy Details:\n• Name: ${user?.name || "Student"}\n• Email: ${user?.email || ""}\n• Current Level: ${currentLevel}\n\nPlease share alternative payment options.`
    );
    window.open(`https://wa.me/919429424263?text=${text}`, "_blank");
  };

  if (!isOpen) return null;

  const vDays =
    liveTierMatch?.validityDays !== undefined && liveTierMatch?.validityDays !== null
      ? Number(liveTierMatch.validityDays)
      : 0;
  let vText = "Lifetime Access";
  if (vDays === 30) vText = "1 Month Validity";
  else if (vDays === 90) vText = "3 Months Validity";
  else if (vDays === 180) vText = "6 Months Validity";
  else if (vDays === 365) vText = "1 Year Validity";
  else if (vDays === 1095) vText = "3 Years Validity";
  else if (vDays > 0) vText = `${vDays} Days Validity`;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-900/50 backdrop-blur-sm animate-in fade-in duration-200 font-sans">
      <div className="relative w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#ecdccb] bg-[#faf8f5] shadow-2xl text-stone-900 max-h-[92vh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Mobile Drag Handle */}
        <div className="w-10 h-1 rounded-full bg-stone-300 mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 pt-3 sm:pt-5 pb-3.5 border-b border-[#ecdccb]/80 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d] shrink-0">
              <Award size={20} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-stone-900 leading-tight truncate">
                Purchase Membership
              </h2>
              <p className="text-xs text-stone-500 truncate mt-0.5">
                Unlock courses, masterclasses &amp; mentorship
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X size={17} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto px-4 sm:px-6 py-4 space-y-3.5 sm:space-y-4 flex-1">
          {/* Card 1: Selected Membership Summary */}
          <div className="bg-white border border-[#ecdccb] rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            {mergedTier.thumbnail && (
              <div className="w-full aspect-video rounded-xl overflow-hidden border border-stone-200/80 bg-stone-100">
                <img
                  src={getImageUrl(mergedTier.thumbnail)}
                  alt={mergedTier.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-lg sm:text-xl shrink-0">{mergedTier.icon}</span>
                <h3 className="text-base sm:text-lg font-black text-stone-900 leading-snug">
                  {mergedTier.name}
                </h3>
              </div>
              <span className="text-[11px] font-bold text-stone-600 bg-stone-100 border border-stone-200 px-2.5 py-0.5 rounded-full shrink-0">
                {vText}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-2xl sm:text-3xl font-black text-[#c4431d] font-mono tracking-tight">
                {isPayingInstallment
                  ? `₹${autoInstallmentRounded.toLocaleString("en-IN")}`
                  : `₹${finalNumericPrice.toLocaleString("en-IN")}`}
              </span>

              {isPayingInstallment ? (
                <span className="text-xs font-bold text-stone-500">
                  (Installment 1 of {adminTotalInstallments})
                </span>
              ) : offerBadge ? (
                <>
                  <span className="text-sm text-stone-400 line-through font-mono">
                    {mergedTier.price}
                  </span>
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#c4431d] bg-[#fff5ee] border border-[#f5ded0] px-2.5 py-0.5 rounded-full">
                    {offerBadge}
                  </span>
                </>
              ) : mergedTier.originalPrice &&
                parseNumericPrice(mergedTier.originalPrice) > finalNumericPrice ? (
                <>
                  <span className="text-sm text-stone-400 line-through font-mono">
                    {mergedTier.originalPrice}
                  </span>
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#c4431d] bg-[#fff5ee] border border-[#f5ded0] px-2.5 py-0.5 rounded-full">
                    Special Offer
                  </span>
                </>
              ) : null}
            </div>

            {mergedTier.description && (
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                {mergedTier.description}
              </p>
            )}
          </div>

          {/* Multi-Offer Campaign Selector (When admin creates multiple offers for the same level) */}
          {matchingOffers.length > 1 && (
            <div className="p-3.5 bg-white border border-[#ecdccb] rounded-2xl">
              <span className="text-xs font-bold text-stone-600 block mb-2">
                🎉 {matchingOffers.length} Active Offers Available (Click to Switch):
              </span>
              <div className="flex flex-wrap gap-2">
                {matchingOffers.map((off) => {
                  const isSel = (activeCampaignOffer?.id || matchingOffers[0]?.id) === off.id;
                  const bdg =
                    off.discountType === "percentage"
                      ? `${off.discountValue}% OFF`
                      : `₹${off.discountValue} OFF`;
                  return (
                    <button
                      key={off.id}
                      type="button"
                      onClick={() => setSelectedOfferId(off.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        isSel
                          ? "bg-[#fff5ee] border-[#c4431d] text-[#942008] shadow-xs"
                          : "bg-stone-50 border-stone-200 text-stone-600 hover:border-stone-300"
                      }`}
                    >
                      <Tag size={11} />
                      <span>{off.title}</span>
                      <span className="text-[10px] font-black bg-[#c4431d] text-white px-1.5 py-0.5 rounded">
                        {bdg}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Installment Payment Mode Toggle (When Admin enables installments on this level) */}
          {hasInstallmentOption && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white border border-[#ecdccb]">
              <button
                type="button"
                onClick={() => setPaymentMode("full")}
                className={`py-2 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                  paymentMode === "full"
                    ? "bg-[#fff5ee] text-[#942008] border border-[#f5ded0]"
                    : "text-stone-500 hover:text-stone-800"
                }`}
              >
                Full Payment
              </button>
              <button
                type="button"
                onClick={() => setPaymentMode("installment")}
                className={`py-2 px-3 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                  paymentMode === "installment"
                    ? "bg-[#fff5ee] text-[#942008] border border-[#f5ded0]"
                    : "text-stone-500 hover:text-stone-800"
                }`}
              >
                Pay in {adminTotalInstallments} EMIs
              </button>
            </div>
          )}

          {/* Installment Breakdown (When EMI mode selected) */}
          {isPayingInstallment && (
            <div className="p-4 rounded-2xl bg-white border border-[#ecdccb] space-y-3 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-stone-900 uppercase tracking-wide flex items-center gap-1.5">
                  <CreditCard size={14} className="text-[#c4431d]" /> Installment Schedule
                </span>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  {adminTotalInstallments} × ₹{autoInstallmentRounded.toLocaleString("en-IN")}
                </span>
              </div>

              <select
                value={customPeriod}
                onChange={(e) => setCustomPeriod(e.target.value)}
                className="w-full bg-[#faf8f5] border border-stone-200 rounded-xl px-3 py-2 text-xs text-stone-900 font-bold focus:outline-none focus:border-[#c4431d] cursor-pointer"
              >
                {enabledFrequencies.map((f) => (
                  <option key={f.frequency} value={f.frequency}>
                    {f.label}
                  </option>
                ))}
              </select>

              <div className="space-y-1.5">
                {Array.from({ length: adminTotalInstallments }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#faf8f5] border border-stone-200/80 text-xs"
                  >
                    <span className="font-bold text-stone-800">
                      {getOrdinal(idx + 1)} Instalment ({getPeriodOffsetLabel(idx, customPeriod)})
                    </span>
                    <span className="font-black font-mono text-stone-900">
                      ₹{autoInstallmentRounded.toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Card 2: What You Will Unlock */}
          <div className="bg-white border border-[#ecdccb] rounded-2xl p-4 sm:p-5 shadow-2xs">
            <h4 className="text-sm sm:text-base font-bold text-stone-900 mb-3">
              What You Will Unlock
            </h4>
            <div className="space-y-2.5">
              {mergedTier.benefits.map((b, i) => (
                <div key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-stone-700">
                  <span className="w-5 h-5 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                    <CheckCircle2 size={14} />
                  </span>
                  <span className="leading-snug">{b}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Card 3: WhatsApp Assistance Banner */}
          <div className="bg-[#effaf5] border border-[#c7ead9] rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#c7ead9] flex items-center justify-center text-[#15803d] shrink-0">
                <MessageCircle size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold text-stone-900 leading-snug">
                  Need assistance or EMI option?
                </p>
                <p className="text-[11px] sm:text-xs text-stone-600 leading-snug mt-0.5">
                  Chat directly with Vrajangna Ma&apos;am&apos;s team on WhatsApp
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleWhatsAppHelp}
              className="px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 border border-[#c7ead9] text-[#15803d] font-bold text-xs sm:text-sm transition-colors cursor-pointer shrink-0"
            >
              Chat
            </button>
          </div>

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs sm:text-sm font-bold flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>

        {/* Sticky Footer CTA */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#faf8f5] border-t border-[#ecdccb]/80 shrink-0">
          <button
            type="button"
            onClick={handleRazorpayPayment}
            disabled={isProcessing}
            className="w-full py-3.5 px-5 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white font-bold text-sm sm:text-base rounded-2xl shadow-md shadow-[#c4431d]/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
          >
            {isProcessing ? <Loader2 size={17} className="animate-spin" /> : <Zap size={17} className="fill-white" />}
            <span>
              {isProcessing
                ? "Opening Razorpay..."
                : isPayingInstallment
                ? `Pay 1st Installment • ₹${effectivePayAmount.toLocaleString("en-IN")}`
                : `Enroll & Purchase • ₹${effectivePayAmount.toLocaleString("en-IN")}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
