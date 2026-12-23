"use client";

import React, { useState } from "react";
import { Check, Copy, KeyRound } from "lucide-react";

/**
 * Shown right under every Zoom "Join" button (webinar, live class, 1:1). The free Zoom plan can ask for the meeting
 * passcode, so students always see it here and can copy it with one tap. The link itself is never displayed.
 */
export function formatMeetingId(id?: string | null): string {
  return id ? String(id).replace(/(\d{3})(\d{4})(\d+)/, "$1 $2 $3") : "";
}

export function MeetingPassword({
  passcode,
  meetingId,
  className = "",
}: {
  passcode?: string | null;
  meetingId?: string | null;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  if (!passcode && !meetingId) return null;

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the password is selectable on screen anyway */
    }
  };

  return (
    <div
      className={`w-full rounded-xl border border-[#f0c9b4] bg-[#fff7f2] px-3 py-2 text-xs text-stone-600 ${className}`}
    >
      {passcode && (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-500">
              <KeyRound size={12} className="text-[#c4431d] shrink-0" /> Meeting password
            </div>
            <div className="select-all font-mono text-base font-bold tracking-wide text-[#942008] break-all">{passcode}</div>
          </div>
          <button
            type="button"
            onClick={() => copy(passcode)}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#f0c9b4] bg-white px-2.5 py-1.5 font-semibold text-[#942008] hover:bg-[#fff0e6] cursor-pointer"
            aria-label="Copy meeting password"
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
      {meetingId && (
        <div className={`${passcode ? "mt-1" : ""} text-[11px] text-stone-500`}>
          Meeting ID <span className="select-all font-mono font-semibold text-stone-700">{formatMeetingId(meetingId)}</span>
        </div>
      )}
      {passcode && <p className="mt-1 text-[11px] text-stone-400">Enter it only if Zoom asks.</p>}
    </div>
  );
}

export default MeetingPassword;
