"use client";

import React, { useEffect } from "react";
import {
  X,
  Clock,
  CheckCircle2,
  XCircle,
  CalendarClock,
  Video,
  Hourglass,
  Ban,
  Flag,
  Undo2,
  UserX,
  SearchCheck,
} from "lucide-react";

/* ------------------------------------------------------------------ types */

export type OneToOneStatus =
  | "requested"
  | "rescheduled"
  | "accepted"
  | "awaiting_payment"
  | "scheduled"
  | "completed"
  | "student_missed"
  | "admin_missed"
  | "needs_review"
  | "rejected"
  | "declined"
  | "cancelled"
  | "expired";

export interface OneToOneHistoryEntry {
  at: string;
  by: "student" | "admin" | "system";
  action: string;
  note?: string;
  time?: string | null;
}

/** An invoice or credit note (what the student and the admin see) */
export interface InvoiceDoc {
  id: string;
  sessionId: string;
  kind: "invoice" | "credit_note";
  status: "requested" | "issued" | "rejected";
  number: string | null;
  invoiceId?: string | null;
  totalPaise: number;
  taxablePaise: number;
  gstPaise: number;
  gstRate: number;
  billingName: string;
  billingGstin?: string | null;
  billingAddress?: string | null;
  description: string;
  reason?: string | null;
  requestedAt: string;
  issuedAt?: string | null;
  topic?: string; // admin list only
  scheduledAt?: string | null; // admin list only
  student?: { id: string; name: string; email: string } | null; // admin list only
}

export interface OneToOneSession {
  id: string;
  studentId: string;
  topic: string;
  details?: string | null;
  durationMinutes: number;
  requestedAt: string;
  proposedAt?: string | null;
  scheduledAt?: string | null;
  status: OneToOneStatus;
  adminNote?: string | null;
  studentNote?: string | null;
  history: OneToOneHistoryEntry[];
  createdAt: string;
  zoomJoinUrl?: string | null;
  zoomMeetingId?: string | null;
  zoomPasscode?: string | null;
  zoomStartUrl?: string | null; // admin only
  source?: "request" | "slot";
  slotId?: string | null;
  isFree?: boolean;
  listPricePaise?: number | null;
  discountPercent?: number;
  amountPaise?: number;
  paymentStatus?: string;
  termsVersion?: number | null;
  rescheduleCount?: number;
  payUntil?: string | null;
  paidAt?: string | null;
  refundDuePaise?: number;
  paymentId?: string | null; // admin only
  refundRequestedPaise?: number;
  refundStatus?: "none" | "pending" | "processed" | "failed";
  proposalExpiresAt?: string | null;
  // missed-class evidence
  studentJoinedAt?: string | null;
  hostStartedAt?: string | null; // admin only
  evaluatedAt?: string | null; // admin only
  lateMinutes?: number; // admin only
  resolution?: "attended" | "student_missed" | "admin_missed" | "manual" | null;
  reviewReason?: "nobody_came" | "admin_absent" | "student_report" | null;
  studentReport?: string | null;
  reportedAt?: string | null;
  report?: { allowed: boolean; reason: string; hours: number }; // student only
  documents?: InvoiceDoc[]; // student only: invoices and credit notes for this class
  reschedule?: { allowed: boolean; remaining: number; cutoffHours: number; reason: string }; // student only
  refunds?: { id: string; amountPaise: number; status: string; reason: string; initiatedBy: string; failureReason?: string | null; razorpayRefundId?: string | null; createdAt: string }[]; // admin only
  student?: { id: string; name: string; email: string; phone?: string; avatarUrl?: string; membershipLevel?: string } | null;
}

/* ------------------------------------------------------------------ formatting (always Indian time) */

export const fmtIst = (value?: string | Date | null, withWeekday = true): string => {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return (
    d.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: withWeekday ? "short" : undefined,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }) + " IST"
  );
};

