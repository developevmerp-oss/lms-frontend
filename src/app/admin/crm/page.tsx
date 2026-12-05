"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { AdminNav } from "@/components/layout/AdminNav";
import {
  Users,
  Search,
  Plus,
  Filter,
  Phone,
  Mail,
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  X,
  MessageSquare,
  Sparkles,
  ArrowRight,
  TrendingUp,
  RefreshCw,
  Kanban,
  Table as TableIcon,
  CheckSquare,
  BarChart3,
  Flame,
  Award,
  IndianRupee,
  ShieldCheck,
  Send,
  Loader2,
  Trash2,
  Edit,
  ExternalLink,
  ChevronDown,
  Info,
  Video,
  Target,
  CreditCard,
  Snowflake,
  MapPin,
} from "lucide-react";
import { API_BASE_URL } from "@/config/api";

const STAGES = [
  { key: "new", label: "New", color: "bg-blue-50 border-blue-200 text-blue-700" },
  { key: "contacted", label: "Contacted", color: "bg-sky-50 border-sky-200 text-sky-700" },
  { key: "interested", label: "Interested", color: "bg-indigo-50 border-indigo-200 text-indigo-700" },
  { key: "followup_required", label: "Follow-up Required", color: "bg-amber-50 border-amber-200 text-amber-800" },
  { key: "demo_attended", label: "Demo / Webinar Attended", color: "bg-purple-50 border-purple-200 text-purple-700" },
  { key: "payment_pending", label: "Payment Pending", color: "bg-orange-50 border-orange-200 text-orange-800" },
  { key: "converted", label: "Converted", color: "bg-emerald-50 border-emerald-200 text-emerald-800" },
  { key: "not_interested", label: "Not Interested", color: "bg-stone-100 border-stone-200 text-stone-600" },
  { key: "lost", label: "Lost", color: "bg-red-50 border-red-200 text-red-700" },
];

const SOURCES = [
  "facebook_lead_ad",
  "whatsapp_inbound",
  "webinar_registration",
  "website_enquiry",
  "whatsapp",
  "instagram",
  "facebook",
  "meta_ads",
  "google_ads",
  "referral",
  "manual_entry",
  "other",
];

