"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { StudentNav, getLevelCode, getLevelRank } from "@/components/layout/StudentNav";
import { StatCardSkeleton, AdminTableSkeleton } from "@/components/ui/SkeletonLoader";
import { API_BASE_URL, getImageUrl } from "@/config/api";
import { uploadMediaFile, discardUploadedFile } from "@/utils/uploadFile";
import {
  Target,
  TrendingUp,
  DollarSign,
  Plus,
  Trash2,
  Lock,
  Sparkles,
  Award,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowUpRight,
  ShieldCheck,
  Zap,
  Loader2,
  Image as ImageIcon,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { ConfettiBlast } from "@/components/ui/ConfettiBlast";

export default function NorthstarTrackingPage() {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [salesRecords, setSalesRecords] = useState<any[]>([]);
  const [showAddSaleModal, setShowAddSaleModal] = useState(false);
  const getLocalTodayDate = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };
  const todayStr = getLocalTodayDate();

  const [saleForm, setSaleForm] = useState({
    amount: "",
    productName: "",
    date: getLocalTodayDate(),
    imageUrl: "",
  });
  const [saleImages, setSaleImages] = useState<Record<string, string>>({});
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState("");
  const [dateError, setDateError] = useState("");
  const [savingSale, setSavingSale] = useState(false);
  const [deletingSaleId, setDeletingSaleId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "rejected" | "approved">("all");
  const [celebrationModal, setCelebrationModal] = useState<{
    type: "submitted" | "approved";
    productName: string;
    amount?: number | string;
  } | null>(null);

  const targetMonthlyGoal = 300000; // ₹3 Lakh target roadmap

  const fetchStudentData = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      window.location.href = "/login";
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/dashboard/student`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const data = await res.json();
      setStats(data);
      if (Array.isArray(data.salesRecords)) {
        setSalesRecords(data.salesRecords);

        // Check for newly approved sales to celebrate with +100 XP popup
        try {
          const storageKey = `northstar_celebrated_approved_${user?.id || "student"}`;
          const rawStored = localStorage.getItem(storageKey);
          const approvedList = data.salesRecords.filter(
            (r: any) => r.status === "approved"
          );

          if (rawStored === null) {
            // First visit: seed existing approved IDs so old records don't pop up
            const existingIds = approvedList.map((r: any) => String(r.id));
            localStorage.setItem(storageKey, JSON.stringify(existingIds));
          } else {
            const celebratedIds: string[] = JSON.parse(rawStored || "[]");
            const newlyApproved = approvedList.find(
              (r: any) => !celebratedIds.includes(String(r.id))
            );
            if (newlyApproved) {
              const updatedIds = Array.from(
                new Set([...celebratedIds, ...approvedList.map((r: any) => String(r.id))])
              );
              localStorage.setItem(storageKey, JSON.stringify(updatedIds));
              setCelebrationModal({
                type: "approved",
                productName: newlyApproved.productName,
                amount: newlyApproved.amount,
              });
            }
          }
        } catch { }
      }
    } catch (_) { }
    setLoading(false);
  };

  useEffect(() => {
    fetchStudentData();
    try {
      const saved = localStorage.getItem("northstar_sale_images");
      if (saved) setSaleImages(JSON.parse(saved));
    } catch { }

    const handleFocus = () => {
      fetchStudentData();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        fetchStudentData();
      }
    };
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const handleSaleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setImageError("Image must be smaller than 10MB");
      return;
    }
    setUploadingImage(true);
    setImageError("");
    const token = localStorage.getItem("token");
    try {
      const { url } = await uploadMediaFile(file, token);
      setSaleForm((prev) => ({ ...prev, imageUrl: url }));
    } catch (err: any) {
      setImageError(err?.message || "Failed to upload image. Please try again.");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleLogout = () => {
    logout();
  };

  const handleAddSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleForm.amount || !saleForm.productName) return;
    if (!saleForm.date || saleForm.date > todayStr) {
      setDateError("Future dates are not allowed. Please select today or a past date.");
      return;
    }
    if (!saleForm.imageUrl) {
      setImageError("Please upload a product image.");
      return;
    }

    setSavingSale(true);
    setImageError("");
    setDateError("");

    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`${API_BASE_URL}/dashboard/student/sales`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(saleForm),
      });

      const result = await res.json();
      if (result.success) {
        if (saleForm.imageUrl && result.record?.id) {
          const updatedImages = { ...saleImages, [result.record.id]: saleForm.imageUrl };
          setSaleImages(updatedImages);
          try {
            localStorage.setItem("northstar_sale_images", JSON.stringify(updatedImages));
          } catch { }
        }
        const submittedProductName = saleForm.productName;
        const submittedAmount = saleForm.amount;
        setSaleForm({
          amount: "",
          productName: "",
          date: getLocalTodayDate(),
          imageUrl: "",
        });
        setImageError("");
        setShowAddSaleModal(false);
        setCelebrationModal({
          type: "submitted",
          productName: submittedProductName,
          amount: submittedAmount,
        });
        fetchStudentData();
      } else {
        setImageError(result.message || "Failed to submit sale.");
      }
    } catch (_) { }
    setSavingSale(false);
  };

  const handleDeleteSale = async (id: string) => {
    if (!confirm("Are you sure you want to delete this sales entry?")) return;

    setDeletingSaleId(id);
    const token = localStorage.getItem("token");
    try {
      await fetch(`${API_BASE_URL}/dashboard/student/sales/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (saleImages[id]) {
        const updatedImages = { ...saleImages };
        delete updatedImages[id];
        setSaleImages(updatedImages);
        try {
          localStorage.setItem("northstar_sale_images", JSON.stringify(updatedImages));
        } catch { }
      }
      fetchStudentData();
    } catch (_) {
    } finally {
      setDeletingSaleId(null);
    }
  };

  const effectiveLevel = user?.membershipLevel || stats?.membershipLevel || user?.rank;
  const studentLevelCode = getLevelCode(effectiveLevel, stats?.points || 0);
  const isAccessible = getLevelRank(studentLevelCode) >= 3;

  const approvedSales = salesRecords.filter(
    (r) => r.status !== "pending" && r.status !== "rejected"
  );
  const totalRevenue = approvedSales.reduce((acc, r) => acc + (parseFloat(r.amount) || 0), 0);
  const goalPercent = Math.min(100, Math.round((totalRevenue / targetMonthlyGoal) * 100));

  const sortedSales = [...salesRecords].reverse().sort((a, b) => {
    if (a.createdAt && b.createdAt) {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    return 0;
  });

  const filteredSales = sortedSales.filter((sale) => {
    const normalizedStatus =
      sale.status === "pending"
        ? "pending"
        : sale.status === "rejected"
          ? "rejected"
          : "approved";
    return statusFilter === "all" || normalizedStatus === statusFilter;
  });

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 font-sans transition-colors lg:pl-64"
      style={{
        backgroundColor: "#faf8f5",
        backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)",
        backgroundSize: "24px 24px",
        backgroundAttachment: "fixed",
      }}
    >
      <StudentNav
        user={user || stats}
        level={effectiveLevel || "Fast Track (L0)"}
        points={stats?.points || 0}
        logout={handleLogout}
        notifications={stats?.notifications}
      />

      <main className="w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Actions Bar - Left Aligned */}
        {isAccessible && (
          <div className="flex flex-wrap items-center justify-start gap-4 mb-6">
            <button
              onClick={() => setShowAddSaleModal(true)}
              className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white font-bold text-xs md:text-sm h-11 px-6 rounded-2xl shadow-md shadow-[#c4431d]/20 transition-all hover:scale-105 cursor-pointer"
            >
              <Plus size={16} /> Log New Client Sale (+100 XP)
            </button>
          </div>
        )}

        {/* Level Lock Check */}
        {!isAccessible ? (
          <div className="rounded-3xl border border-[#ecdccb] bg-white/95 p-8 md:p-12 text-center max-w-2xl mx-auto shadow-2xl">
            <div className="size-16 rounded-3xl bg-[#fde5d6] border border-[#f5ded0] flex items-center justify-center text-[#942008] mx-auto mb-4">
              <Lock size={32} />
            </div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#942008] block mb-1">
              Level 3 (Diamond Membership) Required
            </span>
            <h2 className="text-2xl font-black text-stone-900 mb-3">
              Northstar Tracking Engine is Locked
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed mb-6">
              The full commercial revenue tracker, client conversion analytics, and 90-day milestone scorecards are exclusive to <strong>Level 3 (Diamond Membership)</strong> and <strong>Level 3+ (Masters Club)</strong> members.
            </p>
            <div className="rounded-2xl border border-stone-200 bg-[#faf8f5] p-4 mb-6 text-left">
              <div className="flex justify-between text-xs font-bold text-stone-600">
                <span>Your Current Membership:</span>
                <span className="text-[#942008] font-bold">{stats?.membershipLevel || "L0 Fast Track"}</span>
              </div>
            </div>
            <Link
              href="/student/courses"
              className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white font-bold text-sm h-11 px-8 rounded-xl shadow-md shadow-[#c4431d]/20 hover:scale-105 transition-all"
            >
              Explore Available Courses
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {loading ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCardSkeleton />
                  <StatCardSkeleton />
                  <StatCardSkeleton />
                  <StatCardSkeleton />
                </div>
                <AdminTableSkeleton rows={5} cols={4} />
              </div>
            ) : (
              <>
                {/* Northstar KPI Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="rounded-3xl border border-stone-200 bg-white/95 p-6 shadow-xl">
                    <div className="flex items-center justify-between text-stone-500 text-xs font-bold uppercase mb-2">
                      <span>Total Revenue Logged</span>
                      <DollarSign size={16} className="text-emerald-400" />
                    </div>
                    <p className="text-3xl font-black text-stone-900">₹{totalRevenue.toLocaleString()}</p>
                    <p className="text-xs text-emerald-400 mt-1 font-semibold">Real client transactions</p>
                  </div>

                  <div className="rounded-3xl border border-stone-200 bg-white/95 p-6 shadow-xl">
                    <div className="flex items-center justify-between text-stone-500 text-xs font-bold uppercase mb-2">
                      <span>Northstar Target</span>
                      <Target size={16} className="text-[#942008]" />
                    </div>
                    <p className="text-3xl font-black text-stone-900">₹3,00,000</p>
                    <p className="text-xs text-stone-500 mt-1">Monthly business ambition</p>
                  </div>

                  <div className="rounded-3xl border border-stone-200 bg-white/95 p-6 shadow-xl">
                    <div className="flex items-center justify-between text-stone-500 text-xs font-bold uppercase mb-2">
                      <span>Total Custom Orders</span>
                      <Layers size={16} className="text-cyan-400" />
                    </div>
                    <p className="text-3xl font-black text-stone-900">{approvedSales.length}</p>
                    <p className="text-xs text-cyan-400 mt-1 font-semibold">Approved customer sales</p>
                  </div>

                  <div className="rounded-3xl border border-stone-200 bg-white/95 p-6 shadow-xl">
                    <div className="flex items-center justify-between text-stone-500 text-xs font-bold uppercase mb-2">
                      <span>Average Order Value</span>
                      <TrendingUp size={16} className="text-amber-400" />
                    </div>
                    <p className="text-3xl font-black text-stone-900">
                      ₹{approvedSales.length > 0 ? Math.round(totalRevenue / approvedSales.length).toLocaleString() : "0"}
                    </p>
                    <p className="text-xs text-amber-400 mt-1 font-semibold">Per approved order</p>
                  </div>
                </div>

                {/* Target Progress Bar */}
                <div className="rounded-3xl border border-stone-200 bg-white/95 p-6 sm:p-8 shadow-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <h3 className="text-lg font-black text-stone-900">Roadmap Milestone Progress</h3>
                      <p className="text-xs text-stone-500">Current progress toward ₹3 Lakh/Month target</p>
                    </div>
                    <span className="text-xl font-black text-[#942008]">{goalPercent}% Reached</span>
                  </div>
                  <div className="h-4 overflow-hidden rounded-full bg-[#faf8f5] p-0.5 border border-stone-200">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#942008] via-[#c4431d] to-emerald-500 transition-all duration-1000"
                      style={{ width: `${Math.max(2, goalPercent)}%` }}
                    ></div>
                  </div>
                </div>

                {/* Sales Table */}
                <div className="rounded-3xl border border-stone-200 bg-white/95 p-6 sm:p-8 shadow-xl">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h3 className="text-lg font-black text-stone-900">Logged Client Orders</h3>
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
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${statusFilter === tab.key
                            ? "bg-[#c4431d] text-white shadow-xs"
                            : "bg-stone-100 hover:bg-stone-200 text-stone-600"
                            }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {salesRecords.length === 0 ? (
                    <div className="text-center py-12 border border-dashed border-stone-200 rounded-2xl">
                      <p className="text-stone-500 text-sm mb-3">No sales logged yet. Start recording your custom resin orders!</p>
                      <button
                        onClick={() => setShowAddSaleModal(true)}
                        className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white font-bold text-xs h-9 px-4 rounded-xl"
                      >
                        <Plus size={14} /> Log First Sale
                      </button>
                    </div>
                  ) : filteredSales.length === 0 ? (
                    <div className="text-center py-10 border border-dashed border-stone-200 rounded-2xl text-stone-400 text-sm font-medium">
                      No {statusFilter} products found.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-stone-200 text-xs font-bold text-stone-500 uppercase">
                            <th className="pb-3">Product Name / Commission</th>
                            <th className="pb-3">Date</th>
                            <th className="pb-3">Amount</th>
                            <th className="pb-3">Status</th>
                            <th className="pb-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {filteredSales.map((sale) => (
                            <tr key={sale.id} className="hover:bg-stone-100/30 transition-colors">
                              <td className="py-4 font-semibold text-stone-900">
                                <div className="flex items-center gap-3">
                                  {(sale.imageUrl || saleImages[sale.id]) && (
                                    <img
                                      src={getImageUrl(sale.imageUrl || saleImages[sale.id])}
                                      alt={sale.productName}
                                      className="w-10 h-10 rounded-xl object-cover border border-stone-200 shrink-0"
                                    />
                                  )}
                                  <span>{sale.productName}</span>
                                </div>
                              </td>
                              <td className="py-4 text-xs text-stone-500">
                                {sale.date ? new Date(sale.date).toLocaleDateString("en-IN") : "Recent"}
                              </td>
                              <td className="py-4 font-black text-emerald-400">
                                ₹{parseFloat(sale.amount).toLocaleString()}
                              </td>
                              <td className="py-4">
                                {sale.status === "rejected" ? (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-600 border border-rose-200">
                                    Rejected
                                  </span>
                                ) : sale.status === "pending" ? (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                    Pending Approval
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Approved (+100 XP)
                                  </span>
                                )}
                              </td>
                              <td className="py-4 text-right">
                                <button
                                  onClick={() => handleDeleteSale(sale.id)}
                                  disabled={deletingSaleId === sale.id}
                                  className="text-stone-400 hover:text-red-400 p-1.5 transition-colors cursor-pointer disabled:opacity-50"
                                  title="Delete entry"
                                >
                                  {deletingSaleId === sale.id ? (
                                    <Loader2 size={15} className="animate-spin text-red-500" />
                                  ) : (
                                    <Trash2 size={15} />
                                  )}
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* Add Sale Modal */}
        {showAddSaleModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#faf8f5]/80 backdrop-blur-md">
            <div className="relative w-full max-w-md rounded-3xl border border-[#ecdccb] bg-white/95 p-6 sm:p-8 shadow-2xl text-stone-900">
              <h3 className="text-xl font-black text-stone-900 mb-2">Log New Client Sale</h3>
              <p className="text-xs text-stone-500 mb-6">
                Record your real custom resin commissions with a product photo. You earn +100 XP once approved by Admin!
              </p>

              <form onSubmit={handleAddSale} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-600">Product / Commission Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 18-inch Geode Wall Clock"
                    value={saleForm.productName}
                    onChange={(e) => setSaleForm({ ...saleForm, productName: e.target.value })}
                    className="flex h-11 w-full rounded-xl border border-stone-200 bg-[#faf8f5] px-4 text-sm text-stone-900 placeholder-slate-500 focus:border-[#c4431d] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-600">Sale Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 5500"
                    value={saleForm.amount}
                    onChange={(e) => setSaleForm({ ...saleForm, amount: e.target.value })}
                    className="flex h-11 w-full rounded-xl border border-stone-200 bg-[#faf8f5] px-4 text-sm text-stone-900 placeholder-slate-500 focus:border-[#c4431d] focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-600">Date</label>
                  <input
                    type="date"
                    required
                    max={todayStr}
                    value={saleForm.date}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val && val > todayStr) {
                        setDateError("Future dates are not allowed. Please select today or a past date.");
                        return;
                      }
                      setDateError("");
                      setSaleForm({ ...saleForm, date: val });
                    }}
                    className={`flex h-11 w-full rounded-xl border bg-[#faf8f5] px-4 text-sm text-stone-900 placeholder-slate-500 focus:border-[#c4431d] focus:outline-none ${dateError ? "border-rose-500" : "border-stone-200"
                      }`}
                  />
                  {dateError && (
                    <p className="text-xs font-semibold text-rose-600">{dateError}</p>
                  )}
                </div>

                {/* Product Image / Media Upload (Required) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-stone-600 flex items-center gap-1.5">
                    <ImageIcon size={13} className="text-[#c4431d]" />
                    <span>Product Image / Media <span className="text-red-500">*</span></span>
                  </label>

                  {saleForm.imageUrl ? (
                    <div className="relative rounded-xl border border-stone-200 bg-[#faf8f5] p-2">
                      <button
                        type="button"
                        onClick={() => {
                          discardUploadedFile(saleForm.imageUrl, localStorage.getItem("token"));
                          setSaleForm((prev) => ({ ...prev, imageUrl: "" }));
                        }}
                        className="absolute right-3 top-3 w-7 h-7 rounded-full bg-white/90 hover:bg-white text-stone-600 hover:text-stone-900 flex items-center justify-center shadow-sm cursor-pointer"
                        title="Remove image"
                      >
                        <X size={14} />
                      </button>
                      <img
                        src={getImageUrl(saleForm.imageUrl)}
                        alt="Product preview"
                        className="w-full max-h-40 object-cover rounded-lg"
                      />
                    </div>
                  ) : (
                    <label className="relative flex flex-col items-center justify-center gap-1.5 w-full rounded-xl border border-dashed border-stone-300 bg-[#faf8f5] hover:border-[#c4431d] px-4 py-4 text-center cursor-pointer transition-colors">
                      {uploadingImage ? (
                        <div className="flex items-center gap-2 text-xs font-bold text-[#c4431d]">
                          <Loader2 size={15} className="animate-spin" />
                          <span>Uploading image...</span>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-1.5 text-xs font-bold text-[#942008]">
                            <Upload size={14} />
                            <span>Upload Product Image</span>
                          </div>
                          <span className="text-[11px] text-stone-400">PNG, JPG, WEBP up to 10MB</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingImage}
                        onChange={handleSaleImageUpload}
                        className="hidden"
                      />
                    </label>
                  )}

                  {imageError && (
                    <p className="text-xs font-semibold text-rose-600">{imageError}</p>
                  )}
                </div>

                <div className="flex items-center gap-3 pt-4">
                  <button
                    type="submit"
                    disabled={savingSale || uploadingImage || !saleForm.imageUrl}
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white font-black text-sm h-11 rounded-xl shadow-lg hover:scale-105 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {savingSale && <Loader2 size={16} className="animate-spin" />}
                    {savingSale ? "Submitting..." : "Submit Sale for Approval"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddSaleModal(false)}
                    className="border border-stone-300 bg-stone-100 text-stone-600 font-semibold text-sm h-11 px-5 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* White Celebration Popup (Submitted / Admin Approved) with Confetti Blast */}
        {celebrationModal && (
          <>
            <ConfettiBlast />
            <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-stone-900/50 backdrop-blur-sm animate-in fade-in duration-200">
              <div className="relative w-full max-w-md rounded-3xl border border-[#ecdccb] bg-white p-6 sm:p-8 shadow-2xl text-stone-900 text-center animate-in zoom-in-95 duration-200">
                <button
                  type="button"
                  onClick={() => setCelebrationModal(null)}
                  aria-label="Close"
                  className="absolute right-4 top-4 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>

                <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-4">
                  {celebrationModal.type === "approved" ? (
                    <Award size={28} />
                  ) : (
                    <CheckCircle2 size={28} />
                  )}
                </div>

                {celebrationModal.type === "submitted" ? (
                  <>
                    <h3 className="text-xl font-black text-stone-900">
                      Sale Submitted Successfully!
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 mt-2 leading-relaxed">
                      Your product{" "}
                      <span className="font-bold text-stone-900">
                        &quot;{celebrationModal.productName}&quot;
                      </span>{" "}
                      has been sent for admin review.
                    </p>
                    <div className="mt-4 p-3.5 rounded-2xl bg-[#fff5ee] border border-[#f5ded0] text-[#942008] text-xs sm:text-sm font-bold">
                      You will receive{" "}
                      <span className="px-2 py-0.5 rounded-md bg-white border border-[#f5ded0] font-black text-[#c4431d]">
                        +100 XP
                      </span>{" "}
                      once approved by Admin!
                    </div>
                  </>
                ) : (
                  <>
                    <h3 className="text-xl font-black text-stone-900">
                      Product Approved by Admin!
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-600 mt-2 leading-relaxed">
                      Your logged sale{" "}
                      <span className="font-bold text-stone-900">
                        &quot;{celebrationModal.productName}&quot;
                      </span>
                      {celebrationModal.amount
                        ? ` (₹${parseFloat(String(celebrationModal.amount)).toLocaleString("en-IN")})`
                        : ""}{" "}
                      has been approved by Admin.
                    </p>
                    <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-bold">
                      Congratulations! You earned{" "}
                      <span className="px-2 py-0.5 rounded-md bg-white border border-emerald-300 font-black text-emerald-700">
                        +100 XP
                      </span>{" "}
                      on your profile.
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setCelebrationModal(null)}
                  className="mt-6 w-full py-3 rounded-xl bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white font-bold text-sm shadow-md cursor-pointer transition-all"
                >
                  Awesome, Got It!
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
