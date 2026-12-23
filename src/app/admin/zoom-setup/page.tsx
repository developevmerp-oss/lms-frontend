"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import { API_BASE_URL } from "@/config/api";
import {
  Video,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  ExternalLink,
  Trash2,
  ChevronDown,
  PlugZap,
} from "lucide-react";

interface ZoomSettingsView {
  configured: boolean;
  source: "saved" | "env" | "none";
  accountId: string;
  clientId: string;
  hasSecret: boolean;
  secretLast4: string;
  secretUnreadable: boolean;
  hostEmail: string;
  waitingRoom: boolean;
  lastTest: { ok: boolean; message: string; at: string } | null;
}

type Notice = { ok: boolean; message: string; detail?: string } | null;

const SCOPES = [
  "meeting:write:meeting:admin",
  "meeting:update:meeting:admin",
  "meeting:delete:meeting:admin",
  "meeting:read:meeting:admin",
  "meeting:read:list_meetings:admin",
  "user:read:user:admin",
  "user:read:list_users:admin",
];

export default function AdminZoomSetupPage() {
  const { user, token, logout } = useAuth();
  const [view, setView] = useState<ZoomSettingsView | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ accountId: "", clientId: "", clientSecret: "", hostEmail: "", waitingRoom: true });
  const [showSecret, setShowSecret] = useState(false);
  const [busy, setBusy] = useState<"" | "test" | "save" | "remove">("");
  const [notice, setNotice] = useState<Notice>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const applyView = (v: ZoomSettingsView) => {
    setView(v);
    setForm({
      accountId: v.accountId,
      clientId: v.clientId,
      clientSecret: "",
      hostEmail: v.hostEmail,
      waitingRoom: v.waitingRoom,
    });
  };

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch(`${API_BASE_URL}/admin/integration-settings/zoom`, {
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((json) => {
        if (cancelled) return;
        if (json.success) {
          applyView(json.data);
          if (!json.data.configured) setGuideOpen(true);
        } else {
          setNotice({ ok: false, message: json.message || "Could not load the Zoom settings." });
        }
      })
      .catch(() => {
        if (!cancelled) setNotice({ ok: false, message: "Could not reach the server." });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const run = async (kind: "test" | "save") => {
    setBusy(kind);
    setNotice(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/admin/integration-settings/zoom${kind === "test" ? "/test" : ""}`,
        { method: kind === "test" ? "POST" : "PUT", headers, body: JSON.stringify(form) }
      );
      const json = await res.json();
      setNotice({ ok: Boolean(json.success), message: json.message || "Something went wrong.", detail: json.detail });
      if (kind === "save" && json.success && json.data) applyView(json.data);
    } catch {
      setNotice({ ok: false, message: "Could not reach the server. Check your internet and try again." });
    } finally {
      setBusy("");
    }
  };

  const remove = async () => {
    if (!window.confirm("Remove the saved Zoom keys? Webinars will no longer be able to create Zoom meetings until you add keys again.")) return;
    setBusy("remove");
    setNotice(null);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/integration-settings/zoom`, { method: "DELETE", headers });
      const json = await res.json();
      if (json.success) {
        applyView(json.data);
        setNotice({ ok: true, message: json.message });
      } else {
        setNotice({ ok: false, message: json.message || "Could not remove the keys." });
      }
    } catch {
      setNotice({ ok: false, message: "Could not reach the server." });
    } finally {
      setBusy("");
    }
  };

  const hasSavedSecret = Boolean(view?.hasSecret);
  const canSubmit =
    form.accountId.trim() && form.clientId.trim() && (form.clientSecret.trim() || hasSavedSecret) && !busy;

  const inputCls =
    "w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#c4431d]/30 focus:border-[#c4431d]";
  const labelCls = "block text-xs font-bold text-stone-700 uppercase tracking-wider mb-1";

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

      <main className="w-full max-w-3xl px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-5">
        {/* Status */}
        {loading ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-5 flex items-center gap-2 text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : (
          <div
            className={`rounded-2xl border p-5 flex items-start gap-3 ${
              view?.configured ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"
            }`}
          >
            {view?.configured ? (
              <CheckCircle2 className="text-emerald-600 shrink-0 mt-0.5" size={20} />
            ) : (
              <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={20} />
            )}
            <div className="text-sm">
              <p className="font-bold text-stone-900">
                {view?.configured ? "Zoom is connected" : "Zoom is not connected yet"}
              </p>
              <p className="text-stone-600 mt-0.5">
                {view?.source === "saved" &&
                  "Webinars can create their Zoom meetings automatically using the keys saved below."}
                {view?.source === "env" &&
                  "Connected using keys set on the server. You can also save keys here; saved keys are used first."}
                {view?.source === "none" &&
                  "Add the 3 keys from your Zoom account below, then press Save. It takes about a minute."}
              </p>
              {view?.lastTest?.ok && view.source === "saved" && (
                <p className="text-xs text-emerald-700 mt-1">
                  Last checked OK: {new Date(view.lastTest.at).toLocaleString()}
                </p>
              )}
              {view?.secretUnreadable && (
                <p className="text-xs text-red-600 mt-1 font-semibold">
                  The saved Client Secret can no longer be read. Please type it in again and save.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Form */}
        <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Video size={18} className="text-[#c4431d]" />
            <h2 className="text-base font-black text-stone-900">Zoom keys</h2>
          </div>

          <div>
            <label className={labelCls}>Account ID</label>
            <input
              className={inputCls}
              value={form.accountId}
              onChange={(e) => setForm((f) => ({ ...f, accountId: e.target.value }))}
              placeholder="e.g. aBcD1234EfGh5678"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div>
            <label className={labelCls}>Client ID</label>
            <input
              className={inputCls}
              value={form.clientId}
              onChange={(e) => setForm((f) => ({ ...f, clientId: e.target.value }))}
              placeholder="e.g. Xy12AbCdEfGhIjKl34"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <div>
            <label className={labelCls}>Client Secret</label>
            <div className="relative">
              <input
                className={`${inputCls} pr-11`}
                type={showSecret ? "text" : "password"}
                value={form.clientSecret}
                onChange={(e) => setForm((f) => ({ ...f, clientSecret: e.target.value }))}
                placeholder={hasSavedSecret ? `Saved (ends in ${view?.secretLast4}). Leave blank to keep it.` : "Paste the Client Secret"}
                autoComplete="new-password"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => setShowSecret((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                aria-label={showSecret ? "Hide secret" : "Show secret"}
              >
                {showSecret ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="text-xs text-stone-500 mt-1">Stored encrypted. It is never shown again after saving.</p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className={labelCls}>
                Host email <span className="font-normal normal-case text-stone-400">(optional)</span>
              </label>
              <input
                className={inputCls}
                type="email"
                value={form.hostEmail}
                onChange={(e) => setForm((f) => ({ ...f, hostEmail: e.target.value }))}
                placeholder="the Zoom user who hosts"
                autoComplete="off"
              />
              <p className="text-xs text-stone-500 mt-1">Leave blank to use the first user on your Zoom account.</p>
            </div>
            <div>
              <label className={labelCls}>Waiting room</label>
              <label className="flex items-start gap-2.5 rounded-xl border border-stone-300 px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.waitingRoom}
                  onChange={(e) => setForm((f) => ({ ...f, waitingRoom: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-[#c4431d]"
                />
                <span className="text-xs text-stone-600">
                  <strong className="text-stone-800">Host admits students</strong>
                  <span className="block">Turn off for big webinars so everyone enters straight away.</span>
                </span>
              </label>
            </div>
          </div>

          {notice && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm flex items-start gap-2 ${
                notice.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"
              }`}
            >
              {notice.ok ? <CheckCircle2 size={16} className="shrink-0 mt-0.5" /> : <AlertCircle size={16} className="shrink-0 mt-0.5" />}
              <div>
                <p className="font-semibold">{notice.message}</p>
                {notice.detail && <p className="text-xs opacity-75 mt-1 break-words">Zoom said: {notice.detail}</p>}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => run("save")}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 disabled:opacity-50 text-white font-black text-sm shadow-md shadow-[#c4431d]/25 cursor-pointer flex items-center gap-2"
            >
              {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <PlugZap size={15} />}
              {busy === "save" ? "Checking with Zoom…" : "Save & connect"}
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => run("test")}
              className="px-4 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-50 text-stone-800 font-bold text-sm cursor-pointer flex items-center gap-2"
            >
              {busy === "test" && <Loader2 size={15} className="animate-spin" />}
              Test only
            </button>
            {view?.source === "saved" && (
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={remove}
                className="ml-auto px-3 py-2.5 rounded-xl text-red-600 hover:bg-red-50 disabled:opacity-50 font-bold text-xs cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 size={14} /> Remove saved keys
              </button>
            )}
          </div>
          <p className="text-xs text-stone-500">
            Zoom is checked first. Wrong keys are never saved, and a working setup is never replaced by a broken one.
          </p>
        </section>

        {/* Guide */}
        <section className="rounded-2xl border border-stone-200 bg-white shadow-sm">
          <button
            type="button"
            onClick={() => setGuideOpen((o) => !o)}
            className="w-full flex items-center justify-between px-5 sm:px-6 py-4 text-left cursor-pointer"
          >
            <span className="font-black text-sm text-stone-900">Where do I get these 3 keys?</span>
            <ChevronDown size={18} className={`text-stone-500 transition-transform ${guideOpen ? "rotate-180" : ""}`} />
          </button>
          {guideOpen && (
            <ol className="px-5 sm:px-6 pb-5 space-y-3 text-sm text-stone-700 list-decimal list-inside">
              <li>
                Sign in at{" "}
                <a
                  href="https://marketplace.zoom.us"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#c4431d] font-semibold underline inline-flex items-center gap-1"
                >
                  marketplace.zoom.us <ExternalLink size={12} />
                </a>{" "}
                with the Zoom account that will host the webinars.
              </li>
              <li>
                Click <strong>Develop → Build App</strong>, choose <strong>Server-to-Server OAuth App</strong>, give it any
                name and create it.
              </li>
              <li>
                On <strong>App Credentials</strong> copy the <strong>Account ID</strong>, <strong>Client ID</strong> and{" "}
                <strong>Client Secret</strong> into the boxes above.
              </li>
              <li>
                Open the <strong>Scopes</strong> tab, click <strong>Add Scopes</strong> and add these:
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SCOPES.map((s) => (
                    <code key={s} className="px-2 py-0.5 rounded-md bg-stone-100 text-[11px] text-stone-700">
                      {s}
                    </code>
                  ))}
                </div>
                <span className="block text-xs text-stone-500 mt-1.5">
                  Zoom may show them under slightly different names (create, update, delete and view meetings; view
                  users). Add all the meeting and user ones.
                </span>
              </li>
              <li>
                Open the <strong>Activate</strong> tab and click <strong>Activate your app</strong>.
              </li>
              <li>
                Come back here and press <strong>Save &amp; connect</strong>. Done. No restart is needed.
              </li>
            </ol>
          )}
        </section>

        <p className="text-xs text-stone-500">
          Next: create a webinar in{" "}
          <Link href="/admin/webinar" className="text-[#c4431d] font-semibold underline">
            Webinar Leads
          </Link>{" "}
          and tick &quot;Create the Zoom meeting automatically&quot;.
        </p>
      </main>
    </div>
  );
}
