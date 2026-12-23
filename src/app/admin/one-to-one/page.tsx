"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import { OneToOneAdminTabs } from "@/components/oneToOne/AdminTabs";
import { API_BASE_URL } from "@/config/api";
import { formatMeetingId } from "@/components/zoom/MeetingPassword";
import {
  OneToOneSession,
  StatusBadge,
  Timeline,
  Modal,
  Notice,
  EmptyState,
  fmtIst,
  fmtMoney,
  istInputValue,
  fieldCls,
  labelCls,
  primaryBtn,
  ghostBtn,
} from "@/components/oneToOne/shared";
import {
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Loader2,
  MessageSquareText,
  Search,
  Video,
  X,
  Mail,
  Phone,
  Inbox,
  Hourglass,
  CheckCircle2,
  Flag,
  SearchCheck,
  UserCheck,
  UserX,
} from "lucide-react";

type TabKey = "requests" | "review" | "accepted" | "waiting" | "upcoming" | "history";
const TABS: { key: TabKey; label: string; statuses: string[] }[] = [
  { key: "requests", label: "New requests", statuses: ["requested"] },
  { key: "review", label: "Needs review", statuses: ["needs_review"] },
  { key: "accepted", label: "Create class", statuses: ["accepted"] },
  { key: "waiting", label: "Waiting for student", statuses: ["rescheduled", "awaiting_payment"] },
  { key: "upcoming", label: "Upcoming classes", statuses: ["scheduled"] },
  { key: "history", label: "History", statuses: ["completed", "student_missed", "admin_missed", "rejected", "declined", "cancelled", "expired"] },
];

type Flash = { kind: "ok" | "error"; text: string } | null;
type Dialog =
  | { kind: "reject"; session: OneToOneSession }
  | { kind: "reschedule"; session: OneToOneSession }
  | { kind: "create"; session: OneToOneSession }
  | { kind: "resolve"; session: OneToOneSession }
  | null;

const initials = (name?: string) =>
  (name || "S")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

