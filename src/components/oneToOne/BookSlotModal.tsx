"use client";

import React, { useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "@/config/api";
import { openCheckout, CheckoutOrder, CheckoutProof } from "@/utils/razorpayCheckout";
import {
  Modal,
  Notice,
  BookingInfo,
  SlotInfo,
  fieldCls,
  labelCls,
  primaryBtn,
  ghostBtn,
  fmtMoney,
  fmtDayIst,
  fmtTimeIst,
  istDateKey,
  describePolicy,
} from "@/components/oneToOne/shared";
import { Loader2, CalendarClock, Clock, Gift, ShieldCheck, ChevronLeft } from "lucide-react";

type Props = {
  token: string | null;
  student?: { name?: string; email?: string; phone?: string };
  onClose: () => void;
  onBooked: (message: string) => void;
  /** The time is held but not paid yet (window closed, or the payment is still being confirmed) */
  onHeld: (message: string) => void;
};

export function BookSlotModal({ token, student, onClose, onBooked, onHeld }: Props) {
  const [info, setInfo] = useState<BookingInfo | null>(null);
  const [slots, setSlots] = useState<SlotInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const [step, setStep] = useState<"pick" | "confirm">("pick");
  const [minutesFilter, setMinutesFilter] = useState(0);
  const [dayKey, setDayKey] = useState("");
  const [slot, setSlot] = useState<SlotInfo | null>(null);
  const [topic, setTopic] = useState("");
  const [details, setDetails] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  // a paid booking that is already held for this student: retry the payment, never book twice
  const [held, setHeld] = useState<{ id: string; payment: CheckoutOrder & { payUntil?: string } } | null>(null);

  // info + slots (reloaded when a slot was just taken by someone else)
  useEffect(() => {
    if (!token) return;
    let off = false;
    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch(`${API_BASE_URL}/one-to-one/booking-info`, { headers }).then((r) => r.json()),
      fetch(`${API_BASE_URL}/one-to-one/slots`, { headers }).then((r) => r.json()),
    ])
      .then(([i, s]) => {
        if (off) return;
        if (!i.success) return setLoadError(i.message || "Could not load the booking details.");
        setInfo(i.data);
        setSlots(s.success ? s.data : []);
      })
      .catch(() => !off && setLoadError("Could not reach the server. Please check your internet and try again."))
      .finally(() => !off && setLoading(false));
    return () => {
      off = true;
    };
  }, [token, reloadTick]);

  // Until online payment is switched on, only free slots can be completed
  const usable = useMemo(() => slots.filter((s) => (info?.paymentsReady ? true : s.isFree)), [slots, info]);
  const lengths = useMemo(() => Array.from(new Set(usable.map((s) => s.minutes))).sort((a, b) => a - b), [usable]);
  const filtered = useMemo(() => usable.filter((s) => !minutesFilter || s.minutes === minutesFilter), [usable, minutesFilter]);
  const days = useMemo(() => {
    const m = new Map<string, SlotInfo[]>();
    filtered.forEach((s) => {
      const k = istDateKey(s.startsAt);
      m.set(k, [...(m.get(k) || []), s]);
    });
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);
  const activeDay = days.find(([k]) => k === dayKey) ? dayKey : days[0]?.[0] || "";
  const daySlots = days.find(([k]) => k === activeDay)?.[1] || [];

  const hiddenPaid = !info?.paymentsReady && slots.some((s) => !s.isFree);
  const atLimit = info ? info.upcomingCount >= info.maxUpcoming : false;
  const policyLines = info ? describePolicy(info.policy) : [];

  const verifyPayment = async (sessionId: string, proof: CheckoutProof) => {
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/${sessionId}/verify-payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(proof),
      });
      const json = await res.json();
      if (json.success) return onBooked(json.message);
      if (json.recoverable) return onHeld(json.message || "Your payment is being confirmed. Your booking will appear in a moment.");
      if (json.code === "SLOT_LOST") return onHeld(json.message);
      setError(json.message || "We could not confirm the payment.");
    } catch {
      // the browser lost contact: the payment may still have gone through and Razorpay will tell us
      onHeld("We could not reach the server to confirm your payment. If money was taken, your booking will be confirmed automatically.");
    } finally {
      setSubmitting(false);
    }
  };

  const startPayment = async (sessionId: string, payment: CheckoutOrder & { payUntil?: string }) => {
    let paidOrClosed = false;
    setSubmitting(true);
    await openCheckout({
      order: payment,
      name: student?.name,
      email: student?.email,
      phone: student?.phone,
      onPaid: (proof) => {
        paidOrClosed = true;
        verifyPayment(sessionId, proof);
      },
      onDismiss: () => {
        if (paidOrClosed) return;
        paidOrClosed = true;
        setSubmitting(false);
        const until = payment.payUntil ? new Date(payment.payUntil).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase() : "";
        onHeld(`Payment not completed. Your time is held${until ? ` until ${until}` : " for a few minutes"}. Pay from 1:1 Sessions, or it will be released.`);
      },
      onFailed: (message) => {
        setSubmitting(false);
        setError(message);
      },
    });
  };

  const submit = async () => {
    if (!slot || !info || submitting) return;
    setError("");
    if (held) return startPayment(held.id, held.payment); // already booked and held: just pay again
    if (!topic.trim()) return setError("Please tell us what you want to discuss.");
    if (!accepted) return setError("Please tick the box to accept the Terms and Conditions.");
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/book`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slotId: slot.id, topic: topic.trim(), details: details.trim(), acceptTerms: true, termsVersion: info.terms.version }),
      });
      const json = await res.json();
      if (json.success && json.payment) {
        // paid slot: the time is now held, open the payment window
        const h = { id: json.data.id as string, payment: json.payment };
        setHeld(h);
        setSubmitting(false);
        await startPayment(h.id, h.payment);
        return;
      }
      if (json.success) {
        onBooked(json.message);
        return;
      }
      setError(json.message || "Could not book this slot.");
      if (json.code === "SLOT_TAKEN") {
        // somebody else got it first: go back to the list with fresh slots
        setStep("pick");
        setSlot(null);
        setLoading(true);
        setReloadTick((n) => n + 1);
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const free = slot?.isFree ?? false;

  return (
    <>
      <Modal
        title={step === "pick" ? "Book a 1:1 session" : "Confirm your booking"}
        subtitle={step === "pick" ? "Choose a time that suits you. Times are in Indian time (IST)." : "Check the details, accept the terms and confirm."}
        onClose={() => !submitting && onClose()}
        footer={
          step === "pick" ? (
            <>
              <button type="button" onClick={onClose} className={ghostBtn}>
                Close
              </button>
              <button
                type="button"
                disabled={!slot}
                onClick={() => {
                  setError("");
                  setStep("confirm");
                }}
                className={primaryBtn}
              >
                Continue
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => setStep("pick")} disabled={submitting || !!held} className={ghostBtn}>
                <ChevronLeft size={15} /> Change time
              </button>
              <button type="button" onClick={submit} disabled={submitting || !accepted || !topic.trim() || atLimit} className={primaryBtn}>
                {submitting && <Loader2 size={15} className="animate-spin" />}
                {free ? "Confirm booking" : held ? `Pay ${slot ? fmtMoney(slot.finalPaise) : ""} now` : `Pay ${slot ? fmtMoney(slot.finalPaise) : ""}`}
              </button>
            </>
          )
        }
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin" /> Loading times…
          </div>
        ) : loadError ? (
          <Notice kind="error">{loadError}</Notice>
        ) : !info?.enabled ? (
          <Notice kind="error">1:1 booking is not open right now. Please check again later.</Notice>
        ) : step === "pick" ? (
          <div className="space-y-4">
            {error && <Notice kind="error">{error}</Notice>}
            {atLimit && <Notice kind="error">You already have {info.upcomingCount} upcoming sessions. Please attend or cancel one before booking another.</Notice>}

            {usable.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 px-5 py-8 text-center">
                <CalendarClock size={26} className="mx-auto mb-2 text-stone-400" />
                <p className="text-sm font-bold text-stone-800">No times are open right now</p>
                <p className="mx-auto mt-1 max-w-xs text-xs text-stone-500">New times appear here when the mentor opens them. You can also ask for a time of your own with “Ask for another time”.</p>
              </div>
            ) : (
              <>
                {lengths.length > 1 && (
                  <div>
                    <p className={labelCls}>Session length</p>
                    <div className="flex flex-wrap gap-2">
                      {[0, ...lengths].map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => {
                            setMinutesFilter(l);
                            setSlot(null);
                          }}
                          className={`rounded-full border px-3.5 py-1.5 text-xs font-bold cursor-pointer ${minutesFilter === l ? "border-[#c4431d] bg-[#c4431d] text-white" : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"}`}
                        >
                          {l === 0 ? "Any" : `${l} min`}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <p className={labelCls}>Day</p>
                  <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                    {days.map(([k, list]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          setDayKey(k);
                          setSlot(null);
                        }}
                        className={`shrink-0 rounded-xl border px-3.5 py-2 text-left cursor-pointer ${activeDay === k ? "border-[#c4431d] bg-[#fff1ea]" : "border-stone-200 bg-white hover:bg-stone-50"}`}
                      >
                        <span className="block text-xs font-black text-stone-900">{fmtDayIst(list[0].startsAt)}</span>
                        <span className="block text-[11px] text-stone-500">
                          {list.length} time{list.length === 1 ? "" : "s"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className={labelCls}>Time</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {daySlots.map((s) => {
                      const sel = slot?.id === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSlot(s)}
                          aria-pressed={sel}
                          className={`rounded-xl border p-2.5 text-left cursor-pointer ${sel ? "border-[#c4431d] bg-[#fff1ea] ring-2 ring-[#c4431d]/25" : "border-stone-200 bg-white hover:bg-stone-50"}`}
                        >
                          <span className="block text-sm font-black tabular-nums text-stone-900">{fmtTimeIst(s.startsAt)}</span>
                          <span className="block text-[11px] text-stone-500">{s.minutes} min</span>
                          <span className="mt-1 block text-xs font-bold">
                            {s.isFree ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">
                                <Gift size={11} /> Free
                              </span>
                            ) : s.discountPercent ? (
                              <span className="text-stone-900">
                                {fmtMoney(s.finalPaise)} <span className="font-medium text-stone-400 line-through">{fmtMoney(s.listPaise)}</span>
                              </span>
                            ) : (
                              <span className="text-stone-900">{fmtMoney(s.finalPaise)}</span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {hiddenPaid && <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-500">Paid times will open here soon. Only free times can be booked right now.</p>}
              </>
            )}
          </div>
        ) : slot ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#f0c9b4] bg-[#fff7f2] p-4">
              <p className="flex items-center gap-2 text-sm font-black text-stone-900">
                <CalendarClock size={15} className="text-[#c4431d]" />
                {fmtDayIst(slot.startsAt)} · {fmtTimeIst(slot.startsAt)} IST
              </p>
              <p className="mt-1 flex items-center gap-2 text-xs text-stone-600">
                <Clock size={13} /> {slot.minutes} minutes · private Zoom session
              </p>
            </div>

            <div>
              <label htmlFor="book-topic" className={labelCls}>
                What do you want to discuss? *
              </label>
              <input id="book-topic" className={fieldCls} value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Pricing my resin art" />
            </div>
            <div>
              <label htmlFor="book-details" className={labelCls}>
                More details <span className="font-normal normal-case text-stone-400">(optional)</span>
              </label>
              <textarea id="book-details" className={`${fieldCls} min-h-[80px] resize-y`} value={details} maxLength={2000} onChange={(e) => setDetails(e.target.value)} />
            </div>

            {/* price */}
            <div className="rounded-2xl border border-stone-200 p-4 text-sm">
              {free ? (
                <p className="flex items-center gap-2 font-bold text-emerald-800">
                  <Gift size={15} /> This session is free. No payment needed.
                </p>
              ) : (
                <dl className="space-y-1.5">
                  <div className="flex justify-between">
                    <dt className="text-stone-500">{slot.minutes} minute session</dt>
                    <dd className="tabular-nums">{fmtMoney(slot.listPaise)}</dd>
                  </div>
                  {slot.discountPercent > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Your level discount ({slot.discountPercent}%)</dt>
                      <dd className="tabular-nums">− {fmtMoney(slot.listPaise - slot.finalPaise)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-stone-100 pt-2 text-base font-black">
                    <dt>Total</dt>
                    <dd className="tabular-nums">{fmtMoney(slot.finalPaise)}</dd>
                  </div>
                  {info?.priceIncludesGst && <p className="text-[11px] text-stone-400">Includes GST.</p>}
                  <p className="text-[11px] text-stone-500">We hold this time for {info?.holdMinutes} minutes while you pay.</p>
                </dl>
              )}
            </div>

            {/* the rules, in words, built from the admin's settings */}
            <div className="rounded-2xl bg-stone-50 p-4">
              <p className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-stone-600">
                <ShieldCheck size={14} className="text-[#c4431d]" /> Cancellation and rules
              </p>
              <ul className="space-y-1.5 text-xs text-stone-600">
                {policyLines.map((l, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-stone-400" />
                    <span>{l}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* terms: must be ticked */}
            <label htmlFor="terms-accept" className="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-300 px-3.5 py-3">
              <input id="terms-accept" type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#c4431d]" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span className="text-sm text-stone-700">
                I have read and agree to the{" "}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setTermsOpen(true);
                  }}
                  className="font-bold text-[#c4431d] underline cursor-pointer"
                >
                  Terms and Conditions
                </button>
                .
              </span>
            </label>
            {!accepted && <p className="-mt-2 text-[11px] text-stone-400">Tick the box to continue.</p>}
            {atLimit && <Notice kind="error">You already have {info?.upcomingCount} upcoming sessions. Please attend or cancel one first.</Notice>}
            {error && <Notice kind="error">{error}</Notice>}
          </div>
        ) : null}
      </Modal>

      {termsOpen && info && (
        <Modal title="Terms and Conditions" subtitle={`Version ${info.terms.version}`} onClose={() => setTermsOpen(false)} footer={<button type="button" onClick={() => setTermsOpen(false)} className={primaryBtn}>Close</button>}>
          <div className="whitespace-pre-line text-sm leading-relaxed text-stone-700">{info.terms.body}</div>
          <div className="mt-4 rounded-2xl bg-stone-50 p-4">
            <p className="mb-2 text-xs font-black uppercase tracking-wider text-stone-600">Cancellation and rules</p>
            <ul className="space-y-1.5 text-sm text-stone-700">
              {policyLines.map((l, i) => (
                <li key={i}>• {l}</li>
              ))}
            </ul>
          </div>
        </Modal>
      )}
    </>
  );
}
