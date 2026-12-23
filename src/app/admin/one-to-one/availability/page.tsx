"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import { OneToOneAdminTabs } from "@/components/oneToOne/AdminTabs";
import { API_BASE_URL } from "@/config/api";
import { Notice, Modal, fieldCls, labelCls, primaryBtn, ghostBtn, fmtDayIst, fmtTimeIst, istDateKey } from "@/components/oneToOne/shared";
import { Plus, Trash2, Loader2, Ban, Gift, ChevronLeft, ChevronRight, User, Check, Undo2, CalendarPlus, Eraser } from "lucide-react";

type AdminSlot = {
  id: string;
  startsAt: string;
  endsAt: string;
  minutes: number;
  isFree: boolean;
  status: "open" | "held" | "booked" | "blocked";
  booking: { id: string; topic: string; status: string; studentName: string; studentEmail: string } | null;
};

type Period = "day" | "thisWeek" | "nextWeek" | "thisMonth" | "nextMonth" | "custom";
type Flash = { kind: "ok" | "error"; text: string } | null;

const LENGTHS = [15, 20, 30, 45, 60, 90, 120];
// Monday first, as people read a week. n = JS weekday (0 = Sunday)
const WEEKDAYS = [
  { n: 1, short: "Mon" },
  { n: 2, short: "Tue" },
  { n: 3, short: "Wed" },
  { n: 4, short: "Thu" },
  { n: 5, short: "Fri" },
  { n: 6, short: "Sat" },
  { n: 0, short: "Sun" },
];
const PERIODS: { id: Period; label: string }[] = [
  { id: "day", label: "Selected day" },
  { id: "thisWeek", label: "This week" },
  { id: "nextWeek", label: "Next week" },
  { id: "thisMonth", label: "This month" },
  { id: "nextMonth", label: "Next month" },
  { id: "custom", label: "Custom dates" },
];
const MAX_RANGE_DAYS = 186;

const STATUS_STYLE: Record<AdminSlot["status"], string> = {
  open: "border-stone-200 bg-white",
  held: "border-amber-300 bg-amber-50",
  booked: "border-emerald-300 bg-emerald-50",
  blocked: "border-stone-300 bg-stone-100 text-stone-500",
};

