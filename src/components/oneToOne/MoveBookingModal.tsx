"use client";

import React, { useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "@/config/api";
import { Modal, Notice, primaryBtn, ghostBtn, labelCls, fmtDayIst, fmtTimeIst, istDateKey, OneToOneSession } from "@/components/oneToOne/shared";
import { Loader2, CalendarClock } from "lucide-react";

type MoveOptions = {
  allowed: boolean;
  remaining: number;
  cutoffHours: number;
  reason: string;
  currentAt: string;
  minutes: number;
  slots: { id: string; startsAt: string; endsAt: string; minutes: number }[];
};

/** The student moves their own booking to another time of the same length (the payment and the Join link stay). */
export function MoveBookingModal({
  token,
  session,
  onClose,
  onMoved,
}: {
  token: string | null;
  session: OneToOneSession;
  onClose: () => void;
  onMoved: (message: string) => void;
}) {
  const [opts, setOpts] = useState<MoveOptions | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [dayKey, setDayKey] = useState("");
  const [slotId, setSlotId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!token) return;
    let off = false;
    fetch(`${API_BASE_URL}/one-to-one/${session.id}/move-options`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((j) => {
        if (off) return;
        if (j.success) setOpts(j.data);
        else setLoadError(j.message || "Could not load the available times.");
      })
      .catch(() => !off && setLoadError("Could not reach the server. Please try again."))
      .finally(() => !off && setLoading(false));
    return () => {
      off = true;
    };
  }, [token, session.id, tick]);

  const days = useMemo(() => {
    const m = new Map<string, MoveOptions["slots"]>();
    (opts?.slots || []).forEach((s) => {
      const k = istDateKey(s.startsAt);
      m.set(k, [...(m.get(k) || []), s]);
    });
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [opts]);
  const activeDay = days.find(([k]) => k === dayKey) ? dayKey : days[0]?.[0] || "";
  const daySlots = days.find(([k]) => k === activeDay)?.[1] || [];

  const submit = async () => {
    if (!slotId || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/${session.id}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ slotId }),
      });
      const json = await res.json();
      if (json.success) return onMoved(json.message);
      setError(json.message || "Could not move your booking.");
      if (json.code === "SLOT_TAKEN") {
        setSlotId("");
        setLoading(true);
        setTick((n) => n + 1);
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Change the time"
      subtitle={session.topic}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={saving} className={ghostBtn}>
            Close
          </button>
          <button type="button" onClick={submit} disabled={!slotId || saving || !opts?.allowed} className={primaryBtn}>
            {saving && <Loader2 size={15} className="animate-spin" />} Move my booking
          </button>
        </>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-sm text-stone-500">
          <Loader2 size={16} className="animate-spin" /> Loading times…
        </div>
      ) : loadError ? (
        <Notice kind="error">{loadError}</Notice>
      ) : !opts?.allowed ? (
        <Notice kind="error">{opts?.reason || "This booking cannot be moved."}</Notice>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#f0c9b4] bg-[#fff7f2] p-4 text-sm">
            <p className="flex items-center gap-2 font-black text-stone-900">
              <CalendarClock size={15} className="text-[#c4431d]" /> Now: {fmtDayIst(opts.currentAt)} · {fmtTimeIst(opts.currentAt)} IST
            </p>
            <p className="mt-1 text-xs text-stone-600">
              You can move this booking <strong>{opts.remaining === 1 ? "once" : `${opts.remaining} more times`}</strong>, up to {opts.cutoffHours} hours before the class. Your payment, Join button and password stay the same.
            </p>
          </div>

          {days.length === 0 ? (
            <p className="rounded-xl border border-dashed border-stone-300 px-4 py-6 text-center text-sm text-stone-500">No other {opts.minutes}-minute times are open right now. Please check again later.</p>
          ) : (
            <>
              <div>
                <p className={labelCls}>Day</p>
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  {days.map(([k, list]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        setDayKey(k);
                        setSlotId("");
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
                <p className={labelCls}>New time</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {daySlots.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={slotId === s.id}
                      onClick={() => setSlotId(s.id)}
                      className={`rounded-xl border p-2.5 text-left cursor-pointer ${slotId === s.id ? "border-[#c4431d] bg-[#fff1ea] ring-2 ring-[#c4431d]/25" : "border-stone-200 bg-white hover:bg-stone-50"}`}
                    >
                      <span className="block text-sm font-black tabular-nums text-stone-900">{fmtTimeIst(s.startsAt)}</span>
                      <span className="block text-[11px] text-stone-500">{s.minutes} min</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {error && <Notice kind="error">{error}</Notice>}
        </div>
      )}
    </Modal>
  );
}

export default MoveBookingModal;
