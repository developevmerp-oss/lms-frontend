"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import { OneToOneAdminTabs } from "@/components/oneToOne/AdminTabs";
import { API_BASE_URL } from "@/config/api";
import { Notice, fmtMoney, fieldCls, labelCls, primaryBtn, ghostBtn } from "@/components/oneToOne/shared";
import { Download, Loader2, Wallet, Undo2, TrendingUp, CalendarCheck, ReceiptText } from "lucide-react";

type Report = {
  range: { from: string; to: string };
  classes: { total: number; byStatus: Record<string, number>; free: number; paid: number; attendancePercent: number | null };
  money: { grossPaise: number; refundedPaise: number; netPaise: number; payments: number; refundsOwedPaise: number };
  documents: { invoicesIssued: number; creditNotesIssued: number; waitingApproval: number };
  byDay: { date: string; classes: number; grossPaise: number; refundedPaise: number }[];
};

const STATUS_LABEL: Record<string, string> = {
  completed: "Completed",
  student_missed: "Student missed",
  admin_missed: "Admin missed",
  needs_review: "Needs review",
  scheduled: "Upcoming (class ready)",
  accepted: "Accepted",
  awaiting_payment: "Awaiting payment",
  requested: "Requested",
  rescheduled: "New time suggested",
  cancelled: "Cancelled",
  declined: "Time declined",
  rejected: "Not accepted",
  expired: "Expired",
};
const BAR: Record<string, string> = {
  completed: "bg-emerald-500",
  student_missed: "bg-orange-500",
  admin_missed: "bg-rose-500",
  needs_review: "bg-indigo-500",
  cancelled: "bg-stone-400",
  scheduled: "bg-sky-500",
};

const istToday = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86400e3 + 5.5 * 3600e3).toISOString().slice(0, 10);
const fyStart = () => {
  const ist = new Date(Date.now() + 5.5 * 3600e3);
  const y = ist.getUTCMonth() >= 3 ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
  return `${y}-04-01`;
};
const dayLabel = (d: string) => new Date(`${d}T12:00:00+05:30`).toLocaleDateString("en-IN", { day: "numeric", month: "short", weekday: "short", timeZone: "Asia/Kolkata" });

