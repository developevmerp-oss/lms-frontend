"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import { OneToOneAdminTabs } from "@/components/oneToOne/AdminTabs";
import { API_BASE_URL } from "@/config/api";
import { InvoiceDoc, Modal, Notice, EmptyState, fmtIst, fmtMoney, fieldCls, labelCls, primaryBtn, ghostBtn, openDocument } from "@/components/oneToOne/shared";
import { Check, Loader2, ReceiptText, X, Mail, ExternalLink } from "lucide-react";

type TabKey = "requested" | "issued" | "rejected";
const TABS: { key: TabKey; label: string }[] = [
  { key: "requested", label: "Waiting for approval" },
  { key: "issued", label: "Issued" },
  { key: "rejected", label: "Rejected" },
];

type Flash = { kind: "ok" | "error"; text: string } | null;

export default function AdminInvoicesPage() {
  const { user, token, logout } = useAuth();
  const [docs, setDocs] = useState<InvoiceDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>("requested");
  const [flash, setFlash] = useState<Flash>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<InvoiceDoc | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");

  const headers = useMemo(() => ({ "Content-Type": "application/json", Authorization: `Bearer ${token}` }), [token]);

  const fetchDocs = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/one-to-one/admin/invoices`, { headers });
    return res.json();
  }, [headers]);

  // After an action: reload the list
  const load = useCallback(async () => {
    try {
      const json = await fetchDocs();
      if (json.success) setDocs(json.data);
      else setFlash({ kind: "error", text: json.message || "Could not load the documents." });
    } catch {
      setFlash({ kind: "error", text: "Could not reach the server. Please check your internet." });
    } finally {
      setLoading(false);
    }
  }, [fetchDocs]);

  useEffect(() => {
    if (!token) return;
    let off = false;
    fetchDocs()
      .then((json) => {
        if (off) return;
        if (json.success) setDocs(json.data);
        else setFlash({ kind: "error", text: json.message || "Could not load the documents." });
      })
      .catch(() => !off && setFlash({ kind: "error", text: "Could not reach the server. Please check your internet." }))
      .finally(() => !off && setLoading(false));
    return () => {
      off = true;
    };
  }, [token, fetchDocs]);

  const counts = useMemo(() => ({ requested: docs.filter((d) => d.status === "requested").length, issued: docs.filter((d) => d.status === "issued").length, rejected: docs.filter((d) => d.status === "rejected").length }), [docs]);
  const visible = docs.filter((d) => d.status === tab);

  const act = async (id: string, action: "approve" | "reject", body: object = {}): Promise<string | true> => {
    setBusyId(id);
    try {
      const res = await fetch(`${API_BASE_URL}/one-to-one/admin/invoices/${id}/${action}`, { method: "POST", headers, body: JSON.stringify(body) });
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

  const approve = async (id: string) => {
    setFlash(null);
    const r = await act(id, "approve");
    if (r !== true) setFlash({ kind: "error", text: r });
  };

  const submitReject = async () => {
    if (!rejecting) return;
    if (reason.trim().length < 3) return setReasonError("Please write a reason. The student will see it.");
    const r = await act(rejecting.id, "reject", { reason: reason.trim() });
    if (r === true) setRejecting(null);
    else setReasonError(r);
  };

  const view = async (id: string) => {
    const err = await openDocument(API_BASE_URL, token, id);
    if (err) setFlash({ kind: "error", text: err });
  };

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 lg:pl-64"
      style={{ backgroundColor: "#faf8f5", backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)", backgroundSize: "24px 24px", backgroundAttachment: "fixed" }}
    >
      <AdminNav user={user} logout={logout} />
      <main className="w-full space-y-5 px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
        <OneToOneAdminTabs />

        <div>
          <h1 className="text-xl font-black text-stone-900">Invoices and credit notes</h1>
          <p className="mt-1 text-sm text-stone-500">Nothing is issued by itself. Approve a request to give it a number. After a refund on an invoiced class, a credit note appears here for you to approve.</p>
        </div>

        {flash && (
          <Notice kind={flash.kind} onClose={() => setFlash(null)}>
            {flash.text}
          </Notice>
        )}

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

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-3xl border border-stone-200 bg-white p-10 text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin" /> Loading…
          </div>
        ) : visible.length === 0 ? (
          <EmptyState icon={ReceiptText} title="Nothing here right now" text={tab === "requested" ? "When a student asks for an invoice, or a refund needs a credit note, it appears here." : tab === "issued" ? "Approved invoices and credit notes appear here." : "Requests you rejected appear here."} />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {visible.map((d) => {
              const busy = busyId === d.id;
              const credit = d.kind === "credit_note";
              return (
                <article key={d.id} className="flex flex-col rounded-3xl border border-stone-200/90 bg-white p-4 shadow-sm sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-stone-900">{d.student?.name || d.billingName}</p>
                      {d.student?.email && (
                        <p className="flex items-center gap-1 truncate text-xs text-stone-500">
                          <Mail size={11} className="shrink-0" /> {d.student.email}
                        </p>
                      )}
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${credit ? "border-rose-200 bg-rose-50 text-rose-700" : "border-sky-200 bg-sky-50 text-sky-800"}`}>{credit ? "Credit note" : "Invoice"}</span>
                  </div>

                  <p className="mt-3 break-words text-sm font-bold text-stone-900">{d.topic || d.description}</p>
                  {d.number && <p className="mt-0.5 font-mono text-xs text-stone-600">{d.number}</p>}

                  <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-stone-50 px-3 py-2.5 text-xs">
                    <div>
                      <dt className="text-stone-500">Taxable</dt>
                      <dd className="font-bold text-stone-800">{fmtMoney(d.taxablePaise)}</dd>
                    </div>
                    <div>
                      <dt className="text-stone-500">GST {d.gstRate}%</dt>
                      <dd className="font-bold text-stone-800">{fmtMoney(d.gstPaise)}</dd>
                    </div>
                    <div>
                      <dt className="text-stone-500">{credit ? "Credited" : "Total"}</dt>
                      <dd className="font-black text-stone-900">{fmtMoney(d.totalPaise)}</dd>
                    </div>
                  </dl>

                  <div className="mt-3 space-y-0.5 text-xs text-stone-600">
                    <p>
                      <span className="text-stone-500">Billed to:</span> <strong className="break-words">{d.billingName}</strong>
                    </p>
                    {d.billingGstin && (
                      <p>
                        <span className="text-stone-500">GSTIN:</span> <span className="select-all font-mono font-semibold">{d.billingGstin}</span>
                      </p>
                    )}
                    {d.billingAddress && <p className="break-words text-stone-500">{d.billingAddress}</p>}
                    {d.reason && <p className="break-words">{d.status === "rejected" ? "Rejected: " : "Why: "}{d.reason}</p>}
                    <p className="text-[11px] text-stone-400">{d.status === "issued" ? `Issued ${fmtIst(d.issuedAt, false)}` : `Asked ${fmtIst(d.requestedAt, false)}`}</p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    {d.status === "requested" && (
                      <>
                        <button type="button" disabled={busy} onClick={() => approve(d.id)} className={`${primaryBtn} flex-1 sm:flex-none`}>
                          {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Approve and issue
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setReason("");
                            setReasonError("");
                            setRejecting(d);
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 cursor-pointer sm:flex-none"
                        >
                          <X size={15} /> Reject
                        </button>
                      </>
                    )}
                    {d.status === "issued" && (
                      <button type="button" onClick={() => view(d.id)} className={`${ghostBtn} flex-1 sm:flex-none`}>
                        <ExternalLink size={15} /> View / print
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {rejecting && (
        <Modal
          title={rejecting.kind === "credit_note" ? "Reject this credit note" : "Reject this invoice request"}
          subtitle={`${rejecting.student?.name || rejecting.billingName} · ${fmtMoney(rejecting.totalPaise)}`}
          onClose={() => busyId === null && setRejecting(null)}
          footer={
            <>
              <button type="button" onClick={() => setRejecting(null)} disabled={busyId !== null} className={ghostBtn}>
                Back
              </button>
              <button type="button" onClick={submitReject} disabled={busyId !== null} className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-black text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer">
                {busyId !== null && <Loader2 size={15} className="animate-spin" />} Reject
              </button>
            </>
          }
        >
          <label htmlFor="inv-reject-reason" className={labelCls}>
            Reason *
          </label>
          <textarea id="inv-reject-reason" className={`${fieldCls} min-h-[100px] resize-y`} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder="The student will see this message." autoFocus />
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
