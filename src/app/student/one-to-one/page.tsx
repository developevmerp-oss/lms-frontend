"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { StudentNav } from "@/components/layout/StudentNav";
import { API_BASE_URL } from "@/config/api";
import { MeetingPassword } from "@/components/zoom/MeetingPassword";
import { BookSlotModal } from "@/components/oneToOne/BookSlotModal";
import { MoveBookingModal } from "@/components/oneToOne/MoveBookingModal";
import { openCheckout, CheckoutOrder, CheckoutProof } from "@/utils/razorpayCheckout";
import {
  OneToOneSession,
  StatusBadge,
  Timeline,
  Modal,
  Notice,
  EmptyState,
  fmtIst,
  istInputValue,
  fieldCls,
  labelCls,
  primaryBtn,
  ghostBtn,
  fmtMoney,
  openDocument,
} from "@/components/oneToOne/shared";
import { CalendarPlus, CalendarClock, Clock, ExternalLink, Loader2, MessageSquareText, Video, ChevronDown, Check, X, Flag, SearchCheck, ReceiptText } from "lucide-react";

const ACTIVE = ["awaiting_payment", "requested", "rescheduled", "accepted", "scheduled", "needs_review"];
const DURATIONS = [15, 30, 45, 60, 90];

type Flash = { kind: "ok" | "error"; text: string } | null;
type ReasonModal = { kind: "decline" | "cancel"; session: OneToOneSession } | null;

