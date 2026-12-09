"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, Video, MonitorPlay, Clock, Calendar, Radio } from "lucide-react";
import { API_BASE_URL, getImageUrl } from "@/config/api";
import { getComputedTierPricing } from "@/utils/tierPricing";

interface DashboardHighlightsSliderProps {
  token: string | null;
  campaignOffers?: any[];
  liveTiers?: any[];
  studentLevelCode?: string;
  variant?: "banner" | "card";
  fallback?: React.ReactNode;
  onSlidesCountChange?: (count: number) => void;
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
  onSlidesCountChange,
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
          .filter((w: any) => {
            if (w.status === "completed" || w.status === "cancelled") return false;
            const startMs = new Date(w.scheduledAt).getTime();
            const durationMs = (Number(w.durationMinutes) || 90) * 60 * 1000;
            return !isNaN(startMs) && startMs + durationMs >= now;
          })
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
          .filter((c: any) => {
            if (c.status === "completed" || c.status === "cancelled") return false;
            const startMs = new Date(c.scheduledAt).getTime();
            const durationMs = (Number(c.durationMinutes) || 60) * 60 * 1000;
            return !isNaN(startMs) && startMs + durationMs >= now;
          })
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
    onSlidesCountChange?.(slides.length);
  }, [slides.length, onSlidesCountChange]);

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
        className="relative overflow-hidden rounded-3xl shadow-md min-h-[16rem] sm:min-h-[17.5rem] h-full flex flex-col"
      >
        <div className="grid flex-1 h-full">
          {slides.map((slide, idx) => {
            const isCurrent = idx === activeIndex;
            const isOffer = slide.kind === "offer";
            const isWebinar = slide.kind === "webinar";

            return (
              <div
                key={slide.id}
                aria-hidden={!isCurrent}
                className={`col-start-1 row-start-1 relative overflow-hidden rounded-3xl flex flex-col justify-between p-4 sm:p-5 transition-opacity duration-500 ${
                  isOffer
                    ? "bg-[#faf8f5] border border-[#ecdccb] text-stone-900"
                    : isWebinar
                      ? "bg-[#F7F6EE] border border-[#E3E2CE] text-[#3B1F14]"
                      : "bg-[#FCEEE7] border border-[#F2D8CB] text-[#3B1F14]"
                } ${
                  isCurrent
                    ? "opacity-100 z-10 pointer-events-auto"
                    : "opacity-0 z-0 pointer-events-none"
                }`}
              >
                {/* Decorative Clip-Paths per Card Type */}
                {isWebinar && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2 -right-2 w-40 h-40 bg-[#C5C8A3]/55"
                      style={{ clipPath: "polygon(35% 0%, 100% 0%, 100% 85%, 72% 72%, 56% 42%, 28% 22%)" }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 right-0 w-36 h-36 bg-[#D8DAC0]/75"
                      style={{ clipPath: "ellipse(68% 58% at 88% 14%)" }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-2 -left-2 w-40 h-32 bg-[#D6D9BC]/65"
                      style={{ clipPath: "ellipse(72% 55% at 18% 92%)" }}
                    />
                  </>
                )}

                {slide.kind === "class" && (
                  <>
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-2 -right-2 w-24 h-24 text-[#DF9A7E]"
                      viewBox="0 0 120 120"
                      fill="none"
                    >
                      <circle cx="110" cy="10" r="34" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.6" />
                      <circle cx="110" cy="10" r="52" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.5" />
                      <circle cx="110" cy="10" r="70" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.4" />
                    </svg>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-8 -right-6 w-36 h-36 bg-[#E6B39B]/65"
                      style={{ clipPath: "circle(50% at 50% 50%)" }}
                    />
                  </>
                )}

                {/* Offer Background Image (Fits cleanly in card with light left-side fade, no coffee color) */}
                {isOffer && slide.image && (
                  <>
                    <img
                      src={slide.image}
                      alt={slide.title}
                      className="absolute inset-0 w-full h-full object-contain object-right"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(90deg, rgba(250,248,245,0.96) 0%, rgba(250,248,245,0.86) 46%, rgba(250,248,245,0.12) 100%)",
                      }}
                    />
                  </>
                )}

                {/* Card Content */}
                <div className="relative z-10 flex flex-col justify-between h-full gap-3">
                  <div className="min-w-0 max-w-md">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        {isWebinar ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D8D7B9] border border-[#B0B589] text-[#4A5026] text-xs font-bold">
                            <Video size={13} />
                            <span>{slide.eyebrow}</span>
                          </span>
                        ) : isOffer ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#fde5d6] border border-[#f5ded0] text-[#942008] text-xs font-bold">
                            <Sparkles size={11} className="text-[#c4431d]" />
                            <span>Special Offer</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F9D8CB] text-[#9A3B23] text-xs font-bold">
                            <Radio size={13} />
                            <span>{slide.eyebrow}</span>
                          </span>
                        )}

                        {slide.durationText && (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                              isWebinar
                                ? "bg-[#EFEFE2] border border-[#D4D6BA] text-[#4C5229]"
                                : "bg-white/70 border border-[#F2D8CB] text-[#9A3B23]"
                            }`}
                          >
                            <Clock size={12} />
                            <span>{slide.durationText}</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline gap-2 mt-2.5 flex-wrap">
                        <span
                          className={`text-2xl sm:text-3xl font-black leading-none tracking-tight ${
                            isOffer ? "text-[#c4431d]" : isWebinar ? "text-[#5D6430]" : "text-[#9A3B23]"
                          }`}
                        >
                          {slide.headline}
                        </span>
                        {slide.subHeadline && (
                          <span
                            className={`text-xs sm:text-sm font-bold uppercase tracking-wide ${
                              isOffer ? "text-stone-700" : "text-[#5A4638]"
                            }`}
                          >
                            {slide.subHeadline}
                          </span>
                        )}
                      </div>

                      <h3
                        className={`text-sm sm:text-base font-extrabold mt-2 leading-snug line-clamp-1 ${
                          isOffer ? "text-stone-900" : "text-[#3B1F14]"
                        }`}
                      >
                        {slide.title}
                      </h3>
                      <p
                        className={`text-xs sm:text-sm mt-1 line-clamp-2 leading-relaxed ${
                          isOffer ? "text-stone-600" : "text-[#5A4638]"
                        }`}
                      >
                        {slide.description}
                      </p>
                    </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href={slide.ctaHref}
                        tabIndex={isCurrent ? 0 : -1}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-white text-xs sm:text-sm font-bold shadow-sm transition-colors ${
                          isOffer
                            ? "bg-[#D8662B] hover:bg-[#C4531A]"
                            : isWebinar
                              ? "bg-[#5F6632] hover:bg-[#4E5427]"
                              : "bg-[#C8593D] hover:bg-[#B2472C]"
                        }`}
                      >
                        <span>{slide.ctaLabel}</span>
                        <ArrowRight size={14} />
                      </Link>

                      {(slide.priceText || slide.originalPriceText) && (
                        <div className="flex items-baseline gap-1.5">
                          {slide.priceText && (
                            <span className="text-sm font-bold text-stone-900">
                              {slide.priceText}
                            </span>
                          )}
                          {slide.originalPriceText && (
                            <span className="text-xs text-stone-400 line-through">
                              {slide.originalPriceText}
                            </span>
                          )}
                        </div>
                      )}

                      <span
                        className={`text-xs font-medium ${
                          isOffer ? "text-stone-600" : "text-[#6E5546]"
                        }`}
                      >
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
                                ? isOffer
                                  ? "w-5 bg-[#D8662B]"
                                  : isWebinar
                                    ? "w-5 bg-[#5F6632]"
                                    : "w-5 bg-[#C8593D]"
                                : isOffer
                                  ? "w-1.5 bg-white/40 hover:bg-white/70"
                                  : "w-1.5 bg-[#D8C7B8] hover:bg-[#BCA795]"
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
      className="relative h-full flex flex-col"
    >
      {/* Stack all slides in the same grid cell so height always stays consistent */}
      <div className="grid flex-1 h-full">
        {slides.map((slide, idx) => {
          const isCurrent = idx === activeIndex;
          const isOffer = slide.kind === "offer";
          const isWebinar = slide.kind === "webinar";
          const hasLeftPanel = isOffer && Boolean(slide.image);

          return (
            <div
              key={slide.id}
              aria-hidden={!isCurrent}
              className={`col-start-1 row-start-1 relative overflow-hidden rounded-3xl p-4 sm:p-6 pb-8 sm:pb-9 h-full shadow-md grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 items-center transition-opacity duration-500 ${
                isOffer
                  ? "bg-[#faf8f5] border border-[#ecdccb] text-stone-900"
                  : isWebinar
                    ? "bg-[#F7F6EE] border border-[#E3E2CE] text-[#3B1F14]"
                    : "bg-[#FCEEE7] border border-[#F2D8CB] text-[#3B1F14]"
              } ${
                isCurrent ? "opacity-100 z-10 pointer-events-auto" : "opacity-0 z-0 pointer-events-none"
              }`}
            >
              {/* Decorative Clip-Paths */}
              {isWebinar && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-2 -right-2 w-56 h-56 bg-[#C5C8A3]/55"
                    style={{ clipPath: "polygon(35% 0%, 100% 0%, 100% 85%, 72% 72%, 56% 42%, 28% 22%)" }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 right-0 w-48 h-48 bg-[#D8DAC0]/75"
                    style={{ clipPath: "ellipse(68% 58% at 88% 14%)" }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-2 -left-2 w-52 h-40 bg-[#D6D9BC]/65"
                    style={{ clipPath: "ellipse(72% 55% at 18% 92%)" }}
                  />
                </>
              )}

              {slide.kind === "class" && (
                <>
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-2 -right-2 w-32 h-32 text-[#DF9A7E]"
                    viewBox="0 0 120 120"
                    fill="none"
                  >
                    <circle cx="110" cy="10" r="34" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.6" />
                    <circle cx="110" cy="10" r="52" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.5" />
                    <circle cx="110" cy="10" r="70" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.4" />
                  </svg>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-10 -right-8 w-48 h-48 bg-[#E6B39B]/65"
                    style={{ clipPath: "circle(50% at 50% 50%)" }}
                  />
                </>
              )}

              {/* Offer Background Image (Fits cleanly in card with light left-side fade, no coffee color) */}
              {hasLeftPanel && slide.image && (
                <>
                  <img
                    src={slide.image}
                    alt={slide.title}
                    className="absolute inset-0 w-full h-full object-contain object-right"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(250,248,245,0.97) 0%, rgba(250,248,245,0.88) 44%, rgba(250,248,245,0.08) 100%)",
                    }}
                  />
                </>
              )}

              {/* Left-aligned Highlight Content */}
              <div
                className={`relative z-10 ${
                  hasLeftPanel ? "md:col-span-7" : "md:col-span-12 px-1 sm:px-3"
                } flex flex-col justify-center min-w-0`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {isOffer ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fde5d6] border border-[#f5ded0] text-[#942008] text-xs font-bold">
                      <Sparkles size={12} className="text-[#c4431d]" />
                      <span>Special Offer</span>
                    </span>
                  ) : isWebinar ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#D8D7B9] border border-[#B0B589] text-[#4A5026] text-xs font-bold">
                      <Video size={14} />
                      <span>{slide.eyebrow}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F9D8CB] text-[#9A3B23] text-xs font-bold">
                      <Radio size={14} />
                      <span>{slide.eyebrow}</span>
                    </span>
                  )}

                  {slide.durationText && !isOffer && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold ${
                        isWebinar
                          ? "bg-[#EFEFE2] border border-[#D4D6BA] text-[#4C5229]"
                          : "bg-white/70 border border-[#F2D8CB] text-[#9A3B23]"
                      }`}
                    >
                      <MonitorPlay size={13} />
                      <span>{slide.durationText}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-baseline gap-2.5 mt-2.5 flex-wrap">
                  <span
                    className={`text-2xl sm:text-3xl lg:text-4xl font-black leading-none tracking-tight ${
                      isOffer ? "text-[#c4431d]" : isWebinar ? "text-[#5D6430]" : "text-[#9A3B23]"
                    }`}
                  >
                    {slide.headline}
                  </span>
                  {slide.subHeadline && (
                    <span
                      className={`text-sm sm:text-lg lg:text-xl font-extrabold uppercase tracking-wide ${
                        isOffer ? "text-stone-700" : "text-[#5A4638]"
                      }`}
                    >
                      {slide.subHeadline}
                    </span>
                  )}
                </div>

                <h3
                  className={`text-base sm:text-xl font-extrabold mt-2 leading-snug line-clamp-1 ${
                    isOffer ? "text-stone-900" : "text-[#3B1F14]"
                  }`}
                >
                  {slide.title}
                </h3>
                <p
                  className={`text-xs sm:text-sm lg:text-base mt-1 line-clamp-2 leading-relaxed ${
                    isOffer ? "text-stone-600" : "text-[#5A4638]"
                  }`}
                >
                  {slide.description}
                </p>

                {(slide.priceText || slide.originalPriceText) && (
                  <div className="flex items-baseline gap-2 mt-2.5">
                    {slide.priceText && (
                      <span className="text-base sm:text-lg font-bold text-stone-900">
                        {slide.priceText}
                      </span>
                    )}
                    {slide.originalPriceText && (
                      <span className="text-xs sm:text-sm text-stone-400 line-through">
                        {slide.originalPriceText}
                      </span>
                    )}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link
                    href={slide.ctaHref}
                    tabIndex={isCurrent ? 0 : -1}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-white text-xs sm:text-sm font-bold shadow-sm transition-colors ${
                      isOffer
                        ? "bg-[#D8662B] hover:bg-[#C4531A]"
                        : isWebinar
                          ? "bg-[#5F6632] hover:bg-[#4E5427]"
                          : "bg-[#C8593D] hover:bg-[#B2472C]"
                    }`}
                  >
                    <span>{slide.ctaLabel}</span>
                    <ArrowRight size={15} />
                  </Link>
                  <span
                    className={`text-xs sm:text-sm font-medium ${
                      isOffer ? "text-stone-600" : "text-[#6E5546]"
                    }`}
                  >
                    {slide.metaText}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Auto-slider Pagination Dots (positioned inside bottom of slider card so height matches adjacent card) */}
      {slides.length > 1 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center justify-center gap-1.5">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                idx === activeIndex
                  ? slides[activeIndex]?.kind === "offer"
                    ? "w-6 bg-[#D8662B]"
                    : slides[activeIndex]?.kind === "webinar"
                      ? "w-6 bg-[#5F6632]"
                      : "w-6 bg-[#C8593D]"
                  : "w-1.5 bg-[#D8C7B8] hover:bg-[#BCA795]"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