/** "YYYY-MM-DDTHH:mm" for <input type="datetime-local"> in IST, `hoursFromNow` ahead (the server reads it as IST) */
export const istInputValue = (hoursFromNow = 0): string => {
  const d = new Date(Date.now() + hoursFromNow * 3600e3 + 5.5 * 3600e3);
  return d.toISOString().slice(0, 16);
};

export const timeAgo = (value: string): string => {
  const mins = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.round(hrs / 24)} d ago`;
};

/* ------------------------------------------------------------------ status look */

export const STATUS_META: Record<
  OneToOneStatus,
  { label: string; chip: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  requested: { label: "Waiting for reply", chip: "bg-amber-50 text-amber-800 border-amber-200", icon: Hourglass },
  rescheduled: { label: "New time suggested", chip: "bg-violet-50 text-violet-800 border-violet-200", icon: CalendarClock },
  accepted: { label: "Accepted", chip: "bg-sky-50 text-sky-800 border-sky-200", icon: CheckCircle2 },
  awaiting_payment: { label: "Awaiting payment", chip: "bg-amber-50 text-amber-800 border-amber-200", icon: Hourglass },
  scheduled: { label: "Class ready", chip: "bg-emerald-50 text-emerald-800 border-emerald-200", icon: Video },
  completed: { label: "Completed", chip: "bg-stone-100 text-stone-700 border-stone-200", icon: Flag },
  student_missed: { label: "Class missed", chip: "bg-orange-50 text-orange-800 border-orange-200", icon: UserX },
  admin_missed: { label: "Missed by us", chip: "bg-rose-50 text-rose-700 border-rose-200", icon: UserX },
  needs_review: { label: "Under review", chip: "bg-indigo-50 text-indigo-800 border-indigo-200", icon: SearchCheck },
  rejected: { label: "Not accepted", chip: "bg-red-50 text-red-700 border-red-200", icon: XCircle },
  declined: { label: "Time declined", chip: "bg-red-50 text-red-700 border-red-200", icon: Undo2 },
  cancelled: { label: "Cancelled", chip: "bg-stone-100 text-stone-600 border-stone-200", icon: Ban },
  expired: { label: "Expired", chip: "bg-stone-100 text-stone-600 border-stone-200", icon: Clock },
};

// The admin reads the same statuses from the other side ("New request", "Waiting for student")
const ADMIN_LABEL: Partial<Record<OneToOneStatus, string>> = {
  requested: "New request",
  rescheduled: "Waiting for student",
  accepted: "Ready to create",
  student_missed: "Student missed",
  admin_missed: "Admin missed",
  needs_review: "Needs your decision",
};

export function StatusBadge({ status, admin = false }: { status: OneToOneStatus; admin?: boolean }) {
  const m = STATUS_META[status] || STATUS_META.requested;
  const Icon = m.icon;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${m.chip}`}>
      <Icon size={12} className="shrink-0" />
      {(admin && ADMIN_LABEL[status]) || m.label}
    </span>
  );
}

/* ------------------------------------------------------------------ timeline */

const ACTION_TEXT: Record<string, { admin: string; student: string }> = {
  requested: { admin: "", student: "Requested the class" },
  booked: { admin: "", student: "Booked a slot" },
  paid: { admin: "Payment received", student: "Payment received" },
  rescheduled_by_student: { admin: "Moved the booking to a new time", student: "Moved the booking to a new time" },
  refund_started: { admin: "Refund sent to Razorpay", student: "Refund started" },
  proposal_expired: { admin: "New time was not answered in time", student: "New time was not answered in time" },
  expired: { admin: "Hold expired", student: "Hold expired" },
  paid_slot_lost: { admin: "Paid after the time was taken", student: "Paid after the time was taken" },
  refund_sent: { admin: "Refund sent", student: "Refund sent" },
  accepted: { admin: "Accepted the requested time", student: "" },
  rejected: { admin: "Did not accept", student: "" },
  rescheduled: { admin: "Suggested a new time", student: "" },
  accepted_new_time: { admin: "", student: "Accepted the new time" },
  declined_new_time: { admin: "", student: "Declined the new time" },
  class_created: { admin: "Created the class", student: "" },
  completed: { admin: "Marked as completed", student: "Class completed" },
  student_missed: { admin: "Student did not join in time", student: "Class missed (did not join in time)" },
  admin_missed: { admin: "Admin did not start the class", student: "Class missed by us" },
  needs_review: { admin: "Sent to review", student: "Sent to review" },
  reported: { admin: "Reported a problem", student: "Reported a problem" },
  cancelled: { admin: "Cancelled the class", student: "Cancelled" },
};