export default function AdminOneToOnePage() {
  const { user, token, logout } = useAuth();
  const [sessions, setSessions] = useState<OneToOneSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>("requests");
  const [search, setSearch] = useState("");
  const [flash, setFlash] = useState<Flash>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [openTimeline, setOpenTimeline] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);

  // dialog fields
  const [reason, setReason] = useState("");
  const [newTime, setNewTime] = useState("");
  const [note, setNote] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [manualUrl, setManualUrl] = useState("");
  const [manualPass, setManualPass] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [outcome, setOutcome] = useState<"completed" | "student_missed" | "admin_missed">("completed");
  const [percent, setPercent] = useState("");

  const headers = useMemo(() => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}` }), [token]);

  const fetchSessions = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/one-to-one/admin/all`, { headers: headers });
    return res.json();
  }, [headers]);

  // After an action: reload the list
  const load = useCallback(async () => {
    try {
      const json = await fetchSessions();
      if (json.success) setSessions(json.data);
      else setFlash({ kind: "error", text: json.message || "Could not load the sessions." });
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
          if (!off && json.success) setSessions(json.data);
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

  const counts = useMemo(() => {
    const c: Record<TabKey, number> = { requests: 0, review: 0, accepted: 0, waiting: 0, upcoming: 0, history: 0 };
    sessions.forEach((s) => {
      const t = TABS.find((x) => x.statuses.includes(s.status));
      if (t) c[t.key]++;
    });
    return c;
  }, [sessions]);

  const visible = useMemo(() => {
    const t = TABS.find((x) => x.key === tab)!;
    const q = search.trim().toLowerCase();
    return sessions
      .filter((s) => t.statuses.includes(s.status))
      .filter(
        (s) =>
          !q ||
          s.topic.toLowerCase().includes(q) ||
          (s.student?.name || "").toLowerCase().includes(q) ||
          (s.student?.email || "").toLowerCase().includes(q)
      )
      .sort((a, b) => {
        const at = new Date(a.scheduledAt || a.proposedAt || a.requestedAt).getTime();
        const bt = new Date(b.scheduledAt || b.proposedAt || b.requestedAt).getTime();
        return tab === "history" ? bt - at : at - bt;
      });
  }, [sessions, tab, search]);

  const act = async (id: string, action: string, body: object = {}): Promise<string | true> => {
    setBusyId(id);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/${id}/${action}`, { method: "POST", headers, body: JSON.stringify(body) });
      const json = await res.json();
      if (json.success) {
        setFlash({ kind: "ok", text: json.message });
        await load();
        return true;
      }
      return json.message || "Something went wrong.";
    } catch {
      return "Could not reach the server. Please try again.";
    } finally {
      setBusyId(null);
    }
  };

  const quick = async (id: string, action: string) => {
    setFlash(null);
    const r = await act(id, action);
    if (r !== true) setFlash({ kind: "error", text: r });
  };

  // The Start-as-host click is kept as evidence that the admin came (the link still opens Zoom either way)
  const logHostStart = (id: string) => {
    fetch(`${API_BASE_URL}/one-to-one/${id}/host-start`, { method: "POST", headers, keepalive: true }).catch(() => {});
  };

  const openDialog = (d: Dialog, preset?: "completed" | "student_missed" | "admin_missed") => {
    setOutcome(preset || "completed");
    setPercent("");
    setReason("");
    setNote("");
    setManualOpen(false);
    setManualUrl("");
    setManualPass("");
    setDialogError("");
    setNewTime(d && d.kind === "reschedule" ? istInputValue(48) : "");
    setDialog(d);
  };

  const submitDialog = async () => {
    if (!dialog) return;
    setDialogError("");
    let r: string | true;
    if (dialog.kind === "reject") {
      if (!reason.trim()) return setDialogError("Please write a reason. The student will see it.");
      r = await act(dialog.session.id, "reject", { reason: reason.trim() });
    } else if (dialog.kind === "resolve") {
      const p = percent.trim();
      if (p !== "" && (!/^\d{1,3}$/.test(p) || Number(p) > 100)) return setDialogError("The refund percent must be a number from 0 to 100.");
      r = await act(dialog.session.id, "resolve", { outcome, refundPercent: p === "" ? undefined : Number(p), note: note.trim() });
    } else if (dialog.kind === "reschedule") {
      if (!newTime) return setDialogError("Please choose the new date and time.");
      r = await act(dialog.session.id, "reschedule", { proposedAt: newTime, note: note.trim() });
    } else {
      r = await act(dialog.session.id, "create-class", manualOpen && manualUrl.trim() ? { joinUrl: manualUrl.trim(), passcode: manualPass.trim() } : {});
      if (r !== true && /zoom/i.test(r)) setManualOpen(true); // offer the paste-a-link fallback
    }
    if (r === true) setDialog(null);
    else setDialogError(r);
  };

  const dBusy = dialog ? busyId === dialog.session.id : false;

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 lg:pl-64"
      style={{
        backgroundColor: "#faf8f5",
        backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)",
        backgroundSize: "24px 24px",
        backgroundAttachment: "fixed",
      }}
    >
      <AdminNav user={user} logout={logout} />

      <main className="w-full space-y-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <OneToOneAdminTabs />

        {/* Stats */}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: "New requests", value: counts.requests, icon: Inbox, tone: "text-amber-700 bg-amber-50", go: "requests" as TabKey },
            { label: "Needs review", value: counts.review, icon: SearchCheck, tone: "text-indigo-700 bg-indigo-50", go: "review" as TabKey },
            { label: "Ready to create", value: counts.accepted, icon: CheckCircle2, tone: "text-sky-700 bg-sky-50", go: "accepted" as TabKey },
            { label: "Upcoming classes", value: counts.upcoming, icon: Video, tone: "text-emerald-700 bg-emerald-50", go: "upcoming" as TabKey },
            { label: "Completed", value: sessions.filter((s) => s.status === "completed").length, icon: Flag, tone: "text-stone-700 bg-stone-100", go: "history" as TabKey },
          ].map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => setTab(c.go)}
              className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition-all hover:border-stone-300 hover:shadow cursor-pointer"
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${c.tone}`}>
                <c.icon size={18} />
              </span>
              <span className="min-w-0">
                <span className="block text-2xl font-black leading-none text-stone-900">{c.value}</span>
                <span className="mt-1 block truncate text-xs font-semibold text-stone-500">{c.label}</span>
              </span>
            </button>
          ))}
        </section>

        {flash && (
          <Notice kind={flash.kind} onClose={() => setFlash(null)}>
            {flash.text}
          </Notice>
        )}

        {/* Tabs + search */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            <div className="inline-flex gap-1 whitespace-nowrap rounded-2xl border border-[#ecdccb] bg-white/95 p-1.5">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer sm:text-sm ${
                    tab === t.key ? "bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white shadow-md" : "text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  {t.label}
                  <span className={`rounded-full px-1.5 text-[11px] ${tab === t.key ? "bg-white/25" : "bg-stone-200 text-stone-700"}`}>{counts[t.key]}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="relative w-full lg:w-72">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              className={`${fieldCls} pl-9`}
              placeholder="Search student or topic…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search sessions"
            />
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-3xl border border-stone-200 bg-white p-10 text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={tab === "waiting" ? Hourglass : Inbox}
            title={search ? "No matching sessions" : "Nothing here right now"}
            text={
              search
                ? "Try a different name or topic."
                : tab === "requests"
                ? "When a student requests a 1:1 class it will appear here."
                : tab === "review"
                ? "Classes the system could not decide on its own, and problems students reported, appear here."
                : tab === "accepted"
                ? "Accepted sessions wait here until you press “Create class”."
                : tab === "waiting"
                ? "Sessions where you suggested a new time and are waiting for the student."
                : tab === "upcoming"
                ? "Created classes with a Zoom meeting appear here."
                : "Finished and closed sessions appear here."
            }
          />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {visible.map((s) => {
              const busy = busyId === s.id;
              const when = s.status === "rescheduled" ? s.proposedAt : s.scheduledAt || s.requestedAt;
              return (
                <article key={s.id} className="flex flex-col rounded-3xl border border-stone-200/90 bg-white p-4 shadow-sm sm:p-5">
                  {/* student */}
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#942008] via-[#c4431d] to-[#ea580c] text-sm font-black text-white">
                      {initials(s.student?.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-black text-stone-900">{s.student?.name || "Student"}</p>
                      <p className="flex items-center gap-1 truncate text-xs text-stone-500">
                        <Mail size={11} className="shrink-0" /> {s.student?.email}
                      </p>
                      {s.student?.phone && (
                        <p className="flex items-center gap-1 text-xs text-stone-500">
                          <Phone size={11} className="shrink-0" /> {s.student.phone}
                        </p>
                      )}
                    </div>
                    <StatusBadge status={s.status} admin />
                  </div>

                  <h2 className="mt-3 break-words text-base font-black text-stone-900">{s.topic}</h2>
                  {s.details && <p className="mt-1 break-words text-sm text-stone-500">{s.details}</p>}

                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-semibold text-stone-700">
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock size={14} className="text-[#c4431d]" />
                      {s.status === "requested" && <span className="font-medium text-stone-500">Wants </span>}
                      {s.status === "rescheduled" && <span className="font-medium text-stone-500">You suggested </span>}
                      {fmtIst(when)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={14} className="text-[#c4431d]" /> {s.durationMinutes} min
                    </span>
                  </div>

                  {s.status === "rescheduled" && s.requestedAt && (
                    <p className="mt-1 text-xs text-stone-500">Originally asked for {fmtIst(s.requestedAt)}</p>
                  )}
                  {s.adminNote && (
                    <p className="mt-3 flex gap-2 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-700">
                      <MessageSquareText size={14} className="mt-0.5 shrink-0 text-stone-400" />
                      <span className="min-w-0 break-words">
                        <strong>Your note: </strong>
                        {s.adminNote}
                      </span>
                    </p>
                  )}
                  {s.studentNote && (
                    <p className="mt-2 flex gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                      <MessageSquareText size={14} className="mt-0.5 shrink-0 text-amber-500" />
                      <span className="min-w-0 break-words">
                        <strong>Student&apos;s reason: </strong>
                        {s.studentNote}
                      </span>
                    </p>
                  )}

                  {s.source === "slot" && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-stone-100 px-2.5 py-1 font-bold text-stone-700">
                        {s.isFree
                          ? "Free slot"
                          : s.paymentStatus === "paid"
                          ? `Paid ${fmtMoney(s.amountPaise || 0)}`
                          : s.paymentStatus === "refunded"
                          ? `Refunded ${fmtMoney(s.amountPaise || 0)}`
                          : s.paymentStatus === "partially_refunded"
                          ? "Partly refunded"
                          : `${fmtMoney(s.amountPaise || 0)} not paid yet`}
                      </span>
                      {!s.isFree && (s.discountPercent || 0) > 0 && (
                        <span className="text-stone-500">
                          {s.discountPercent}% level discount (list {fmtMoney(s.listPricePaise || 0)})
                        </span>
                      )}
                      {s.status === "awaiting_payment" && s.payUntil && <span className="font-semibold text-amber-700">Held until {fmtIst(s.payUntil, false)}</span>}
                    </div>
                  )}
                  {(s.refunds || []).length > 0 && (
                    <ul className="mt-3 space-y-1 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600">
                      {(s.refunds || []).map((r) => (
                        <li key={r.id} className="flex flex-wrap items-center gap-x-2">
                          <span className="font-bold text-stone-800">{fmtMoney(r.amountPaise)}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                              r.status === "processed" ? "bg-emerald-100 text-emerald-800" : r.status === "failed" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {r.status === "creating" ? "sending" : r.status === "pending" ? "on its way" : r.status}
                          </span>
                          <span className="min-w-0 break-words">{r.reason}</span>
                          {r.failureReason && <span className="w-full text-red-600">{r.failureReason}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                  {(s.refundDuePaise || 0) > 0 && (
                    <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
                      <p className="font-black">Refund not sent yet: {fmtMoney(s.refundDuePaise || 0)}</p>
                      <p className="mt-0.5 text-xs">
                        The refund could not be sent automatically
                        {(s.refunds || []).filter((r) => r.status === "failed").pop()?.failureReason ? ` (${(s.refunds || []).filter((r) => r.status === "failed").pop()?.failureReason})` : ""}. Try again, or refund it from the Razorpay dashboard (payment{" "}
                        <span className="select-all font-mono font-bold">{s.paymentId || "-"}</span>) and mark it as done.
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" disabled={busyId === s.id} onClick={() => quick(s.id, "refund-retry")} className={primaryBtn}>
                          {busyId === s.id && <Loader2 size={14} className="animate-spin" />} Retry refund
                        </button>
                        <button
                          type="button"
                          disabled={busyId === s.id}
                          onClick={async () => {
                            if (!window.confirm(`Mark ${fmtMoney(s.refundDuePaise || 0)} as refunded by hand? The student will be told.`)) return;
                            quick(s.id, "refund-sent");
                          }}
                          className={ghostBtn}
                        >
                          I refunded this by hand
                        </button>
                      </div>
                    </div>
                  )}
                  {s.refundStatus === "pending" && (s.refundDuePaise || 0) === 0 && (
                    <p className="mt-3 text-xs font-semibold text-emerald-700">Refund sent to Razorpay. Waiting for the bank to confirm (about 5 to 7 working days).</p>
                  )}

                  {s.status === "needs_review" && (
                    <div className="mt-3 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-3 text-sm text-indigo-900">
                      <p className="font-black">
                        {s.reviewReason === "student_report"
                          ? "The student reported a problem"
                          : s.reviewReason === "admin_absent"
                          ? "The student joined but the class was not started on your side"
                          : "Nobody joined this class"}
                      </p>
                      {s.studentReport && <p className="mt-1 break-words rounded-lg bg-white/70 px-3 py-2 text-xs text-stone-700">&ldquo;{s.studentReport}&rdquo;</p>}
                      <p className="mt-1 text-xs text-indigo-800">Check the times below, then decide what happened. Nothing is refunded until you decide.</p>
                    </div>
                  )}
                  {["scheduled", "needs_review", "student_missed", "admin_missed", "completed"].includes(s.status) && (s.status !== "completed" || s.studentJoinedAt || s.hostStartedAt) && (
                    <dl className="mt-3 grid gap-1.5 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-1.5">
                        {s.studentJoinedAt ? <UserCheck size={13} className="shrink-0 text-emerald-600" /> : <UserX size={13} className="shrink-0 text-stone-400" />}
                        <dt className="text-stone-500">Student pressed Join:</dt>
                        <dd className={`font-bold ${s.studentJoinedAt ? "text-stone-800" : "text-stone-400"}`}>{s.studentJoinedAt ? fmtIst(s.studentJoinedAt, false) : "not yet"}</dd>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {s.hostStartedAt ? <UserCheck size={13} className="shrink-0 text-emerald-600" /> : <UserX size={13} className="shrink-0 text-stone-400" />}
                        <dt className="text-stone-500">You pressed Start:</dt>
                        <dd className={`font-bold ${s.hostStartedAt ? "text-stone-800" : "text-stone-400"}`}>{s.hostStartedAt ? fmtIst(s.hostStartedAt, false) : "not yet"}</dd>
                      </div>
                      <p className="text-[11px] text-stone-400">
                        {s.status === "scheduled" ? `Whoever has not come ${s.lateMinutes ?? 15} minutes after the start counts as missed.` : `Late limit for this booking: ${s.lateMinutes ?? 15} minutes.`}
                        {s.status === "needs_review" ? "" : s.resolution === "manual" ? " Decided by you." : s.resolution ? " Decided by the system." : ""}
                      </p>
                    </dl>
                  )}

                  {s.status === "scheduled" && (
                    <p className="mt-3 text-xs text-stone-500">
                      Meeting password: <span className="select-all font-mono font-bold text-stone-800">{s.zoomPasscode || "—"}</span>
                      {s.zoomMeetingId && (
                        <>
                          {" · "}ID <span className="select-all font-mono font-semibold text-stone-700">{formatMeetingId(s.zoomMeetingId)}</span>
                        </>
                      )}
                    </p>
                  )}

                  {/* actions */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {s.status === "requested" && (
                      <>
                        <button type="button" disabled={busy} onClick={() => quick(s.id, "accept")} className={`${primaryBtn} flex-1 sm:flex-none`}>
                          {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Accept
                        </button>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "reschedule", session: s })} className={`${ghostBtn} flex-1 sm:flex-none`}>
                          <CalendarClock size={15} /> Reschedule
                        </button>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "reject", session: s })} className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer sm:flex-none">
                          <X size={15} /> Reject
                        </button>
                      </>
                    )}
                    {s.status === "accepted" && (
                      <>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "create", session: s })} className={`${primaryBtn} flex-1 sm:flex-none`}>
                          <Video size={15} /> Create class
                        </button>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "reschedule", session: s })} className={`${ghostBtn} flex-1 sm:flex-none`}>
                          <CalendarClock size={15} /> Reschedule
                        </button>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "reject", session: s })} className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer sm:flex-none">
                          <X size={15} /> Reject
                        </button>
                      </>
                    )}
                    {s.status === "awaiting_payment" && (
                      <button type="button" disabled={busy} onClick={() => openDialog({ kind: "reject", session: s })} className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer sm:flex-none">
                        <X size={15} /> Cancel booking
                      </button>
                    )}
                    {s.status === "rescheduled" && (
                      <>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "reschedule", session: s })} className={`${ghostBtn} flex-1 sm:flex-none`}>
                          <CalendarClock size={15} /> Suggest another time
                        </button>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "reject", session: s })} className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer sm:flex-none">
                          <X size={15} /> Close request
                        </button>
                      </>
                    )}
                    {s.status === "needs_review" && (
                      <>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "resolve", session: s }, s.reviewReason === "nobody_came" ? "completed" : "admin_missed")} className={`${primaryBtn} flex-1 sm:flex-none`}>
                          <SearchCheck size={15} /> Decide
                        </button>
                      </>
                    )}
                    {s.status === "scheduled" && (
                      <>
                        {s.zoomStartUrl ? (
                          <a href={s.zoomStartUrl} target="_blank" rel="noopener noreferrer" onClick={() => logHostStart(s.id)} className={`${primaryBtn} flex-1 sm:flex-none`}>
                            <ExternalLink size={15} /> Start as host
                          </a>
                        ) : s.zoomJoinUrl ? (
                          <a href={s.zoomJoinUrl} target="_blank" rel="noopener noreferrer" className={`${primaryBtn} flex-1 sm:flex-none`}>
                            <ExternalLink size={15} /> Open meeting
                          </a>
                        ) : null}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            if (!window.confirm("Mark this 1:1 class as completed?")) return;
                            quick(s.id, "complete");
                          }}
                          className={`${ghostBtn} flex-1 sm:flex-none`}
                        >
                          <Flag size={15} /> Mark completed
                        </button>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "reschedule", session: s })} className={`${ghostBtn} flex-1 sm:flex-none`}>
                          <CalendarClock size={15} /> Reschedule
                        </button>
                        <button type="button" disabled={busy} onClick={() => openDialog({ kind: "reject", session: s })} className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer sm:flex-none">
                          <X size={15} /> Cancel class
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setOpenTimeline(openTimeline === s.id ? null : s.id)}
                    className="mt-3 inline-flex items-center gap-1 self-start text-xs font-bold text-stone-500 hover:text-stone-800 cursor-pointer"
                  >
                    <ChevronDown size={14} className={`transition-transform ${openTimeline === s.id ? "rotate-180" : ""}`} />
                    {openTimeline === s.id ? "Hide" : "View"} timeline
                  </button>
                  {openTimeline === s.id && (
                    <div className="mt-2 rounded-2xl bg-stone-50 p-4">
                      <Timeline history={s.history} studentName={s.student?.name} />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Dialogs */}
      {dialog && (
        <Modal
          title={
            dialog.kind === "reject"
              ? dialog.session.status === "scheduled"
                ? "Cancel this class"
                : "Reject with a reason"
              : dialog.kind === "reschedule"
              ? "Suggest a new time"
              : dialog.kind === "resolve"
              ? "Decide what happened"
              : "Create the 1:1 class"
          }
          subtitle={`${dialog.session.student?.name || "Student"} · ${dialog.session.topic}`}
          onClose={() => !dBusy && setDialog(null)}
          footer={
            <>
              <button type="button" onClick={() => setDialog(null)} disabled={dBusy} className={ghostBtn}>
                Back
              </button>
              <button
                type="button"
                onClick={submitDialog}
                disabled={dBusy}
                className={
                  dialog.kind === "reject"
                    ? "inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-black text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                    : primaryBtn
                }
              >
                {dBusy && <Loader2 size={15} className="animate-spin" />}
                {dialog.kind === "reject" ? (dialog.session.status === "scheduled" ? "Cancel class" : "Reject") : dialog.kind === "reschedule" ? "Send new time" : dialog.kind === "resolve" ? "Save decision" : manualOpen && manualUrl.trim() ? "Save link & create" : "Create class"}
              </button>
            </>
          }
        >
          {dialog.kind === "reject" && (
            <div>
              <label htmlFor="o2o-admin-reason" className={labelCls}>
                Reason *
              </label>
              <textarea
                id="o2o-admin-reason"
                className={`${fieldCls} min-h-[100px] resize-y`}
                value={reason}
                maxLength={1000}
                onChange={(e) => setReason(e.target.value)}
                placeholder="The student will see this message."
                autoFocus
              />
            </div>
          )}

          {dialog.kind === "resolve" && (
            <div className="space-y-4">
              <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600">
                {dialog.session.studentJoinedAt ? `Student pressed Join at ${fmtIst(dialog.session.studentJoinedAt, false)}.` : "The student did not press Join."}{" "}
                {dialog.session.hostStartedAt ? `You pressed Start at ${fmtIst(dialog.session.hostStartedAt, false)}.` : "You did not press Start."}
                {(dialog.session.amountPaise || 0) > 0 ? ` Paid ${fmtMoney(dialog.session.amountPaise || 0)}.` : " This was a free class."}
              </p>
              <fieldset>
                <legend className={labelCls}>What happened? *</legend>
                <div className="space-y-2">
                  {(
                    [
                      ["completed", "The class happened", "No refund unless you add a percent below."],
                      ["student_missed", "The student missed it", "Refund follows the saved rule (none by default)."],
                      ["admin_missed", "We missed it", "Refund follows the saved rule (full by default). It is sent to Razorpay straight away."],
                    ] as const
                  ).map(([val, title, hint]) => (
                    <label key={val} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${outcome === val ? "border-[#c4431d] bg-[#c4431d]/5" : "border-stone-200 hover:bg-stone-50"}`}>
                      <input type="radio" name="o2o-outcome" className="mt-1 accent-[#c4431d]" checked={outcome === val} onChange={() => setOutcome(val)} />
                      <span className="min-w-0">
                        <span className="block font-bold text-stone-900">{title}</span>
                        <span className="block text-xs text-stone-500">{hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {(dialog.session.amountPaise || 0) > 0 && (
                <div>
                  <label htmlFor="o2o-percent" className={labelCls}>
                    Refund percent <span className="font-normal normal-case text-stone-400">(optional, 0 to 100)</span>
                  </label>
                  <input id="o2o-percent" inputMode="numeric" className={fieldCls} value={percent} onChange={(e) => setPercent(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))} placeholder="Leave empty to use the saved rule" />
                  <p className="mt-1 text-xs text-stone-500">Anything already refunded is counted, so the student is never refunded more than they paid.</p>
                </div>
              )}
              <div>
                <label htmlFor="o2o-decision-note" className={labelCls}>
                  Note <span className="font-normal normal-case text-stone-400">(optional, saved in the timeline)</span>
                </label>
                <textarea id="o2o-decision-note" className={`${fieldCls} min-h-[70px] resize-y`} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Zoom crashed on my side" />
              </div>
            </div>
          )}

          {dialog.kind === "reschedule" && (
            <div className="space-y-4">
              <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600">
                The class is now on <strong>{fmtIst(dialog.session.scheduledAt || dialog.session.requestedAt)}</strong>. The student can accept your new time or decline it with a reason. If they decline, or do not answer within 24 hours, a paid class is refunded in full automatically.
              </p>
              <div>
                <label htmlFor="o2o-new-time" className={labelCls}>
                  New date &amp; time (IST) *
                </label>
                <input id="o2o-new-time" type="datetime-local" className={fieldCls} value={newTime} min={istInputValue(0.5)} onChange={(e) => setNewTime(e.target.value)} />
              </div>
              <div>
                <label htmlFor="o2o-note" className={labelCls}>
                  Note <span className="font-normal normal-case text-stone-400">(optional)</span>
                </label>
                <textarea id="o2o-note" className={`${fieldCls} min-h-[80px] resize-y`} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} placeholder="e.g. I am busy at that time, would this work?" />
              </div>
            </div>
          )}

          {dialog.kind === "create" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
                <p className="font-bold">{fmtIst(dialog.session.scheduledAt)}</p>
                <p className="mt-0.5 text-xs">
                  {dialog.session.durationMinutes} minutes. Zoom creates the meeting automatically and the student gets the Join button with the meeting password under it.
                </p>
              </div>
              {!manualOpen ? (
                <button type="button" onClick={() => setManualOpen(true)} className="text-xs font-bold text-[#c4431d] underline cursor-pointer">
                  Or paste a meeting link by hand instead
                </button>
              ) : (
                <div className="space-y-3 rounded-2xl border border-stone-200 p-4">
                  <p className="text-xs text-stone-500">Use this if Zoom is not connected. Leave it empty to let Zoom create the meeting.</p>
                  <div>
                    <label htmlFor="o2o-manual-url" className={labelCls}>
                      Meeting link
                    </label>
                    <input id="o2o-manual-url" type="url" className={fieldCls} value={manualUrl} onChange={(e) => setManualUrl(e.target.value)} placeholder="https://…" />
                  </div>
                  <div>
                    <label htmlFor="o2o-manual-pass" className={labelCls}>
                      Meeting password <span className="font-normal normal-case text-stone-400">(optional)</span>
                    </label>
                    <input id="o2o-manual-pass" className={fieldCls} value={manualPass} onChange={(e) => setManualPass(e.target.value)} />
                  </div>
                </div>
              )}
            </div>
          )}

          {dialogError && (
            <div className="mt-4">
              <Notice kind="error">{dialogError}</Notice>
              {dialog.kind === "create" && /not connected/i.test(dialogError) && (
                <a href="/admin/zoom-setup" className="mt-2 inline-block text-xs font-bold text-[#c4431d] underline">
                  Connect Zoom →
                </a>
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