export default function StudentOneToOnePage() {
  const { user, token, logout } = useAuth();
  const [sessions, setSessions] = useState<OneToOneSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"active" | "history">("active");
  const [flash, setFlash] = useState<Flash>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openTimeline, setOpenTimeline] = useState<string | null>(null);

  // slot booking
  const [bookOpen, setBookOpen] = useState(false);
  const [moveSession, setMoveSession] = useState<OneToOneSession | null>(null);

  // request form
  const [requestOpen, setRequestOpen] = useState(false);
  const [form, setForm] = useState({ topic: "", details: "", requestedAt: "", durationMinutes: 30 });
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);

  // decline / cancel reason
  const [reasonModal, setReasonModal] = useState<ReasonModal>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");

  // invoices
  const [invoicesOn, setInvoicesOn] = useState(false);
  const [invoiceFor, setInvoiceFor] = useState<OneToOneSession | null>(null);
  const [inv, setInv] = useState({ billingName: "", gstin: "", address: "" });
  const [invError, setInvError] = useState("");
  const [invSending, setInvSending] = useState(false);

  // report a problem with a class that already happened
  const [reportFor, setReportFor] = useState<OneToOneSession | null>(null);
  const [reportText, setReportText] = useState("");
  const [reportError, setReportError] = useState("");
  const [reporting, setReporting] = useState(false);

  const authHeaders = useMemo(
    () => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}` }),
    [token]
  );

  const fetchSessions = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/one-to-one/mine`, { headers: authHeaders });
    return res.json();
  }, [authHeaders]);

  // After an action: reload the list
  const load = useCallback(async () => {
    try {
      const json = await fetchSessions();
      if (json.success) {
        setSessions(json.data);
        setInvoicesOn(Boolean(json.meta?.invoicesEnabled));
      } else setFlash({ kind: "error", text: json.message || "Could not load your sessions." });
    } catch {
      setFlash({ kind: "error", text: "Could not reach the server. Please check your internet." });
    } finally {
      setLoading(false);
    }
  }, [fetchSessions]);

  // First load + a refresh every minute, so the other side's reply appears without a page refresh
  useEffect(() => {
    if (!token) return;
    let off = false;
    const tick = () => {
      fetchSessions()
        .then((json) => {
          if (!off && json.success) {
            setSessions(json.data);
            setInvoicesOn(Boolean(json.meta?.invoicesEnabled));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!off) setLoading(false);
        });
    };
    tick();
    const t = setInterval(tick, 60000);
    return () => {
      off = true;
      clearInterval(t);
    };
  }, [token, fetchSessions]);

  const active = sessions.filter((s) => ACTIVE.includes(s.status));
  const history = sessions.filter((s) => !ACTIVE.includes(s.status));
  const shown = tab === "active" ? active : history;
  const needsAnswer = sessions.filter((s) => s.status === "rescheduled").length;

  const openRequest = () => {
    setForm({ topic: "", details: "", requestedAt: istInputValue(24), durationMinutes: 30 });
    setFormError("");
    setRequestOpen(true);
  };

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setFormError("");
    if (!form.topic.trim()) return setFormError("Please tell us what you want to discuss.");
    if (!form.requestedAt) return setFormError("Please choose a date and time.");
    setSending(true);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one`, { method: "POST", headers: authHeaders, body: JSON.stringify(form) });
      const json = await res.json();
      if (json.success) {
        setRequestOpen(false);
        setTab("active");
        setFlash({ kind: "ok", text: json.message });
        load();
      } else setFormError(json.message || "Could not send your request.");
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const post = async (id: string, action: "respond" | "cancel", body: object, okText?: string) => {
    setBusyId(id);
    setFlash(null);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/${id}/${action}`, { method: "POST", headers: authHeaders, body: JSON.stringify(body) });
      const json = await res.json();
      if (json.success) {
        setFlash({ kind: "ok", text: okText || json.message });
        await load();
        return true;
      }
      setFlash({ kind: "error", text: json.message || "Something went wrong." });
      return json.message || "Something went wrong.";
    } catch {
      setFlash({ kind: "error", text: "Could not reach the server. Please try again." });
      return "Could not reach the server. Please try again.";
    } finally {
      setBusyId(null);
    }
  };

  // ---- payment of a held booking
  const [now, setNow] = useState(() => Date.now());
  const [payingId, setPayingId] = useState<string | null>(null);
  const [cancelPreview, setCancelPreview] = useState<{ paid: boolean; paidPaise: number; percent: number; refundPaise: number; hoursBefore: number } | null>(null);

  // tick every second, but only while something is waiting to be paid
  const waiting = sessions.some((x) => x.status === "awaiting_payment");
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waiting]);

  const payNow = async (sess: OneToOneSession) => {
    if (payingId) return;
    setPayingId(sess.id);
    setFlash(null);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/${sess.id}/payment-order`, { headers: authHeaders });
      const json = await res.json();
      if (!json.success) {
        setFlash({ kind: "error", text: json.message || "Could not open the payment." });
        setPayingId(null);
        load();
        return;
      }
      let finished = false;
      await openCheckout({
        order: json.data as CheckoutOrder,
        name: user?.name,
        email: user?.email,
        phone: user?.phone,
        onPaid: async (proof: CheckoutProof) => {
          finished = true;
          try {
            const r = await fetch(`${API_BASE_URL}/one-to-one/${sess.id}/verify-payment`, { method: "POST", headers: authHeaders, body: JSON.stringify(proof) });
            const j = await r.json();
            setFlash({ kind: j.success || j.recoverable ? "ok" : "error", text: j.message || "Payment received." });
          } catch {
            setFlash({ kind: "ok", text: "We could not reach the server to confirm your payment. If money was taken, your booking will be confirmed automatically." });
          }
          setPayingId(null);
          load();
        },
        onDismiss: () => {
          if (!finished) setPayingId(null);
        },
        onFailed: (message: string) => {
          setPayingId(null);
          setFlash({ kind: "error", text: message });
        },
      });
    } catch {
      setFlash({ kind: "error", text: "Could not reach the server. Please try again." });
      setPayingId(null);
    }
  };

  // The Join click is kept as evidence that the student came (the page opens Zoom either way)
  const logJoin = (id: string) => {
    fetch(`${API_BASE_URL}/one-to-one/${id}/join-click`, { method: "POST", headers: authHeaders, keepalive: true }).catch(() => {});
  };

  const openInvoice = (sess: OneToOneSession) => {
    setInv({ billingName: user?.name || "", gstin: "", address: "" });
    setInvError("");
    setInvoiceFor(sess);
  };

  const submitInvoice = async () => {
    if (!invoiceFor || invSending) return;
    if (inv.billingName.trim().length < 2) return setInvError("Please enter the name for the invoice.");
    setInvSending(true);
    setInvError("");
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/${invoiceFor.id}/invoice-request`, { method: "POST", headers: authHeaders, body: JSON.stringify(inv) });
      const json = await res.json();
      if (json.success) {
        setInvoiceFor(null);
        setFlash({ kind: "ok", text: json.message });
        load();
      } else setInvError(json.message || "Could not send your request.");
    } catch {
      setInvError("Could not reach the server. Please try again.");
    } finally {
      setInvSending(false);
    }
  };

  const viewDocument = async (id: string) => {
    const err = await openDocument(API_BASE_URL, token, id);
    if (err) setFlash({ kind: "error", text: err });
  };

  const submitReport = async () => {
    if (!reportFor || reporting) return;
    if (reportText.trim().length < 10) return setReportError("Please describe what went wrong (at least 10 characters).");
    setReporting(true);
    setReportError("");
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/${reportFor.id}/report`, { method: "POST", headers: authHeaders, body: JSON.stringify({ message: reportText.trim() }) });
      const json = await res.json();
      if (json.success) {
        setReportFor(null);
        setReportText("");
        setFlash({ kind: "ok", text: json.message });
        load();
      } else setReportError(json.message || "Could not send your report.");
    } catch {
      setReportError("Could not reach the server. Please try again.");
    } finally {
      setReporting(false);
    }
  };

  const openCancel = (sess: OneToOneSession) => {
    setReason("");
    setReasonError("");
    setCancelPreview(null);
    setReasonModal({ kind: "cancel", session: sess });
    if (sess.paymentStatus === "paid" && (sess.amountPaise || 0) > 0) {
      fetch(`${API_BASE_URL}/one-to-one/${sess.id}/cancel-preview`, { headers: authHeaders })
        .then((r) => r.json())
        .then((j) => j.success && setCancelPreview(j.data))
        .catch(() => {});
    }
  };

  const submitReason = async () => {
    if (!reasonModal) return;
    if (reasonModal.kind === "decline" && !reason.trim()) return setReasonError("Please write a short reason.");
    const result =
      reasonModal.kind === "decline"
        ? await post(reasonModal.session.id, "respond", { accept: false, reason: reason.trim() })
        : await post(reasonModal.session.id, "cancel", { reason: reason.trim() });
    if (result === true) {
      setReasonModal(null);
      setReason("");
    } else if (typeof result === "string") setReasonError(result);
  };

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 font-sans lg:pl-64"
      style={{
        backgroundColor: "#faf8f5",
        backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)",
        backgroundSize: "24px 24px",
        backgroundAttachment: "fixed",
      }}
    >
      <StudentNav user={user} level={user?.membershipLevel || "Fast Track (L0)"} points={user?.points || 0} logout={logout} />

      <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        {/* Header */}
        <section className="flex flex-col gap-4 rounded-3xl border border-[#ecdccb] bg-white/95 p-5 shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <h1 className="text-xl font-black tracking-tight text-stone-900 sm:text-2xl">1:1 Sessions</h1>
            <p className="mt-1 text-sm text-stone-500">
              Book a private class with your mentor. Pick a free time, accept the terms and your Join button appears. Need a time that is not listed? Ask for another time.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <button type="button" onClick={() => setBookOpen(true)} className={`${primaryBtn} w-full sm:w-auto`}>
              <CalendarPlus size={16} /> Book a 1:1 session
            </button>
            <button type="button" onClick={openRequest} className={`${ghostBtn} w-full sm:w-auto`}>
              Ask for another time
            </button>
          </div>
        </section>

        {flash && (
          <Notice kind={flash.kind} onClose={() => setFlash(null)}>
            {flash.text}
          </Notice>
        )}

        {needsAnswer > 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900">
            <CalendarClock size={18} className="mt-0.5 shrink-0" />
            <p>
              <strong>{needsAnswer === 1 ? "The admin suggested a new time" : `The admin suggested new times for ${needsAnswer} requests`}.</strong>{" "}
              Please accept or decline below.
            </p>
          </div>
        )}

        {/* Tabs */}
        <div className="inline-flex gap-1 rounded-2xl border border-[#ecdccb] bg-white/95 p-1.5">
          {(
            [
              ["active", `Active (${active.length})`],
              ["history", `History (${history.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer sm:text-sm ${
                tab === key ? "bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white shadow-md" : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* List */}
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-3xl border border-stone-200 bg-white p-10 text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin" /> Loading your sessions…
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={tab === "active" ? CalendarPlus : Clock}
            title={tab === "active" ? "No active 1:1 sessions" : "Nothing in your history yet"}
            text={
              tab === "active"
                ? "Press “Book a 1:1 session”, pick a time and accept the terms. Need another time? Use “Ask for another time”."
                : "Finished, declined and cancelled sessions will appear here."
            }
          />
        ) : (
          <div className="space-y-4">
            {shown.map((s) => {
              const busy = busyId === s.id;
              const shownTime = s.status === "rescheduled" ? s.proposedAt : s.scheduledAt || s.requestedAt;
              return (
                <article key={s.id} className="rounded-3xl border border-stone-200/90 bg-white p-4 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="min-w-0 break-words text-base font-black text-stone-900 sm:text-lg">{s.topic}</h2>
                    <StatusBadge status={s.status} />
                  </div>
                  {s.details && <p className="mt-1.5 break-words text-sm text-stone-500">{s.details}</p>}

                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-xs font-semibold text-stone-700">
                    <div className="flex items-center gap-1.5">
                      <CalendarClock size={14} className="text-[#c4431d]" />
                      <dt className="sr-only">
                        {s.status === "requested" ? "Requested time" : s.status === "rescheduled" ? "Suggested time" : "Time"}
                      </dt>
                      <dd>
                        {s.status === "requested" && <span className="font-medium text-stone-500">You asked for </span>}
                        {s.status === "rescheduled" && <span className="font-medium text-stone-500">Suggested </span>}
                        {fmtIst(shownTime)}
                      </dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock size={14} className="text-[#c4431d]" />
                      <dd>{s.durationMinutes} minutes</dd>
                    </div>
                    {s.source === "slot" && (
                      <div className="flex items-center gap-1.5">
                        <dd className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                          {s.isFree ? "Free session" : s.paymentStatus === "paid" || s.paymentStatus === "refunded" || s.paymentStatus === "partially_refunded" ? `Paid ${fmtMoney(s.amountPaise || 0)}` : `${fmtMoney(s.amountPaise || 0)} to pay`}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {/* Admin's note / reason */}
                  {s.adminNote && ["rejected", "cancelled", "rescheduled", "accepted"].includes(s.status) && (
                    <div className="mt-3 flex gap-2 rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm text-stone-700">
                      <MessageSquareText size={15} className="mt-0.5 shrink-0 text-stone-400" />
                      <p className="min-w-0 break-words">
                        <span className="font-bold">{s.status === "rejected" || s.status === "cancelled" ? "Reason from admin: " : "Note from admin: "}</span>
                        {s.adminNote}
                      </p>
                    </div>
                  )}
                  {s.studentNote && ["declined", "cancelled"].includes(s.status) && (
                    <div className="mt-3 flex gap-2 rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm text-stone-700">
                      <MessageSquareText size={15} className="mt-0.5 shrink-0 text-stone-400" />
                      <p className="min-w-0 break-words">
                        <span className="font-bold">Your reason: </span>
                        {s.studentNote}
                      </p>
                    </div>
                  )}

                  {/* Status specific panel */}
                  {s.status === "requested" && (
                    <p className="mt-3 text-sm text-stone-500">We have your request. You will see the admin&apos;s reply here and in your notifications.</p>
                  )}

                  {s.status === "rescheduled" && (
                    <div className="mt-4 rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
                      <p className="text-sm font-bold text-violet-900">Does {fmtIst(s.proposedAt)} work for you?</p>
                      <p className="mt-1 text-xs text-violet-800">
                        {s.proposalExpiresAt ? `Please answer by ${fmtIst(s.proposalExpiresAt, false)}. ` : ""}
                        {s.paymentStatus === "paid" && (s.amountPaise || 0) > 0 ? "If you decline, or do not answer in time, your full payment is refunded." : ""}
                      </p>
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => post(s.id, "respond", { accept: true })}
                          className={`${primaryBtn} sm:flex-none`}
                        >
                          {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Accept new time
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setReason("");
                            setReasonError("");
                            setReasonModal({ kind: "decline", session: s });
                          }}
                          className={ghostBtn}
                        >
                          <X size={15} /> Decline with reason
                        </button>
                      </div>
                    </div>
                  )}

                  {s.status === "awaiting_payment" &&
                    (() => {
                      const left = Math.max(0, Math.floor((new Date(s.payUntil || 0).getTime() - now) / 1000));
                      const mm = String(Math.floor(left / 60)).padStart(2, "0");
                      const ss = String(left % 60).padStart(2, "0");
                      return (
                        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                          <p className="text-sm font-bold text-amber-900">Pay {fmtMoney(s.amountPaise || 0)} to confirm this time</p>
                          <p className="mt-0.5 text-xs text-amber-800">
                            {left > 0 ? (
                              <>
                                Your time is held for <span className="font-mono font-bold tabular-nums">{mm}:{ss}</span>. After that it goes back on sale.
                              </>
                            ) : (
                              "The hold has ended. This booking will be released in a moment."
                            )}
                          </p>
                          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                            {left > 0 ? (
                              <button type="button" disabled={payingId === s.id} onClick={() => payNow(s)} className={primaryBtn}>
                                {payingId === s.id && <Loader2 size={15} className="animate-spin" />} Pay {fmtMoney(s.amountPaise || 0)} now
                              </button>
                            ) : (
                              <button type="button" onClick={() => load()} className={ghostBtn}>
                                Refresh
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                  {s.status === "expired" && (
                    <p className="mt-3 rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm text-stone-700">
                      {(s.refundDuePaise || 0) + (s.refundRequestedPaise || 0) > 0
                        ? `We received your payment, but the time you chose was taken by someone else. A full refund of ${fmtMoney((s.refundDuePaise || 0) + (s.refundRequestedPaise || 0))} is on its way to your original payment method.`
                        : "You did not complete the payment in time, so this time was released. You can book it again if it is still free."}
                    </p>
                  )}

                  {s.refundStatus === "pending" && (s.refundRequestedPaise || 0) > 0 && (
                    <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
                      <strong>Refund of {fmtMoney(s.refundRequestedPaise || 0)}</strong> has been sent to your original payment method. It can take about 5 to 7 working days to show.
                    </p>
                  )}
                  {(s.refundDuePaise || 0) > 0 && (
                    <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
                      <strong>Your refund of {fmtMoney(s.refundDuePaise || 0)} is delayed.</strong> We are working on it and will tell you as soon as it is sent.
                    </p>
                  )}
                  {(s.paymentStatus === "refunded" || s.paymentStatus === "partially_refunded") && (
                    <p className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
                      {s.paymentStatus === "refunded" ? "Your payment was refunded." : "Part of your payment was refunded."} It can take a few working days to show in your account.
                    </p>
                  )}

                  {s.status === "accepted" && (
                    <p className="mt-3 rounded-xl bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900">
                      <strong>Your time is confirmed.</strong> The Join button will appear here as soon as the class is created.
                    </p>
                  )}

                  {s.status === "scheduled" && (
                    <div className="mt-4 max-w-md space-y-2">
                      {s.zoomJoinUrl ? (
                        <a
                          href={s.zoomJoinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => logJoin(s.id)}
                          className="flex w-full items-center justify-between rounded-2xl bg-[#c4431d] px-5 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#a83210] hover:scale-[1.01]"
                        >
                          <Video size={18} className="shrink-0" />
                          <span className="flex-1 px-2 text-center">Join 1:1 Class</span>
                          <ExternalLink size={16} className="shrink-0 opacity-90" />
                        </a>
                      ) : (
                        <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-3 text-center text-sm font-semibold text-stone-500">
                          Join button appears here soon
                        </div>
                      )}
                      <MeetingPassword passcode={s.zoomPasscode} meetingId={s.zoomMeetingId} />
                      <p className="text-xs text-stone-500">
                        Please join within {s.lateMinutes ?? 15} minutes of the start time. After that the class counts as missed.
                      </p>
                    </div>
                  )}

                  {s.status === "needs_review" && (
                    <div className="mt-4 flex gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-900">
                      <SearchCheck size={18} className="mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold">The admin is looking at this class.</p>
                        <p className="mt-0.5 text-xs text-indigo-800">
                          {s.reviewReason === "student_report"
                            ? "We have your report and will tell you the result here and in your notifications."
                            : s.reviewReason === "admin_absent"
                            ? "You joined, but the class was not started on our side in time. The admin will check it and any refund due to you will be sent to your original payment method."
                            : "We could not tell from our records what happened, so the admin will decide and let you know. If you paid, you will be told about any refund."}
                        </p>
                        {s.studentReport && <p className="mt-2 break-words rounded-lg bg-white/70 px-3 py-2 text-xs text-stone-700">&ldquo;{s.studentReport}&rdquo;</p>}
                      </div>
                    </div>
                  )}

                  {s.status === "student_missed" && (
                    <p className="mt-3 rounded-xl bg-orange-50 px-3.5 py-2.5 text-sm text-orange-900">
                      <strong>You did not join within {s.lateMinutes ?? 15} minutes,</strong> so this class was counted as missed.
                      {(s.amountPaise || 0) > 0 && (s.refundRequestedPaise || 0) === 0 && " As per the booking rules you accepted, no refund is due."}
                    </p>
                  )}
                  {s.status === "admin_missed" && (
                    <p className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-900">
                      <strong>Sorry, we missed this class.</strong> {(s.refundRequestedPaise || 0) > 0 ? "Your refund is on its way." : "You can book another time."}
                    </p>
                  )}

                  {(() => {
                    const paid = ["paid", "partially_refunded", "refunded"].includes(s.paymentStatus || "") && (s.amountPaise || 0) > 0;
                    const docs = s.documents || [];
                    const active = docs.some((d) => d.kind === "invoice" && d.status !== "rejected");
                    const rejected = docs.filter((d) => d.kind === "invoice" && d.status === "rejected").pop();
                    if (docs.length === 0 && !(invoicesOn && paid)) return null;
                    return (
                      <div className="mt-3 rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-3 text-sm">
                        <p className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wide text-stone-500">
                          <ReceiptText size={13} /> Invoice
                        </p>
                        {docs
                          .filter((d) => d.status !== "rejected")
                          .map((d) => (
                            <div key={d.id} className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <p className="min-w-0 text-stone-700">
                                <span className="font-bold">{d.kind === "invoice" ? "Invoice" : "Credit note"}</span>{" "}
                                {d.status === "issued" ? <span className="font-mono text-xs">{d.number}</span> : <span className="text-amber-700">waiting for approval</span>} · {fmtMoney(d.totalPaise)}
                              </p>
                              {d.status === "issued" && (
                                <button type="button" onClick={() => viewDocument(d.id)} className="text-xs font-bold text-[#c4431d] underline cursor-pointer">
                                  View / print
                                </button>
                              )}
                            </div>
                          ))}
                        {rejected && !active && <p className="mt-2 text-xs text-red-700">Your last request was not issued: {rejected.reason}</p>}
                        {invoicesOn && paid && !active && (
                          <button type="button" onClick={() => openInvoice(s)} className={`${ghostBtn} mt-2`}>
                            <ReceiptText size={15} /> {rejected ? "Ask again" : "Get an invoice"}
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  {s.report?.allowed && (
                    <div className="mt-3">
                      <button type="button" onClick={() => { setReportFor(s); setReportText(""); setReportError(""); }} className={ghostBtn}>
                        <Flag size={15} /> Report a problem
                      </button>
                      <p className="mt-1.5 text-xs text-stone-500">Something went wrong with this class? You can tell us within {s.report.hours} hours.</p>
                    </div>
                  )}

                  {s.source === "slot" && ["scheduled", "accepted"].includes(s.status) && s.reschedule && (
                    <div className="mt-3">
                      {s.reschedule.allowed ? (
                        <button type="button" onClick={() => setMoveSession(s)} className={ghostBtn}>
                          <CalendarClock size={15} /> Change the time
                        </button>
                      ) : (
                        s.reschedule.reason && <p className="text-xs text-stone-500">{s.reschedule.reason}</p>
                      )}
                    </div>
                  )}

                  {/* Footer actions */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setOpenTimeline(openTimeline === s.id ? null : s.id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-stone-500 hover:text-stone-800 cursor-pointer"
                    >
                      <ChevronDown size={14} className={`transition-transform ${openTimeline === s.id ? "rotate-180" : ""}`} />
                      {openTimeline === s.id ? "Hide" : "View"} timeline
                    </button>
                    {["awaiting_payment", "requested", "rescheduled", "accepted", "scheduled"].includes(s.status) && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openCancel(s)}
                        className="text-xs font-bold text-red-600 hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {s.status === "scheduled" ? "Cancel this class" : s.status === "awaiting_payment" ? "Cancel booking" : "Cancel request"}
                      </button>
                    )}
                  </div>
                  {openTimeline === s.id && (
                    <div className="mt-3 rounded-2xl bg-stone-50 p-4">
                      <Timeline history={s.history} studentName="You" />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Slot booking */}
      {bookOpen && (
        <BookSlotModal
          token={token}
          student={{ name: user?.name, email: user?.email, phone: user?.phone }}
          onClose={() => setBookOpen(false)}
          onBooked={(message) => {
            setBookOpen(false);
            setTab("active");
            setFlash({ kind: "ok", text: message });
            load();
          }}
          onHeld={(message) => {
            setBookOpen(false);
            setTab("active");
            setFlash({ kind: "ok", text: message });
            load();
          }}
        />
      )}

      {/* Move my booking */}
      {moveSession && (
        <MoveBookingModal
          token={token}
          session={moveSession}
          onClose={() => setMoveSession(null)}
          onMoved={(message) => {
            setMoveSession(null);
            setFlash({ kind: "ok", text: message });
            load();
          }}
        />
      )}

      {/* Request modal */}
      {requestOpen && (
        <Modal
          title="Request a 1:1 class"
          subtitle="Tell us what you need help with and when you are free."
          onClose={() => !sending && setRequestOpen(false)}
          footer={
            <>
              <button type="button" onClick={() => setRequestOpen(false)} disabled={sending} className={ghostBtn}>
                Close
              </button>
              <button type="submit" form="request-form" disabled={sending} className={primaryBtn}>
                {sending && <Loader2 size={15} className="animate-spin" />} Send request
              </button>
            </>
          }
        >
          <form id="request-form" onSubmit={submitRequest} className="space-y-4">
            <div>
              <label htmlFor="o2o-topic" className={labelCls}>
                What do you want to discuss? *
              </label>
              <input
                id="o2o-topic"
                className={fieldCls}
                value={form.topic}
                maxLength={200}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                placeholder="e.g. Pricing my resin art, launching my studio"
              />
            </div>
            <div>
              <label htmlFor="o2o-details" className={labelCls}>
                More details <span className="font-normal normal-case text-stone-400">(optional)</span>
              </label>
              <textarea
                id="o2o-details"
                className={`${fieldCls} min-h-[90px] resize-y`}
                value={form.details}
                maxLength={2000}
                onChange={(e) => setForm({ ...form, details: e.target.value })}
                placeholder="Share anything that helps your mentor prepare."
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="o2o-when" className={labelCls}>
                  Preferred date &amp; time (IST) *
                </label>
                <input
                  id="o2o-when"
                  type="datetime-local"
                  className={fieldCls}
                  value={form.requestedAt}
                  min={istInputValue(0.5)}
                  onChange={(e) => setForm({ ...form, requestedAt: e.target.value })}
                />
                <p className="mt-1 text-[11px] text-stone-400">Indian time. At least 30 minutes from now.</p>
              </div>
              <div>
                <label htmlFor="o2o-mins" className={labelCls}>
                  Length
                </label>
                <select
                  id="o2o-mins"
                  className={fieldCls}
                  value={form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                >
                  {DURATIONS.map((d) => (
                    <option key={d} value={d}>
                      {d} minutes
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {formError && <Notice kind="error">{formError}</Notice>}
          </form>
        </Modal>
      )}

      {/* Invoice request */}
      {invoiceFor && (
        <Modal
          title="Get an invoice"
          subtitle={`${invoiceFor.topic} · ${fmtMoney(invoiceFor.amountPaise || 0)}`}
          onClose={() => !invSending && setInvoiceFor(null)}
          footer={
            <>
              <button type="button" onClick={() => setInvoiceFor(null)} disabled={invSending} className={ghostBtn}>
                Back
              </button>
              <button type="button" disabled={invSending} onClick={submitInvoice} className={primaryBtn}>
                {invSending && <Loader2 size={15} className="animate-spin" />} Request invoice
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600">The admin checks and approves each invoice. You will get a notice and an email when it is ready, and you can print it from this page.</p>
            <div>
              <label htmlFor="inv-bname" className={labelCls}>Name on the invoice *</label>
              <input id="inv-bname" className={fieldCls} value={inv.billingName} maxLength={150} onChange={(e) => setInv({ ...inv, billingName: e.target.value })} />
            </div>
            <div>
              <label htmlFor="inv-bgst" className={labelCls}>GST number <span className="font-normal normal-case text-stone-400">(only if you want to claim GST)</span></label>
              <input id="inv-bgst" className={`${fieldCls} uppercase`} value={inv.gstin} maxLength={15} onChange={(e) => setInv({ ...inv, gstin: e.target.value.toUpperCase() })} placeholder="27ABCDE1234F1Z5" />
            </div>
            <div>
              <label htmlFor="inv-baddr" className={labelCls}>Address <span className="font-normal normal-case text-stone-400">(needed with a GST number)</span></label>
              <textarea id="inv-baddr" className={`${fieldCls} min-h-[80px] resize-y`} value={inv.address} maxLength={400} onChange={(e) => setInv({ ...inv, address: e.target.value })} />
            </div>
            {invError && <Notice kind="error">{invError}</Notice>}
          </div>
        </Modal>
      )}

      {/* Report a problem */}
      {reportFor && (
        <Modal
          title="Report a problem"
          subtitle={`${reportFor.topic} · ${fmtIst(reportFor.scheduledAt)}`}
          onClose={() => setReportFor(null)}
          footer={
            <>
              <button type="button" onClick={() => setReportFor(null)} className={ghostBtn}>
                Back
              </button>
              <button type="button" disabled={reporting} onClick={submitReport} className={primaryBtn}>
                {reporting && <Loader2 size={15} className="animate-spin" />} Send report
              </button>
            </>
          }
        >
          <p className="mb-3 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600">
            Tell us what happened, for example the teacher did not come or the class ended early. The admin will check and reply.
          </p>
          <label htmlFor="o2o-report" className={labelCls}>What went wrong? *</label>
          <textarea
            id="o2o-report"
            className={`${fieldCls} min-h-[120px] resize-y`}
            value={reportText}
            maxLength={1000}
            onChange={(e) => setReportText(e.target.value)}
            placeholder="Please describe it in a few lines."
            autoFocus
          />
          {reportError && (
            <div className="mt-3">
              <Notice kind="error">{reportError}</Notice>
            </div>
          )}
        </Modal>
      )}

      {/* Decline / cancel reason modal */}
      {reasonModal && (
        <Modal
          title={reasonModal.kind === "decline" ? "Decline the new time" : "Cancel this session"}
          subtitle={reasonModal.session.topic}
          onClose={() => setReasonModal(null)}
          footer={
            <>
              <button type="button" onClick={() => setReasonModal(null)} className={ghostBtn}>
                Back
              </button>
              <button
                type="button"
                disabled={busyId === reasonModal.session.id}
                onClick={submitReason}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-black text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {busyId === reasonModal.session.id && <Loader2 size={15} className="animate-spin" />}
                {reasonModal.kind === "decline" ? "Decline" : "Cancel session"}
              </button>
            </>
          }
        >
          {reasonModal.kind === "cancel" && reasonModal.session.status === "awaiting_payment" && (
            <p className="mb-4 rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm text-stone-700">You have not paid yet, so nothing will be charged. The time will be released.</p>
          )}
          {reasonModal.kind === "cancel" && reasonModal.session.paymentStatus === "paid" && (reasonModal.session.amountPaise || 0) > 0 && (
            <div className={`mb-4 rounded-xl px-3.5 py-3 text-sm ${cancelPreview && cancelPreview.refundPaise > 0 ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
              {!cancelPreview ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" /> Checking your refund…
                </span>
              ) : cancelPreview.refundPaise > 0 ? (
                <>
                  You paid {fmtMoney(cancelPreview.paidPaise)}. If you cancel now you get <strong>{fmtMoney(cancelPreview.refundPaise)} back ({cancelPreview.percent}%)</strong>, under the rules you accepted.
                </>
              ) : (
                <>You paid {fmtMoney(cancelPreview.paidPaise)}. Cancelling now is too late for a refund under the rules you accepted ({cancelPreview.hoursBefore} hours before the class).</>
              )}
            </div>
          )}
          <label htmlFor="o2o-reason" className={labelCls}>
            {reasonModal.kind === "decline" ? "Reason *" : "Reason (optional)"}
          </label>
          <textarea
            id="o2o-reason"
            className={`${fieldCls} min-h-[100px] resize-y`}
            value={reason}
            maxLength={1000}
            onChange={(e) => setReason(e.target.value)}
            placeholder={reasonModal.kind === "decline" ? "e.g. I am travelling that day. Could we do next week?" : "Let the admin know why."}
            autoFocus
          />
          {reasonError && (
            <div className="mt-3">
              <Notice kind="error">{reasonError}</Notice>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
