"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Video, MonitorPlay, Clock, Users } from "lucide-react";
import { API_BASE_URL, getImageUrl } from "@/config/api";
import { getComputedTierPricing } from "@/utils/tierPricing";

interface DashboardHighlightsSliderProps {
  token: string | null;
  campaignOffers?: any[];
  liveTiers?: any[];
  studentLevelCode?: string;
  variant?: "banner" | "card";
  fallback?: React.ReactNode;
}

interface SliderSlide {
  id: string;
  kind: "offer" | "webinar" | "class";
  image?: string;
  eyebrow: string;
  headline: string;
  subHeadline: string;
  title: string;
  description: string;
  priceText?: string;
  originalPriceText?: string;
  ctaLabel: string;
  ctaHref: string;
  metaText: string;
  // Date-card fields for webinar / live class (no image)
  dayNum?: string;
  monthYear?: string;
  weekdayTime?: string;
  durationText?: string;
  extraBadge?: string;
}

export const DashboardHighlightsSlider = ({
  token,
  campaignOffers = [],
  liveTiers = [],
  studentLevelCode = "GENERAL",
  variant = "banner",
  fallback = null,
}: DashboardHighlightsSliderProps) => {
  const [upcomingWebinar, setUpcomingWebinar] = useState<any | null>(null);
  const [upcomingClass, setUpcomingClass] = useState<any | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    const now = Date.now();

    fetch(`${API_BASE_URL}/webinar/events`, { headers })
      .then((r) => r.json())
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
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

    fetch(`${API_BASE_URL}/classes`, { headers })
      .then((r) => r.json())
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        const next = list
          .filter(
            (c: any) =>
              c.status === "live" ||
              (c.status !== "completed" &&
                c.status !== "cancelled" &&
                new Date(c.scheduledAt).getTime() >= now)
          )
          .sort(
            (a: any, b: any) =>
              new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
          );
        if (next.length > 0) setUpcomingClass(next[0]);
      })
      .catch(() => { });
  }, [token]);

  const now = Date.now();
  const activeOffer = Array.isArray(campaignOffers)
    ? campaignOffers.find(
      (o: any) =>
        o.isActive !== false &&
        (!o.startDate || new Date(o.startDate).getTime() <= now) &&
        (!o.endDate || new Date(o.endDate).getTime() >= now)
    )
    : null;

  const slides: SliderSlide[] = [];

  if (activeOffer) {
    const targetCode =
      activeOffer.levelCode && activeOffer.levelCode !== "ALL"
        ? activeOffer.levelCode.toUpperCase()
        : "L1";
    const pricing = getComputedTierPricing(targetCode, liveTiers, campaignOffers);

    slides.push({
      id: `offer_${activeOffer.id}`,
      kind: "offer",
      image: activeOffer.imageUrl ? getImageUrl(activeOffer.imageUrl) : undefined,
      eyebrow: "EXCLUSIVE STUDENT OFFER",
      headline:
        activeOffer.discountType === "percentage"
          ? `${activeOffer.discountValue}%`
          : `₹${activeOffer.discountValue}`,
      subHeadline: "OFF",
      title: activeOffer.title || "Upgrade your creative journey",
      description:
        activeOffer.bannerText && activeOffer.bannerText !== activeOffer.title
          ? activeOffer.bannerText
          : "Unlock your next membership at a special price.",
      priceText: pricing?.hasOffer ? pricing.finalPrice : undefined,
      originalPriceText: pricing?.hasOffer ? pricing.originalPrice : undefined,
      ctaLabel: "Grab offer",
      ctaHref: `/student/courses?level=${encodeURIComponent(targetCode)}`,
      metaText: activeOffer.endDate
        ? `Valid till ${new Date(activeOffer.endDate).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
        })}`
        : "Limited-time offer",
    });
  }

  if (upcomingWebinar) {
    const d = new Date(upcomingWebinar.scheduledAt);
    const valid = !isNaN(d.getTime());
    const datePart = valid
      ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }).toUpperCase()
      : "UPCOMING";
    const timePart = valid
      ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }).toUpperCase() + " IST"
      : "";

    slides.push({
      id: `webinar_${upcomingWebinar.id}`,
      kind: "webinar",
      eyebrow:
        upcomingWebinar.status === "live"
          ? "LIVE WEBINAR IN PROGRESS"
          : "UPCOMING LIVE WEBINAR",
      headline: datePart,
      subHeadline: timePart,
      title: upcomingWebinar.title,
      description:
        upcomingWebinar.description ||
        "Learn live resin art techniques and get your questions answered.",
      ctaLabel: upcomingWebinar.isRegistered ? "Join webinar" : "Register now",
      ctaHref: "/student/webinar",
      metaText: upcomingWebinar.isRegistered ? "Seat confirmed" : "Free live session",
      dayNum: valid ? String(d.getDate()).padStart(2, "0") : "--",
      monthYear: valid
        ? d.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
        : "Upcoming",
      weekdayTime: valid
        ? `${d.toLocaleDateString("en-IN", { weekday: "long" })} · ${timePart}`
        : "",
      durationText: `${upcomingWebinar.durationMinutes || 60} mins`,
      extraBadge: `${upcomingWebinar.totalSeats || 500} Seats`,
    });
  }

  if (upcomingClass) {
    const d = new Date(upcomingClass.scheduledAt);
    const valid = !isNaN(d.getTime());
    const datePart = valid
      ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }).toUpperCase()
      : "UPCOMING";
    const timePart = valid
      ? d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }).toUpperCase() + " IST"
      : "";
    const isLiveClassAccessible = ["L1", "L2", "L3", "L3+"].includes(studentLevelCode);

    slides.push({
      id: `class_${upcomingClass.id}`,
      kind: "class",
      eyebrow:
        upcomingClass.status === "live"
          ? "LIVE COACHING CLASS NOW"
          : "UPCOMING LIVE CLASS",
      headline: datePart,
      subHeadline: timePart,
      title: upcomingClass.title,
      description: upcomingClass.instructor
        ? `Interactive live coaching session with ${upcomingClass.instructor}.`
        : "Join your upcoming live mentor coaching class.",
      ctaLabel: isLiveClassAccessible ? "View live class" : "Unlock live classes",
      ctaHref: isLiveClassAccessible ? "/student/classes" : "/student/courses",
      metaText: isLiveClassAccessible ? "Included in membership" : "L1+ membership",
      dayNum: valid ? String(d.getDate()).padStart(2, "0") : "--",
      monthYear: valid
        ? d.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
        : "Upcoming",
      weekdayTime: valid
        ? `${d.toLocaleDateString("en-IN", { weekday: "long" })} · ${timePart}`
        : "",
      durationText: `${upcomingClass.durationMinutes || 60} mins`,
      extraBadge: upcomingClass.instructor || "Live Mentor",
    });
  }

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length, isPaused]);

  useEffect(() => {
    if (activeIndex >= slides.length && slides.length > 0) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  if (slides.length === 0) return <>{fallback}</>;

  if (variant === "card") {
    return (
      <div
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        className="relative overflow-hidden rounded-2xl border border-[#ecdccb] shadow-[0_4px_16px_-4px_rgba(45,30,15,0.08)] min-h-[230px] sm:min-h-[250px] h-full flex flex-col"
      >
        <div className="grid flex-1 h-full">
          {slides.map((slide, idx) => {
            const isCurrent = idx === activeIndex;

            return (
              <div
                key={slide.id}
                aria-hidden={!isCurrent}
                className={`col-start-1 row-start-1 relative flex flex-col justify-between p-5 transition-opacity duration-500 ${
                  isCurrent
                    ? "opacity-100 z-10 pointer-events-auto"
                    : "opacity-0 z-0 pointer-events-none"
                }`}
              >
                {/* Full-bleed Background Image or Warm Gradient */}
                {slide.image ? (
                  <>
                    <img
                      src={slide.image}
                      alt={slide.title}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-stone-950/90 via-stone-900/75 to-stone-900/35" />
                  </>
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#3b1206] via-[#6e210b] to-[#942008]" />
                )}

                {/* Content Overlay */}
                <div className="relative z-10 flex flex-col justify-between h-full gap-3">
                  <div className="min-w-0 max-w-xl">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200/95">
                      {slide.eyebrow}
                    </span>

                    <div className="flex items-baseline gap-2 mt-1 flex-wrap">
                      <span className="text-2xl sm:text-3xl font-black text-white leading-none tracking-tight">
                        {slide.headline}
                      </span>
                      {slide.subHeadline && (
                        <span className="text-sm sm:text-base font-extrabold text-amber-300 uppercase tracking-wide">
                          {slide.subHeadline}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-white mt-2 leading-snug line-clamp-1">
                      {slide.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-200/90 mt-1 line-clamp-2 leading-relaxed">
                      {slide.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href={slide.ctaHref}
                        tabIndex={isCurrent ? 0 : -1}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white text-xs font-bold shadow-sm transition-all"
                      >
                        <span>{slide.ctaLabel}</span>
                        <ArrowUpRight size={14} />
                      </Link>

                      {(slide.priceText || slide.originalPriceText) && (
                        <div className="flex items-baseline gap-1.5">
                          {slide.priceText && (
                            <span className="text-sm font-bold text-white">
                              {slide.priceText}
                            </span>
                          )}
                          {slide.originalPriceText && (
                            <span className="text-xs text-stone-300 line-through">
                              {slide.originalPriceText}
                            </span>
                          )}
                        </div>
                      )}

                      <span className="text-xs text-stone-200/90 font-medium">
                        {slide.metaText}
                      </span>
                    </div>

                    {slides.length > 1 && (
                      <div className="flex items-center gap-1.5">
                        {slides.map((s, dotIdx) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setActiveIndex(dotIdx)}
                            aria-label={`Go to slide ${dotIdx + 1}`}
                            className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                              dotIdx === activeIndex
                                ? "w-5 bg-white"
                                : "w-1.5 bg-white/45 hover:bg-white/75"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="rounded-3xl border border-[#ecdccb] bg-gradient-to-br from-[#fff5ee] via-white to-[#fffaf6] p-4 sm:p-6 shadow-[0_10px_30px_-12px_rgba(90,55,20,0.08)]"
    >
      {/* Stack all slides in the same grid cell so height always stays consistent */}
      <div className="grid">
        {slides.map((slide, idx) => {
          const isCurrent = idx === activeIndex;
          const hasLeftPanel = slide.kind === "offer" && Boolean(slide.image);

          return (
            <div
              key={slide.id}
              aria-hidden={!isCurrent}
              className={`col-start-1 row-start-1 grid grid-cols-1 md:grid-cols-12 gap-5 sm:gap-7 items-center transition-opacity duration-500 ${isCurrent ? "opacity-100 z-10 pointer-events-auto" : "opacity-0 z-0 pointer-events-none"
                }`}
            >
              {/* Left Column: 16:9 Image for Offer only */}
              {hasLeftPanel && slide.image && (
                <div className="md:col-span-5">
                  <div className="aspect-video w-full rounded-2xl overflow-hidden border border-[#f5ded0] bg-[#fde5d6]/50 shadow-xs">
                    <img
                      src={slide.image}
                      alt={slide.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              {/* Right / Full-width Column: Highlight Content */}
              <div
                className={`${hasLeftPanel ? "md:col-span-7" : "md:col-span-12 px-1 sm:px-3"
                  } flex flex-col justify-center min-w-0`}
              >
                <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  {slide.eyebrow}
                </span>

                <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
                  <span className="text-3xl sm:text-4xl lg:text-[2.5rem] font-black text-[#c4431d] leading-none tracking-tight">
                    {slide.headline}
                  </span>
                  {slide.subHeadline && (
                    <span className="text-base sm:text-2xl font-extrabold text-[#c4431d] uppercase tracking-wide">
                      {slide.subHeadline}
                    </span>
                  )}
                </div>

                <h3 className="text-base sm:text-xl lg:text-xl font-bold text-stone-900 mt-2.5 leading-snug line-clamp-1">
                  {slide.title}
                </h3>
                <p className="text-xs sm:text-sm lg:text-lg text-stone-500 mt-1 line-clamp-2 leading-relaxed">
                  {slide.description}
                </p>

                {(slide.priceText || slide.originalPriceText) && (
                  <div className="flex items-baseline gap-2 mt-2.5">
                    {slide.priceText && (
                      <span className="text-base sm:text-lg lg:text-xl font-bold text-stone-900">
                        {slide.priceText}
                      </span>
                    )}
                    {slide.originalPriceText && (
                      <span className="text-xs sm:text-sm lg:text-base text-stone-400 line-through">
                        {slide.originalPriceText}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href={slide.ctaHref}
                    tabIndex={isCurrent ? 0 : -1}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] hover:opacity-95 text-white text-xs sm:text-sm lg:text-base font-bold shadow-sm transition-all"
                  >
                    <span>{slide.ctaLabel}</span>
                    <ArrowUpRight size={15} />
                  </Link>
                  <span className="text-xs sm:text-base lg:text-base text-stone-500 font-medium">{slide.metaText}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Auto-slider Pagination Dots */}
      {slides.length > 1 && (
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${idx === activeIndex
                ? "w-6 bg-[#c4431d]"
                : "w-1.5 bg-stone-300 hover:bg-stone-400"
                }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