/* ---- date keys ("YYYY-MM-DD", Indian dates) -- all maths in UTC so the browser's own time zone never matters ---- */
const parseKey = (k: string) => new Date(`${k}T00:00:00Z`);
const toKey = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (k: string, n: number) => {
  const d = parseKey(k);
  d.setUTCDate(d.getUTCDate() + n);
  return toKey(d);
};
const weekdayOf = (k: string) => parseKey(k).getUTCDay();
const mondayOf = (k: string) => addDays(k, -((weekdayOf(k) + 6) % 7));
const monthStart = (k: string) => `${k.slice(0, 7)}-01`;
const monthEnd = (k: string) => {
  const d = parseKey(monthStart(k));
  return toKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
};
const addMonths = (k: string, n: number) => {
  const d = parseKey(monthStart(k));
  return toKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
};
const dayDiff = (a: string, b: string) => Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86400e3);
const longDay = (k: string) => parseKey(k).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const shortDay = (k: string) => parseKey(k).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const monthLabel = (k: string) => parseKey(k).toLocaleDateString("en-IN", { timeZone: "UTC", month: "long", year: "numeric" });
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export default function AdminOneToOneAvailability() {
  const { user, token, logout } = useAuth();
  const headers = useMemo(() => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}` }), [token]);
  const today = istDateKey(new Date());

  const [flash, setFlash] = useState<Flash>(null);
  const [gapMinutes, setGapMinutes] = useState(10);
  const [bookingDays, setBookingDays] = useState(30);

  // calendar
  const [monthKey, setMonthKey] = useState(() => monthStart(istDateKey(new Date())));
  const [selected, setSelected] = useState(() => istDateKey(new Date()));
  const [view, setView] = useState<"day" | "week">("day");
  const [slots, setSlots] = useState<AdminSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [busySlot, setBusySlot] = useState<string | null>(null);

  // creating slots
  const [period, setPeriod] = useState<Period>("thisWeek");
  const [custom, setCustom] = useState(() => ({ from: istDateKey(new Date()), to: addDays(istDateKey(new Date()), 6) }));
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("21:00");
  const [minutes, setMinutes] = useState(30);
  const [isFree, setIsFree] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  // one-off slot + clearing
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ startsAt: "", minutes: 30, isFree: false });
  const [addError, setAddError] = useState("");
  const [adding, setAdding] = useState(false);
  const [clearing, setClearing] = useState(false);

  // the calendar grid always shows whole weeks (Monday to Sunday)
  const gridStart = mondayOf(monthKey);
  const gridEnd = addDays(mondayOf(monthEnd(monthKey)), 6);
  const gridDays = useMemo(() => {
    const n = dayDiff(gridStart, gridEnd) + 1;
    return Array.from({ length: n }, (_, i) => addDays(gridStart, i));
  }, [gridStart, gridEnd]);

  const reloadSlots = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/slots?from=${gridStart}&to=${gridEnd}`, { headers });
      const json = await res.json();
      if (json.success) setSlots(json.data);
    } catch {
      /* the next refresh will try again */
    } finally {
      setSlotsLoading(false);
    }
  }, [headers, gridStart, gridEnd]);

  // settings: the gap between sessions and how far ahead students can book (for the preview text)
  useEffect(() => {
    if (!token) return;
    let off = false;
    fetch(`${API_BASE_URL}/one-to-one/admin/settings`, { headers })
      .then((r) => r.json())
      .then((json) => {
        if (off || !json.success) return;
        setGapMinutes(json.data.slots.gapMinutes);
        setBookingDays(json.data.slots.bookingWindowDays);
      })
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [token, headers]);

  // the slots of the month on screen (reloaded whenever the month changes)
  useEffect(() => {
    if (!token) return;
    let off = false;
    fetch(`${API_BASE_URL}/one-to-one/admin/slots?from=${gridStart}&to=${gridEnd}`, { headers })
      .then((r) => r.json())
      .then((json) => {
        if (!off && json.success) setSlots(json.data);
      })
      .catch(() => {})
      .finally(() => !off && setSlotsLoading(false));
    return () => {
      off = true;
    };
  }, [token, headers, gridStart, gridEnd]);

  // per-day counts for the calendar cells
  const byDay = useMemo(() => {
    const map = new Map<string, { open: number; booked: number; blocked: number; list: AdminSlot[] }>();
    for (const s of slots) {
      const k = istDateKey(s.startsAt);
      const e = map.get(k) || { open: 0, booked: 0, blocked: 0, list: [] };
      if (s.status === "open") e.open++;
      else if (s.status === "blocked") e.blocked++;
      else e.booked++; // held (someone is paying) and booked both count as taken
      e.list.push(s);
      map.set(k, e);
    }
    return map;
  }, [slots]);

  const goMonth = (n: number) => {
    const next = addMonths(monthKey, n);
    setSlotsLoading(true);
    setMonthKey(next);
    setSelected(next.slice(0, 7) === today.slice(0, 7) ? today : next);
  };
  const goToday = () => {
    if (monthKey !== monthStart(today)) setSlotsLoading(true);
    setMonthKey(monthStart(today));
    setSelected(today);
  };
  const selectDay = (k: string) => {
    setSelected(k);
    // a day shown greyed at the edge of the grid belongs to a neighbouring month: switch to it
    if (k.slice(0, 7) !== monthKey.slice(0, 7)) {
      setSlotsLoading(true);
      setMonthKey(monthStart(k));
    }
  };
  const stepDay = (n: number) => selectDay(addDays(selected, n * (view === "week" ? 7 : 1)));

  /* ------------------------------------------------------------------ creating many slots */
  const range = useMemo(() => {
    switch (period) {
      case "day":
        return { from: selected, to: selected };
      case "thisWeek": {
        const m = mondayOf(today);
        return { from: m, to: addDays(m, 6) };
      }
      case "nextWeek": {
        const m = addDays(mondayOf(today), 7);
        return { from: m, to: addDays(m, 6) };
      }
      case "thisMonth":
        return { from: monthStart(today), to: monthEnd(today) };
      case "nextMonth": {
        const n = addMonths(today, 1);
        return { from: n, to: monthEnd(n) };
      }
      default:
        return custom;
    }
  }, [period, selected, today, custom]);

  const createIssue = (() => {
    if (!startTime || !endTime) return "Enter both times.";
    if (toMin(endTime) <= toMin(startTime)) return "The end time must be after the start time.";
    if (toMin(endTime) - toMin(startTime) < minutes) return `${startTime} to ${endTime} is shorter than one ${minutes}-minute session.`;
    if (!range.from || !range.to) return "Choose the first and last date.";
    if (range.to < range.from) return "The last date must not be before the first date.";
    if (dayDiff(range.from, range.to) + 1 > MAX_RANGE_DAYS) return "Please choose at most six months at a time.";
    if (period !== "day" && days.length === 0) return "Choose at least one day of the week.";
    return "";
  })();

  // how many slots this would make (the server skips any that overlap a slot you already have)
  const preview = useMemo(() => {
    if (createIssue) return { slots: 0, days: 0 };
    const nowIst = new Date(new Date().getTime() + 5.5 * 3600e3);
    const nowMin = nowIst.getUTCHours() * 60 + nowIst.getUTCMinutes();
    const wanted = new Set(period === "day" ? [0, 1, 2, 3, 4, 5, 6] : days);
    let total = 0;
    let dayCount = 0;
    const n = dayDiff(range.from, range.to) + 1;
    for (let i = 0; i < n; i++) {
      const k = addDays(range.from, i);
      if (k < today || !wanted.has(weekdayOf(k))) continue;
      let count = 0;
      for (let t = toMin(startTime); t + minutes <= toMin(endTime); t += minutes + gapMinutes) {
        if (k > today || t > nowMin) count++;
      }
      if (count) {
        total += count;
        dayCount++;
      }
    }
    return { slots: total, days: dayCount };
  }, [createIssue, range.from, range.to, days, period, startTime, endTime, minutes, gapMinutes, today]);

  const toggleDay = (n: number) => setDays((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n]));

  const createSlots = async () => {
    setCreating(true);
    setCreateError("");
    setFlash(null);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/slots/bulk`, {
        method: "POST",
        headers,
        body: JSON.stringify({ from: range.from, to: range.to, weekdays: period === "day" ? [weekdayOf(range.from)] : days, startTime, endTime, minutes, isFree }),
      });
      const json = await res.json();
      if (json.success) {
        setFlash({ kind: "ok", text: json.message });
        await reloadSlots();
      } else setCreateError(json.message || "Could not create the slots.");
    } catch {
      setCreateError("Could not reach the server. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  /* ------------------------------------------------------------------ single-slot actions */
  const patchSlot = async (id: string, body: object) => {
    setBusySlot(id);
    setFlash(null);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/slots/${id}`, { method: "PATCH", headers, body: JSON.stringify(body) });
      const json = await res.json();
      if (!json.success) setFlash({ kind: "error", text: json.message || "Could not change the slot." });
      await reloadSlots();
    } catch {
      setFlash({ kind: "error", text: "Could not reach the server." });
    } finally {
      setBusySlot(null);
    }
  };

  const deleteSlot = async (id: string) => {
    if (!window.confirm("Remove this slot?")) return;
    setBusySlot(id);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/slots/${id}`, { method: "DELETE", headers });
      const json = await res.json();
      if (!json.success) setFlash({ kind: "error", text: json.message });
      await reloadSlots();
    } finally {
      setBusySlot(null);
    }
  };

  const shownRange = view === "week" ? { from: mondayOf(selected), to: addDays(mondayOf(selected), 6) } : { from: selected, to: selected };

  const clearShown = async () => {
    const what = view === "week" ? `the week of ${shortDay(shownRange.from)}` : longDay(selected);
    if (!window.confirm(`Remove all open and blocked slots on ${what}? Booked classes are never removed.`)) return;
    setClearing(true);
    setFlash(null);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/slots/clear`, { method: "POST", headers, body: JSON.stringify({ ...shownRange, includeBlocked: true }) });
      const json = await res.json();
      setFlash({ kind: json.success ? "ok" : "error", text: json.message || "Could not remove the slots." });
      await reloadSlots();
    } catch {
      setFlash({ kind: "error", text: "Could not reach the server." });
    } finally {
      setClearing(false);
    }
  };

  const submitAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");
    if (!addForm.startsAt) return setAddError("Please choose the date and time.");
    setAdding(true);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/slots`, { method: "POST", headers, body: JSON.stringify(addForm) });
      const json = await res.json();
      if (json.success) {
        setAddOpen(false);
        setFlash({ kind: "ok", text: "Slot added." });
        reloadSlots();
      } else setAddError(json.message || "Could not add the slot.");
    } catch {
      setAddError("Could not reach the server.");
    } finally {
      setAdding(false);
    }
  };

  // what the right-hand list shows: one day, or the seven days of the selected week
  const listDays = useMemo(() => {
    const first = view === "week" ? mondayOf(selected) : selected;
    return Array.from({ length: view === "week" ? 7 : 1 }, (_, i) => addDays(first, i));
  }, [view, selected]);

  const renderSlot = (s: AdminSlot) => {
    const busy = busySlot === s.id;
    return (
      <div key={s.id} className={`rounded-xl border p-2.5 ${STATUS_STYLE[s.status]}`}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-black tabular-nums">
            {fmtTimeIst(s.startsAt)} <span className="font-medium text-stone-400">· {s.minutes} min</span>
          </p>
          <div className="flex shrink-0 items-center gap-1">
            {s.isFree && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black uppercase text-emerald-800">Free</span>}
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold capitalize text-stone-600">{s.status === "held" ? "paying" : s.status}</span>
          </div>
        </div>
        {s.booking && (
          <p className="mt-1 flex items-center gap-1 truncate text-xs text-stone-700">
            <User size={12} className="shrink-0" /> {s.booking.studentName} · {s.booking.topic}
          </p>
        )}
        {(s.status === "open" || s.status === "blocked") && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {s.status === "open" && (
              <button type="button" disabled={busy} onClick={() => patchSlot(s.id, { isFree: !s.isFree })} className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-50 cursor-pointer">
                {s.isFree ? <Undo2 size={12} /> : <Gift size={12} />} {s.isFree ? "Make paid" : "Make free"}
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => patchSlot(s.id, { blocked: s.status === "open" })} className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-50 cursor-pointer">
              {s.status === "open" ? <Ban size={12} /> : <Check size={12} />} {s.status === "open" ? "Block" : "Unblock"}
            </button>
            <button type="button" disabled={busy} onClick={() => deleteSlot(s.id)} aria-label="Remove slot" className="ml-auto rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 cursor-pointer">
              <Trash2 size={13} />
            </button>
          </div>
        )}
      </div>
    );
  };

  const card = "rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6";

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 lg:pl-64"
      style={{ backgroundColor: "#faf8f5", backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)", backgroundSize: "24px 24px", backgroundAttachment: "fixed" }}
    >
      <AdminNav user={user} logout={logout} title="1:1 Availability & Slots" />

      <main className="w-full space-y-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <OneToOneAdminTabs />

        {flash && (
          <Notice kind={flash.kind} onClose={() => setFlash(null)}>
            {flash.text}
          </Notice>
        )}

        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {/* ---------------------------------------------------------- calendar (left) */}
          <section className={`${card} xl:col-start-1 xl:row-start-1`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-black text-stone-900">{monthLabel(monthKey)}</h2>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={goToday} className={`${ghostBtn} !px-3 !py-1.5 text-xs`}>
                  Today
                </button>
                <button type="button" onClick={() => goMonth(-1)} aria-label="Show previous month" className={`${ghostBtn} !px-2.5`}>
                  <ChevronLeft size={16} />
                </button>
                <button type="button" onClick={() => goMonth(1)} aria-label="Show next month" className={`${ghostBtn} !px-2.5`}>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[10px] font-black uppercase tracking-wider text-stone-400 sm:gap-1.5">
              {WEEKDAYS.map((d) => (
                <div key={d.n}>{d.short}</div>
              ))}
            </div>
            <div className={`mt-1.5 grid grid-cols-7 gap-1 sm:gap-1.5 ${slotsLoading ? "opacity-60" : ""}`} aria-label="Slot calendar">
              {gridDays.map((k) => {
                const info = byDay.get(k);
                const inMonth = k.slice(0, 7) === monthKey.slice(0, 7);
                const isSel = k === selected;
                const isToday = k === today;
                const past = k < today;
                const summary = info ? `${info.open} open, ${info.booked} booked${info.blocked ? `, ${info.blocked} blocked` : ""}` : "no slots";
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => selectDay(k)}
                    aria-label={`${shortDay(k)}, ${summary}`}
                    aria-pressed={isSel}
                    className={`flex min-h-[3.4rem] flex-col items-center justify-start gap-0.5 rounded-xl border px-0.5 py-1.5 text-xs transition cursor-pointer sm:min-h-[4.2rem] ${
                      isSel ? "border-[#c4431d] bg-[#c4431d] text-white shadow-sm" : isToday ? "border-[#c4431d]/50 bg-orange-50 text-stone-900" : "border-stone-200 bg-white text-stone-800 hover:border-stone-400"
                    } ${!inMonth && !isSel ? "opacity-45" : ""} ${past && !isSel ? "text-stone-400" : ""}`}
                  >
                    <span className="text-sm font-black tabular-nums leading-none">{Number(k.slice(8))}</span>
                    {info && (
                      <span className="flex flex-col items-center gap-px text-[10px] font-bold leading-tight tabular-nums">
                        {info.open > 0 && <span className={isSel ? "text-white" : "text-stone-700"}>{info.open} open</span>}
                        {info.booked > 0 && <span className={isSel ? "text-white" : "text-emerald-700"}>{info.booked} booked</span>}
                        {info.open === 0 && info.booked === 0 && info.blocked > 0 && <span className={isSel ? "text-white/80" : "text-stone-400"}>blocked</span>}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-[#c4431d]/50 bg-orange-50" /> Today
              </span>
              <span className="font-semibold text-stone-700">N open</span>
              <span>= free to book</span>
              <span className="font-semibold text-emerald-700">N booked</span>
              <span>= taken or being paid for</span>
            </div>
          </section>

          {/* ---------------------------------------------------------- the day / week list (right) */}
          <section className={`${card} space-y-4 xl:col-start-2 xl:row-span-2 xl:row-start-1`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate text-base font-black text-stone-900">{view === "week" ? `Week of ${shortDay(mondayOf(selected))}` : longDay(selected)}</h2>
                <p className="mt-0.5 text-xs text-stone-500">Make a slot free, block it, or remove it. Booked slots show the student.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex overflow-hidden rounded-xl border border-stone-200 text-xs font-bold" role="group" aria-label="View">
                  {(["day", "week"] as const).map((v) => (
                    <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className={`px-3 py-2 capitalize cursor-pointer ${view === v ? "bg-stone-900 text-white" : "bg-white text-stone-600 hover:bg-stone-50"}`}>
                      {v}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => stepDay(-1)} aria-label={view === "week" ? "Previous week" : "Previous day"} className={`${ghostBtn} !px-2.5`}>
                  <ChevronLeft size={16} />
                </button>
                <button type="button" onClick={() => stepDay(1)} aria-label={view === "week" ? "Next week" : "Next day"} className={`${ghostBtn} !px-2.5`}>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddForm({ startsAt: `${selected}T18:00`, minutes: 30, isFree: false });
                  setAddError("");
                  setAddOpen(true);
                }}
                className={ghostBtn}
              >
                <Plus size={14} /> Add one slot
              </button>
              <button type="button" onClick={clearShown} disabled={clearing || slotsLoading} className={`${ghostBtn} !text-red-700`}>
                {clearing ? <Loader2 size={14} className="animate-spin" /> : <Eraser size={14} />} Clear open slots ({view === "week" ? "this week" : "this day"})
              </button>
            </div>

            {slotsLoading ? (
              <div className="flex items-center gap-2 py-8 text-sm text-stone-500">
                <Loader2 size={15} className="animate-spin" /> Loading slots…
              </div>
            ) : (
              <div className="space-y-4">
                {listDays.map((k) => {
                  const list = byDay.get(k)?.list || [];
                  return (
                    <div key={k}>
                      {view === "week" && (
                        <h3 className="mb-1.5 text-xs font-black uppercase tracking-wider text-stone-500">
                          <button type="button" onClick={() => { setSelected(k); setView("day"); }} className="hover:text-[#c4431d] hover:underline cursor-pointer">
                            {fmtDayIst(`${k}T06:00:00Z`)}
                          </button>
                        </h3>
                      )}
                      {list.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-stone-200 px-3 py-3 text-xs text-stone-400">
                          No slots{k >= today ? ". Use “Create slots” to add some for this day." : "."}
                        </p>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2 2xl:grid-cols-3">{list.map(renderSlot)}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          {/* ---------------------------------------------------------- create slots (left, below the calendar) */}
          <section className={`${card} space-y-4 xl:col-start-1 xl:row-start-2`}>
            <div>
              <h2 className="flex items-center gap-2 text-base font-black text-stone-900">
                <CalendarPlus size={17} className="text-[#c4431d]" /> Create slots
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">Pick a period, the days and the hours. Slots are made in Indian time, with the gap set in Settings ({gapMinutes} min). Existing slots are never overwritten.</p>
            </div>

            <div>
              <p className={labelCls}>For</p>
              <div className="flex flex-wrap gap-1.5">
                {PERIODS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPeriod(p.id)}
                    aria-pressed={period === p.id}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${period === p.id ? "border-[#c4431d] bg-[#c4431d] text-white" : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {period === "custom" ? (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="c-from" className={labelCls}>
                      From
                    </label>
                    <input id="c-from" type="date" className={`${fieldCls} !py-2`} value={custom.from} min={today} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="c-to" className={labelCls}>
                      To
                    </label>
                    <input id="c-to" type="date" className={`${fieldCls} !py-2`} value={custom.to} min={custom.from || today} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
                  </div>
                </div>
              ) : (
                <p className="mt-2 text-xs font-semibold text-stone-600">{range.from === range.to ? longDay(range.from) : `${shortDay(range.from)} – ${shortDay(range.to)}`}</p>
              )}
            </div>

            {period !== "day" && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <p className={`${labelCls} !mb-0`}>On these days</p>
                  <div className="flex gap-3 text-[11px] font-bold text-[#c4431d]">
                    <button type="button" className="hover:underline cursor-pointer" onClick={() => setDays([1, 2, 3, 4, 5])}>
                      Weekdays
                    </button>
                    <button type="button" className="hover:underline cursor-pointer" onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}>
                      Every day
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {WEEKDAYS.map((d) => (
                    <button
                      key={d.n}
                      type="button"
                      onClick={() => toggleDay(d.n)}
                      aria-pressed={days.includes(d.n)}
                      className={`rounded-lg border py-2 text-xs font-bold transition cursor-pointer ${days.includes(d.n) ? "border-stone-900 bg-stone-900 text-white" : "border-stone-200 bg-white text-stone-600 hover:border-stone-400"}`}
                    >
                      {d.short}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div>
                <label htmlFor="s-start" className={labelCls}>
                  From time
                </label>
                <input id="s-start" type="time" className={`${fieldCls} !py-2`} value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </div>
              <div>
                <label htmlFor="s-end" className={labelCls}>
                  Until
                </label>
                <input id="s-end" type="time" className={`${fieldCls} !py-2`} value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="s-len" className={labelCls}>
                  Session length
                </label>
                <select id="s-len" className={`${fieldCls} !py-2`} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
                  {LENGTHS.map((l) => (
                    <option key={l} value={l}>
                      {l} minutes
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm font-semibold text-stone-700">
              <input type="checkbox" className="h-4 w-4 accent-[#c4431d]" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
              Make these slots free for students
            </label>

            <div className="rounded-xl bg-stone-50 px-3 py-2.5 text-xs" aria-live="polite">
              {createIssue ? (
                <span className="font-semibold text-red-600">{createIssue}</span>
              ) : preview.slots === 0 ? (
                <span className="font-semibold text-amber-700">Nothing to create: those times are already in the past.</span>
              ) : (
                <span className="text-stone-700">
                  Up to <b className="text-stone-900">{preview.slots}</b> slot{preview.slots === 1 ? "" : "s"} across <b className="text-stone-900">{preview.days}</b> day{preview.days === 1 ? "" : "s"}.
                  {range.to > addDays(today, bookingDays) && <span className="block pt-1 text-stone-500">Students can book up to {bookingDays} days ahead, so later days stay hidden until then.</span>}
                </span>
              )}
            </div>

            {createError && <Notice kind="error">{createError}</Notice>}

            <button type="button" onClick={createSlots} disabled={creating || !!createIssue || preview.slots === 0} className={`${primaryBtn} w-full justify-center sm:w-auto`}>
              {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Create slots
            </button>
          </section>

        </div>
      </main>

      {addOpen && (
        <Modal
          title="Add one slot"
          subtitle="A single extra time on any day."
          onClose={() => !adding && setAddOpen(false)}
          footer={
            <>
              <button type="button" className={ghostBtn} onClick={() => setAddOpen(false)} disabled={adding}>
                Close
              </button>
              <button type="submit" form="add-slot-form" className={primaryBtn} disabled={adding}>
                {adding && <Loader2 size={15} className="animate-spin" />} Add slot
              </button>
            </>
          }
        >
          <form id="add-slot-form" onSubmit={submitAdd} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="add-when" className={labelCls}>
                  Date &amp; time (IST)
                </label>
                <input id="add-when" type="datetime-local" className={fieldCls} value={addForm.startsAt} onChange={(e) => setAddForm({ ...addForm, startsAt: e.target.value })} />
              </div>
              <div>
                <label htmlFor="add-mins" className={labelCls}>
                  Length
                </label>
                <select id="add-mins" className={fieldCls} value={addForm.minutes} onChange={(e) => setAddForm({ ...addForm, minutes: Number(e.target.value) })}>
                  {LENGTHS.map((l) => (
                    <option key={l} value={l}>
                      {l} minutes
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-stone-700">
              <input type="checkbox" className="h-4 w-4 accent-[#c4431d]" checked={addForm.isFree} onChange={(e) => setAddForm({ ...addForm, isFree: e.target.checked })} />
              Make this slot free
            </label>
            {addError && <Notice kind="error">{addError}</Notice>}
          </form>
        </Modal>
      )}
    </div>
  );
}
