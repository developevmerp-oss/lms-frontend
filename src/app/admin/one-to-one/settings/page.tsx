"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import { OneToOneAdminTabs } from "@/components/oneToOne/AdminTabs";
import { API_BASE_URL } from "@/config/api";
import { Notice, OneToOneSettings, RefundRule, fieldCls, labelCls, primaryBtn, ghostBtn, fmtMoney } from "@/components/oneToOne/shared";
import { Plus, Trash2, Loader2, FileText, BadgePercent, Wallet, Timer, ReceiptText, CalendarClock, BellRing } from "lucide-react";

const LEVEL_LABEL: Record<string, string> = {
  GENERAL: "General member",
  L0: "L0 Fast Track",
  L1: "L1 Silver",
  L2: "L2 Gold",
  L3: "L3 Diamond",
  "L3+": "L3+ Masters",
};

type Flash = { kind: "ok" | "error"; text: string } | null;

/** Same rule the server uses: the row with the largest hours that the cancel still meets */
const percentFor = (rules: RefundRule[], hours: number) => {
  const hit = [...rules].sort((a, b) => b.hoursBefore - a.hoursBefore).find((r) => hours >= r.hoursBefore);
  return hit ? hit.percent : 0;
};

function Card({ icon: Icon, title, hint, children }: { icon: React.ComponentType<{ size?: number; className?: string }>; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff1ea] text-[#c4431d]">
          <Icon size={17} />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-black text-stone-900">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-stone-500">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function NumberField({ id, label, value, onChange, suffix, min = 0, max, hint }: { id: string; label: string; value: number; onChange: (n: number) => void; suffix?: string; min?: number; max?: number; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <div className="relative">
        <input id={id} type="number" inputMode="decimal" min={min} max={max} className={`${fieldCls} ${suffix ? "pr-14" : ""}`} value={Number.isFinite(value) ? value : ""} onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))} />
        {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-stone-400">{suffix}</span>}
      </div>
      {hint && <p className="mt-1 text-[11px] text-stone-400">{hint}</p>}
    </div>
  );
}