export function Timeline({ history, studentName }: { history: OneToOneHistoryEntry[]; studentName?: string }) {
  if (!history || history.length === 0) return null;
  return (
    <ol className="relative ml-2 space-y-3 border-l border-stone-200 pl-4">
      {history.map((h, i) => {
        const text = ACTION_TEXT[h.action]?.[h.by === "student" ? "student" : "admin"] || h.action.replace(/_/g, " ");
        return (
          <li key={i} className="relative text-xs">
            <span
              className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white ${
                h.by === "admin" ? "bg-[#c4431d]" : h.by === "system" ? "bg-emerald-500" : "bg-sky-500"
              }`}
            />
            <p className="font-semibold text-stone-800">
              {h.by === "admin" ? "Admin" : h.by === "system" ? "System" : studentName || "Student"}: <span className="font-medium">{text}</span>
              {h.time ? <span className="text-stone-500"> · {fmtIst(h.time)}</span> : null}
            </p>
            {h.note && <p className="mt-0.5 text-stone-600">&ldquo;{h.note}&rdquo;</p>}
            <p className="text-[11px] text-stone-400">{timeAgo(h.at)}</p>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ modal (bottom sheet on phones) */

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[95] flex items-end justify-center bg-stone-900/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-w-lg sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-stone-100 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h3 className="text-base font-black text-stone-900 sm:text-lg">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full p-1.5 text-stone-500 hover:bg-stone-100 cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 sm:px-6">{children}</div>
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-stone-100 bg-stone-50/60 px-5 py-3.5 sm:flex-row sm:justify-end sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ small shared UI bits */

export const fieldCls =
  "w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#c4431d] focus:outline-none focus:ring-2 focus:ring-[#c4431d]/25";
export const labelCls = "mb-1 block text-xs font-bold uppercase tracking-wider text-stone-700";
export const primaryBtn =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] px-4 py-2.5 text-sm font-black text-white shadow-md shadow-[#c4431d]/20 hover:opacity-95 disabled:opacity-50 cursor-pointer";
export const ghostBtn =
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-stone-800 hover:bg-stone-50 disabled:opacity-50 cursor-pointer";

export function Notice({ kind, children, onClose }: { kind: "ok" | "error"; children: React.ReactNode; onClose?: () => void }) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
        kind === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-800"
      }`}
    >
      {kind === "ok" ? <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> : <XCircle size={16} className="mt-0.5 shrink-0" />}
      <div className="min-w-0 flex-1 font-semibold break-words">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} className="shrink-0 opacity-60 hover:opacity-100 cursor-pointer" aria-label="Dismiss">
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon = Clock, title, text }: { icon?: React.ComponentType<{ size?: number; className?: string }>; title: string; text: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-stone-300 bg-white/70 px-6 py-12 text-center">
      <Icon size={28} className="mx-auto mb-3 text-stone-400" />
      <p className="text-sm font-bold text-stone-800">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-xs text-stone-500">{text}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ slot booking: shared types and helpers */

/** Money is kept in paise. Shows ₹1,620 (no decimals unless there are some). */
export const fmtMoney = (paise: number): string => {
  const rupees = paise / 100;
  return "₹" + rupees.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2, maximumFractionDigits: 2 });
};

export const fmtDayIst = (value: string | Date): string =>
  new Date(value).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });

