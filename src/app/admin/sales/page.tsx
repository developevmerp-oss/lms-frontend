"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import { IndianRupee, Trash2, TrendingUp, BarChart2, Info, ShieldCheck, Loader2, CheckCircle2, XCircle, X } from "lucide-react";

import { AdminTableSkeleton } from "@/components/ui/SkeletonLoader";
import { API_BASE_URL, getImageUrl } from "@/config/api";

export default function AdminSalesRecords() {
  const { token, user, logout } = useAuth();
  const [students, setStudents] = useState<any[]>([]);
  const [allSales, setAllSales] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStudentId, setSelectedStudentId] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "rejected" | "approved">("all");
  const [successMsg, setSuccessMsg] = useState("");
  const [deletingSaleId, setDeletingSaleId] = useState<string | null>(null);
  const [processingSaleId, setProcessingSaleId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);

  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const API = API_BASE_URL;

  const fetchData = async () => {
    try {
      const [salesRes, studentsRes] = await Promise.all([
        fetch(`${API}/admin/sales`, { headers }),
        fetch(`${API}/admin/students/summary`, { headers }),
      ]);
      const salesData = await salesRes.json();
      const studentsData = await studentsRes.json();

      if (Array.isArray(studentsData)) {
        setStudents(studentsData);
      }
      if (Array.isArray(salesData)) {
        setAllSales(salesData);
      }
    } catch (err) { console.error(err); }
    setIsLoading(false);
  };

  useEffect(() => { if (token) fetchData(); }, [token]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 3000);
  };

  const deleteSale = async (recordId: string) => {
    if (!confirm("Delete this sales record from the platform?")) return;
    setDeletingSaleId(recordId);
    try {
      await fetch(`${API}/admin/sales/${recordId}`, { method: 'DELETE', headers });
      await fetchData();
      showSuccess("Sales record deleted!");
    } catch (_) {
    } finally {
      setDeletingSaleId(null);
    }
  };

  const approveSale = async (recordId: string) => {
    setProcessingSaleId(recordId);
    try {
      const res = await fetch(`${API}/admin/sales/${recordId}/approve`, { method: 'PUT', headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        await fetchData();
        showSuccess(data?.message || "Sale approved and +100 XP awarded!");
      }
    } catch (_) {
    } finally {
      setProcessingSaleId(null);
    }
  };

  const rejectSale = async (recordId: string) => {
    setProcessingSaleId(recordId);
    try {
      const res = await fetch(`${API}/admin/sales/${recordId}/reject`, { method: 'PUT', headers });
      if (res.ok) {
        await fetchData();
        showSuccess("Sales record rejected.");
      }
    } catch (_) {
    } finally {
      setProcessingSaleId(null);
    }
  };

  const isApprovedSale = (s: any) => s.status !== "pending" && s.status !== "rejected";
  const sortedSales = [...allSales].sort((a, b) => {
    const aPending = a.status === "pending" ? 0 : 1;
    const bPending = b.status === "pending" ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;
    return (
      new Date(b.createdAt || b.date || 0).getTime() -
      new Date(a.createdAt || a.date || 0).getTime()
    );
  });
  const displayedSales = sortedSales.filter((s) => {
    const matchesStudent = selectedStudentId === "all" || s.studentId === selectedStudentId;
    const normalizedStatus =
      s.status === "pending" ? "pending" : s.status === "rejected" ? "rejected" : "approved";
    const matchesStatus = statusFilter === "all" || normalizedStatus === statusFilter;
    return matchesStudent && matchesStatus;
  });
  const approvedDisplayedSales = displayedSales.filter(isApprovedSale);
  const approvedAllSales = allSales.filter(isApprovedSale);
  const totalRevenue = approvedDisplayedSales.reduce((sum, s) => sum + (s.amount || 0), 0);
  const totalAll = approvedAllSales.reduce((sum, s) => sum + (s.amount || 0), 0);
  const avgSale = approvedDisplayedSales.length > 0 ? totalRevenue / approvedDisplayedSales.length : 0;

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 transition-colors lg:pl-64"
      style={{
        backgroundColor: "#faf8f5",
        backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)",
        backgroundSize: "24px 24px",
        backgroundAttachment: "fixed",
      }}
    >
      <AdminNav user={user} logout={logout} />

      <main className="w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {successMsg && (
          <div className="mb-6">
            <span className="bg-green-500/10 border border-green-500/30 text-green-400 text-sm font-bold px-4 py-2 rounded-full inline-block">
              ✓ {successMsg}
            </span>
          </div>
        )}

        {/* Info Note: Student Self-Reporting */}
        <div className="mb-6 p-4 rounded-2xl bg-[#fff5ee] border border-[#f5ded0] text-[#942008] text-xs md:text-sm font-semibold flex items-center gap-3">
          <Info size={18} className="text-[#c4431d] shrink-0" />
          <span>
            <strong>Student Self-Reported Sales:</strong> Revenue records are entered directly by students through the <strong>Northstar Tracking System (/student/northstar)</strong> and the <strong>Win Wall</strong>. Admin has read-only oversight with moderation controls.
          </span>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Platform Revenue", value: `₹${totalAll.toLocaleString('en-IN')}`, color: "text-green-400", icon: <TrendingUp size={20} /> },
            { label: "Filtered Revenue", value: `₹${totalRevenue.toLocaleString('en-IN')}`, color: "text-stone-900", icon: <IndianRupee size={20} /> },
            { label: "Total Transactions", value: displayedSales.length, color: "text-[#c4431d]", icon: <BarChart2 size={20} /> },
            { label: "Avg Sale Value", value: `₹${Math.round(avgSale).toLocaleString('en-IN')}`, color: "text-blue-400", icon: <IndianRupee size={20} /> },
          ].map(stat => (
            <div key={stat.label} className="bg-white/95 border border-[#ecdccb] rounded-2xl p-5 shadow-[0_4px_16px_-4px_rgba(45,30,15,0.06)]">
              <div className="flex items-center gap-2 text-stone-500 text-sm mb-2 font-semibold">
                {stat.icon} {stat.label}
              </div>
              <p className={`text-2xl font-black ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <span className="text-stone-600 text-sm font-bold">Filter by student:</span>
            <select value={selectedStudentId} onChange={e => setSelectedStudentId(e.target.value)}
              className="bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-2 text-stone-900 text-sm outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors">
              <option value="all">All Students ({allSales.length} total entries)</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { key: "all", label: "All" },
                { key: "pending", label: "Pending" },
                { key: "rejected", label: "Rejected" },
                { key: "approved", label: "Approved" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  statusFilter === tab.key
                    ? "bg-[#c4431d] text-white shadow-xs"
                    : "bg-white border border-stone-200 hover:bg-stone-50 text-stone-600"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sales Table */}
        <div className="bg-white/95 border border-[#ecdccb] rounded-3xl overflow-hidden shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)]">
          <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-[#fcfaf7] border-b border-stone-200 text-xs font-bold text-stone-600 uppercase tracking-wider">
            <div className="col-span-3">Product / Commission</div>
            <div className="col-span-2">Student</div>
            <div className="col-span-2 text-right">Amount</div>
            <div className="col-span-2">Date</div>
            <div className="col-span-1">Status</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>

          {isLoading ? (
            <AdminTableSkeleton rows={5} cols={6} />
          ) : displayedSales.length === 0 ? (
            <div className="p-12 text-center text-stone-400 font-medium">No sales records found.</div>
          ) : (
            <div className="divide-y divide-stone-100">
              {displayedSales.map(s => (
                <div key={s.id} className="grid grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-[#fff5ee]/60 transition-colors">
                  <div className="col-span-3 font-semibold text-stone-900 flex items-center gap-3 min-w-0">
                    {s.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewImage({ url: getImageUrl(s.imageUrl), title: s.productName })}
                        className="shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                        title="Click to preview product image"
                      >
                        <img
                          src={getImageUrl(s.imageUrl)}
                          alt={s.productName}
                          className="w-10 h-10 rounded-xl object-cover border border-stone-200"
                        />
                      </button>
                    )}
                    <span className="truncate">{s.productName}</span>
                  </div>
                  <div className="col-span-2 flex items-center gap-2 min-w-0">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#942008] via-[#c4431d] to-[#ea580c] flex items-center justify-center text-xs font-bold text-white shadow-xs shrink-0">
                      {s.studentName?.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-stone-700 text-sm font-semibold truncate">{s.studentName}</span>
                  </div>
                  <div className="col-span-2 text-right font-black text-green-400">₹{(s.amount || 0).toLocaleString('en-IN')}</div>
                  <div className="col-span-2 text-stone-500 text-sm">
                    {s.date ? new Date(s.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                  </div>
                  <div className="col-span-1">
                    {s.status === 'rejected' ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-600 border border-rose-200">
                        Rejected
                      </span>
                    ) : s.status === 'pending' ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        Pending
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Approved
                      </span>
                    )}
                  </div>
                  <div className="col-span-2 flex items-center justify-end gap-1.5">
                    {s.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => approveSale(s.id)}
                          disabled={processingSaleId === s.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                          title="Approve & Award +100 XP"
                        >
                          {processingSaleId === s.id ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectSale(s.id)}
                          disabled={processingSaleId === s.id}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                          title="Reject Sale"
                        >
                          <XCircle size={13} />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => deleteSale(s.id)}
                      disabled={deletingSaleId === s.id}
                      className="text-stone-400 hover:text-rose-600 transition-colors p-1.5 cursor-pointer disabled:opacity-50"
                      title="Delete entry"
                    >
                      {deletingSaleId === s.id ? (
                        <Loader2 size={16} className="animate-spin text-rose-600" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {displayedSales.length > 0 && (
            <div className="px-6 py-4 bg-[#fcfaf7] border-t border-stone-200 flex justify-between items-center">
              <span className="text-stone-500 font-bold">{displayedSales.length} transactions</span>
              <span className="font-black text-stone-900 text-lg">Total: ₹{totalRevenue.toLocaleString('en-IN')}</span>
            </div>
          )}
        </div>
      </main>

      {/* Product Image Preview Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-xl w-full p-5 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-stone-100">
              <h3 className="text-base font-black text-stone-900 truncate">{previewImage.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 hover:bg-stone-100 rounded-full text-stone-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden border border-stone-200 bg-stone-50 flex items-center justify-center">
              <img src={previewImage.url} alt={previewImage.title} className="w-full h-auto max-h-[70vh] object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