export default function AdminOneToOneSettings() {
  const { user, token, logout } = useAuth();
  const headers = useMemo(() => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}` }), [token]);
  const [s, setS] = useState<OneToOneSettings | null>(null);
  const [levels, setLevels] = useState<string[]>([]);
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState<Flash>(null);
  const [testHours, setTestHours] = useState(30);

  useEffect(() => {
    if (!token) return;
    let off = false;
    fetch(`${API_BASE_URL}/one-to-one/admin/settings`, { headers })
      .then((r) => r.json())
      .then((json) => {
        if (off) return;
        if (json.success) {
          setS(json.data);
          setLevels(json.levels);
          setSaved(JSON.stringify(json.data));
        } else setFlash({ kind: "error", text: json.message || "Could not load the settings." });
      })
      .catch(() => !off && setFlash({ kind: "error", text: "Could not reach the server." }))
      .finally(() => !off && setLoading(false));
    return () => {
      off = true;
    };
  }, [token, headers]);

  const dirty = s !== null && JSON.stringify(s) !== saved;
  const set = (patch: Partial<OneToOneSettings>) => setS((cur) => (cur ? { ...cur, ...patch } : cur));

  const save = async () => {
    if (!s) return;
    setSaving(true);
    setFlash(null);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/settings`, { method: "PUT", headers, body: JSON.stringify(s) });
      const json = await res.json();
      if (json.success) {
        setS(json.data);
        setSaved(JSON.stringify(json.data));
        setFlash({ kind: "ok", text: "Settings saved. New bookings use them from now on. Existing bookings keep the rules they were made with." });
      } else setFlash({ kind: "error", text: json.message || "Could not save." });
    } catch {
      setFlash({ kind: "error", text: "Could not reach the server. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 lg:pl-64"
      style={{ backgroundColor: "#faf8f5", backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)", backgroundSize: "24px 24px", backgroundAttachment: "fixed" }}
    >
      <AdminNav user={user} logout={logout} title="1:1 Settings" />

      <main className="w-full space-y-5 px-4 py-4 pb-28 sm:px-6 sm:py-6 lg:px-8">
        <OneToOneAdminTabs />

        {flash && (
          <Notice kind={flash.kind} onClose={() => setFlash(null)}>
            {flash.text}
          </Notice>
        )}

        {loading || !s ? (
          <div className="flex items-center justify-center gap-2 rounded-3xl border border-stone-200 bg-white p-10 text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin" /> Loading settings…
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-2">
            {/* ------------------------------------------------ pricing */}
            <Card icon={Wallet} title="Pricing" hint="One price for each session length. The server always uses these prices, never the browser.">
              <label className="mb-4 flex items-start gap-3 rounded-xl bg-stone-50 px-3.5 py-3">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#c4431d]" checked={s.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
                <span className="text-sm">
                  <strong>1:1 booking is on</strong>
                  <span className="block text-xs text-stone-500">Turn off to hide all slots from students.</span>
                </span>
              </label>
              <div className="space-y-2">
                {s.prices.map((p, i) => (
                  <div key={i} className="flex flex-wrap items-end gap-2">
                    <div className="w-32">
                      <NumberField id={`price-min-${i}`} label="Length" value={p.minutes} suffix="min" min={10} max={240} onChange={(n) => set({ prices: s.prices.map((x, j) => (j === i ? { ...x, minutes: n } : x)) })} />
                    </div>
                    <div className="w-40">
                      <NumberField id={`price-amt-${i}`} label="Price" value={p.price} suffix="₹" min={0} onChange={(n) => set({ prices: s.prices.map((x, j) => (j === i ? { ...x, price: n } : x)) })} />
                    </div>
                    <button type="button" disabled={s.prices.length <= 1} onClick={() => set({ prices: s.prices.filter((_, j) => j !== i) })} aria-label="Remove price" className="mb-1 rounded-lg p-2.5 text-stone-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 cursor-pointer">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => set({ prices: [...s.prices, { minutes: 45, price: 0 }] })} className={`${ghostBtn} mt-3`}>
                <Plus size={14} /> Add a length
              </button>
              <label className="mt-4 flex items-center gap-2 text-sm font-semibold text-stone-700">
                <input type="checkbox" className="h-4 w-4 accent-[#c4431d]" checked={s.priceIncludesGst} onChange={(e) => set({ priceIncludesGst: e.target.checked })} />
                These prices already include GST
              </label>
            </Card>

            {/* ------------------------------------------------ discounts */}
            <Card icon={BadgePercent} title="Level discounts" hint="Percent off the price for each membership level. 100% makes the session free for that level.">
              <div className="grid gap-3 sm:grid-cols-2">
                {levels.map((code) => {
                  const pct = s.levelDiscounts[code] || 0;
                  return (
                    <div key={code}>
                      <NumberField id={`disc-${code}`} label={LEVEL_LABEL[code] || code} value={pct} suffix="% off" min={0} max={100} onChange={(n) => set({ levelDiscounts: { ...s.levelDiscounts, [code]: n } })} />
                      {s.prices[0] && (
                        <p className="mt-1 text-[11px] text-stone-400">
                          {s.prices[0].minutes} min: {fmtMoney(Math.round(s.prices[0].price * (100 - (Number.isFinite(pct) ? pct : 0))))}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-xs text-stone-500">To make single times free, use <strong>Make free</strong> on a slot in Availability &amp; slots.</p>
            </Card>

            {/* ------------------------------------------------ refunds */}
            <Card icon={ReceiptText} title="Refund table" hint="When a student cancels, the row with the largest hours that the cancellation still meets decides the refund. Cancelling later than the smallest row gives no refund.">
              <div className="space-y-2">
                {s.refundRules.map((r, i) => (
                  <div key={i} className="flex flex-wrap items-end gap-2">
                    <div className="w-44">
                      <NumberField id={`ref-h-${i}`} label="Cancelled at least" value={r.hoursBefore} suffix="hours before" min={0} onChange={(n) => set({ refundRules: s.refundRules.map((x, j) => (j === i ? { ...x, hoursBefore: n } : x)) })} />
                    </div>
                    <div className="w-32">
                      <NumberField id={`ref-p-${i}`} label="Refund" value={r.percent} suffix="%" min={0} max={100} onChange={(n) => set({ refundRules: s.refundRules.map((x, j) => (j === i ? { ...x, percent: n } : x)) })} />
                    </div>
                    <button type="button" onClick={() => set({ refundRules: s.refundRules.filter((_, j) => j !== i) })} aria-label="Remove refund row" className="mb-1 rounded-lg p-2.5 text-stone-400 hover:bg-red-50 hover:text-red-600 cursor-pointer">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
                {s.refundRules.length === 0 && <p className="rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-500">No rows: a paid booking is never refunded when the student cancels.</p>}
              </div>
              <button type="button" disabled={s.refundRules.length >= 12} onClick={() => set({ refundRules: [...s.refundRules, { hoursBefore: 12, percent: 50 }] })} className={`${ghostBtn} mt-3`}>
                <Plus size={14} /> Add a row
              </button>
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-stone-50 px-3.5 py-3 text-sm">
                <span className="font-semibold text-stone-700">Try it:</span>
                <span className="text-stone-600">a student cancels</span>
                <input aria-label="Hours before the class" type="number" min={0} className={`${fieldCls} !w-20 !py-1.5`} value={testHours} onChange={(e) => setTestHours(Number(e.target.value))} />
                <span className="text-stone-600">hours before</span>
                <span className="rounded-full bg-[#c4431d] px-3 py-1 text-xs font-black text-white">{percentFor(s.refundRules, testHours)}% refund</span>
              </div>
            </Card>

            {/* ------------------------------------------------ missed + reschedule */}
            <Card icon={Timer} title="Missed class and reschedule rules">
              <div className="grid gap-4 sm:grid-cols-2">
                <NumberField id="late" label="Late limit" value={s.lateMinutes} suffix="min" min={1} max={120} hint="Nobody joined this long after the start: marked missed automatically." onChange={(n) => set({ lateMinutes: n })} />
                <NumberField id="student-missed" label="Student missed: refund" value={s.studentMissedPercent} suffix="%" min={0} max={100} onChange={(n) => set({ studentMissedPercent: n })} />
                <NumberField id="admin-missed" label="Admin missed: refund" value={s.adminMissedPercent} suffix="%" min={0} max={100} onChange={(n) => set({ adminMissedPercent: n })} />
                <NumberField id="report" label="Report-a-problem window" value={s.reportWindowHours} suffix="hours" min={1} max={168} hint="How long after a class a student can report a problem." onChange={(n) => set({ reportWindowHours: n })} />
                <NumberField id="resched-times" label="Student can reschedule" value={s.studentReschedule.maxTimes} suffix="times" min={0} max={10} hint="You can always reschedule as often as you like." onChange={(n) => set({ studentReschedule: { ...s.studentReschedule, maxTimes: n } })} />
                <NumberField id="resched-hours" label="Reschedule allowed until" value={s.studentReschedule.cutoffHours} suffix="hours before" min={0} max={168} onChange={(n) => set({ studentReschedule: { ...s.studentReschedule, cutoffHours: n } })} />
              </div>
              <label className="mt-4 flex items-start gap-3 rounded-xl bg-stone-50 px-3.5 py-3">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#c4431d]" checked={s.adminMissedNeedsApproval} onChange={(e) => set({ adminMissedNeedsApproval: e.target.checked })} />
                <span className="text-sm">
                  <strong>I approve admin-missed refunds</strong>
                  <span className="block text-xs text-stone-500">The case waits in your Approvals list. When approved, the refund is sent automatically.</span>
                </span>
              </label>
            </Card>

            {/* ------------------------------------------------ slots */}
            <Card icon={CalendarClock} title="Slot rules">
              <div className="grid gap-4 sm:grid-cols-2">
                <NumberField id="gap" label="Gap between sessions" value={s.slots.gapMinutes} suffix="min" min={0} max={120} onChange={(n) => set({ slots: { ...s.slots, gapMinutes: n } })} />
                <NumberField id="hold" label="Hold while paying" value={s.slots.holdMinutes} suffix="min" min={3} max={60} hint="How long a slot is kept for a student who is paying." onChange={(n) => set({ slots: { ...s.slots, holdMinutes: n } })} />
                <NumberField id="notice" label="Minimum notice" value={s.slots.minNoticeHours} suffix="hours" min={0} max={168} hint="Students cannot book a slot closer than this." onChange={(n) => set({ slots: { ...s.slots, minNoticeHours: n } })} />
                <NumberField id="window" label="Book up to" value={s.slots.bookingWindowDays} suffix="days ahead" min={1} max={90} onChange={(n) => set({ slots: { ...s.slots, bookingWindowDays: n } })} />
                <NumberField id="max-up" label="Upcoming sessions per student" value={s.slots.maxUpcomingPerStudent} min={1} max={20} onChange={(n) => set({ slots: { ...s.slots, maxUpcomingPerStudent: n } })} />
              </div>
            </Card>

            {/* ------------------------------------------------ terms */}
            <Card icon={FileText} title="Terms and Conditions" hint="Students must tick a box to accept this before booking. When you change the text, it becomes a new version and each booking keeps the version it accepted.">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="rounded-full bg-stone-100 px-2.5 py-1 font-bold text-stone-700">Version {s.terms.version}</span>
                {s.terms.updatedAt && <span className="text-stone-400">Updated {new Date(s.terms.updatedAt).toLocaleDateString("en-IN")}</span>}
              </div>
              <label htmlFor="terms-body" className="sr-only">
                Terms and Conditions text
              </label>
              <textarea id="terms-body" className={`${fieldCls} min-h-[260px] resize-y font-mono text-[13px] leading-relaxed`} value={s.terms.body} onChange={(e) => set({ terms: { ...s.terms, body: e.target.value } })} />
              <p className="mt-2 text-xs text-stone-500">Your refund table and rules are added under this text automatically, so what students read always matches what really happens. Please have your own adviser check the wording.</p>
            </Card>

            {/* ------------------------------------------------ invoices */}
            <Card icon={ReceiptText} title="Invoices" hint="Optional. When on, students can request an invoice for a paid booking and you approve it.">
              <label className="mb-4 flex items-center gap-3 text-sm font-semibold text-stone-700">
                <input type="checkbox" className="h-4 w-4 accent-[#c4431d]" checked={s.invoices.enabled} onChange={(e) => set({ invoices: { ...s.invoices, enabled: e.target.checked } })} />
                Allow invoice requests
              </label>
              <div className={`grid gap-4 sm:grid-cols-2 ${s.invoices.enabled ? "" : "opacity-50"}`}>
                <div>
                  <label htmlFor="inv-name" className={labelCls}>
                    Business name
                  </label>
                  <input id="inv-name" className={fieldCls} value={s.invoices.businessName} onChange={(e) => set({ invoices: { ...s.invoices, businessName: e.target.value } })} />
                </div>
                <div>
                  <label htmlFor="inv-gst" className={labelCls}>
                    GST number
                  </label>
                  <input id="inv-gst" className={fieldCls} value={s.invoices.gstNumber} onChange={(e) => set({ invoices: { ...s.invoices, gstNumber: e.target.value } })} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="inv-addr" className={labelCls}>
                    Address
                  </label>
                  <textarea id="inv-addr" className={`${fieldCls} min-h-[70px]`} value={s.invoices.address} onChange={(e) => set({ invoices: { ...s.invoices, address: e.target.value } })} />
                </div>
                <div>
                  <label htmlFor="inv-prefix" className={labelCls}>
                    Invoice number prefix
                  </label>
                  <input id="inv-prefix" className={fieldCls} maxLength={10} value={s.invoices.prefix} onChange={(e) => set({ invoices: { ...s.invoices, prefix: e.target.value } })} />
                  <p className="mt-1 text-[11px] text-stone-400">Numbers look like {s.invoices.prefix || "RAH"}/2026-27/0001. Credit notes use {s.invoices.prefix || "RAH"}/CN/2026-27/0001.</p>
                </div>
                <NumberField id="inv-rate" label="GST rate" value={s.invoices.gstRate} suffix="%" min={0} max={28} hint="Use 0 if you do not charge GST. The amount the student paid is treated as already including GST." onChange={(n) => set({ invoices: { ...s.invoices, gstRate: n } })} />
              </div>
              <p className="mt-3 text-xs text-stone-500">Nothing is issued by itself. You approve each invoice, and each credit note that is prepared after a refund, in the Invoices tab. Please have your own accountant check the layout and the tax details.</p>
            </Card>

            {/* ------------------------------------------------ reminders */}
            <Card icon={BellRing} title="Reminders" hint="Students get a notice and an email before each class. The email has a button to open their dashboard, never the Zoom link. You are reminded at the last reminder.">
              <label className="mb-4 flex items-center gap-3 text-sm font-semibold text-stone-700">
                <input type="checkbox" className="h-4 w-4 accent-[#c4431d]" checked={s.reminders.enabled} onChange={(e) => set({ reminders: { ...s.reminders, enabled: e.target.checked } })} />
                Send reminders
              </label>
              <div className={`grid gap-4 sm:grid-cols-2 ${s.reminders.enabled ? "" : "opacity-50"}`}>
                <NumberField id="rem-first" label="First reminder" value={s.reminders.firstHours} suffix="hours before" min={2} max={168} hint="A class booked inside this window skips it." onChange={(n) => set({ reminders: { ...s.reminders, firstHours: n } })} />
                <NumberField id="rem-last" label="Last reminder" value={s.reminders.lastHours} suffix="hours before" min={1} max={24} onChange={(n) => set({ reminders: { ...s.reminders, lastHours: n } })} />
              </div>
              <label className={`mt-4 flex items-center gap-3 text-sm font-semibold text-stone-700 ${s.reminders.enabled ? "" : "opacity-50"}`}>
                <input type="checkbox" className="h-4 w-4 accent-[#c4431d]" checked={s.reminders.sendEmail} onChange={(e) => set({ reminders: { ...s.reminders, sendEmail: e.target.checked } })} />
                Also send an email (otherwise only the notice inside the app)
              </label>
            </Card>
          </div>
        )}
      </main>

      {/* sticky save bar */}
      {s && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 px-4 py-3 backdrop-blur lg:pl-[17rem]">
          <div className="flex items-center justify-between gap-3">
            <p className={`text-xs font-semibold ${dirty ? "text-amber-700" : "text-stone-400"}`}>{dirty ? "You have unsaved changes" : "All changes saved"}</p>
            <button type="button" onClick={save} disabled={!dirty || saving} className={primaryBtn}>
              {saving && <Loader2 size={15} className="animate-spin" />} Save settings
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