export const fmtTimeIst = (value: string | Date): string =>
  new Date(value).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();

/** "YYYY-MM-DD" of a moment in Indian time (used to group slots by day) */
export const istDateKey = (value: string | Date): string => new Date(new Date(value).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);

export interface SlotInfo {
  id: string;
  startsAt: string;
  endsAt: string;
  minutes: number;
  isFree: boolean;
  listPaise: number;
  discountPercent: number;
  finalPaise: number;
}

export interface RefundRule {
  hoursBefore: number;
  percent: number;
}

export interface BookingInfo {
  enabled: boolean;
  prices: { minutes: number; price: number }[];
  priceIncludesGst: boolean;
  level: string;
  discountPercent: number;
  holdMinutes: number;
  minNoticeHours: number;
  upcomingCount: number;
  maxUpcoming: number;
  paymentsReady: boolean;
  terms: { version: number; body: string };
  policy: {
    refundRules: RefundRule[];
    studentMissedPercent: number;
    adminMissedPercent: number;
    lateMinutes: number;
    studentReschedule: { maxTimes: number; cutoffHours: number };
    reportWindowHours: number;
  };
}

export interface OneToOneSettings {
  enabled: boolean;
  prices: { minutes: number; price: number }[];
  priceIncludesGst: boolean;
  levelDiscounts: Record<string, number>;
  slots: { gapMinutes: number; holdMinutes: number; minNoticeHours: number; bookingWindowDays: number; maxUpcomingPerStudent: number };
  refundRules: RefundRule[];
  studentMissedPercent: number;
  adminMissedPercent: number;
  adminMissedNeedsApproval: boolean;
  lateMinutes: number;
  studentReschedule: { maxTimes: number; cutoffHours: number };
  reportWindowHours: number;
  terms: { version: number; body: string; updatedAt: string | null };
  invoices: { enabled: boolean; businessName: string; gstNumber: string; address: string; prefix: string; gstRate: number };
  reminders: { enabled: boolean; firstHours: number; lastHours: number; sendEmail: boolean };
}

/** The refund rules in plain sentences, built from the admin's table (so the words always match the real rules) */
export function describePolicy(p: BookingInfo["policy"]): string[] {
  const rules = [...p.refundRules].sort((a, b) => b.hoursBefore - a.hoursBefore);
  const lines: string[] = [];
  rules.forEach((r) => lines.push(`Cancel at least ${r.hoursBefore} hour${r.hoursBefore === 1 ? "" : "s"} before: ${r.percent}% refund.`));
  if (rules.length) lines.push(`Cancel later than that: no refund.`);
  else lines.push("Cancelling after you have paid is not refunded.");
  lines.push(
    p.studentReschedule.maxTimes > 0
      ? `You can move your booking ${p.studentReschedule.maxTimes === 1 ? "once" : p.studentReschedule.maxTimes + " times"}, up to ${p.studentReschedule.cutoffHours} hours before.`
      : "Bookings cannot be moved by the student. Cancel under the refund rules instead."
  );
  lines.push(`If you have not joined ${p.lateMinutes} minutes after the start, the session counts as missed${p.studentMissedPercent ? ` (${p.studentMissedPercent}% refund)` : " and is not refunded"}.`);
  lines.push(`If the mentor does not start the session, you get ${p.adminMissedPercent}% back after review.`);
  return lines;
}

/** Opens an issued invoice / credit note (a private page that needs the login) in a new tab, ready to print or save as PDF. */
export async function openDocument(apiBase: string, token: string | null, id: string): Promise<string | null> {
  const win = window.open("", "_blank");
  try {
    const res = await fetch(`${apiBase}/one-to-one/invoices/${id}/document`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      win?.close();
      const j = await res.json().catch(() => ({}));
      return j.message || "Could not open the document.";
    }
    const blob = new Blob([await res.text()], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    if (win) win.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
    return null;
  } catch {
    win?.close();
    return "Could not reach the server. Please try again.";
  }
}