export default function AdminOneToOneReports() {
  const { user, token, logout } = useAuth();
  const [from, setFrom] = useState(() => istToday(-29));
  const [to, setTo] = useState(() => istToday());
  const [data, setData] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const fetchReport = useCallback(
    async (f: string, t: string) => {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/reports?from=${f}&to=${t}`, { headers });
      return res.json();
    },
    [headers]
  );

  const load = useCallback(
    async (f: string, t: string) => {
      setLoading(true);
      setError("");
      try {
        const json = await fetchReport(f, t);
        if (json.success) setData(json.data);
        else setError(json.message || "Could not load the report.");
      } catch {
        setError("Could not reach the server. Please check your internet.");
      } finally {
        setLoading(false);
      }
    },
    [fetchReport]
  );

  // first load with the default period (the buttons below load other periods)
  const [firstFrom] = useState(from);
  const [firstTo] = useState(to);
  useEffect(() => {
    if (!token) return;
    let off = false;
    fetchReport(firstFrom, firstTo)
      .then((json) => {
        if (off) return;
        if (json.success) setData(json.data);
        else setError(json.message || "Could not load the report.");
      })
      .catch(() => !off && setError("Could not reach the server. Please check your internet."))
      .finally(() => !off && setLoading(false));
    return () => {
      off = true;
    };
  }, [token, fetchReport, firstFrom, firstTo]);

  const pick = (f: string, t: string) => {
    setFrom(f);
    setTo(t);
    load(f, t);
  };

  const exportCsv = async () => {
    setExporting(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/reports/export?from=${from}&to=${to}`, { headers });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.message || "Could not download the file.");
        return;
      }
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `one-to-one-${from}-to-${to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  const maxBar = data ? Math.max(1, ...Object.values(data.classes.byStatus)) : 1;
  const maxDay = data ? Math.max(1, ...data.byDay.map((d) => d.grossPaise)) : 1;

  const cards = data
    ? [
        { label: "Collected", value: fmtMoney(data.money.grossPaise), sub: `${data.money.payments} payment${data.money.payments === 1 ? "" : "s"}`, icon: Wallet, tone: "text-emerald-700 bg-emerald-50" },
        { label: "Refunded", value: fmtMoney(data.money.refundedPaise), sub: data.money.refundsOwedPaise > 0 ? `${fmtMoney(data.money.refundsOwedPaise)} still owed` : "nothing owed", icon: Undo2, tone: "text-rose-700 bg-rose-50" },
        { label: "Net income", value: fmtMoney(data.money.netPaise), sub: "collected minus refunded", icon: TrendingUp, tone: "text-sky-700 bg-sky-50" },
        { label: "Classes", value: String(data.classes.total), sub: `${data.classes.paid} paid · ${data.classes.free} free`, icon: CalendarCheck, tone: "text-amber-700 bg-amber-50" },
        { label: "Attendance", value: data.classes.attendancePercent === null ? "-" : `${data.classes.attendancePercent}%`, sub: "completed of decided classes", icon: CalendarCheck, tone: "text-violet-700 bg-violet-50" },
        { label: "Invoices", value: String(data.documents.invoicesIssued), sub: `${data.documents.creditNotesIssued} credit note${data.documents.creditNotesIssued === 1 ? "" : "s"} · ${data.documents.waitingApproval} waiting`, icon: ReceiptText, tone: "text-stone-700 bg-stone-100" },
      ]
    : [];

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 lg:pl-64"
      style={{ backgroundColor: "#faf8f5", backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)", backgroundSize: "24px 24px", backgroundAttachment: "fixed" }}
    >
      <AdminNav user={user} logout={logout} />
      <main className="w-full space-y-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <OneToOneAdminTabs />

        <div className="flex flex-col gap-4 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <div>
              <label htmlFor="rep-from" className={labelCls}>From</label>
              <input id="rep-from" type="date" className={fieldCls} value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <label htmlFor="rep-to" className={labelCls}>To</label>
              <input id="rep-to" type="date" className={fieldCls} value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => load(from, to)} disabled={loading || !from || !to} className={primaryBtn}>
              {loading && <Loader2 size={15} className="animate-spin" />} Show report
            </button>
            <button type="button" onClick={exportCsv} disabled={exporting || !from || !to} className={ghostBtn}>
              {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Download CSV
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {[
              ["Last 7 days", () => pick(istToday(-6), istToday())],
              ["Last 30 days", () => pick(istToday(-29), istToday())],
              ["Last 90 days", () => pick(istToday(-89), istToday())],
              ["This financial year", () => pick(fyStart(), istToday())],
            ].map(([label, fn]) => (
              <button key={label as string} type="button" onClick={fn as () => void} className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 font-bold text-stone-600 hover:bg-stone-100 cursor-pointer">
                {label as string}
              </button>
            ))}
          </div>
        </div>

        {error && <Notice kind="error" onClose={() => setError("")}>{error}</Notice>}

        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 rounded-3xl border border-stone-200 bg-white p-10 text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : data ? (
          <>
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
              {cards.map((c) => (
                <div key={c.label} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${c.tone}`}>
                    <c.icon size={17} />
                  </span>
                  <p className="mt-3 truncate text-xl font-black text-stone-900 sm:text-2xl">{c.value}</p>
                  <p className="text-xs font-bold text-stone-700">{c.label}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-stone-500">{c.sub}</p>
                </div>
              ))}
            </section>

            <div className="grid gap-4 xl:grid-cols-2">
              <section className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="text-base font-black text-stone-900">Classes by outcome</h2>
                <p className="text-xs text-stone-500">Classes whose time falls in this period.</p>
                {data.classes.total === 0 ? (
                  <p className="mt-4 text-sm text-stone-500">No classes in this period.</p>
                ) : (
                  <ul className="mt-4 space-y-2.5">
                    {Object.entries(data.classes.byStatus)
                      .filter(([, n]) => n > 0)
                      .sort((a, b) => b[1] - a[1])
                      .map(([k, n]) => (
                        <li key={k} className="text-xs">
                          <div className="mb-1 flex justify-between font-semibold text-stone-700">
                            <span>{STATUS_LABEL[k] || k}</span>
                            <span>{n}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                            <div className={`h-full rounded-full ${BAR[k] || "bg-stone-500"}`} style={{ width: `${Math.max(4, (n / maxBar) * 100)}%` }} />
                          </div>
                        </li>
                      ))}
                  </ul>
                )}
              </section>

              <section className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="text-base font-black text-stone-900">Day by day</h2>
                <p className="text-xs text-stone-500">Money is counted on the day it was paid or refunded.</p>
                {data.byDay.length === 0 ? (
                  <p className="mt-4 text-sm text-stone-500">Nothing happened in this period.</p>
                ) : (
                  <div className="mt-3 max-h-[360px] overflow-auto rounded-xl border border-stone-100">
                    <table className="w-full min-w-[420px] text-left text-xs">
                      <thead className="sticky top-0 bg-stone-50 text-stone-500">
                        <tr>
                          <th className="px-3 py-2 font-bold">Day</th>
                          <th className="px-3 py-2 text-right font-bold">Classes</th>
                          <th className="px-3 py-2 text-right font-bold">Collected</th>
                          <th className="px-3 py-2 text-right font-bold">Refunded</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.byDay.map((d) => (
                          <tr key={d.date} className="border-t border-stone-100">
                            <td className="px-3 py-2 font-semibold text-stone-800">{dayLabel(d.date)}</td>
                            <td className="px-3 py-2 text-right">{d.classes}</td>
                            <td className="px-3 py-2 text-right">
                              <span className="font-bold text-emerald-700">{d.grossPaise ? fmtMoney(d.grossPaise) : "-"}</span>
                              {d.grossPaise > 0 && <span className="mt-1 block h-1 rounded-full bg-emerald-400" style={{ width: `${Math.max(6, (d.grossPaise / maxDay) * 100)}%`, marginLeft: "auto" }} />}
                            </td>
                            <td className="px-3 py-2 text-right font-bold text-rose-700">{d.refundedPaise ? fmtMoney(d.refundedPaise) : "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