export default function AdminCrmPage() {
  const router = useRouter();
  const { user, token, logout } = useAuth();
  const [isAuthChecking, setIsAuthChecking] = useState(true);

  // Robust Authentication & Admin Role Guard
  useEffect(() => {
    let isMounted = true;

    const verifyAdminSession = async () => {
      const activeToken = token || (typeof window !== "undefined" ? localStorage.getItem("token") : null);

      // Condition 3: Unauthenticated visitor -> redirect to login
      if (!activeToken) {
        if (isMounted) router.replace(`/login?redirect=${encodeURIComponent("/admin/crm")}`);
        return;
      }

      // Condition 1 & 2: User context already loaded from AuthContext
      if (user) {
        if (user.role === "admin") {
          if (isMounted) setIsAuthChecking(false);
        } else {
          if (isMounted) router.replace("/student/dashboard");
        }
        return;
      }

      // Condition 4, 5, 6: Token exists but user context is still loading,
      // or cached user is missing/malformed -> verify directly with backend /auth/me
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000); // 6s fail-safe prevents indefinite loading

        const res = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${activeToken}` },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (!isMounted) return;

        if (res.ok) {
          const data = await res.json();
          const verifiedUser = data?.user || data;
          if (verifiedUser?.role === "admin") {
            setIsAuthChecking(false);
          } else {
            router.replace("/student/dashboard");
          }
        } else if (res.status === 401 || res.status === 403) {
          // Condition 5: Invalid or expired token -> clear session and redirect to login
          logout();
          router.replace(`/login?expired=true&redirect=${encodeURIComponent("/admin/crm")}`);
        } else {
          setIsAuthChecking(false);
        }
      } catch (err: any) {
        if (!isMounted) return;
        if (err.name === "AbortError" || !navigator.onLine) {
          setIsAuthChecking(false);
        } else {
          router.replace(`/login?redirect=${encodeURIComponent("/admin/crm")}`);
        }
      }
    };

    verifyAdminSession();

    return () => {
      isMounted = false;
    };
  }, [user, token, router, logout]);

  const [activeTab, setActiveTab] = useState<"kanban" | "table" | "followups" | "analytics" | "whatsapp_inbox">("kanban");
  const [expandedKanbanStage, setExpandedKanbanStage] = useState<string | null>(null);
  const [combinedSubTab, setCombinedSubTab] = useState<"not_interested" | "lost">("not_interested");
  const [stats, setStats] = useState<any>(null);
  const [leads, setLeads] = useState<any[]>([]);
  const [totalLeads, setTotalLeads] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [hasConflictFilter, setHasConflictFilter] = useState(false);

  // Selected Lead Drawer
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [leadDetail, setLeadDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);

  // Forms
  const [addForm, setAddForm] = useState<any>({
    fullName: "",
    email: "",
    phone: "",
    city: "",
    source: "website_enquiry",
    interestedCourseOrTier: "L1",
    priority: "warm",
    notes: "",
    whatsappOptIn: false,
    emailOptIn: false,
  });
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [followUpForm, setFollowUpForm] = useState({
    title: "Call prospective student to discuss course roadmap",
    scheduledAt: "",
    notes: "",
  });

  const [activityForm, setActivityForm] = useState({
    type: "call_made",
    title: "Phone Consultation",
    description: "",
  });

  const [convertForm, setConvertForm] = useState({
    studentId: "",
    transactionId: "",
    notes: "Verified payment and confirmed enrollment",
  });

  const [todayFollowUps, setTodayFollowUps] = useState<any[]>([]);
  const [overdueFollowUps, setOverdueFollowUps] = useState<any[]>([]);

  // WhatsApp Two-Way Inbox State
  const [waThread, setWaThread] = useState<{
    phoneNumber: string | null;
    consentStatus: string;
    windowOpen: boolean;
    lastInboundAt: string | null;
    messages: any[];
  } | null>(null);
  const [waLoading, setWaLoading] = useState(false);
  const [waReplyMode, setWaReplyMode] = useState<"text" | "template">("template");
  const [waMessageText, setWaMessageText] = useState("");
  const [waTemplateName, setWaTemplateName] = useState("hello_world");
  const [waTemplateLang, setWaTemplateLang] = useState("en_US");
  const [waTemplateParams, setWaTemplateParams] = useState("");
  const [waSending, setWaSending] = useState(false);
  const [waFeedback, setWaFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [waTemplatesData, setWaTemplatesData] = useState<{
    wabaConfigured: boolean;
    metaTemplates: any[];
    recommendedBlueprints: any[];
  } | null>(null);
  const [waConversations, setWaConversations] = useState<any[]>([]);
  const [waInboxLoading, setWaInboxLoading] = useState(false);
  const [selectedInboxConv, setSelectedInboxConv] = useState<any | null>(null);

  // Fetch Dashboard Stats
  const fetchStats = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/stats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        router.replace(`/login?expired=true&redirect=${encodeURIComponent("/admin/crm")}`);
        return;
      }
      if (res.status === 403) {
        router.replace("/student/dashboard");
        return;
      }
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && json.data) {
        setStats(json.data);
      }
    } catch (err) {
      console.warn("Unable to reach CRM stats API:", err);
    }
  }, [token, logout, router]);

  // Fetch Leads List
  const fetchLeads = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: activeTab === "kanban" ? "100" : "25",
        search: searchQuery,
        status: statusFilter,
        source: sourceFilter,
        priority: priorityFilter,
        hasConflict: hasConflictFilter ? "true" : "false",
      });

      const res = await fetch(`${API_BASE_URL}/admin/crm/leads?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        router.replace(`/login?expired=true&redirect=${encodeURIComponent("/admin/crm")}`);
        return;
      }
      if (res.status === 403) {
        router.replace("/student/dashboard");
        return;
      }
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && json.data) {
        setLeads(json.data.leads || []);
        setTotalLeads(json.data.total || 0);
      }
    } catch (err) {
      console.warn("Unable to reach CRM leads API:", err);
    } finally {
      setIsLoading(false);
    }
  }, [token, page, searchQuery, statusFilter, sourceFilter, priorityFilter, hasConflictFilter, activeTab, logout, router]);

  // Fetch Follow-ups
  const fetchFollowUps = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/followups/pending`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        logout();
        router.replace(`/login?expired=true&redirect=${encodeURIComponent("/admin/crm")}`);
        return;
      }
      if (res.status === 403) {
        router.replace("/student/dashboard");
        return;
      }
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && json.data) {
        setTodayFollowUps(json.data.dueToday || []);
        setOverdueFollowUps(json.data.overdue || []);
      }
    } catch (err) {
      console.warn("Unable to reach CRM follow-ups API:", err);
    }
  }, [token, logout, router]);

  const fetchWaConversations = useCallback(async () => {
    if (!token) return;
    setWaInboxLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/whatsapp/admin/conversations?limit=60`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setWaConversations(json.data);
      }
    } catch (err) {
      console.error("Failed to fetch WhatsApp conversations:", err);
    } finally {
      setWaInboxLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchStats();
    fetchFollowUps();
    fetchWaConversations();
  }, [fetchStats, fetchFollowUps, fetchWaConversations]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const fetchWhatsAppThread = async (leadId?: string | null, phoneNumber?: string | null) => {
    if (!token || (!leadId && !phoneNumber)) return;
    setWaLoading(true);
    try {
      const query = leadId
        ? `leadId=${encodeURIComponent(leadId)}`
        : `phone=${encodeURIComponent(String(phoneNumber))}`;
      const res = await fetch(`${API_BASE_URL}/whatsapp/admin/thread?${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setWaThread(json.data);
        setWaReplyMode(json.data.windowOpen ? "text" : "template");
      }
    } catch (err) {
      console.error("Failed to fetch WhatsApp thread:", err);
    } finally {
      setWaLoading(false);
    }
  };

  const fetchWhatsAppTemplates = async () => {
    if (!token || waTemplatesData) return;
    try {
      const res = await fetch(`${API_BASE_URL}/whatsapp/admin/templates`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setWaTemplatesData(json.data);
      }
    } catch {
      // Non-fatal
    }
  };

  const handleSendWhatsAppReply = async (e: React.FormEvent, targetLeadId?: string | null, targetPhone?: string | null) => {
    e.preventDefault();
    const effectivePhone = targetPhone || leadDetail?.phone;
    const effectiveLeadId = targetLeadId !== undefined ? targetLeadId : selectedLeadId;
    if (!token || !effectivePhone) return;
    setWaSending(true);
    setWaFeedback(null);
    try {
      const paramsArray = waTemplateParams
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);

      const res = await fetch(`${API_BASE_URL}/whatsapp/admin/reply`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          leadId: effectiveLeadId || undefined,
          phoneNumber: effectivePhone,
          mode: waReplyMode,
          message: waReplyMode === "text" ? waMessageText.trim() : undefined,
          templateName: waReplyMode === "template" ? waTemplateName.trim() : undefined,
          templateLanguage: waReplyMode === "template" ? waTemplateLang.trim() || "en_US" : undefined,
          bodyParams: waReplyMode === "template" ? paramsArray : undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setWaFeedback({ type: "success", text: json.message || "WhatsApp message queued!" });
        if (waReplyMode === "text") setWaMessageText("");
        await fetchWhatsAppThread(effectiveLeadId, effectivePhone);
        fetchWaConversations();
        if (effectiveLeadId && selectedLeadId === effectiveLeadId) {
          openLeadDrawer(effectiveLeadId);
        }
      } else {
        setWaFeedback({ type: "error", text: json.message || "Failed to send WhatsApp message." });
      }
    } catch (err: any) {
      setWaFeedback({ type: "error", text: err?.message || "Network error sending WhatsApp reply." });
    } finally {
      setWaSending(false);
    }
  };

  // Lead Details
  const openLeadDrawer = async (id: string) => {
    setSelectedLeadId(id);
    setWaFeedback(null);
    setDetailLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/leads/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setLeadDetail(json.data);
      }
    } catch (err) {
      console.error("Failed to load lead details:", err);
    } finally {
      setDetailLoading(false);
    }
    fetchWhatsAppThread(id);
    fetchWhatsAppTemplates();
  };

  const closeLeadDrawer = () => {
    setSelectedLeadId(null);
    setLeadDetail(null);
    setWaThread(null);
    setWaFeedback(null);
  };

  // Sync Webinar Leads to CRM
  const handleSyncWebinars = async () => {
    if (!token || isSyncing) return;
    setIsSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/sync-webinars`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success && json.data) {
        setSyncResult(`Sync complete: ${json.data.syncedCount} registrations scanned, ${json.data.newLeadsCount} new leads created.`);
        fetchStats();
        fetchLeads();
      }
    } catch (err) {
      console.error("Webinar sync failed:", err);
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncResult(null), 5000);
    }
  };

  // Stage change
  const handleUpdateStage = async (leadId: string, newStage: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/leads/${leadId}/stage`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStage }),
      });
      if (res.ok) {
        fetchLeads();
        fetchStats();
        if (selectedLeadId === leadId) {
          openLeadDrawer(leadId);
        }
      }
    } catch (err) {
      console.error("Failed to update stage:", err);
    }
  };

  // Add Lead Submit
  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.fullName.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setDuplicateWarning(null);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(addForm),
      });
      const json = await res.json();
      if (res.status === 409) {
        setDuplicateWarning(json.message);
        setIsSubmitting(false);
        return;
      }
      if (res.ok) {
        setShowAddModal(false);
        setAddForm({
          fullName: "",
          email: "",
          phone: "",
          city: "",
          source: "website_enquiry",
          interestedCourseOrTier: "L1",
          priority: "warm",
          notes: "",
          whatsappOptIn: false,
          emailOptIn: false,
        });
        fetchLeads();
        fetchStats();
      }
    } catch (err) {
      console.error("Create lead failed:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Schedule Follow-up Submit
  const handleScheduleFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeadId || !followUpForm.scheduledAt) return;

    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/leads/${selectedLeadId}/followups`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(followUpForm),
      });
      if (res.ok) {
        setShowFollowUpModal(false);
        openLeadDrawer(selectedLeadId);
        fetchStats();
        fetchFollowUps();
        fetchLeads();
      }
    } catch (err) {
      console.error("Follow-up error:", err);
    }
  };

  // Complete Follow-up
  const handleCompleteFollowUp = async (fuId: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/followups/${fuId}/complete`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ completionNotes: "Completed on call" }),
      });
      if (res.ok) {
        fetchFollowUps();
        fetchStats();
        if (selectedLeadId) openLeadDrawer(selectedLeadId);
      }
    } catch (err) {
      console.error("Complete follow-up error:", err);
    }
  };

  // Add Activity Submit
  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeadId || !activityForm.title) return;

    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/leads/${selectedLeadId}/activities`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(activityForm),
      });
      if (res.ok) {
        setShowActivityModal(false);
        openLeadDrawer(selectedLeadId);
        fetchStats();
      }
    } catch (err) {
      console.error("Add activity error:", err);
    }
  };

  // Convert Lead Submit
  const handleConvertLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLeadId) return;

    try {
      const res = await fetch(`${API_BASE_URL}/admin/crm/leads/${selectedLeadId}/convert`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(convertForm),
      });
      const json = await res.json();
      if (res.ok) {
        setShowConvertModal(false);
        openLeadDrawer(selectedLeadId);
        fetchStats();
        fetchLeads();
      } else {
        alert(json.message || "Failed to convert lead.");
      }
    } catch (err) {
      console.error("Convert lead error:", err);
    }
  };

  if (isAuthChecking) {
    return (
      <div
        className="min-h-screen bg-[#faf8f5] text-stone-900 flex items-center justify-center p-4 lg:pl-64"
        style={{
          backgroundColor: "#faf8f5",
          backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)",
          backgroundSize: "24px 24px",
          backgroundAttachment: "fixed",
        }}
      >
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#c4431d] mx-auto" />
          <p className="text-stone-600 text-xs font-semibold tracking-wide">
            Verifying administrative authorization...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#faf8f5] text-stone-900 transition-colors lg:pl-64 flex flex-col font-sans selection:bg-[#c4431d] selection:text-white"
      style={{
        backgroundColor: "#faf8f5",
        backgroundImage: "radial-gradient(circle, #e2ded4 1.5px, transparent 1.5px)",
        backgroundSize: "24px 24px",
        backgroundAttachment: "fixed",
      }}
    >
      <AdminNav user={user} logout={logout} title="CRM &amp; Lead Pipeline" />

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col gap-4 sm:gap-5">
        {/* TOP STATUS RIBBON & KPI CARDS */}
        <section className="bg-white border border-[#ecdccb] rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-[0_4px_20px_-8px_rgba(90,55,20,0.06)] shrink-0">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-stone-100">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-[#c4431d]/10 text-[#942008] border border-[#c4431d]/30">
                  <Sparkles size={12} />
                  Centralized LMS Lead Management
                </span>
                <span className="text-xs text-stone-500 font-medium">
                  Normalized Deduplication • Strict Payment Verification
                </span>
              </div>
              <h1 className="text-lg sm:text-xl lg:text-2xl font-black text-stone-900 tracking-tight">
                CRM &amp; Student Pipeline Command Center
              </h1>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap self-end sm:self-center">
              <button
                onClick={handleSyncWebinars}
                disabled={isSyncing}
                className="px-3.5 py-2 rounded-xl border border-[#ecdccb] hover:bg-[#fff4ed] text-stone-700 hover:text-[#942008] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                title="Idempotently import webinar registrations into CRM"
              >
                <RefreshCw size={13} className={isSyncing ? "animate-spin" : ""} />
                <span>{isSyncing ? "Syncing..." : "Sync Webinar Leads"}</span>
              </button>

              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white text-xs font-bold shadow-md shadow-[#c4431d]/20 hover:opacity-95 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Lead</span>
              </button>
            </div>
          </div>

          {syncResult && (
            <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
              <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
              <span>{syncResult}</span>
            </div>
          )}

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 pt-4">
            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3">
              <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Total Leads</p>
              <p className="text-lg font-black text-stone-900 mt-0.5">{stats ? stats.totalLeads : "—"}</p>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3">
              <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">New Today</p>
              <p className="text-lg font-black text-blue-700 mt-0.5">+{stats ? stats.newLeadsToday : 0}</p>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3">
              <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Contacted</p>
              <p className="text-lg font-black text-sky-700 mt-0.5">{stats ? stats.contactedLeads : 0}</p>
            </div>

            <div className={`rounded-2xl p-3 border ${todayFollowUps.length > 0 ? "bg-amber-50 border-amber-300" : "bg-[#fbf8f4] border-[#f0e4d7]"}`}>
              <p className="text-[10px] font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1">
                <Clock size={11} /> Due Today
              </p>
              <p className="text-lg font-black text-amber-900 mt-0.5">{todayFollowUps.length}</p>
            </div>

            <div className={`rounded-2xl p-3 border ${overdueFollowUps.length > 0 ? "bg-red-50 border-red-300 animate-pulse" : "bg-[#fbf8f4] border-[#f0e4d7]"}`}>
              <p className="text-[10px] font-bold text-red-700 uppercase tracking-wider flex items-center gap-1">
                <AlertTriangle size={11} /> Overdue
              </p>
              <p className="text-lg font-black text-red-800 mt-0.5">{overdueFollowUps.length}</p>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3">
              <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Converted</p>
              <p className="text-lg font-black text-emerald-700 mt-0.5">{stats ? stats.convertedLeads : 0}</p>
            </div>

            <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-3">
              <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">Lost</p>
              <p className="text-lg font-black text-stone-500 mt-0.5">{stats ? stats.lostLeads : 0}</p>
            </div>

            <div className="bg-gradient-to-br from-[#fff7ed] to-[#fef2f2] border border-[#fbdcd2] rounded-2xl p-3">
              <p className="text-[10px] font-bold text-[#942008] uppercase tracking-wider">Win Rate</p>
              <p className="text-lg font-black text-[#c4431d] mt-0.5">{stats ? `${stats.conversionRate}%` : "0%"}</p>
            </div>
          </div>
        </section>

        {/* VIEW TABS & FILTERS BAR */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Tab Switcher */}
          <div className="bg-white border border-[#ecdccb] rounded-2xl p-1 flex items-center gap-1 shadow-xs self-start">
            <button
              onClick={() => setActiveTab("kanban")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${activeTab === "kanban"
                ? "bg-gradient-to-r from-[#942008] to-[#c4431d] text-white shadow-xs"
                : "text-stone-600 hover:text-stone-900"
                }`}
            >
              <Kanban size={13} />
              <span>Pipeline (Kanban)</span>
            </button>

            <button
              onClick={() => setActiveTab("table")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${activeTab === "table"
                ? "bg-gradient-to-r from-[#942008] to-[#c4431d] text-white shadow-xs"
                : "text-stone-600 hover:text-stone-900"
                }`}
            >
              <TableIcon size={13} />
              <span>Table Directory</span>
            </button>

            <button
              onClick={() => setActiveTab("followups")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer relative ${activeTab === "followups"
                ? "bg-gradient-to-r from-[#942008] to-[#c4431d] text-white shadow-xs"
                : "text-stone-600 hover:text-stone-900"
                }`}
            >
              <CheckSquare size={13} />
              <span>Follow-ups</span>
              {(todayFollowUps.length > 0 || overdueFollowUps.length > 0) && (
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse ml-0.5"></span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("analytics")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${activeTab === "analytics"
                ? "bg-gradient-to-r from-[#942008] to-[#c4431d] text-white shadow-xs"
                : "text-stone-600 hover:text-stone-900"
                }`}
            >
              <BarChart3 size={13} />
              <span>Source Analytics</span>
            </button>

            <button
              onClick={() => {
                setActiveTab("whatsapp_inbox");
                fetchWaConversations();
                fetchWhatsAppTemplates();
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${activeTab === "whatsapp_inbox"
                ? "bg-gradient-to-r from-[#942008] to-[#c4431d] text-white shadow-xs"
                : "text-stone-600 hover:text-stone-900"
                }`}
            >
              <MessageSquare size={13} />
              <span>WhatsApp Inbox ({waConversations.length})</span>
            </button>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 sm:flex-initial">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search name, phone, email, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-[#ecdccb] text-xs font-medium text-stone-800 placeholder:text-stone-400 focus:outline-hidden focus:border-[#c4431d]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white border border-[#ecdccb] text-xs font-semibold text-stone-700 rounded-xl px-2.5 py-1.5 focus:outline-hidden cursor-pointer"
            >
              <option value="all">All Stages</option>
              {STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="bg-white border border-[#ecdccb] text-xs font-semibold text-stone-700 rounded-xl px-2.5 py-1.5 focus:outline-hidden cursor-pointer"
            >
              <option value="all">All Priorities</option>
              <option value="hot">🔥 Hot</option>
              <option value="warm">⚡ Warm</option>
              <option value="cold">❄️ Cold</option>
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="bg-white border border-[#ecdccb] text-xs font-semibold text-stone-700 rounded-xl px-2.5 py-1.5 focus:outline-hidden cursor-pointer"
            >
              <option value="all">All Sources</option>
              {SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src.replace(/_/g, " ").toUpperCase()}
                </option>
              ))}
            </select>

            <button
              onClick={() => setHasConflictFilter(!hasConflictFilter)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 ${hasConflictFilter
                ? "bg-amber-100 border-amber-300 text-amber-900"
                : "bg-white border-[#ecdccb] text-stone-600 hover:bg-stone-50"
                }`}
              title="Show leads with email/phone conflict requiring admin review"
            >
              <AlertTriangle size={12} className={hasConflictFilter ? "text-amber-700" : "text-stone-400"} />
              <span>Conflicts</span>
            </button>
          </div>
        </div>

        {/* ── TAB 1: KANBAN PIPELINE VIEW ────────────────────────────────────── */}
        {activeTab === "kanban" && (() => {
          const KANBAN_STAGE_GROUPS = [
            { id: "new", keys: ["new"], column: 1, flexClass: "lg:flex-[60]", previewLimit: 4 },
            { id: "demo_attended", keys: ["demo_attended"], column: 1, flexClass: "lg:flex-[40]", previewLimit: 3 },
            { id: "interested", keys: ["interested"], column: 2, flexClass: "lg:flex-[30]", previewLimit: 1 },
            { id: "followup_required", keys: ["followup_required"], column: 2, flexClass: "lg:flex-[40]", previewLimit: 2 },
            { id: "contacted", keys: ["contacted"], column: 2, flexClass: "lg:flex-[30]", previewLimit: 1 },
            { id: "payment_pending", keys: ["payment_pending"], column: 3, flexClass: "lg:flex-[60]", previewLimit: 4 },
            { id: "converted", keys: ["converted"], column: 3, flexClass: "lg:flex-[20]", previewLimit: 1 },
            { id: "not_interested_lost", keys: ["not_interested", "lost"], column: 3, flexClass: "lg:flex-[20]", previewLimit: 1 },
          ];

          const STAGE_UI: Record<
            string,
            {
              headerBg: string;
              headerText: string;
              avatarBg: string;
              avatarText: string;
              Icon: React.ComponentType<{ size?: number; className?: string }>;
            }
          > = {
            new: {
              headerBg: "bg-[#fff4ed] border-[#ecdccb]",
              headerText: "text-[#942008]",
              avatarBg: "bg-[#c4431d]/12",
              avatarText: "text-[#942008]",
              Icon: Users,
            },
            demo_attended: {
              headerBg: "bg-[#fff4ed] border-[#ecdccb]",
              headerText: "text-[#942008]",
              avatarBg: "bg-[#c4431d]/12",
              avatarText: "text-[#942008]",
              Icon: Video,
            },
            interested: {
              headerBg: "bg-[#fff4ed] border-[#ecdccb]",
              headerText: "text-[#942008]",
              avatarBg: "bg-[#c4431d]/12",
              avatarText: "text-[#942008]",
              Icon: Target,
            },
            followup_required: {
              headerBg: "bg-[#fff4ed] border-[#ecdccb]",
              headerText: "text-[#942008]",
              avatarBg: "bg-[#c4431d]/12",
              avatarText: "text-[#942008]",
              Icon: Calendar,
            },
            contacted: {
              headerBg: "bg-[#fff4ed] border-[#ecdccb]",
              headerText: "text-[#942008]",
              avatarBg: "bg-[#c4431d]/12",
              avatarText: "text-[#942008]",
              Icon: Phone,
            },
            payment_pending: {
              headerBg: "bg-[#fff4ed] border-[#ecdccb]",
              headerText: "text-[#942008]",
              avatarBg: "bg-[#c4431d]/12",
              avatarText: "text-[#942008]",
              Icon: CreditCard,
            },
            converted: {
              headerBg: "bg-[#fff4ed] border-[#ecdccb]",
              headerText: "text-[#942008]",
              avatarBg: "bg-[#c4431d]/12",
              avatarText: "text-[#942008]",
              Icon: CheckCircle2,
            },
            not_interested: {
              headerBg: "bg-[#fff4ed] border-[#ecdccb]",
              headerText: "text-[#942008]",
              avatarBg: "bg-[#c4431d]/12",
              avatarText: "text-[#942008]",
              Icon: Users,
            },
            lost: {
              headerBg: "bg-[#fff4ed] border-[#ecdccb]",
              headerText: "text-[#942008]",
              avatarBg: "bg-[#c4431d]/12",
              avatarText: "text-[#942008]",
              Icon: Users,
            },
          };

          const getMatchedStages = (keys: string[]) =>
            keys
              .map((key) => STAGES.find((s) => s.key === key))
              .filter((s): s is (typeof STAGES)[number] => Boolean(s));

          const renderLeadCard = (
            lead: any,
            matchedStages: (typeof STAGES)[number][],
            isCombined: boolean,
            compact = false
          ) => {
            const isOverdue =
              lead.nextFollowUpDate && new Date(lead.nextFollowUpDate).getTime() < Date.now();
            const leadStage = isCombined
              ? matchedStages.find((s) => s.key === lead.status)
              : null;
            const ui = STAGE_UI[lead.status] || STAGE_UI.new;
            const initial = (lead.fullName?.trim()?.[0] || "?").toUpperCase();

            return (
              <div
                key={lead.id}
                onClick={() => openLeadDrawer(lead.id)}
                className={`bg-white border border-stone-200/80 hover:border-[#c4431d]/50 rounded-2xl shadow-[0_1px_4px_rgba(0,0,0,0.03)] hover:shadow-md transition-all cursor-pointer group shrink-0 ${compact ? "px-2.5 py-2" : "p-3.5"
                  }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  {/* Left: Initial Avatar + Lead Info */}
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${ui.avatarBg} ${ui.avatarText}`}
                    >
                      {initial}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-xs font-bold text-stone-900 group-hover:text-[#942008] transition-colors truncate">
                          {lead.fullName}
                        </h4>
                        {leadStage && (
                          <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold border ${leadStage.color}`}>
                            {leadStage.label}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-stone-500 mt-0.5 flex items-center gap-1">
                        <Phone size={10} className="text-stone-400 shrink-0" />
                        <span className="truncate">{lead.phone || "No phone"}</span>
                      </p>

                      {lead.city && (
                        <p className="text-[10px] text-stone-500 mt-0.5 flex items-center gap-1 truncate">
                          <MapPin size={10} className="text-rose-500 shrink-0" />
                          <span className="truncate">
                            {lead.city} • <span className="uppercase">{lead.source.replace(/_/g, " ")}</span>
                          </span>
                        </p>
                      )}

                      {lead.hasConflict && (
                        <div className="mt-1 px-1.5 py-0.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-md text-[10px] inline-flex items-center gap-1 font-semibold">
                          <AlertTriangle size={10} className="text-amber-700 shrink-0" />
                          <span>Conflict Flagged</span>
                        </div>
                      )}

                      {lead.nextFollowUpDate && (
                        <div className={`mt-1 text-[10px] font-bold flex items-center gap-1 ${isOverdue ? "text-red-700" : "text-amber-800"}`}>
                          <Clock size={10} />
                          <span>Follow-up: {new Date(lead.nextFollowUpDate).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Priority Icon Badge + Stage Pill Selector */}
                  <div
                    className="flex flex-col items-end justify-between gap-2 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {lead.priority === "hot" && (
                      <span
                        title="HOT"
                        className="w-7 h-7 rounded-full bg-rose-50 border border-rose-200/80 text-rose-600 flex items-center justify-center"
                      >
                        <Flame size={13} />
                      </span>
                    )}
                    {lead.priority === "warm" && (
                      <span
                        title="WARM"
                        className="w-7 h-7 rounded-full bg-amber-50 border border-amber-200/80 text-amber-600 flex items-center justify-center"
                      >
                        <Flame size={13} />
                      </span>
                    )}
                    {lead.priority === "cold" && (
                      <span
                        title="COLD"
                        className="w-7 h-7 rounded-full bg-[#fbf8f4] border border-[#ecdccb] text-stone-600 flex items-center justify-center"
                      >
                        <Snowflake size={13} />
                      </span>
                    )}

                    <div className="relative inline-flex items-center">
                      <span className="inline-flex items-center gap-1 bg-[#fbf8f4] hover:bg-[#fff4ed] border border-[#ecdccb] text-[10px] font-bold text-stone-800 rounded-full px-2.5 py-0.5 whitespace-nowrap shadow-2xs transition-colors pointer-events-none">
                        <span>{STAGES.find((s) => s.key === lead.status)?.label || lead.status}</span>
                        <ChevronDown size={11} className="text-[#942008] shrink-0" />
                      </span>
                      <select
                        value={lead.status}
                        onChange={(e) => handleUpdateStage(lead.id, e.target.value)}
                        aria-label="Move lead stage"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      >
                        {STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            );
          };

          const renderKanbanStageBox = (group: (typeof KANBAN_STAGE_GROUPS)[number]) => {
            const matchedStages = getMatchedStages(group.keys);
            const isCombined = matchedStages.length > 1;
            const stageLeads = isCombined
              ? leads.filter((l) => l.status === combinedSubTab)
              : leads.filter((l) => group.keys.includes(l.status));
            const visibleLeads = stageLeads.slice(0, group.previewLimit);
            const hasMore = stageLeads.length > group.previewLimit;
            const primaryUi = STAGE_UI[group.keys[0]] || STAGE_UI.new;
            const HeaderIcon = primaryUi.Icon;

            return (
              <div
                key={group.id}
                className={`bg-white/95 border border-[#ecdccb]/90 rounded-2xl shadow-[0_2px_12px_-4px_rgba(90,55,20,0.06)] flex flex-col overflow-hidden lg:min-h-0 ${group.flexClass}`}
              >
                {/* Stage Header Bar */}
                <div
                  className={`flex items-center justify-between px-3.5 py-2 border-b shrink-0 gap-2 ${primaryUi.headerBg}`}
                >
                  {isCombined ? (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {matchedStages.map((stage) => {
                        const isSubActive = combinedSubTab === stage.key;
                        return (
                          <button
                            key={stage.key}
                            type="button"
                            onClick={() => setCombinedSubTab(stage.key as "not_interested" | "lost")}
                            className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${isSubActive
                              ? "bg-white border-[#c4431d] text-[#942008] shadow-2xs"
                              : "bg-white/50 border-transparent text-stone-600 hover:text-stone-900 hover:bg-white/80"
                              }`}
                          >
                            {stage.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className={`flex items-center gap-1.5 text-xs font-extrabold ${primaryUi.headerText}`}>
                      <HeaderIcon size={14} className="shrink-0" />
                      <span>{matchedStages[0]?.label}</span>
                    </div>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-white/95 border border-[#ecdccb] text-[11px] font-extrabold text-[#942008] shrink-0">
                    {stageLeads.length}
                  </span>
                </div>

                {/* Stage Body (no scrollbar; capped with See more) */}
                <div className="flex-1 px-2.5 py-2 flex flex-col min-h-0 overflow-hidden">
                  {stageLeads.length > 0 ? (
                    <>
                      <div className="overflow-hidden space-y-2 min-h-0 flex flex-col shrink-0">
                        {visibleLeads.map((lead) => renderLeadCard(lead, matchedStages, false, true))}
                      </div>

                      {/* Bottom-left See more button vertically centered between last card and box bottom */}
                      {hasMore && (
                        <div className="flex-1 flex items-center justify-start pt-1 min-h-0">
                          <button
                            type="button"
                            onClick={() => setExpandedKanbanStage(isCombined ? combinedSubTab : group.id)}
                            className="text-xs font-bold leading-none text-[#942008] hover:text-[#c4431d] hover:underline cursor-pointer px-1 inline-flex items-center gap-0.5 transition-colors"
                          >
                            <span>See more ({stageLeads.length - group.previewLimit} more)</span>
                            <ChevronRight size={13} />
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center py-4 text-stone-400 gap-1">
                      <Users size={22} className="text-stone-300" />
                      <span className="text-xs font-medium">No leads in this stage</span>
                    </div>
                  )}
                </div>
              </div>
            );
          };

          if (expandedKanbanStage) {
            const EXPANDED_STAGE_KEYS = [
              "new",
              "demo_attended",
              "interested",
              "followup_required",
              "contacted",
              "payment_pending",
              "converted",
              "not_interested",
              "lost",
            ];
            const activeStageKey = EXPANDED_STAGE_KEYS.includes(expandedKanbanStage)
              ? expandedKanbanStage
              : "new";
            const activeStage = STAGES.find((s) => s.key === activeStageKey) || STAGES[0];
            const activeLeads = leads.filter((l) => l.status === activeStage.key);
            const activePrimaryUi = STAGE_UI[activeStage.key] || STAGE_UI.new;
            const ActiveHeaderIcon = activePrimaryUi.Icon;

            return (
              <div className="flex-1 pb-4">
                <div className="grid grid-cols-1 lg:grid-cols-[30fr_70fr] gap-4 items-start">
                  {/* Left 30%: All individual stage options */}
                  <div className="bg-white/95 border border-[#ecdccb]/90 rounded-2xl shadow-[0_2px_12px_-4px_rgba(90,55,20,0.06)] overflow-hidden flex flex-col">
                    <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#fbf8f4] border-b border-[#ecdccb]/80">
                      <span className="text-xs font-extrabold text-stone-700 uppercase tracking-wider">
                        Pipeline Stages
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedKanbanStage(null)}
                        className="text-xs font-bold text-[#942008] hover:text-[#c4431d] hover:underline cursor-pointer"
                      >
                        ← Back to Board
                      </button>
                    </div>

                    <div className="p-2.5 space-y-2">
                      {EXPANDED_STAGE_KEYS.map((stageKey) => {
                        const stage = STAGES.find((s) => s.key === stageKey);
                        if (!stage) return null;
                        const count = leads.filter((l) => l.status === stage.key).length;
                        const isSelected = stage.key === activeStage.key;
                        const stageUi = STAGE_UI[stage.key] || STAGE_UI.new;
                        const StageIcon = stageUi.Icon;

                        return (
                          <button
                            key={stage.key}
                            type="button"
                            onClick={() => setExpandedKanbanStage(stage.key)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer bg-white ${isSelected
                              ? "border-[#c4431d] ring-2 ring-[#c4431d]/25 shadow-xs"
                              : "border-[#ecdccb] hover:border-[#c4431d]/50"
                              }`}
                          >
                            <div className="flex items-center gap-2 text-xs font-bold text-stone-900">
                              <StageIcon size={14} className="shrink-0 text-stone-700" />
                              <span>{stage.label}</span>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-stone-100 border border-[#ecdccb] text-[11px] font-extrabold text-stone-900 shrink-0">
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right 70%: Selected stage's leads & details */}
                  <div className="bg-white/95 border border-[#ecdccb]/90 rounded-2xl shadow-[0_2px_12px_-4px_rgba(90,55,20,0.06)] overflow-hidden min-h-[580px] flex flex-col">
                    <div
                      className={`flex items-center justify-between px-4 py-2.5 border-b gap-2 ${activePrimaryUi.headerBg}`}
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className={`flex items-center gap-2 text-sm font-extrabold ${activePrimaryUi.headerText}`}>
                          <ActiveHeaderIcon size={15} className="shrink-0" />
                          <span>{activeStage.label}</span>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white/95 border border-[#ecdccb] text-xs font-extrabold text-[#942008]">
                          {activeLeads.length}
                        </span>
                      </div>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col">
                      {activeLeads.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {activeLeads.map((lead) =>
                            renderLeadCard(lead, [activeStage], false)
                          )}
                        </div>
                      ) : (
                        <div className="flex-1 flex flex-col items-center justify-center py-16 text-stone-400 gap-1.5">
                          <Users size={28} className="text-stone-300" />
                          <span className="text-xs font-medium">No leads in this stage</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          }

          return (
            <div className="flex-1 pb-2">
              <div className="grid grid-cols-1 lg:grid-cols-[40fr_30fr_30fr] gap-3 items-stretch">
                {/* Column 1 (40%): New (60%) + Demo / Webinar Attended (40%) */}
                <div className="flex flex-col gap-2.5 lg:h-[calc(100vh-100px)] lg:min-h-[620px] lg:max-h-[780px]">
                  {KANBAN_STAGE_GROUPS.filter((g) => g.column === 1).map(renderKanbanStageBox)}
                </div>

                {/* Column 2 (30%): Interested (30%) + Follow-up Required (40%) + Contacted (30%) */}
                <div className="flex flex-col gap-2.5 lg:h-[calc(100vh-100px)] lg:min-h-[620px] lg:max-h-[780px]">
                  {KANBAN_STAGE_GROUPS.filter((g) => g.column === 2).map(renderKanbanStageBox)}
                </div>

                {/* Column 3 (30%): Payment Pending (60%) + Converted (20%) + Not Interested & Lost (20%) */}
                <div className="flex flex-col gap-2.5 lg:h-[calc(100vh-100px)] lg:min-h-[620px] lg:max-h-[780px]">
                  {KANBAN_STAGE_GROUPS.filter((g) => g.column === 3).map(renderKanbanStageBox)}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ── TAB 2: TABLE DIRECTORY VIEW ────────────────────────────────────── */}
        {activeTab === "table" && (
          <div className="bg-white border border-[#ecdccb] rounded-3xl shadow-[0_4px_24px_-8px_rgba(90,55,20,0.06)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#fbf8f4] border-b border-[#ecdccb] text-stone-500 font-bold uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4">Lead Name &amp; Contact</th>
                    <th className="py-3 px-4">Source &amp; City</th>
                    <th className="py-3 px-4">Stage / Status</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Next Follow-up</th>
                    <th className="py-3 px-4">Created Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 font-medium text-stone-800">
                  {leads.map((lead) => {
                    const isOverdue =
                      lead.nextFollowUpDate && new Date(lead.nextFollowUpDate).getTime() < Date.now();

                    return (
                      <tr
                        key={lead.id}
                        className="hover:bg-[#fffdfa] transition-colors cursor-pointer group"
                        onClick={() => openLeadDrawer(lead.id)}
                      >
                        <td className="py-3 px-4">
                          <div className="font-bold text-stone-900 group-hover:text-[#942008] transition-colors flex items-center gap-1.5">
                            <span>{lead.fullName}</span>
                            {lead.hasConflict && (
                              <span className="p-0.5 rounded bg-amber-100 text-amber-800" title="Contact Conflict Flagged">
                                <AlertTriangle size={11} />
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-500 flex items-center gap-2 mt-0.5">
                            {lead.phone && <span>📞 {lead.phone}</span>}
                            {lead.email && <span className="truncate max-w-[160px]">✉️ {lead.email}</span>}
                          </div>
                        </td>

                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 text-stone-700">
                            {lead.source.replace(/_/g, " ").toUpperCase()}
                          </span>
                          {lead.city && <p className="text-[11px] text-stone-500 mt-1">📍 {lead.city}</p>}
                        </td>

                        <td className="py-3 px-4">
                          <span className="px-2.5 py-1 rounded-xl text-xs font-bold border capitalize bg-white border-stone-200">
                            {lead.status.replace(/_/g, " ")}
                          </span>
                        </td>

                        <td className="py-3 px-4">
                          {lead.priority === "hot" && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200">
                              🔥 HOT
                            </span>
                          )}
                          {lead.priority === "warm" && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                              ⚡ WARM
                            </span>
                          )}
                          {lead.priority === "cold" && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-stone-100 text-stone-600">
                              ❄️ COLD
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4">
                          {lead.nextFollowUpDate ? (
                            <span className={`text-[11px] font-bold ${isOverdue ? "text-red-700 font-extrabold" : "text-stone-700"}`}>
                              {new Date(lead.nextFollowUpDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                              {isOverdue && <span className="ml-1 text-[9px] text-red-600 bg-red-100 px-1 rounded">OVERDUE</span>}
                            </span>
                          ) : (
                            <span className="text-stone-400 text-[11px]">—</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-stone-500 text-[11px]">
                          {new Date(lead.createdAt).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                        </td>

                        <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => openLeadDrawer(lead.id)}
                            className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-[#fff4ed] text-stone-700 hover:text-[#942008] text-[11px] font-bold transition-all"
                          >
                            Details →
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {leads.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-stone-400 font-medium">
                        No leads found matching your search and filter criteria.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar */}
            <div className="p-4 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500 bg-[#fdfbf9]">
              <span>
                Showing <strong>{leads.length}</strong> of <strong>{totalLeads}</strong> leads
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                  className="px-3 py-1 rounded-lg border border-stone-200 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="px-2 font-bold text-stone-800">Page {page}</span>
                <button
                  disabled={leads.length < 25}
                  onClick={() => setPage(page + 1)}
                  className="px-3 py-1 rounded-lg border border-stone-200 hover:bg-stone-50 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 3: FOLLOW-UPS & OVERDUE VIEW ───────────────────────────────── */}
        {activeTab === "followups" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Overdue Alert Column */}
            <div className="bg-white border border-red-200 rounded-3xl p-5 shadow-xs flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-red-100 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-red-100 text-red-700 flex items-center justify-center font-bold">
                    <AlertTriangle size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-red-900">Overdue Follow-ups</h3>
                    <p className="text-[11px] text-red-600">Action urgently required to preserve lead momentum</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-black bg-red-100 text-red-800">
                  {overdueFollowUps.length}
                </span>
              </div>

              <div className="space-y-3 flex-1 overflow-y-auto max-h-[550px] pr-1">
                {overdueFollowUps.map((fu) => (
                  <div key={fu.id} className="p-3.5 bg-red-50/50 border border-red-200 rounded-2xl flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-stone-900">{fu.lead?.fullName}</h4>
                        <p className="text-[11px] text-stone-600 mt-0.5">{fu.title}</p>
                      </div>
                      <span className="text-[10px] font-black text-red-700 bg-red-100 px-2 py-0.5 rounded">
                        {new Date(fu.scheduledAt).toLocaleDateString("en-IN", { month: "short", day: "numeric" })}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-red-100">
                      <span className="text-[11px] text-stone-500">📞 {fu.lead?.phone || "No phone"}</span>
                      <button
                        onClick={() => handleCompleteFollowUp(fu.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold hover:bg-emerald-800 transition-colors flex items-center gap-1"
                      >
                        <CheckCircle2 size={12} />
                        <span>Done</span>
                      </button>
                    </div>
                  </div>
                ))}

                {overdueFollowUps.length === 0 && (
                  <div className="py-12 text-center text-xs text-stone-400">
                    🎉 Excellent! No overdue follow-ups at this time.
                  </div>
                )}
              </div>
            </div>

            {/* Due Today Column */}
            <div className="bg-white border border-amber-200 rounded-3xl p-5 shadow-xs flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-amber-100 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
                    <Clock size={16} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-amber-900">Scheduled for Today</h3>
                    <p className="text-[11px] text-amber-700">Planned student consultations for today</p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-800">
                  {todayFollowUps.length}
                </span>
              </div>

              <div className="space-y-3 flex-1 overflow-y-auto max-h-[550px] pr-1">
                {todayFollowUps.map((fu) => (
                  <div key={fu.id} className="p-3.5 bg-amber-50/50 border border-amber-200 rounded-2xl flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-stone-900">{fu.lead?.fullName}</h4>
                        <p className="text-[11px] text-stone-600 mt-0.5">{fu.title}</p>
                      </div>
                      <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                        {new Date(fu.scheduledAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-amber-100">
                      <span className="text-[11px] text-stone-500">📞 {fu.lead?.phone || "No phone"}</span>
                      <button
                        onClick={() => handleCompleteFollowUp(fu.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold hover:bg-emerald-800 transition-colors flex items-center gap-1"
                      >
                        <CheckCircle2 size={12} />
                        <span>Done</span>
                      </button>
                    </div>
                  </div>
                ))}

                {todayFollowUps.length === 0 && (
                  <div className="py-12 text-center text-xs text-stone-400">
                    No follow-ups remaining for today.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB 4: CRM SOURCE & CONVERSION ANALYTICS ──────────────────────── */}
        {activeTab === "analytics" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Leads by Source */}
            <div className="bg-white border border-[#ecdccb] rounded-3xl p-5 shadow-xs">
              <h3 className="text-sm font-bold text-stone-900 mb-3 flex items-center gap-2">
                <BarChart3 size={16} className="text-[#c4431d]" />
                <span>Leads by Inbound Acquisition Channel</span>
              </h3>
              <div className="space-y-3 pt-2">
                {stats?.sourceBreakdown &&
                  Object.entries(stats.sourceBreakdown).map(([src, count]: any) => {
                    const percentage = stats.totalLeads > 0 ? ((count / stats.totalLeads) * 100).toFixed(1) : 0;
                    return (
                      <div key={src} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold text-stone-700">
                          <span className="capitalize">{src.replace(/_/g, " ")}</span>
                          <span>{count} leads ({percentage}%)</span>
                        </div>
                        <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-[#942008] to-[#c4431d] h-2 rounded-full"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Pipeline Stage Distribution */}
            <div className="bg-white border border-[#ecdccb] rounded-3xl p-5 shadow-xs">
              <h3 className="text-sm font-bold text-stone-900 mb-3 flex items-center gap-2">
                <TrendingUp size={16} className="text-[#c4431d]" />
                <span>Pipeline Funnel Distribution</span>
              </h3>
              <div className="space-y-3 pt-2">
                {stats?.stageBreakdown &&
                  Object.entries(stats.stageBreakdown).map(([stage, count]: any) => {
                    const percentage = stats.totalLeads > 0 ? ((count / stats.totalLeads) * 100).toFixed(1) : 0;
                    return (
                      <div key={stage} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold text-stone-700">
                          <span className="capitalize">{stage.replace(/_/g, " ")}</span>
                          <span>{count} ({percentage}%)</span>
                        </div>
                        <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-amber-600 h-2 rounded-full"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
        {/* ── TAB 5: GLOBAL WHATSAPP INBOX ──────────────────────────────────── */}
        {activeTab === "whatsapp_inbox" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Conversations List */}
            <div className="lg:col-span-5 bg-white border border-[#ecdccb] rounded-3xl p-4 shadow-xs flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                    <MessageSquare size={16} className="text-emerald-600" />
                    <span>All WhatsApp Conversations</span>
                  </h3>
                  <p className="text-[11px] text-stone-500 mt-0.5">
                    Incoming WhatsApp messages, AI replies &amp; admin follow-ups.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchWaConversations}
                  className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                  title="Refresh Conversations"
                >
                  <RefreshCw size={14} className={waInboxLoading ? "animate-spin" : ""} />
                </button>
              </div>

              {waInboxLoading && waConversations.length === 0 ? (
                <div className="py-12 text-center text-xs text-stone-400">Loading WhatsApp conversations...</div>
              ) : waConversations.length === 0 ? (
                <div className="py-10 px-4 text-center space-y-2 bg-stone-50 rounded-2xl border border-stone-200">
                  <MessageSquare size={28} className="mx-auto text-stone-300" />
                  <p className="text-xs font-bold text-stone-700">No WhatsApp messages logged yet</p>
                  <p className="text-[11px] text-stone-500">
                    If you already texted your WhatsApp number, check Meta Dashboard → Step 2. Production setup → make sure <strong>Subscribe webhooks</strong> is ON and <code>messages</code> webhook is subscribed.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                  {waConversations.map((conv) => {
                    const isSelected = selectedInboxConv?.phoneNumber === conv.phoneNumber;
                    return (
                      <div
                        key={conv.phoneNumber}
                        onClick={() => {
                          setSelectedInboxConv(conv);
                          setWaFeedback(null);
                          fetchWhatsAppThread(conv.leadId, conv.phoneNumber);
                          fetchWhatsAppTemplates();
                        }}
                        className={`p-3 rounded-2xl border transition cursor-pointer ${isSelected
                          ? "bg-[#fff5ee] border-[#c4431d] shadow-xs"
                          : "bg-[#faf8f5] border-stone-200 hover:border-[#ecdccb]"
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-xs text-stone-900 truncate">{conv.leadName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${conv.windowOpen ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                              }`}
                          >
                            {conv.windowOpen ? "24h Open" : "Template"}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-stone-500 mt-0.5">{conv.phoneNumber}</div>
                        <p className="text-xs text-stone-700 mt-1.5 line-clamp-2">
                          <span className="font-semibold text-stone-500">
                            {conv.lastDirection === "INBOUND"
                              ? "Lead: "
                              : conv.lastSenderType === "AI_BOT"
                                ? "AI: "
                                : "Sent: "}
                          </span>
                          {conv.lastMessage}
                        </p>
                        <div className="flex items-center justify-between mt-2 text-[10px] text-stone-400">
                          <span>{conv.messageCount} messages</span>
                          <span>
                            {conv.lastMessageAt
                              ? new Date(conv.lastMessageAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })
                              : ""}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Active Thread Panel */}
            <div className="lg:col-span-7 bg-white border border-[#ecdccb] rounded-3xl p-5 shadow-xs flex flex-col justify-between min-h-[460px]">
              {!selectedInboxConv ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-stone-400 space-y-2 py-16">
                  <MessageSquare size={36} className="text-stone-300" />
                  <p className="text-sm font-bold text-stone-600">Select a conversation to view &amp; reply</p>
                  <p className="text-xs text-stone-400 max-w-sm">
                    Incoming WhatsApp enquiries, Gemini AI responses, and admin template messages appear here in real time.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
                    <div>
                      <h4 className="font-black text-base text-stone-900">{selectedInboxConv.leadName}</h4>
                      <p className="text-xs font-mono text-stone-500">{selectedInboxConv.phoneNumber}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedInboxConv.leadId && (
                        <button
                          type="button"
                          onClick={() => openLeadDrawer(selectedInboxConv.leadId)}
                          className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold cursor-pointer"
                        >
                          Open Lead Profile
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => fetchWhatsAppThread(selectedInboxConv.leadId, selectedInboxConv.phoneNumber)}
                        className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                        title="Refresh Messages"
                      >
                        <RefreshCw size={13} className={waLoading ? "animate-spin" : ""} />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-2.5 p-3 bg-[#faf8f5] rounded-2xl border border-stone-200">
                    {waLoading && (!waThread || waThread.messages.length === 0) ? (
                      <div className="py-8 text-center text-xs text-stone-400">Loading thread...</div>
                    ) : !waThread || waThread.messages.length === 0 ? (
                      <div className="py-8 text-center text-xs text-stone-400">No messages found.</div>
                    ) : (
                      waThread.messages.map((m: any) => {
                        const isInbound = m.direction === "INBOUND";
                        return (
                          <div key={m.id} className={`flex flex-col ${isInbound ? "items-start" : "items-end"}`}>
                            <div
                              className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs whitespace-pre-wrap break-words ${isInbound
                                ? "bg-white border border-stone-200 text-stone-900 rounded-tl-xs"
                                : m.senderType === "AI_BOT"
                                  ? "bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-tr-xs"
                                  : "bg-[#c4431d] text-white rounded-tr-xs"
                                }`}
                            >
                              <div className="text-[10px] font-bold opacity-75 mb-0.5">
                                {isInbound
                                  ? selectedInboxConv.leadName
                                  : m.senderType === "AI_BOT"
                                    ? "AI Counselor"
                                    : m.senderType === "ADMIN"
                                      ? "Admin"
                                      : "Automated"}{" "}
                                {!isInbound && m.status ? `• ${m.status}` : ""}
                              </div>
                              <div>{m.body}</div>
                            </div>
                            <span className="text-[10px] text-stone-400 mt-0.5 px-1">
                              {m.createdAt ? new Date(m.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : ""}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {waFeedback && (
                    <div
                      className={`p-2.5 rounded-xl text-xs font-semibold ${waFeedback.type === "success"
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-rose-50 text-rose-800 border border-rose-200"
                        }`}
                    >
                      {waFeedback.text}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => handleSendWhatsAppReply(e, selectedInboxConv.leadId, selectedInboxConv.phoneNumber)}
                    className="space-y-2.5 pt-2 border-t border-stone-100"
                  >
                    <div className="flex gap-1.5 p-1 bg-stone-100 rounded-xl text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setWaReplyMode("text")}
                        className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${waReplyMode === "text" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600"
                          }`}
                      >
                        Free Text (Within 24h)
                      </button>
                      <button
                        type="button"
                        onClick={() => setWaReplyMode("template")}
                        className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${waReplyMode === "template" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600"
                          }`}
                      >
                        Meta Template (Anytime)
                      </button>
                    </div>

                    {waReplyMode === "text" ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={waMessageText}
                          onChange={(e) => setWaMessageText(e.target.value)}
                          placeholder="Type a reply on WhatsApp..."
                          className="flex-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#c4431d]"
                        />
                        <button
                          type="submit"
                          disabled={waSending || !waMessageText.trim()}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {waSending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                          <span>Send</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-3 gap-2">
                          <select
                            value={waTemplateName}
                            onChange={(e) => setWaTemplateName(e.target.value)}
                            className="col-span-2 rounded-xl border border-stone-300 px-3 py-2 text-xs font-mono bg-white"
                          >
                            <option value="hello_world">hello_world (Meta Default)</option>
                            {(waTemplatesData?.metaTemplates || []).map((t: any) => (
                              <option key={`inbox-meta-${t.name}`} value={t.name}>
                                {t.name} ({t.status})
                              </option>
                            ))}
                            {(waTemplatesData?.recommendedBlueprints || []).map((bp: any) => {
                              const tpl = bp.configuredName || bp.recommendedName;
                              if ((waTemplatesData?.metaTemplates || []).some((m: any) => m.name === tpl)) return null;
                              return (
                                <option key={`inbox-bp-${bp.key}`} value={tpl}>
                                  {tpl} ({bp.configuredName ? "Render Env" : "Blueprint"})
                                </option>
                              );
                            })}
                          </select>
                          <input
                            type="text"
                            value={waTemplateLang}
                            onChange={(e) => setWaTemplateLang(e.target.value)}
                            placeholder="en_US"
                            className="rounded-xl border border-stone-300 px-3 py-2 text-xs font-mono"
                          />
                        </div>
                        {waTemplateName !== "hello_world" && (
                          <input
                            type="text"
                            value={waTemplateParams}
                            onChange={(e) => setWaTemplateParams(e.target.value)}
                            placeholder="Body variables comma-separated (e.g. Priya, Resin Art)"
                            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
                          />
                        )}
                        <button
                          type="submit"
                          disabled={waSending || !waTemplateName.trim()}
                          className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {waSending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                          <span>Send WhatsApp Template</span>
                        </button>
                      </div>
                    )}
                  </form>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ── LEAD DETAILS DRAWER ──────────────────────────────────────────────── */}
      {selectedLeadId && (
        <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col border-l border-[#ecdccb] overflow-hidden animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-stone-100 flex items-center justify-between bg-[#fbf8f4]">
              <div>
                <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                  Lead Profile &amp; Audit Timeline
                </span>
                <h2 className="text-lg font-black text-stone-900">
                  {leadDetail ? leadDetail.fullName : "Loading Lead..."}
                </h2>
              </div>
              <button
                onClick={closeLeadDrawer}
                className="w-8 h-8 rounded-xl bg-white border border-stone-200 flex items-center justify-center text-stone-500 hover:text-stone-900 transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Drawer Content */}
            {leadDetail ? (
              <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
                {/* Conflict Banner if present */}
                {leadDetail.hasConflict && (
                  <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-900 flex items-start gap-2.5">
                    <AlertTriangle size={16} className="text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-bold">Contact Conflict Flagged:</strong>
                      <p className="mt-0.5">{leadDetail.conflictNotes || "Email and phone match different records. Please review before taking action."}</p>
                    </div>
                  </div>
                )}

                {/* Status & Priority Ribbon */}
                <div className="bg-[#fbf8f4] border border-[#f0e4d7] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold text-stone-400 uppercase">Current Stage</span>
                    <div className="mt-1">
                      <select
                        value={leadDetail.status}
                        onChange={(e) => handleUpdateStage(leadDetail.id, e.target.value)}
                        className="bg-white border border-[#ecdccb] text-xs font-bold text-stone-900 rounded-xl px-3 py-1.5 focus:outline-hidden cursor-pointer"
                      >
                        {STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-stone-400 uppercase">Priority</span>
                    <div className="mt-1">
                      <span className="px-2.5 py-1 rounded-xl text-xs font-black uppercase bg-white border border-stone-200">
                        {leadDetail.priority === "hot" ? "🔥 Hot" : leadDetail.priority === "warm" ? "⚡ Warm" : "❄️ Cold"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold text-stone-400 uppercase">Conversion</span>
                    <div className="mt-1">
                      {leadDetail.status === "converted" ? (
                        <span className="px-2.5 py-1 rounded-xl text-xs font-bold bg-emerald-100 text-emerald-800">
                          🏆 Converted
                        </span>
                      ) : (
                        <button
                          onClick={() => setShowConvertModal(true)}
                          className="px-2.5 py-1 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-600 to-teal-700 text-white hover:opacity-95 shadow-xs"
                        >
                          Mark Converted →
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Contact Information Cards */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white border border-stone-200 rounded-2xl">
                    <span className="text-[10px] text-stone-400 font-bold uppercase">Phone</span>
                    <p className="font-bold text-stone-900 mt-0.5">{leadDetail.phone || "—"}</p>
                    <span className="text-[10px] text-stone-400">Norm: {leadDetail.normalizedPhone || "—"}</span>
                  </div>

                  <div className="p-3 bg-white border border-stone-200 rounded-2xl">
                    <span className="text-[10px] text-stone-400 font-bold uppercase">Email</span>
                    <p className="font-bold text-stone-900 mt-0.5 truncate">{leadDetail.email || "—"}</p>
                    <span className="text-[10px] text-stone-400">Norm: {leadDetail.normalizedEmail || "—"}</span>
                  </div>

                  <div className="p-3 bg-white border border-stone-200 rounded-2xl">
                    <span className="text-[10px] text-stone-400 font-bold uppercase">Source</span>
                    <p className="font-bold text-stone-900 mt-0.5 uppercase">{leadDetail.source.replace(/_/g, " ")}</p>
                  </div>

                  <div className="p-3 bg-white border border-stone-200 rounded-2xl">
                    <span className="text-[10px] text-stone-400 font-bold uppercase">City</span>
                    <p className="font-bold text-stone-900 mt-0.5">{leadDetail.city || "—"}</p>
                  </div>
                </div>

                {/* Marketing Consent Audit Card */}
                <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs">
                  <div className="font-bold text-stone-800 mb-2 flex items-center justify-between">
                    <span>Marketing Communication Consent</span>
                    <span className="text-[10px] text-stone-400">Source: {leadDetail.consentSource || "None"}</span>
                  </div>
                  <div className="flex gap-4">
                    <span className={`flex items-center gap-1 font-semibold ${leadDetail.whatsappOptIn ? "text-emerald-700" : "text-stone-400"}`}>
                      {leadDetail.whatsappOptIn ? "✅" : "❌"} WhatsApp Opt-in
                    </span>
                    <span className={`flex items-center gap-1 font-semibold ${leadDetail.emailOptIn ? "text-emerald-700" : "text-stone-400"}`}>
                      {leadDetail.emailOptIn ? "✅" : "❌"} Email Opt-in
                    </span>
                  </div>
                </div>

                {/* Linked Student / Payment Information if Converted */}
                {leadDetail.convertedStudent && (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-emerald-800">
                      <ShieldCheck size={14} /> Linked LMS Student Account
                    </div>
                    <p>Name: <strong>{leadDetail.convertedStudent.name}</strong> ({leadDetail.convertedStudent.email})</p>
                    <p>Tier: <strong>{leadDetail.convertedStudent.membershipLevel}</strong> • Points: {leadDetail.convertedStudent.points} XP</p>
                  </div>
                )}

                {leadDetail.convertedTransaction && (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-emerald-800">
                      <IndianRupee size={14} /> Verified Razorpay Payment
                    </div>
                    <p>Order: <strong>{leadDetail.convertedTransaction.orderId}</strong></p>
                    <p>Amount: <strong>₹{leadDetail.convertedTransaction.amount}</strong> ({leadDetail.convertedTransaction.tierName})</p>
                  </div>
                )}

                {/* Action Buttons: Log Activity & Schedule Follow-up */}
                <div className="flex items-center gap-2 pt-2">
                  <button
                    onClick={() => setShowActivityModal(true)}
                    className="flex-1 py-2 px-3 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-stone-800 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Phone size={13} />
                    <span>Log Call / WhatsApp</span>
                  </button>

                  <button
                    onClick={() => setShowFollowUpModal(true)}
                    className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#942008] to-[#c4431d] text-white text-xs font-bold hover:opacity-95 transition-opacity flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <Calendar size={13} />
                    <span>Schedule Follow-up</span>
                  </button>
                </div>

                {/* Two-Way WhatsApp Conversation Inbox & Direct Reply */}
                <div className="p-4 bg-[#faf8f5] border border-[#ecdccb] rounded-2xl space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare size={15} className="text-emerald-600" />
                      <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                        WhatsApp Inbox &amp; AI Replies
                      </h4>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {waThread?.windowOpen ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          24h Window Open
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Outside 24h (Template)
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => selectedLeadId && fetchWhatsAppThread(selectedLeadId)}
                        className="p-1 text-stone-500 hover:text-stone-900 rounded hover:bg-stone-200/60"
                        title="Refresh WhatsApp Thread"
                      >
                        <RefreshCw size={12} className={waLoading ? "animate-spin" : ""} />
                      </button>
                    </div>
                  </div>

                  {!leadDetail.phone ? (
                    <p className="text-xs text-stone-500 italic">
                      Add a valid phone number to this lead to view or send WhatsApp messages.
                    </p>
                  ) : (
                    <>
                      {/* Conversation Thread */}
                      <div className="max-h-56 overflow-y-auto space-y-2 p-2.5 bg-white rounded-xl border border-stone-200">
                        {waLoading && (!waThread || waThread.messages.length === 0) ? (
                          <div className="py-4 text-center text-xs text-stone-400">Loading messages...</div>
                        ) : !waThread || waThread.messages.length === 0 ? (
                          <div className="py-4 text-center text-xs text-stone-400">
                            No WhatsApp messages recorded yet for {leadDetail.phone}.
                          </div>
                        ) : (
                          waThread.messages.map((m: any) => {
                            const isInbound = m.direction === "INBOUND";
                            return (
                              <div key={m.id} className={`flex flex-col ${isInbound ? "items-start" : "items-end"}`}>
                                <div
                                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs whitespace-pre-wrap break-words ${isInbound
                                    ? "bg-stone-100 text-stone-900 rounded-tl-xs"
                                    : m.senderType === "AI_BOT"
                                      ? "bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-tr-xs"
                                      : "bg-[#c4431d] text-white rounded-tr-xs"
                                    }`}
                                >
                                  <div className="text-[10px] font-bold opacity-75 mb-0.5 flex items-center gap-1.5">
                                    <span>
                                      {isInbound
                                        ? leadDetail.fullName || "Lead"
                                        : m.senderType === "AI_BOT"
                                          ? "AI Counselor"
                                          : m.senderType === "ADMIN"
                                            ? "Admin"
                                            : "Automated"}
                                    </span>
                                    {!isInbound && m.status && (
                                      <span className="uppercase opacity-75">• {m.status}</span>
                                    )}
                                  </div>
                                  <div>{m.body}</div>
                                </div>
                                <span className="text-[10px] text-stone-400 mt-0.5 px-1">
                                  {m.createdAt ? new Date(m.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : ""}
                                </span>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {waFeedback && (
                        <div
                          className={`p-2 rounded-xl text-xs font-semibold ${waFeedback.type === "success"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-rose-50 text-rose-800 border border-rose-200"
                            }`}
                        >
                          {waFeedback.text}
                        </div>
                      )}

                      {/* Reply / Template Form */}
                      <form onSubmit={handleSendWhatsAppReply} className="space-y-2">
                        <div className="flex gap-1.5 p-1 bg-stone-200/70 rounded-xl text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => setWaReplyMode("template")}
                            className={`flex-1 py-1 rounded-lg transition cursor-pointer ${waReplyMode === "template" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600"
                              }`}
                          >
                            Meta Template (Anytime)
                          </button>
                          <button
                            type="button"
                            onClick={() => setWaReplyMode("text")}
                            className={`flex-1 py-1 rounded-lg transition cursor-pointer ${waReplyMode === "text" ? "bg-white text-stone-900 shadow-xs" : "text-stone-600"
                              }`}
                          >
                            Free Text (Within 24h)
                          </button>
                        </div>

                        {waReplyMode === "text" ? (
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={waMessageText}
                              onChange={(e) => setWaMessageText(e.target.value)}
                              placeholder={
                                waThread?.windowOpen
                                  ? "Reply on WhatsApp..."
                                  : "Note: Meta only delivers free text if lead messaged within 24h..."
                              }
                              className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#c4431d]"
                            />
                            <button
                              type="submit"
                              disabled={waSending || !waMessageText.trim()}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                            >
                              {waSending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                              <span>Send</span>
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="grid grid-cols-3 gap-2">
                              <div className="col-span-2">
                                <select
                                  value={waTemplateName}
                                  onChange={(e) => setWaTemplateName(e.target.value)}
                                  className="w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs font-semibold text-stone-800"
                                >
                                  <option value="hello_world">hello_world (Meta Default)</option>
                                  {(waTemplatesData?.metaTemplates || []).map((t: any) => (
                                    <option key={t.id || t.name} value={t.name}>
                                      {t.name} ({t.status})
                                    </option>
                                  ))}
                                  {(waTemplatesData?.recommendedBlueprints || []).map((bp: any) => {
                                    const tplVal = bp.configuredName || bp.recommendedName;
                                    return (
                                      <option key={bp.key} value={tplVal}>
                                        {tplVal} ({bp.configuredName ? "Configured" : "Blueprint"})
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>
                              <input
                                type="text"
                                value={waTemplateLang}
                                onChange={(e) => setWaTemplateLang(e.target.value)}
                                placeholder="en_US"
                                className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-xs font-mono text-stone-700"
                                title="Template language code (e.g. en_US or en)"
                              />
                            </div>
                            {waTemplateName !== "hello_world" && (
                              <input
                                type="text"
                                value={waTemplateParams}
                                onChange={(e) => setWaTemplateParams(e.target.value)}
                                placeholder={`Body variables comma-separated (e.g. ${leadDetail.fullName}, Resin Art)`}
                                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
                              />
                            )}
                            <button
                              type="submit"
                              disabled={waSending || !waTemplateName.trim()}
                              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              {waSending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                              <span>{waSending ? "Sending..." : "Send WhatsApp Template"}</span>
                            </button>
                          </div>
                        )}
                      </form>
                    </>
                  )}
                </div>

                {/* Scheduled Follow-ups List */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                    Follow-ups Schedule
                  </h4>
                  {leadDetail.followUps && leadDetail.followUps.length > 0 ? (
                    leadDetail.followUps.map((fu: any) => (
                      <div
                        key={fu.id}
                        className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-2 ${fu.status === "completed"
                          ? "bg-stone-50 border-stone-200 text-stone-500"
                          : "bg-[#fffdfa] border-amber-200 text-stone-900"
                          }`}
                      >
                        <div>
                          <p className="font-bold">{fu.title}</p>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            {new Date(fu.scheduledAt).toLocaleString("en-IN")}
                          </p>
                          {fu.notes && <p className="text-[11px] italic mt-1 text-stone-600">Note: {fu.notes}</p>}
                        </div>

                        {fu.status === "pending" && (
                          <button
                            onClick={() => handleCompleteFollowUp(fu.id)}
                            className="px-2 py-1 rounded bg-emerald-700 text-white text-[10px] font-bold shrink-0"
                          >
                            Mark Done
                          </button>
                        )}
                        {fu.status === "completed" && (
                          <span className="text-[10px] text-emerald-700 font-bold">Completed</span>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-stone-400 italic">No follow-ups scheduled yet.</p>
                  )}
                </div>

                {/* Webinar Attendance & History */}
                {leadDetail.webinarMappings && leadDetail.webinarMappings.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1">
                      <Sparkles size={13} className="text-[#c4431d]" /> Webinar Registrations
                    </h4>
                    {leadDetail.webinarMappings.map((wm: any) => (
                      <div key={wm.id} className="p-3 bg-purple-50/50 border border-purple-200 rounded-xl text-xs">
                        <p className="font-bold text-purple-900">{wm.webinarEvent?.title || "Resin Mastery Masterclass"}</p>
                        <p className="text-[11px] text-purple-700 mt-0.5">
                          Registered: {new Date(wm.registeredAt).toLocaleDateString("en-IN")} • Status: {wm.attended ? "✅ Attended" : "Registered"}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Activity Timeline */}
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                    Activity Audit Timeline
                  </h4>
                  <div className="border-l-2 border-[#ecdccb] ml-2 space-y-4 pl-4">
                    {leadDetail.activities &&
                      leadDetail.activities.map((act: any) => (
                        <div key={act.id} className="relative text-xs">
                          <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-[#c4431d]" />
                          <div className="font-bold text-stone-900 flex items-center justify-between">
                            <span>{act.title}</span>
                            <span className="text-[10px] text-stone-400 font-normal">
                              {new Date(act.createdAt).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                          {act.description && (
                            <p className="text-stone-600 text-[11px] mt-0.5 leading-relaxed">{act.description}</p>
                          )}
                          <p className="text-[10px] text-stone-400 mt-1">
                            By {act.performedByAdminName || "Administrator"}
                          </p>
                        </div>
                      ))}

                    {(!leadDetail.activities || leadDetail.activities.length === 0) && (
                      <p className="text-xs text-stone-400 italic">No activity recorded yet.</p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <Loader2 size={24} className="animate-spin text-[#c4431d]" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MODAL: ADD LEAD ─────────────────────────────────────────────────── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-[#ecdccb] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-900">Add New Prospective Lead</h3>
              <button onClick={() => setShowAddModal(false)} className="text-stone-400 hover:text-stone-800">
                <X size={18} />
              </button>
            </div>

            {duplicateWarning && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle size={15} className="text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <strong>Duplicate Detected:</strong> {duplicateWarning}
                </div>
              </div>
            )}

            <form onSubmit={handleCreateLead} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-stone-700 font-bold mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Aarti Mehta"
                  value={addForm.fullName}
                  onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-hidden focus:border-[#c4431d]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-bold mb-1">Phone Number</label>
                  <input
                    type="text"
                    placeholder="e.g. +91 98765 43210"
                    value={addForm.phone}
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-hidden focus:border-[#c4431d]"
                  />
                </div>

                <div>
                  <label className="block text-stone-700 font-bold mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="e.g. aarti@example.com"
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-hidden focus:border-[#c4431d]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-bold mb-1">City / Region</label>
                  <input
                    type="text"
                    placeholder="e.g. Ahmedabad, Mumbai"
                    value={addForm.city}
                    onChange={(e) => setAddForm({ ...addForm, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-hidden focus:border-[#c4431d]"
                  />
                </div>

                <div>
                  <label className="block text-stone-700 font-bold mb-1">Lead Source</label>
                  <select
                    value={addForm.source}
                    onChange={(e) => setAddForm({ ...addForm, source: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-hidden"
                  >
                    {SOURCES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace(/_/g, " ").toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 font-bold mb-1">Priority</label>
                  <select
                    value={addForm.priority}
                    onChange={(e) => setAddForm({ ...addForm, priority: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-hidden"
                  >
                    <option value="hot">🔥 Hot</option>
                    <option value="warm">⚡ Warm</option>
                    <option value="cold">❄️ Cold</option>
                  </select>
                </div>

                <div>
                  <label className="block text-stone-700 font-bold mb-1">Interested Course / Level</label>
                  <input
                    type="text"
                    placeholder="e.g. L1 Silver, Geode Clock"
                    value={addForm.interestedCourseOrTier}
                    onChange={(e) => setAddForm({ ...addForm, interestedCourseOrTier: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-stone-700 font-bold mb-1">Initial Notes</label>
                <textarea
                  rows={2}
                  placeholder="Inquired about wedding flower preservation..."
                  value={addForm.notes}
                  onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-hidden"
                />
              </div>

              {/* Marketing Consent Checkboxes */}
              <div className="space-y-1.5 pt-1 border-t border-stone-100">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addForm.whatsappOptIn}
                    onChange={(e) => setAddForm({ ...addForm, whatsappOptIn: e.target.checked })}
                    className="rounded text-[#c4431d]"
                  />
                  <span>WhatsApp marketing communication consent provided</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addForm.emailOptIn}
                    onChange={(e) => setAddForm({ ...addForm, emailOptIn: e.target.checked })}
                    className="rounded text-[#c4431d]"
                  />
                  <span>Email updates and webinar invites consent provided</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#942008] to-[#c4431d] text-white font-bold hover:opacity-95"
                >
                  {isSubmitting ? "Saving..." : "Create Lead"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: SCHEDULE FOLLOW-UP ───────────────────────────────────────── */}
      {showFollowUpModal && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#ecdccb] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-900">Schedule Follow-up</h3>
              <button onClick={() => setShowFollowUpModal(false)} className="text-stone-400 hover:text-stone-800">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleScheduleFollowUp} className="space-y-3 text-xs">
              <div>
                <label className="block text-stone-700 font-bold mb-1">Follow-up Objective *</label>
                <input
                  type="text"
                  required
                  value={followUpForm.title}
                  onChange={(e) => setFollowUpForm({ ...followUpForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-bold mb-1">Date &amp; Time *</label>
                <input
                  type="datetime-local"
                  required
                  value={followUpForm.scheduledAt}
                  onChange={(e) => setFollowUpForm({ ...followUpForm, scheduledAt: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-bold mb-1">Notes</label>
                <textarea
                  rows={2}
                  placeholder="Ask about workshop readiness..."
                  value={followUpForm.notes}
                  onChange={(e) => setFollowUpForm({ ...followUpForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowFollowUpModal(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#942008] to-[#c4431d] text-white font-bold"
                >
                  Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: LOG ACTIVITY ─────────────────────────────────────────────── */}
      {showActivityModal && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#ecdccb] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-900">Log Interaction / Activity</h3>
              <button onClick={() => setShowActivityModal(false)} className="text-stone-400 hover:text-stone-800">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddActivity} className="space-y-3 text-xs">
              <div>
                <label className="block text-stone-700 font-bold mb-1">Activity Type</label>
                <select
                  value={activityForm.type}
                  onChange={(e) => setActivityForm({ ...activityForm, type: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900"
                >
                  <option value="call_made">📞 Phone Call</option>
                  <option value="whatsapp_sent">💬 WhatsApp Message</option>
                  <option value="email_sent">✉️ Email Sent</option>
                  <option value="meeting_scheduled">🤝 Zoom / Meeting Scheduled</option>
                  <option value="notes_added">📝 Note / Memo</option>
                </select>
              </div>

              <div>
                <label className="block text-stone-700 font-bold mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={activityForm.title}
                  onChange={(e) => setActivityForm({ ...activityForm, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-bold mb-1">Discussion Details</label>
                <textarea
                  rows={3}
                  placeholder="Discussed starter kit materials and enrolled in next webinar..."
                  value={activityForm.description}
                  onChange={(e) => setActivityForm({ ...activityForm, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowActivityModal(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#942008] to-[#c4431d] text-white font-bold"
                >
                  Save Activity
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: CONVERT TO STUDENT ───────────────────────────────────────── */}
      {showConvertModal && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#ecdccb] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <h3 className="text-base font-bold text-stone-900">Mark Lead as Converted</h3>
              <button onClick={() => setShowConvertModal(false)} className="text-stone-400 hover:text-stone-800">
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-stone-600">
              This will update the lead stage to <strong>Converted</strong>. To maintain clean accounting, you can optionally link an existing LMS student user ID or verified completed Razorpay payment transaction.
            </p>

            <form onSubmit={handleConvertLead} className="space-y-3 text-xs">
              <div>
                <label className="block text-stone-700 font-bold mb-1">Student Account UUID (Optional)</label>
                <input
                  type="text"
                  placeholder="Auto-matched by email/phone if blank"
                  value={convertForm.studentId}
                  onChange={(e) => setConvertForm({ ...convertForm, studentId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 font-mono text-[11px]"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-bold mb-1">Verified Payment Transaction UUID (Optional)</label>
                <input
                  type="text"
                  placeholder="Must be 'completed' status"
                  value={convertForm.transactionId}
                  onChange={(e) => setConvertForm({ ...convertForm, transactionId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900 font-mono text-[11px]"
                />
              </div>

              <div>
                <label className="block text-stone-700 font-bold mb-1">Conversion Notes</label>
                <textarea
                  rows={2}
                  value={convertForm.notes}
                  onChange={(e) => setConvertForm({ ...convertForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowConvertModal(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-600 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-700 text-white font-bold hover:bg-emerald-800"
                >
                  Confirm Conversion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
