"use client";

import React, { useEffect, useState, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import {
  ShoppingBag,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  Upload,
  Image as ImageIcon,
  Gift,
  Star,
  Search,
  X,
  AlertTriangle,
  ChevronDown,
  Loader2,
  Bell,
  LockOpen,
} from "lucide-react";
import { CardGridSkeleton } from "@/components/ui/SkeletonLoader";
import { API_BASE_URL } from "@/config/api";
import { uploadMediaFile } from "@/utils/uploadFile";

interface RewardItem {
  id: string;
  title: string;
  description: string;
  pointCost: number;
  imageUrl?: string;
  createdAt?: string;
}

interface RewardRedemptionItem {
  id: string;
  userId: string;
  rewardId: string;
  rewardTitle: string;
  pointCost: number;
  isReadByAdmin: boolean;
  createdAt: string;
  student?: {
    id: string;
    name?: string;
    email?: string;
    phone?: string;
    membershipLevel?: string;
    avatarUrl?: string;
    points?: number;
    xpPoints?: number;
  } | null;
  reward?: {
    id: string;
    title: string;
    imageUrl?: string;
    pointCost: number;
  } | null;
}

interface UnlockedRewardItem {
  id: string;
  userId: string;
  rewardId: string;
  rewardTitle: string;
  pointCost: number;
  studentPoints: number;
  canRedeem: boolean;
  alreadyRedeemed: boolean;
  student?: {
    id: string;
    name?: string;
    email?: string;
    phone?: string;
    membershipLevel?: string;
    avatarUrl?: string;
  } | null;
  reward?: {
    id: string;
    title: string;
    imageUrl?: string;
    pointCost: number;
  } | null;
}

interface RedemptionSummary {
  totalRedeemed: number;
  totalUnlocked: number;
  unreadCount: number;
  totalPointsRedeemed: number;
}

const CATEGORY_OPTIONS = [
  "All Rewards",
  "Physical Merch Kit",
  "Stationery & Journals",
  "Mentoring Call",
  "Discount Vouchers",
  "Live Event & Certificates",
];

export default function AdminRewardsManager() {
  const { token, user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<"catalog" | "claims">("catalog");
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Rewards");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Student Claims / Redemptions & Unlocked State
  const [redemptions, setRedemptions] = useState<RewardRedemptionItem[]>([]);
  const [unlockedItems, setUnlockedItems] = useState<UnlockedRewardItem[]>([]);
  const [claimsSummary, setClaimsSummary] = useState<RedemptionSummary>({
    totalRedeemed: 0,
    totalUnlocked: 0,
    unreadCount: 0,
    totalPointsRedeemed: 0,
  });
  const [isLoadingClaims, setIsLoadingClaims] = useState(false);
  const [claimTypeFilter, setClaimTypeFilter] = useState<"all" | "redeemed" | "unlocked">("all");
  const [claimSearchQuery, setClaimSearchQuery] = useState<string>("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RewardItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    pointCost: 1500,
    imageUrl: "",
  });

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(""), 3500);
  };

  const showError = (msg: string) => {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(""), 3500);
  };

  const fetchRewards = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/rewards`, { headers });
      const data = await res.json();
      if (Array.isArray(data)) {
        setRewards(data);
      }
    } catch (err) {
      console.error("Error fetching rewards:", err);
      showError("Failed to fetch merchandise catalog");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchRedemptions = async () => {
    if (!token) return;
    setIsLoadingClaims(true);
    try {
      const res = await fetch(`${API_BASE_URL}/rewards/admin/redemptions`, { headers });
      const data = await res.json();
      if (res.ok) {
        if (Array.isArray(data?.redemptions)) setRedemptions(data.redemptions);
        if (Array.isArray(data?.unlocked)) setUnlockedItems(data.unlocked);
        if (data?.summary) setClaimsSummary(data.summary);
      }
    } catch (err) {
      console.error("Error fetching reward redemptions:", err);
      showError("Failed to fetch student reward data");
    } finally {
      setIsLoadingClaims(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "claims") {
        setActiveTab("claims");
      }
    }
  }, []);

  useEffect(() => {
    if (token) {
      fetchRewards();
      fetchRedemptions();
    }
  }, [token]);

  const handleMarkAllClaimsRead = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/rewards/admin/redemptions/mark-read`, {
        method: "PATCH",
        headers,
      });
      if (res.ok) {
        setRedemptions((prev) => prev.map((r) => ({ ...r, isReadByAdmin: true })));
        setClaimsSummary((prev) => ({ ...prev, unreadCount: 0 }));
        showSuccess("All reward redemptions marked as noticed");
      }
    } catch (err) {
      console.error("Error marking claims read:", err);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Handle File Upload to Cloudinary
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      showError("Image file size must be less than 15MB");
      return;
    }

    try {
      const { url } = await uploadMediaFile(file, token);
      setFormData((prev) => ({ ...prev, imageUrl: url }));
      showSuccess("Featured merch image uploaded to Cloudinary successfully!");
    } catch (err: any) {
      showError(`Upload failed: ${err.message || 'Unknown error'}`);
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      title: "",
      description: "",
      pointCost: 1500,
      imageUrl: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=600&q=80",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: RewardItem) => {
    setEditingItem(item);
    setFormData({
      title: item.title,
      description: item.description,
      pointCost: item.pointCost,
      imageUrl: item.imageUrl || "",
    });
    setIsModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.description.trim()) {
      showError("Title and Description are required");
      return;
    }

    setIsSubmitting(true);
    try {
      const url = editingItem
        ? `${API_BASE_URL}/rewards/${editingItem.id}`
        : `${API_BASE_URL}/rewards`;
      const method = editingItem ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (res.ok) {
        showSuccess(
          editingItem
            ? `Merch item "${formData.title}" updated successfully!`
            : `New merch item "${formData.title}" added to store!`
        );
        setIsModalOpen(false);
        fetchRewards();
      } else {
        showError(data.message || "Failed to save item");
      }
    } catch (err: any) {
      showError(err.message || "An error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteItem = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}" from the Merch Store?`)) return;
    setDeletingId(id);
    try {
      const res = await fetch(`${API_BASE_URL}/rewards/${id}`, {
        method: "DELETE",
        headers,
      });

      if (res.ok) {
        showSuccess(`Merch item "${title}" removed from store`);
        fetchRewards();
      } else {
        showError("Failed to delete item");
      }
    } catch (err: any) {
      showError(err.message || "An error occurred");
    } finally {
      setDeletingId(null);
    }
  };

  const filteredRewards = rewards.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.id.toLowerCase().includes(searchQuery.toLowerCase());

    if (selectedCategory === "All Rewards") return matchesSearch;
    return (
      matchesSearch &&
      (r.title.toLowerCase().includes(selectedCategory.toLowerCase()) ||
        r.description.toLowerCase().includes(selectedCategory.toLowerCase()))
    );
  });

  const xpCosts = rewards.map((r) => r.pointCost);
  const minXP = xpCosts.length > 0 ? Math.min(...xpCosts).toLocaleString() : "0";
  const maxXP = xpCosts.length > 0 ? Math.max(...xpCosts).toLocaleString() : "0";

  const combinedClaimRows = React.useMemo(() => {
    const q = claimSearchQuery.trim().toLowerCase();
    const matchesSearch = (item: {
      rewardTitle?: string;
      student?: { name?: string; email?: string; phone?: string } | null;
    }) => {
      if (!q) return true;
      return (
        item.rewardTitle?.toLowerCase().includes(q) ||
        item.student?.name?.toLowerCase().includes(q) ||
        item.student?.email?.toLowerCase().includes(q) ||
        (item.student?.phone && String(item.student.phone).toLowerCase().includes(q))
      );
    };

    const redeemedRows =
      claimTypeFilter === "unlocked"
        ? []
        : redemptions.filter(matchesSearch).map((r) => ({
            kind: "redeemed" as const,
            id: r.id,
            student: r.student,
            reward: r.reward,
            rewardTitle: r.rewardTitle,
            pointCost: r.pointCost,
            isReadByAdmin: r.isReadByAdmin,
            createdAt: r.createdAt,
            studentPoints: Math.max(Number(r.student?.xpPoints || 0), Number(r.student?.points || 0)),
            canRedeem: true,
          }));

    const unlockedRows =
      claimTypeFilter === "redeemed"
        ? []
        : unlockedItems.filter(matchesSearch).map((u) => ({
            kind: "unlocked" as const,
            id: u.id,
            student: u.student,
            reward: u.reward,
            rewardTitle: u.rewardTitle,
            pointCost: u.pointCost,
            isReadByAdmin: true,
            createdAt: null as string | null,
            studentPoints: u.studentPoints,
            canRedeem: u.canRedeem,
          }));

    return [...redeemedRows, ...unlockedRows];
  }, [redemptions, unlockedItems, claimTypeFilter, claimSearchQuery]);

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
      <AdminNav user={user} logout={logout} />

      <main className="w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        {/* Commented out top standalone CTA button per user instruction */}
        {/*
        <div className="flex flex-col md:flex-row md:items-start justify-end gap-4 mb-6">
          <button
            onClick={openCreateModal}
            className="bg-[#c2410c] hover:bg-[#a83408] text-white font-semibold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 shrink-0 self-start md:self-auto cursor-pointer"
          >
            <Plus size={16} /> Add New Merch Item
          </button>
        </div>
        */}

        {/* Alerts */}
        {successMsg && (
          <div className="mb-5 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 text-xs sm:text-sm font-bold flex items-center gap-2">
            <CheckCircle2 size={18} /> {successMsg}
          </div>
        )}
        {errorMsg && (
          <div className="mb-5 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-600 text-xs sm:text-sm font-bold flex items-center gap-2">
            <AlertTriangle size={18} /> {errorMsg}
          </div>
        )}

        {/* Unread Reward Claims Admin Notice Banner */}
        {claimsSummary.unreadCount > 0 && (
          <div className="mb-5 p-4 rounded-2xl bg-[#fff4ed] border border-[#f5c2a3] text-[#9b2c16] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#c2410c] text-white flex items-center justify-center shrink-0">
                <Bell size={18} />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold">
                  {claimsSummary.unreadCount} New Student Reward Redemption{claimsSummary.unreadCount > 1 ? "s" : ""}!
                </p>
                <p className="text-[11px] sm:text-xs text-[#9b2c16]/80 font-medium">
                  Student{claimsSummary.unreadCount > 1 ? "s have" : " has"} redeemed a reward from the Merch Store.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeTab !== "claims" ? (
                <button
                  type="button"
                  onClick={() => setActiveTab("claims")}
                  className="px-3.5 py-2 rounded-xl bg-[#c2410c] hover:bg-[#a83408] text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  View Claims
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleMarkAllClaimsRead}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-stone-50 border border-[#f5c2a3] text-[#9b2c16] text-xs font-bold transition-colors cursor-pointer"
                >
                  Mark All Noticed
                </button>
              )}
            </div>
          </div>
        )}

        {/* Top Switcher Tabs: Merch Catalog vs Student Claims */}
        <div className="flex flex-wrap items-center gap-2 mb-5 sm:mb-6">
          <button
            type="button"
            onClick={() => setActiveTab("catalog")}
            className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer border ${
              activeTab === "catalog"
                ? "bg-[#c2410c] text-white border-[#c2410c] shadow-xs"
                : "bg-white text-stone-700 border-stone-200/90 hover:bg-stone-50"
            }`}
          >
            <ShoppingBag size={15} />
            <span>Merch Store Catalog</span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-extrabold ${
                activeTab === "catalog" ? "bg-white/20 text-white" : "bg-stone-100 text-stone-600"
              }`}
            >
              {rewards.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("claims")}
            className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer border ${
              activeTab === "claims"
                ? "bg-[#c2410c] text-white border-[#c2410c] shadow-xs"
                : "bg-white text-stone-700 border-stone-200/90 hover:bg-stone-50"
            }`}
          >
            <Gift size={15} />
            <span>Student Claims &amp; Redemptions</span>
            {(claimsSummary.unreadCount > 0 || claimsSummary.totalRedeemed > 0) && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-extrabold ${
                  claimsSummary.unreadCount > 0
                    ? activeTab === "claims"
                      ? "bg-white text-[#c2410c]"
                      : "bg-[#c2410c] text-white"
                    : activeTab === "claims"
                      ? "bg-white/20 text-white"
                      : "bg-stone-100 text-stone-700"
                }`}
              >
                {claimsSummary.unreadCount > 0
                  ? `${claimsSummary.unreadCount} New`
                  : `${claimsSummary.totalRedeemed} Redeemed`}
              </span>
            )}
          </button>
        </div>

        {activeTab === "catalog" ? (
          <>

        {/* Search, Filter & Overview Stat Pills Bar (Balanced across full width) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 mb-5 sm:mb-6">
          {/* Left Group: Search Box + Category Dropdown */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 flex-1 max-w-2xl">
            <div className="relative flex-1 min-w-[220px]">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                <Search size={16} />
              </div>
              <input
                type="text"
                placeholder="Search merch item, ID, or keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-stone-200/90 rounded-2xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-[#c2410c] focus:ring-1 focus:ring-[#c2410c]/20 transition-all shadow-2xs"
              />
            </div>
          </div>

          {/* Right Group: Add New Merch Item Button (Replaced 5 Store Items and XP Range buttons per Task-1) */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 self-start md:self-auto">
            {/* Stat Pill 1: Total Store Items
            <div className="bg-white border border-stone-200/90 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold text-stone-800 flex items-center gap-2 shadow-2xs shrink-0 whitespace-nowrap">
              <Gift size={16} className="text-[#c2410c]" />
              <span>{rewards.length} Store Items</span>
            </div>
            */}

            {/* Stat Pill 2: XP Range
            <div className="bg-white border border-stone-200/90 rounded-2xl px-4 py-2.5 text-xs sm:text-sm font-bold text-stone-800 flex items-center gap-2 shadow-2xs shrink-0 whitespace-nowrap">
              <Star size={16} className="text-amber-500" />
              <span>{rewards.length > 0 ? `${minXP} – ${maxXP} XP` : "0 XP"}</span>
            </div>
            */}

            <button
              onClick={openCreateModal}
              className="bg-[#c2410c] hover:bg-[#a83408] text-white font-semibold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus size={16} /> Add New Merch Item
            </button>
          </div>
        </div>

        {/* Main Rewards Table Container matching Reference Image */}
        {isLoading ? (
          <CardGridSkeleton count={6} />
        ) : filteredRewards.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-3xl border border-stone-200/80 shadow-xs">
            <ShoppingBag size={48} className="mx-auto text-stone-300 mb-3" />
            <p className="text-stone-900 font-bold text-base sm:text-lg mb-1">No merchandise items found</p>
            <p className="text-stone-500 text-xs sm:text-sm mb-4">Click "Add New Merch Item" to create your first merchandise offering.</p>
            <button
              onClick={openCreateModal}
              className="bg-[#c2410c] hover:bg-[#a83408] text-white font-semibold px-5 py-2.5 rounded-xl text-xs sm:text-sm shadow-xs cursor-pointer inline-flex items-center gap-1.5"
            >
              <Plus size={16} /> Add First Item
            </button>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-stone-200/80 shadow-xs overflow-hidden">
            {/* Table Header (Desktop & Tablet) */}
            <div className="hidden md:flex items-center px-5 sm:px-6 py-3.5 bg-[#faf6f3] border-b border-stone-100 text-xs sm:text-sm font-bold text-stone-700">
              <div className="flex-1 min-w-0 pr-4">Reward Item</div>
              <div className="w-44 text-center shrink-0">XP Cost</div>
              <div className="w-40 text-center shrink-0">Item ID</div>
              <div className="w-28 text-right shrink-0">Actions</div>
            </div>

            {/* Table Rows */}
            <div className="divide-y divide-stone-100">
              {filteredRewards.map((item) => (
                <div
                  key={item.id}
                  className="hover:bg-[#faf8f5]/60 transition-colors"
                >
                  {/* Desktop & Tablet Row (md+) */}
                  <div className="hidden md:flex items-center px-5 sm:px-6 py-4">
                    {/* Column 1: Reward Item (Thumbnail + Title + Description) */}
                    <div className="flex-1 min-w-0 flex items-center gap-4 pr-4">
                      <div className="w-24 h-16 sm:w-28 sm:h-18 rounded-2xl overflow-hidden shrink-0 border border-stone-100 bg-stone-100 relative">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-300">
                            <ImageIcon size={28} />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3
                          onClick={() => openEditModal(item)}
                          className="font-bold text-sm sm:text-base text-stone-900 leading-snug line-clamp-1 hover:text-[#c2410c] transition-colors cursor-pointer"
                        >
                          {item.title}
                        </h3>
                        <p className="text-xs text-stone-500 font-normal line-clamp-2 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {/* Column 2: XP Cost */}
                    <div className="w-44 shrink-0 flex justify-center">
                      <span className="bg-[#fff5ee] border border-[#fde5d6] text-[#c2410c] text-xs sm:text-sm font-bold px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 whitespace-nowrap">
                        <Star size={13} className="text-[#c2410c] fill-[#c2410c]/20" />
                        {item.pointCost.toLocaleString()} XP
                      </span>
                    </div>

                    {/* Column 3: Item ID */}
                    <div className="w-40 shrink-0 text-center">
                      <span className="text-xs font-mono text-stone-400 whitespace-nowrap">
                        ID: {item.id.slice(0, 8)}...
                      </span>
                    </div>

                    {/* Column 4: Actions (Edit & Delete) */}
                    <div className="w-28 shrink-0 flex items-center justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="w-8 h-8 rounded-full border border-stone-200 bg-white hover:bg-stone-50 hover:border-stone-300 flex items-center justify-center text-stone-400 hover:text-stone-700 transition-colors cursor-pointer shadow-2xs shrink-0"
                        title="Edit Item"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(item.id, item.title)}
                        className="w-8 h-8 rounded-full border border-stone-200 bg-white hover:bg-rose-50 hover:border-rose-200 flex items-center justify-center text-rose-500 hover:text-rose-600 transition-colors cursor-pointer shadow-2xs shrink-0"
                        title="Delete Item"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Mobile Stacked View (< md) */}
                  <div className="p-4 md:hidden flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-20 h-16 rounded-xl overflow-hidden shrink-0 border border-stone-100 bg-stone-100 relative">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-stone-300">
                            <ImageIcon size={22} />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3
                          onClick={() => openEditModal(item)}
                          className="font-bold text-sm text-stone-900 leading-snug line-clamp-1 hover:text-[#c2410c] transition-colors cursor-pointer"
                        >
                          {item.title}
                        </h3>
                        <p className="text-xs text-stone-500 font-normal line-clamp-2 mt-0.5 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-50">
                      <span className="bg-[#fff5ee] border border-[#fde5d6] text-[#c2410c] text-xs font-bold px-3 py-1 rounded-full inline-flex items-center gap-1.5 whitespace-nowrap">
                        <Star size={12} className="text-[#c2410c] fill-[#c2410c]/20" />
                        {item.pointCost.toLocaleString()} XP
                      </span>

                      <span className="text-xs font-mono text-stone-400">
                        ID: {item.id.slice(0, 8)}...
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="w-8 h-8 rounded-full border border-stone-200 bg-white hover:bg-stone-50 flex items-center justify-center text-stone-400 hover:text-stone-700 transition-colors shadow-2xs"
                          title="Edit Item"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id, item.title)}
                          disabled={deletingId === item.id}
                          className="w-8 h-8 rounded-full border border-stone-200 bg-white hover:bg-rose-50 flex items-center justify-center text-rose-500 transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
                          title="Delete Item"
                        >
                          {deletingId === item.id ? (
                            <Loader2 size={13} className="animate-spin text-rose-500" />
                          ) : (
                            <Trash2 size={13} />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
          </>
        ) : (
          /* ===== STUDENT CLAIMS & REDEMPTIONS TAB (Unlocked & Redeemed) ===== */
          <div className="space-y-5">
            {/* Summary Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <div className="bg-white rounded-2xl border border-emerald-200/80 p-4 shadow-2xs">
                <p className="text-xs font-bold text-emerald-700">Rewards Redeemed</p>
                <p className="text-2xl font-black text-emerald-700 mt-1">{claimsSummary.totalRedeemed}</p>
              </div>
              <div className="bg-white rounded-2xl border border-amber-200/80 p-4 shadow-2xs">
                <p className="text-xs font-bold text-amber-700">Unlocked (By Student XP)</p>
                <p className="text-2xl font-black text-amber-700 mt-1">{claimsSummary.totalUnlocked}</p>
              </div>
              <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shadow-2xs">
                <p className="text-xs font-bold text-stone-500">Total XP Redeemed</p>
                <p className="text-2xl font-black text-[#c2410c] mt-1">
                  {claimsSummary.totalPointsRedeemed.toLocaleString()} XP
                </p>
              </div>
            </div>

            {/* Search & Type Filter Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                  <Search size={16} />
                </div>
                <input
                  type="text"
                  placeholder="Search by student name, email, phone, or reward..."
                  value={claimSearchQuery}
                  onChange={(e) => setClaimSearchQuery(e.target.value)}
                  className="w-full bg-white border border-stone-200/90 rounded-2xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-[#c2410c] focus:ring-1 focus:ring-[#c2410c]/20 transition-all shadow-2xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: "all", label: "All" },
                  { key: "redeemed", label: "Redeemed" },
                  { key: "unlocked", label: "Unlocked" },
                ].map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setClaimTypeFilter(st.key as "all" | "redeemed" | "unlocked")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      claimTypeFilter === st.key
                        ? "bg-stone-900 text-white border-stone-900"
                        : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Student Unlocked & Redeemed Table */}
            {isLoadingClaims ? (
              <CardGridSkeleton count={4} />
            ) : combinedClaimRows.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-3xl border border-stone-200/80 shadow-xs">
                <Gift size={48} className="mx-auto text-stone-300 mb-3" />
                <p className="text-stone-900 font-bold text-base sm:text-lg mb-1">
                  No unlocked or redeemed rewards found
                </p>
                <p className="text-stone-500 text-xs sm:text-sm">
                  When students unlock rewards by earning XP or redeem them from the Merch Store, their data will appear here.
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-stone-200/80 shadow-xs overflow-hidden">
                {/* Desktop Header */}
                <div className="hidden lg:grid lg:grid-cols-12 px-6 py-3.5 bg-[#faf6f3] border-b border-stone-100 text-xs font-bold text-stone-700">
                  <div className="col-span-4">Student</div>
                  <div className="col-span-4">Reward</div>
                  <div className="col-span-2 text-center">Reward State</div>
                  <div className="col-span-2 text-right">Details</div>
                </div>

                <div className="divide-y divide-stone-100">
                  {combinedClaimRows.map((row) => (
                    <div
                      key={`${row.kind}-${row.id}`}
                      className={`p-4 sm:px-6 sm:py-4 transition-colors hover:bg-[#faf8f5]/70 ${
                        row.kind === "redeemed" && !row.isReadByAdmin ? "bg-[#fffaf6]" : ""
                      }`}
                    >
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center">
                        {/* Student Info */}
                        <div className="lg:col-span-4 flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-full bg-[#c4431d]/10 text-[#c4431d] font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
                            {row.student?.avatarUrl ? (
                              <img
                                src={row.student.avatarUrl}
                                alt={row.student?.name || "Student"}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span>
                                {(row.student?.name || row.student?.email || "S")
                                  .charAt(0)
                                  .toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-stone-900 truncate">
                                {row.student?.name || "Unknown Student"}
                              </p>
                              {row.kind === "redeemed" && !row.isReadByAdmin && (
                                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-md bg-[#c2410c] text-white shrink-0">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-stone-500 truncate">
                              {row.student?.email || "-"}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-stone-400 font-medium">
                              {row.student?.phone && <span>📞 {row.student.phone}</span>}
                              {row.student?.membershipLevel && (
                                <span className="px-1.5 py-0.2 rounded bg-stone-100 text-stone-600 font-semibold">
                                  {row.student.membershipLevel}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Reward Info */}
                        <div className="lg:col-span-4 flex items-center gap-3 min-w-0">
                          {row.reward?.imageUrl ? (
                            <img
                              src={row.reward.imageUrl}
                              alt={row.rewardTitle}
                              className="w-12 h-10 rounded-xl object-cover border border-stone-100 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-10 rounded-xl bg-stone-100 flex items-center justify-center text-stone-400 shrink-0">
                              <Gift size={16} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-stone-900 line-clamp-1">
                              {row.rewardTitle}
                            </p>
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#c2410c]">
                              <Star size={11} className="fill-[#c2410c]/20" />
                              {row.pointCost.toLocaleString()} XP
                            </span>
                          </div>
                        </div>

                        {/* Simple State: Redeemed vs Unlocked */}
                        <div className="lg:col-span-2 flex lg:justify-center">
                          {row.kind === "redeemed" ? (
                            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                              <CheckCircle2 size={12} /> Redeemed
                            </span>
                          ) : (
                            <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                              <LockOpen size={12} /> Unlocked
                            </span>
                          )}
                        </div>

                        {/* Details: Redeemed Date or Student XP */}
                        <div className="lg:col-span-2 lg:text-right text-xs text-stone-600">
                          {row.kind === "redeemed" && row.createdAt ? (
                            <>
                              <p className="font-semibold">
                                {new Date(row.createdAt).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </p>
                              <p className="text-[11px] text-stone-400">
                                {new Date(row.createdAt).toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="font-semibold text-stone-800">
                                Balance: {row.studentPoints.toLocaleString()} XP
                              </p>
                              <p className="text-[11px] text-stone-400">
                                {row.canRedeem ? "L3 Eligible to Redeem" : "Needs L3 to Redeem"}
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal: Create / Edit Merch Item */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#ecdccb] rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl relative text-stone-900 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-6 right-6 text-stone-400 hover:text-stone-700 p-2 rounded-xl hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d] font-black">
                <ShoppingBag size={24} />
              </div>
              <div>
                <h2 className="text-xl font-black text-stone-900">
                  {editingItem ? "Edit Merch Item" : "Add New Merch Item"}
                </h2>
                <p className="text-xs text-stone-500">
                  {editingItem
                    ? "Update item details, XP cost, and featured image"
                    : "Create a new physical merchandise product or reward"}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Item Title / Merch Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Custom Hardcover Artistry Journal with Pen"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-sm text-stone-900 focus:outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors"
                />
              </div>

              {/* Point Cost */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Redemption XP Cost (Points) *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    required
                    min={100}
                    step={50}
                    placeholder="1500"
                    value={formData.pointCost}
                    onChange={(e) => setFormData({ ...formData, pointCost: Number(e.target.value) })}
                    className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl pl-4 pr-12 py-3 text-sm text-stone-900 font-bold focus:outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 transition-colors"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-black text-amber-400">
                    XP
                  </span>
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Full Inclusions & Description *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="List all contents, specifications, and inclusions (e.g. 9-Piece Merch Bundle: Badge, Magnet, Goal Card, Lanyard, Notebook, Pen, Voucher...)"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-3 text-sm text-stone-900 focus:outline-none focus:border-[#c4431d] focus:ring-1 focus:ring-[#c4431d]/30 leading-relaxed transition-colors"
                />
              </div>

              {/* Featured Image & File Upload */}
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Featured Merch Image (Upload File or Enter Image URL)
                </label>

                {/* Live Preview Box */}
                {formData.imageUrl && (
                  <div className="mb-3 relative rounded-2xl overflow-hidden border border-stone-200 h-40 bg-stone-100 flex items-center justify-center">
                    <img
                      src={formData.imageUrl}
                      alt="Merch Preview"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-2 right-2 bg-white/95 text-xs font-bold px-2.5 py-1 rounded-lg text-emerald-700 border border-emerald-200 shadow-xs">
                      Live Preview
                    </span>
                  </div>
                )}

                {/* Upload File Input */}
                <div className="flex flex-col sm:flex-row gap-2 mb-2">
                  <label className="flex-1 cursor-pointer bg-[#fff5ee] hover:bg-[#fde5d6] border border-dashed border-[#f5ded0] rounded-xl p-3 text-center transition-all flex items-center justify-center gap-2 text-xs font-bold text-[#c2410c]">
                    <Upload size={16} /> Upload Image File From Device
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Image URL Fallback */}
                <input
                  type="text"
                  placeholder="Or paste external Unsplash/CDN image URL (e.g. https://...)"
                  value={formData.imageUrl}
                  onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                  className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-4 py-2.5 text-xs text-stone-900 focus:outline-none focus:border-[#c2410c] focus:ring-1 focus:ring-[#c2410c]/30 transition-colors"
                />
              </div>

              {/* Submit Buttons */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition-colors cursor-pointer border border-stone-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-[#c2410c] hover:bg-[#a83408] text-white font-semibold text-xs sm:text-sm transition-all shadow-xs disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmitting && <Loader2 size={14} className="animate-spin" />}
                  <span>
                    {isSubmitting
                      ? "Saving..."
                      : editingItem
                        ? "Update Item"
                        : "Publish Merch Item"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
