"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { StudentNav, getLevelCode } from "@/components/layout/StudentNav";
import {
  Sparkles,
  Calendar,
  Clock,
  Video,
  MessageCircle,
  ExternalLink,
  CheckCircle2,
  PlayCircle,
  Flame,
  Users,
  ShieldCheck,
  Zap,
  ArrowRight,
  Search,
  Check,
  X,
  Loader2,
  AlertCircle,
  Lock,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as Yup from "yup";
import Link from "next/link";
import { CardGridSkeleton } from "@/components/ui/SkeletonLoader";
import { API_BASE_URL } from "@/config/api";
import { TierPurchaseModal } from "@/components/membership/TierPurchaseModal";
import { IndiaFlag } from "@/components/ui/IndiaFlag";
import { MeetingPassword } from "@/components/zoom/MeetingPassword";

interface WebinarEvent {
  id: string;
  title: string;
  description?: string;
  scheduledAt: string;
  durationMinutes: number;
  zoomJoinUrl?: string;
  zoomMeetingId?: string;
  zoomPasscode?: string;
  whatsappGroupUrl?: string;
  prepVideoUrl?: string;
  totalSeats: number;
  status: "upcoming" | "live" | "completed" | "cancelled";
  isActive: boolean;
  attendeesCount?: number;
  isRegistered?: boolean;
}

type StudentWebinarFormData = {
  name: string;
  email: string;
  phone: string;
  city?: string;
  challenge?: string;
};

const studentWebinarSchema: Yup.ObjectSchema<StudentWebinarFormData> = Yup.object().shape({
  name: Yup.string()
    .trim()
    .required("Full name is required")
    .matches(/^[a-zA-Z\s]+$/, "Only alphabets are allowed in name")
    .min(2, "Name must be at least 2 characters"),
  email: Yup.string()
    .trim()
    .required("Email address is required")
    .matches(
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
      "Please enter a valid email address (e.g. name@example.com)"
    ),
  phone: Yup.string()
    .required("WhatsApp number is required")
    .test(
      "digits-only",
      "Phone number must contain only numbers",
      (val) => !val || /^\d+$/.test(val.replace(/\s+/g, ""))
    )
    .test(
      "ten-digits",
      "Phone number must be exactly 10 digits",
      (val) => !val || val.replace(/\s+/g, "").length === 10
    ),
  city: Yup.string().trim().optional(),
  challenge: Yup.string().optional(),
});

export default function StudentWebinarPage() {
  const { user, token, logout, refreshUser } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [webinars, setWebinars] = useState<WebinarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"upcoming" | "past">("upcoming");
  const [purchaseModal, setPurchaseModal] = useState(false);
  const [registeringId, setRegisteringId] = useState<string | null>(null);
  const [registerModal, setRegisterModal] = useState<{ isOpen: boolean; webinar: WebinarEvent | null }>({
    isOpen: false,
    webinar: null,
  });
  const [regError, setRegError] = useState("");
  const [activePrepVideo, setActivePrepVideo] = useState<{ isOpen: boolean; title: string; url: string }>({
    isOpen: false,
    title: "",
    url: "",
  });

  const {
    register: registerField,
    handleSubmit: handleFormSubmit,
    reset: resetRegForm,
    setValue: setRegValue,
    watch: watchRegField,
    formState: { errors: regErrors },
  } = useForm<StudentWebinarFormData>({
    resolver: yupResolver(studentWebinarSchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      city: "",
      challenge: "",
    },
  });

  const watchName = watchRegField("name");
  const watchPhone = watchRegField("phone");

  const sanitizeInitialPhone = (ph?: string) => {
    if (!ph) return "";
    return ph.replace(/\D/g, "").slice(-10);
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      ["Backspace", "Tab", "Delete", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", "Home", "End"].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    if (!/^[a-zA-Z\s]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^a-zA-Z\s]/g, "");
    setRegValue("name", cleaned, { shouldValidate: true, shouldTouch: true });
  };

  const handlePhoneKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      ["Backspace", "Tab", "Delete", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", "Home", "End"].includes(e.key) ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      return;
    }
    const target = e.target as HTMLInputElement;
    const selectedLength = (target.selectionEnd ?? 0) - (target.selectionStart ?? 0);
    if (target.value.length >= 10 && selectedLength === 0) {
      e.preventDefault();
    }
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 10);
    setRegValue("phone", digitsOnly, { shouldValidate: true, shouldTouch: true });
  };

  const fetchData = async () => {
    if (!token) return;
    setLoading(true);

    try {
      const [statsRes, webinarRes] = await Promise.all([
        fetch(`${API_BASE_URL}/dashboard/student`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE_URL}/webinar/events`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const statsData = await statsRes.json();
      const webinarData = await webinarRes.json();

      setStats(statsData);
      if (webinarData.success && Array.isArray(webinarData.data)) {
        setWebinars(webinarData.data);
      }
    } catch (e) {
      console.error("Error loading webinar data:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    if (token) {
      refreshUser();
    }
  }, [token]);

  const profileEmail = (user?.email || stats?.email || "").trim();
  const profilePhone = sanitizeInitialPhone(user?.phone || stats?.phone || "");
  const isEmailLocked = Boolean(profileEmail);
  const isPhoneLocked = Boolean(profilePhone);

  const openRegisterModal = (webinar: WebinarEvent) => {
    setRegError("");
    resetRegForm({
      name: user?.name || stats?.name || "",
      email: profileEmail,
      phone: profilePhone,
      city: user?.city || stats?.city || "",
      challenge: "",
    });
    setRegisterModal({ isOpen: true, webinar });
  };

  const onSubmitWebinarForm = async (formValues: StudentWebinarFormData) => {
    const webinarId = registerModal.webinar?.id;
    if (!token || !webinarId || registeringId) return;

    setRegisteringId(webinarId);
    setRegError("");
    try {
      const res = await fetch(`${API_BASE_URL}/webinar/events/${webinarId}/register`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: formValues.name.trim(),
          email: (isEmailLocked ? profileEmail : formValues.email).trim(),
          phone: (isPhoneLocked ? profilePhone : formValues.phone).trim(),
          city: (formValues.city || "").trim(),
          challenge: (formValues.challenge || "").trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        setWebinars((prev) =>
          prev.map((w) => (w.id === webinarId ? { ...w, isRegistered: true } : w))
        );
        setRegisterModal({ isOpen: false, webinar: null });
      } else {
        setRegError(data?.message || "Failed to register. Please try again.");
      }
    } catch (err) {
      console.error("Failed to register for webinar:", err);
      setRegError("Network error while registering. Please try again.");
    } finally {
      setRegisteringId(null);
    }
  };

  function toYouTubeEmbed(url: string) {
    if (!url) return "";
    try {
      if (url.includes("youtube.com/watch")) {
        const fullUrl = url.startsWith("http") ? url : `https://${url}`;
        const id = new URL(fullUrl).searchParams.get("v");
        return id ? `https://www.youtube.com/embed/${id}?autoplay=1` : url;
      }
    } catch { }
    if (url.includes("youtu.be/")) {
      const id = url.split("youtu.be/")[1]?.split("?")[0];
      return id ? `https://www.youtube.com/embed/${id}?autoplay=1` : url;
    }
    return url;
  }

  const nowTime = Date.now();
  const filteredWebinars = webinars.filter(
    (w) =>
      w.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (w.description || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const isWebinarUpcomingOrLive = (w: WebinarEvent) => {
    if (w.status === "completed" || w.status === "cancelled") return false;
    const startMs = new Date(w.scheduledAt).getTime();
    const durationMs = (Number(w.durationMinutes) || 90) * 60 * 1000;
    return !isNaN(startMs) && startMs + durationMs >= nowTime;
  };

  const upcomingWebinars = filteredWebinars
    .filter(isWebinarUpcomingOrLive)
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const pastWebinars = filteredWebinars
    .filter((w) => !isWebinarUpcomingOrLive(w))
    .sort((a, b) => new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime());

  const effectiveLevel = user?.membershipLevel || stats?.membershipLevel || "GENERAL";
  const studentLevelCode = getLevelCode(effectiveLevel);
  const isGeneral = studentLevelCode === "GENERAL";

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
        level={isGeneral ? "General Member" : (user?.membershipLevel || stats?.membershipLevel || "Fast Track (L0)")}
        points={stats?.points || 0}
        logout={logout}
        notifications={stats?.notifications}
      />

      <main className="w-full px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-8">
        <>
          {/* Header: Webinar Schedule Hub + Tabs */}
          <div className="flex flex-col md:flex-row md:items-end justify-end gap-4 pt-1 mb-6">
            {/*
          <div>
            <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1 font-medium">
              <span>Live Events</span>
              <span className="text-stone-300">/</span>
              <span className="text-stone-700 font-medium">Webinar Schedule Hub</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-stone-900 tracking-tight">
              Webinar Schedule Hub
            </h1>
            <p className="text-stone-500 text-xs sm:text-sm mt-0.5">
              Browse, register, and join upcoming masterclasses and live webinars.
            </p>
          </div>
          */}

            {/* Top Right Tab Buttons */}
            <div className="flex items-center gap-3 self-start md:self-auto shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab("upcoming")}
                className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shadow-xs ${activeTab === "upcoming"
                  ? "bg-[#c4431d] hover:bg-[#a83210] text-white shadow-md shadow-[#c4431d]/20"
                  : "bg-white hover:bg-stone-50 text-stone-700 border border-stone-200/90"
                  }`}
              >
                <Calendar size={15} />
                <span>Upcoming Webinars ({upcomingWebinars.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("past")}
                className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer shadow-xs ${activeTab === "past"
                  ? "bg-[#c4431d] hover:bg-[#a83210] text-white shadow-md shadow-[#c4431d]/20"
                  : "bg-white hover:bg-stone-50 text-stone-700 border border-stone-200/90"
                  }`}
              >
                <PlayCircle size={15} />
                <span>Past &amp; Recordings ({pastWebinars.length})</span>
              </button>
            </div>
          </div>

          {/* Search Bar & VIP Access Card (Exact Image Style) */}
          <div className="bg-white rounded-3xl border border-stone-200/80 p-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xs">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" size={15} />
              <input
                type="text"
                placeholder="Search webinars..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#faf8f5] border border-stone-200/80 rounded-full pl-10 pr-4 py-2 text-xs text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#c4431d] transition-colors"
              />
            </div>

            <div className="inline-flex items-center gap-2 bg-[#eaf8ee] border border-emerald-200/80 px-4 py-1.5 rounded-full text-emerald-700 font-bold text-xs shadow-2xs shrink-0 self-start sm:self-auto">
              <CheckCircle2 size={15} className="text-emerald-600 fill-emerald-100" />
              <span>VIP Student Access Confirmed</span>
            </div>
          </div>

          {/* Webinars Grid */}
          {loading ? (
            <CardGridSkeleton count={4} />
          ) : activeTab === "upcoming" ? (
            upcomingWebinars.length === 0 ? (
              <div className="text-center py-16 rounded-3xl border border-dashed border-stone-200 bg-white/95 p-8">
                <Calendar size={36} className="text-stone-300 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-stone-900 mb-1">No Upcoming Webinars Found</h3>
                <p className="text-sm text-stone-500">Please check back soon for newly scheduled live masterclasses.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {upcomingWebinars.map((webinar) => {
                  const scheduledDate = new Date(webinar.scheduledAt);
                  const isValidDate = !isNaN(scheduledDate.getTime());
                  const dayName = isValidDate
                    ? scheduledDate.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()
                    : "SUN";
                  const dayNumber = isValidDate ? scheduledDate.getDate() : 22;
                  const monthYear = isValidDate
                    ? scheduledDate.toLocaleDateString("en-US", { month: "short", year: "numeric" }).toUpperCase()
                    : "NOV, 2026";
                  const timeStr = isValidDate
                    ? scheduledDate.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) + " IST"
                    : "08:00 pm IST";
                  const fullDateStr = isValidDate
                    ? scheduledDate.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
                    : "Sun, 22 Nov, 2026";

                const zoomUrl = webinar.zoomJoinUrl || "";
                const whatsappUrl = webinar.whatsappGroupUrl || "https://chat.whatsapp.com/sample-art-webinar-vip";

                  return (
                    <div
                      key={webinar.id}
                      className="rounded-3xl border border-stone-200/80 bg-white shadow-xs p-6 sm:p-7 relative overflow-hidden transition-all hover:border-stone-300 hover:shadow-sm space-y-4"
                    >
                      {/* Top Row: Masterclass Title & Pills (Exact Image Style) */}
                      <div className="flex items-center gap-3 flex-wrap">
                        <h3 className="text-lg sm:text-xl font-bold text-stone-900">
                          {webinar.status === "live" ? "🔴 Live Masterclass" : "Upcoming Masterclass"}
                        </h3>
                        <span className="text-xs text-[#c4431d] font-bold flex items-center gap-1.5 bg-[#fff5ee] border border-[#fde5d6] px-3 py-1 rounded-full">
                          <Clock size={13} className="text-[#c4431d]" /> {webinar.durationMinutes || 90} Mins
                        </span>
                        <span className="text-xs text-[#c4431d] font-bold flex items-center gap-1.5 bg-[#fff5ee] border border-[#fde5d6] px-3 py-1 rounded-full">
                          <Users size={13} className="text-[#c4431d]" /> {webinar.totalSeats || 500} Max Seats
                        </span>
                      </div>

                      {/* Middle Section: Date Block + Content + Buttons */}
                      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 lg:gap-8 xl:gap-10 relative z-10">
                        {/* Left: Date Block & Description */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6 flex-1 min-w-0">
                          {/* Prominent Date Block */}
                          <div className="w-20 sm:w-22 py-3 px-2 rounded-2xl bg-[#fff7f2] border border-[#fde5d6] flex flex-col items-center justify-center text-center shrink-0">
                            <span className="text-xs font-black uppercase tracking-wider text-[#942008]">
                              {dayName}
                            </span>
                            <span className="text-2xl sm:text-3xl font-black text-stone-900 leading-none my-1">
                              {dayNumber}
                            </span>
                            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                              {monthYear}
                            </span>
                          </div>

                          {/* Text Details */}
                          <div className="min-w-0 flex-1">
                            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 leading-snug">
                              {webinar.title}
                            </h2>
                            <p className="text-stone-500 text-xs sm:text-sm leading-relaxed mt-1 mb-3">
                              {webinar.description ||
                                "Learn the exact 3-phase roadmap to master bubble-free resin casting, flower preservation, pricing psychology, and launch your creative studio."}
                            </p>

                            {/* Meta: Sun, 22 Nov, 2026       08:00 pm IST */}
                            <div className="flex items-center gap-6 text-xs text-stone-700 font-semibold flex-wrap">
                              <div className="flex items-center gap-1.5">
                                <Calendar size={14} className="text-[#c4431d]" />
                                <span>{fullDateStr}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Clock size={14} className="text-[#c4431d]" />
                                <span>{timeStr}</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Right: Action Buttons Stack (Exact Image 2 Style) */}
                        <div className="flex flex-col gap-2.5 shrink-0 w-full sm:w-[285px] lg:w-[295px]">
                          {!webinar.isRegistered ? (
                            <button
                              type="button"
                              onClick={() => openRegisterModal(webinar)}
                              className="w-full inline-flex items-center justify-between bg-[#c4431d] hover:bg-[#a83210] text-white font-bold text-xs sm:text-sm py-3 px-4 sm:px-5 rounded-2xl shadow-sm transition-all cursor-pointer hover:scale-[1.01]"
                            >
                              <Calendar size={18} className="stroke-[2.2] shrink-0" />
                              <span className="whitespace-nowrap px-2 text-center flex-1">
                                Register Webinar
                              </span>
                              <ArrowRight size={16} className="stroke-[2.2] shrink-0 opacity-90" />
                            </button>
                          ) : zoomUrl ? (
                            <a
                              href={zoomUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full inline-flex items-center justify-between bg-[#c4431d] hover:bg-[#a83210] text-white font-bold text-xs sm:text-sm py-3 px-4 sm:px-5 rounded-2xl shadow-sm transition-all cursor-pointer hover:scale-[1.01]"
                            >
                              <Video size={18} className="stroke-[2.2] shrink-0" />
                              <span className="whitespace-nowrap px-2 text-center flex-1">Join Live Zoom Webinar</span>
                              <ExternalLink size={16} className="stroke-[2.2] shrink-0 opacity-90" />
                            </a>
                          ) : (
                            <div className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-dashed border-stone-300 bg-stone-50 py-3 px-4 text-xs sm:text-sm font-semibold text-stone-500">
                              <Clock size={16} className="shrink-0" /> Join button appears here soon
                            </div>
                          )}

                          {zoomUrl && webinar.isRegistered && (
                            <MeetingPassword passcode={webinar.zoomPasscode} meetingId={webinar.zoomMeetingId} />
                          )}

                          {webinar.whatsappGroupUrl && (
                            <a
                              href={whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full inline-flex items-center justify-between bg-white hover:bg-stone-50 text-stone-900 border border-stone-200/90 font-bold text-xs sm:text-sm py-2.5 sm:py-3 px-4 sm:px-5 rounded-2xl transition-all cursor-pointer hover:border-stone-300 shadow-2xs"
                            >
                              <MessageCircle size={18} className="text-[#c4431d] stroke-[2.2] shrink-0" />
                              <span className="whitespace-nowrap px-2 text-center flex-1">Join VIP WhatsApp</span>
                              <ExternalLink size={16} className="text-[#c4431d] stroke-[2.2] shrink-0" />
                            </a>
                          )}

                          {webinar.prepVideoUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setActivePrepVideo({
                                  isOpen: true,
                                  title: webinar.title,
                                  url: webinar.prepVideoUrl!,
                                })
                              }
                              className="w-full inline-flex items-center justify-between bg-white hover:bg-stone-50 text-stone-900 border border-stone-200/90 font-bold text-xs sm:text-sm py-2.5 sm:py-3 px-4 sm:px-5 rounded-2xl transition-all cursor-pointer hover:border-stone-300 shadow-2xs"
                            >
                              <PlayCircle size={18} className="text-[#c4431d] stroke-[2.2] shrink-0" />
                              <span className="whitespace-nowrap px-2 text-center flex-1">Watch Prep Video</span>
                              <span className="w-4 shrink-0" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            /* Past Webinars Tab */
            pastWebinars.length === 0 ? (
              <div className="text-center py-16 rounded-3xl border border-dashed border-stone-200 bg-white/95 p-8">
                <Video size={36} className="text-stone-300 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-stone-900 mb-1">No Past Webinars</h3>
                <p className="text-sm text-stone-500">Past webinar replays will appear here after events conclude.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {pastWebinars.map((webinar) => {
                  const scheduledDate = new Date(webinar.scheduledAt);
                  const isValidDate = !isNaN(scheduledDate.getTime());
                  const fullDateStr = isValidDate
                    ? scheduledDate.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
                    : "Completed";

                  return (
                    <div
                      key={webinar.id}
                      className="rounded-3xl border border-stone-200/80 bg-white p-6 sm:p-7 flex flex-col justify-between hover:border-stone-300 transition-all shadow-xs min-h-[250px]"
                    >
                      <div>
                        {/* Top Badges Row: Concluded | Date (Exact Image 2 Style) */}
                        <div className="flex items-center gap-2.5 mb-3 flex-wrap">
                          <span className="rounded-xl bg-[#f5f3f0] text-stone-700 px-3 py-1 text-xs font-semibold">
                            Concluded
                          </span>
                          <div className="flex items-center gap-1.5 text-stone-700 text-xs font-semibold">
                            <span className="text-stone-300 mr-1 font-normal">|</span>
                            <Calendar size={15} className="text-[#c4431d]" />
                            <span>{fullDateStr}</span>
                          </div>
                        </div>

                        {/* Webinar Title */}
                        <h3 className="text-lg sm:text-xl font-bold text-stone-900 mb-2 leading-snug">
                          {webinar.title}
                        </h3>

                        {/* Webinar Description */}
                        {webinar.description && (
                          <p className="text-xs sm:text-sm text-stone-500 leading-relaxed mb-6 line-clamp-2">
                            {webinar.description}
                          </p>
                        )}
                      </div>

                      {/* Bottom Action / Status (Exact Image 2 Style) */}
                      <div className="pt-2">
                        {webinar.prepVideoUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setActivePrepVideo({
                                isOpen: true,
                                title: webinar.title,
                                url: webinar.prepVideoUrl!,
                              })
                            }
                            className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-[#fff9f5] text-stone-900 font-bold text-xs sm:text-sm py-3 px-4 rounded-2xl border border-[#c4431d] transition-all cursor-pointer shadow-2xs hover:scale-[1.01]"
                          >
                            <PlayCircle size={16} className="text-[#c4431d]" />
                            <span>Watch Workshop Video</span>
                          </button>
                        ) : (
                          <div className="w-full py-3 px-4 rounded-2xl bg-stone-50/70 border border-stone-200/80 text-center text-xs sm:text-sm font-semibold text-stone-400 select-none">
                            Masterclass Concluded
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}

          {/* Fast-Track Option Banner (Exact Image Style) */}
          <div className="rounded-3xl border border-[#fde5d6] bg-[#fff4ed]/80 p-5 sm:p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <div className="flex items-center gap-2 text-[#c4431d] font-bold text-sm sm:text-base shrink-0">
                <Zap size={16} className="text-[#c4431d]" />
                <span>Fast-Track Option</span>
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-stone-900 leading-snug">
                  Don&apos;t Want to Wait for the Live Webinar?
                </h3>
                <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">
                  Unlock the entire Level 0 Fast Track (₹499) or Silver Membership (₹4,999) right now!
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPurchaseModal(true)}
              className="shrink-0 py-2.5 px-6 bg-white hover:bg-[#fff9f5] border border-[#c4431d] text-[#c4431d] font-bold text-xs sm:text-sm rounded-full shadow-2xs flex items-center justify-center gap-2 transition-all hover:scale-[1.01] cursor-pointer self-start md:self-auto whitespace-nowrap"
            >
              <span>Instant Fast Track Upgrade (from ₹499) →</span>
            </button>
          </div>

          {/* Video Modal */}
          {activePrepVideo.isOpen && (
            <div className="fixed inset-0 z-50 bg-[#faf8f5]/80 backdrop-blur-md flex items-center justify-center p-4">
              <div className="bg-white/95 border border-[#ecdccb] shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)] rounded-3xl max-w-2xl w-full p-6 shadow-2xl relative animate-scale-up">
                <div className="flex justify-between items-center mb-4 pb-2 border-b border-stone-200">
                  <h3 className="text-base font-black text-stone-900 flex items-center gap-2">
                    <PlayCircle className="text-[#942008]" size={18} /> {activePrepVideo.title}
                  </h3>
                  <button
                    onClick={() => setActivePrepVideo({ isOpen: false, title: "", url: "" })}
                    className="w-8 h-8 rounded-full bg-stone-100 text-stone-500 hover:text-stone-900 flex items-center justify-center cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-[#faf8f5] border border-stone-200">
                  <iframe
                    className="w-full h-full"
                    src={toYouTubeEmbed(activePrepVideo.url)}
                    title="Prep Video"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </div>
            </div>
          )}
        </>
      </main>

      {/* Webinar Registration Form Modal */}
      {registerModal.isOpen && registerModal.webinar && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#ecdccb] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl text-stone-900">
            <div className="flex justify-between items-start gap-3 mb-4 pb-3 border-b border-stone-100">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#c4431d]">
                  Reserve Your Free Seat
                </span>
                <h3 className="text-lg font-black text-stone-900 leading-snug mt-0.5">
                  {registerModal.webinar.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRegisterModal({ isOpen: false, webinar: null })}
                className="p-1.5 rounded-full bg-stone-100 text-stone-500 hover:text-stone-900 cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit(onSubmitWebinarForm)} noValidate className="space-y-3.5">
              {regError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-xs font-bold">
                  {regError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Enter your full name"
                  value={watchName || ""}
                  onKeyDown={handleNameKeyDown}
                  onChange={handleNameChange}
                  className={`w-full bg-[#fcfaf7] border rounded-xl px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#c4431d] ${regErrors.name ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                    }`}
                />
                {regErrors.name && (
                  <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1.5" role="alert">
                    <AlertCircle size={13} className="shrink-0 text-rose-500" />
                    <span>{regErrors.name.message}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Email Address <span className="text-red-500">*</span>
                  {isEmailLocked && (
                    <span className="ml-1.5 text-[11px] font-medium text-stone-400">(from profile)</span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type="email"
                    placeholder="name@example.com"
                    readOnly={isEmailLocked}
                    tabIndex={isEmailLocked ? -1 : undefined}
                    aria-readonly={isEmailLocked}
                    {...registerField("email")}
                    className={`w-full border rounded-xl px-3.5 py-2.5 text-sm outline-none ${
                      isEmailLocked
                        ? "bg-stone-100 border-stone-200 text-stone-500 font-medium cursor-not-allowed select-none pr-9"
                        : `bg-[#fcfaf7] text-stone-900 focus:border-[#c4431d] ${
                            regErrors.email ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                          }`
                    }`}
                  />
                  {isEmailLocked && (
                    <Lock size={14} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  )}
                </div>
                {regErrors.email && (
                  <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1.5" role="alert">
                    <AlertCircle size={13} className="shrink-0 text-rose-500" />
                    <span>{regErrors.email.message}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  WhatsApp Phone Number <span className="text-red-500">*</span>
                  {isPhoneLocked && (
                    <span className="ml-1.5 text-[11px] font-medium text-stone-400">(from profile)</span>
                  )}
                </label>
                <div className="relative">
                  <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 z-10 select-none">
                    <IndiaFlag className="w-5 h-3.5" />
                    <span className="text-xs font-bold text-stone-700 tracking-tight">+91</span>
                    <span className="h-4 w-px bg-stone-300 ml-0.5" />
                  </div>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    readOnly={isPhoneLocked}
                    tabIndex={isPhoneLocked ? -1 : undefined}
                    aria-readonly={isPhoneLocked}
                    value={watchPhone || ""}
                    onKeyDown={isPhoneLocked ? undefined : handlePhoneKeyDown}
                    onChange={isPhoneLocked ? undefined : handlePhoneChange}
                    placeholder="9876543210"
                    className={`w-full border rounded-xl pl-[76px] py-2.5 text-sm outline-none ${
                      isPhoneLocked
                        ? "bg-stone-100 border-stone-200 text-stone-500 font-medium cursor-not-allowed select-none pr-9"
                        : `bg-[#fcfaf7] text-stone-900 pr-3.5 focus:border-[#c4431d] ${
                            regErrors.phone ? "border-rose-500 ring-1 ring-rose-400/40" : "border-stone-300"
                          }`
                    }`}
                  />
                  {isPhoneLocked && (
                    <Lock size={14} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                  )}
                </div>
                {regErrors.phone && (
                  <p className="mt-1 text-xs font-semibold text-rose-600 flex items-center gap-1.5" role="alert">
                    <AlertCircle size={13} className="shrink-0 text-rose-500" />
                    <span>{regErrors.phone.message}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  City
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mumbai"
                  {...registerField("city")}
                  className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-[#c4431d]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  What would you like to learn? (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Share your resin art goal or question..."
                  {...registerField("challenge")}
                  className="w-full bg-[#fcfaf7] border border-stone-300 rounded-xl px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-[#c4431d] resize-none"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRegisterModal({ isOpen: false, webinar: null })}
                  className="flex-1 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={registeringId === registerModal.webinar.id}
                  className="flex-1 py-2.5 bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 disabled:opacity-60 text-white font-bold rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  {registeringId === registerModal.webinar.id && (
                    <Loader2 size={15} className="animate-spin" />
                  )}
                  <span>
                    {registeringId === registerModal.webinar.id ? "Registering..." : "Confirm Registration"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upgrade Modal */}
      <TierPurchaseModal
        isOpen={purchaseModal}
        onClose={() => setPurchaseModal(false)}
        targetTierCode="L0"
        currentLevel={isGeneral ? "General Member" : (stats?.membershipLevel || user?.membershipLevel || "Fast Track (L0)")}
        onUpgradeSuccess={() => {
          setPurchaseModal(false);
          fetchData();
        }}
      />
    </div>
  );
}
