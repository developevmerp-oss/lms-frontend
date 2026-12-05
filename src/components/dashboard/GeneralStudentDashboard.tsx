"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Layers,
  Star,
  Gift,
  BookOpen,
  Trophy,
  Award,
  Calendar,
  Users,
  ArrowRight,
  Sparkles,
  Clock,
} from "lucide-react";
import { API_BASE_URL, getImageUrl } from "@/config/api";
import { getComputedTierPricing } from "@/utils/tierPricing";
import { DashboardHighlightsSlider } from "@/components/dashboard/DashboardHighlightsSlider";

interface GeneralStudentDashboardProps {
  studentName: string;
  stats: any;
  liveTiers: any[];
  campaignOffers: any[];
  token: string | null;
  onSelectTier: (tierCode: string) => void;
}

const DEFAULT_MEMBERSHIP_CARDS = [
  { code: "L0", name: "Fast Track", description: "Start with the fundamentals." },
  { code: "L1", name: "Explore", description: "Discover new techniques." },
  { code: "L2", name: "Master", description: "Develop advanced skills." },
  { code: "L3", name: "Renaissance", description: "Become a certified resin artist." },
];

export const GeneralStudentDashboard = ({
  studentName,
  stats,
  liveTiers,
  campaignOffers,
  token,
  onSelectTier,
}: GeneralStudentDashboardProps) => {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [upcomingWebinar, setUpcomingWebinar] = useState<any | null>(null);
  const [standaloneCourses, setStandaloneCourses] = useState<any[]>([]);

  useEffect(() => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };

    fetch(`${API_BASE_URL}/courses`, { headers })
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : [];
        const filtered = list.filter((c: any) => {
          const lvl = String(c.levelCode || "").toUpperCase().trim();
          return (!lvl || lvl === "NONE" || lvl === "STANDALONE") && c.isPublished !== false;
        });
        setStandaloneCourses(filtered);
      })
      .catch(() => { });

    fetch(`${API_BASE_URL}/leaderboard`, { headers })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setLeaderboard(data.slice(0, 5));
        }
      })
      .catch(() => { });

    fetch(`${API_BASE_URL}/webinar/events`, { headers })
      .then((r) => r.json())
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        const now = Date.now();
        const next = list
          .filter(
            (w: any) =>
              w.status === "live" ||
              (w.status !== "completed" &&
                w.status !== "cancelled" &&
                new Date(w.scheduledAt).getTime() >= now)
          )
          .sort(
            (a: any, b: any) =>
              new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
          );
        if (next.length > 0) setUpcomingWebinar(next[0]);
      })
      .catch(() => { });
  }, [token]);

  const activeOffer = Array.isArray(campaignOffers)
    ? campaignOffers.find(
      (o: any) =>
        o.isActive !== false &&
        (!o.endDate || new Date(o.endDate).getTime() >= Date.now())
    )
    : null;

  const publishedLiveTiers = Array.isArray(liveTiers)
    ? [...liveTiers]
      .filter((t: any) => t.isPublished !== false)
      .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
    : [];

  const membershipCards = (publishedLiveTiers.length > 0 ? publishedLiveTiers : DEFAULT_MEMBERSHIP_CARDS).map((item: any) => {
    const code = (item.code || item.levelCode || "").toUpperCase();
    const pricing = getComputedTierPricing(code, liveTiers, campaignOffers);
    return {
      code,
      name: item.name || pricing.name || code,
      description: item.description || "",
      thumbnail: item.thumbnail || item.image || item.bannerImage || null,
      price: pricing.finalPrice,
      hasOffer: pricing.hasOffer,
      originalPrice: pricing.originalPrice,
    };
  });

  const discoverCourses = standaloneCourses.slice(0, 2);

  const earnedBadges: any[] = Array.isArray(stats?.badges) ? stats.badges : [];
  const communityWins: any[] = Array.isArray(stats?.communityWins) ? stats.communityWins : [];
  const winsWithImages = communityWins.filter((w: any) => w.image).slice(0, 6);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Greeting Header */}
      <div>
        <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-stone-900 tracking-tight">
          Welcome back, {studentName}
        </h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Discover your creativity and begin your resin art journey.
        </p>
      </div>

      {/* Row 1: Membership + Total XP + Highlights Slider / Special Offers */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        {/* Current Membership */}
        <div className="bg-white/95 border border-[#ecdccb] rounded-2xl p-5 shadow-[0_4px_16px_-4px_rgba(45,30,15,0.06)] flex flex-col justify-between min-h-[230px] sm:min-h-[250px]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d] shrink-0">
              <Layers size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-stone-500">Current Membership</p>
              <p className="text-base sm:text-lg font-bold text-stone-900 mt-0.5 leading-snug">
                General Student
              </p>
              <p className="text-xs text-stone-500 mt-1">
                Discover your next learning opportunity.
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-stone-100">
            <Link
              href="/student/courses"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#c4431d] hover:text-[#942008] transition-colors"
            >
              <span>Explore Memberships</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        {/* Total XP */}
        <div className="bg-white/95 border border-[#ecdccb] rounded-2xl p-5 shadow-[0_4px_16px_-4px_rgba(45,30,15,0.06)] flex flex-col justify-between min-h-[230px] sm:min-h-[250px]">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d] shrink-0">
              <Star size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-stone-500">Total XP</p>
              <p className="text-xl sm:text-2xl font-bold text-stone-900 mt-0.5 leading-snug">
                {(stats?.points || 0).toLocaleString()} XP
              </p>
              <p className="text-xs text-stone-500 mt-1">Your earned XP</p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-stone-100">
            <Link
              href="/student/leaderboard"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#c4431d] hover:text-[#942008] transition-colors"
            >
              <span>View Leaderboard</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        {/* Right Side of XP: Highlights Slider (Offer, Webinar, Live Class) with Special Offers fallback */}
        <div className="md:col-span-2">
          <DashboardHighlightsSlider
            token={token}
            campaignOffers={campaignOffers}
            liveTiers={liveTiers}
            studentLevelCode="GENERAL"
            variant="card"
            fallback={
              <div className="h-full min-h-[230px] sm:min-h-[250px] bg-gradient-to-br from-[#fff5ee] via-white to-[#fff9f5] border border-[#ecdccb] rounded-2xl p-5 shadow-[0_4px_16px_-4px_rgba(45,30,15,0.06)] flex flex-col justify-between">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#fde5d6] border border-[#f5ded0] flex items-center justify-center text-[#942008] shrink-0">
                    <Gift size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#942008] uppercase tracking-wide">
                      Special Offers
                    </p>
                    <h3 className="text-base sm:text-lg font-bold text-stone-900 mt-0.5 leading-snug">
                      {activeOffer?.title || "Unlock your creativity."}
                    </h3>
                    <p className="text-xs text-stone-600 mt-1 line-clamp-2">
                      {activeOffer?.description ||
                        "Explore exclusive course and membership offers."}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <Link
                    href="/student/courses"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white text-xs font-bold shadow-sm transition-all"
                  >
                    <span>View Offers</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </div>
            }
          />
        </div>
      </div>

      {/* Row 2: Explore Memberships */}
      <section className="bg-white/95 border border-[#ecdccb] rounded-3xl p-5 sm:p-6 shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d]">
              <Layers size={16} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-stone-900">
                Explore Memberships
              </h2>
              <p className="text-xs text-stone-500">
                Choose the right membership for your creative journey.
              </p>
            </div>
          </div>
          <Link
            href="/student/courses"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#c4431d] hover:text-[#942008] transition-colors"
          >
            <span>View All</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {membershipCards.map((tier) => (
            <div
              key={tier.code}
              className="rounded-2xl border border-stone-200/90 bg-[#fcfaf7] overflow-hidden flex flex-col justify-between hover:border-[#c4431d]/50 transition-all shadow-2xs"
            >
              <div>
                <div className="relative w-full aspect-video bg-gradient-to-br from-[#fde5d6] via-[#fff5ee] to-[#f8e7dc] overflow-hidden">
                  {tier.thumbnail ? (
                    <img
                      src={getImageUrl(tier.thumbnail)}
                      alt={tier.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#c4431d]/40">
                      <Sparkles size={28} />
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/95 border border-[#f5ded0] text-[#942008] text-[10px] font-black shadow-2xs max-w-[85%] truncate">
                    {tier.name}
                  </span>
                </div>
                <div className="p-3.5">
                  <h3 className="text-sm font-bold text-stone-900 truncate">
                    {tier.name}
                  </h3>
                  <p className="text-xs text-stone-500 mt-1 line-clamp-2 min-h-[32px]">
                    {tier.description}
                  </p>
                </div>
              </div>

              <div className="px-3.5 pb-3.5 pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-sm font-bold text-stone-900">{tier.price}</span>
                  {tier.hasOffer && tier.originalPrice && (
                    <span className="ml-1.5 text-[10px] text-stone-400 line-through">
                      {tier.originalPrice}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTier(tier.code)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#c4431d] hover:text-[#942008] cursor-pointer shrink-0"
                >
                  <span>View Details</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Row 3: Standalone Courses + Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Standalone Courses */}
        <section className="bg-white/95 border border-[#ecdccb] rounded-3xl p-5 sm:p-6 shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d]">
                  <BookOpen size={16} />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-stone-900">Standalone Courses</h2>
                  <p className="text-xs text-stone-500">
                    Explore standalone courses and learn new skills.
                  </p>
                </div>
              </div>
              <Link
                href="/student/courses"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#c4431d] hover:text-[#942008]"
              >
                <span>View All</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            {discoverCourses.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-400">
                No standalone courses available right now.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {discoverCourses.map((course: any) => (
                  <div
                    key={course.id}
                    className="rounded-2xl border border-stone-200/90 bg-[#fcfaf7] overflow-hidden flex flex-col justify-between hover:border-[#c4431d]/50 transition-all shadow-2xs"
                  >
                    <div>
                      <div className="relative w-full aspect-video bg-gradient-to-br from-[#fde5d6] via-[#fff5ee] to-[#f8e7dc] overflow-hidden">
                        {course.image || course.flyerImage ? (
                          <img
                            src={getImageUrl(course.image || course.flyerImage)}
                            alt={course.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#c4431d]/40">
                            <BookOpen size={28} />
                          </div>
                        )}
                        <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-white/95 border border-[#f5ded0] text-[#942008] text-[10px] font-black shadow-2xs">
                          STANDALONE
                        </span>
                      </div>
                      <div className="p-3.5">
                        <h3 className="text-sm font-bold text-stone-900 truncate">
                          {course.title}
                        </h3>
                        <p className="text-xs text-stone-500 mt-1 line-clamp-2 min-h-[32px]">
                          {course.description || "Master essential resin art techniques."}
                        </p>
                      </div>
                    </div>

                    <div className="px-3.5 pb-3.5 pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-sm font-bold text-stone-900">
                          {course.price
                            ? String(course.price).startsWith("₹")
                              ? course.price
                              : `₹${course.price}`
                            : "Free"}
                        </span>
                      </div>
                      <Link
                        href="/student/courses"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#c4431d] hover:text-[#942008] shrink-0"
                      >
                        <span>View Course</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Leaderboard */}
        <section className="bg-white/95 border border-[#ecdccb] rounded-3xl p-5 sm:p-6 shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)]">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d]">
                <Trophy size={16} />
              </div>
              <h2 className="text-base sm:text-lg font-bold text-stone-900">Leaderboard</h2>
            </div>
            <Link
              href="/student/leaderboard"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#c4431d] hover:text-[#942008]"
            >
              <span>View All</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {leaderboard.length === 0 ? (
            <div className="py-8 text-center text-xs text-stone-400">
              Loading leaderboard rankings...
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {leaderboard.map((entry: any, idx: number) => (
                <div
                  key={entry.id || idx}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-center text-xs font-black text-stone-500 shrink-0">
                      {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${idx + 1}`}
                    </span>
                    <div className="w-8 h-8 rounded-full bg-[#fde5d6] border border-[#f5ded0] flex items-center justify-center text-xs font-black text-[#942008] shrink-0">
                      {(entry.name || "S").charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm font-semibold text-stone-800 truncate">
                      {entry.name || "Student"}
                    </span>
                  </div>
                  <span className="text-xs font-black text-stone-700 shrink-0">
                    {(entry.points || 0).toLocaleString()} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 4: Badges Earned + Upcoming Webinars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Badges Earned */}
        <section className="bg-white/95 border border-[#ecdccb] rounded-3xl p-5 sm:p-6 shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)]">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 rounded-xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d]">
              <Award size={16} />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-stone-900">Badges Earned</h2>
          </div>

          {earnedBadges.length === 0 ? (
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#fcfaf7] border border-stone-200/80">
              <div className="w-12 h-12 rounded-2xl bg-[#fde5d6] border border-[#f5ded0] flex items-center justify-center text-[#c4431d] shrink-0">
                <Award size={22} />
              </div>
              <div>
                <p className="text-sm font-bold text-stone-900">No badges yet</p>
                <p className="text-xs text-stone-500 mt-0.5">
                  Explore eligible activities and unlock your first badge.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5">
              {earnedBadges.map((b: any) => (
                <div
                  key={b.id || b.name}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#fff5ee] border border-[#f5ded0] text-xs font-bold text-[#942008]"
                >
                  <span>{b.icon || "🏅"}</span>
                  <span>{b.name}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Webinars */}
        <section className="bg-white/95 border border-[#ecdccb] rounded-3xl p-5 sm:p-6 shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)]">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 rounded-xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d]">
              <Calendar size={16} />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-stone-900">Upcoming Webinars</h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#fcfaf7] border border-stone-200/80">
            <div className="min-w-0">
              {upcomingWebinar ? (
                <>
                  <p className="text-sm font-bold text-stone-900 truncate">
                    {upcomingWebinar.title}
                  </p>
                  <p className="text-xs text-stone-500 mt-1 flex items-center gap-1.5">
                    <Clock size={12} className="text-[#c4431d]" />
                    <span>
                      {new Date(upcomingWebinar.scheduledAt).toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}{" "}
                      ·{" "}
                      {new Date(upcomingWebinar.scheduledAt).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}{" "}
                      IST
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-bold text-stone-900">Discover upcoming sessions</p>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Learn directly from mentors and get your questions answered.
                  </p>
                </>
              )}
            </div>
            <Link
              href="/student/webinar"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-[#fff5ee] border border-stone-200 hover:border-[#f5ded0] text-stone-800 hover:text-[#942008] text-xs font-bold transition-colors shrink-0"
            >
              <span>View Webinar Schedule</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </section>
      </div>

      {/* Row 5: Community Inspiration */}
      <section className="bg-white/95 border border-[#ecdccb] rounded-3xl p-5 sm:p-6 shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)]">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#fff5ee] border border-[#f5ded0] flex items-center justify-center text-[#c4431d]">
              <Users size={16} />
            </div>
            <h2 className="text-base sm:text-lg font-bold text-stone-900">Community Inspiration</h2>
          </div>
          <Link
            href="/student/feed"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#c4431d] hover:text-[#942008]"
          >
            <span>Explore Feed</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {winsWithImages.length === 0 ? (
          <div className="py-8 text-center text-xs text-stone-400">
            Explore student creations in the{" "}
            <Link href="/student/feed" className="text-[#c4431d] font-bold hover:underline">
              Sisterhood Community Feed
            </Link>
            .
          </div>
        ) : (
          <div
            className={`grid gap-3 ${winsWithImages.length === 1
              ? "grid-cols-1 max-w-xs"
              : winsWithImages.length === 2
                ? "grid-cols-2"
                : winsWithImages.length === 3
                  ? "grid-cols-2 sm:grid-cols-3"
                  : winsWithImages.length === 4
                    ? "grid-cols-2 sm:grid-cols-4"
                    : winsWithImages.length === 5
                      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
                      : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
              }`}
          >
            {winsWithImages.map((win: any, idx: number) => (
              <Link
                key={win.id || idx}
                href="/student/feed"
                className="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-stone-200 bg-stone-100"
              >
                <img
                  src={getImageUrl(win.image)}
                  alt={win.studentName || "Community artwork"}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

