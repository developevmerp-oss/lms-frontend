'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Video,
  MonitorPlay,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Calendar,
  Radio,
  X,
} from 'lucide-react';
import { API_BASE_URL, getImageUrl } from '@/config/api';
import { useAuth } from '@/context/AuthContext';

interface StudentWelcomeModalProps {
  studentName: string;
  studentLevelCode: string;
}

export const StudentWelcomeModal = ({
  studentLevelCode,
}: StudentWelcomeModalProps) => {
  const { token, user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [offer, setOffer] = useState<any | null>(null);
  const [webinar, setWebinar] = useState<any | null>(null);
  const [liveClass, setLiveClass] = useState<any | null>(null);
  const [activeSlide, setActiveSlide] = useState<number>(1);

  useEffect(() => {
    if (!token || !user?.id) return;
    if (typeof window === 'undefined') return;

    const sessionKey = `student_welcome_seen_${user.id}_${token.slice(-10)}`;
    if (sessionStorage.getItem(sessionKey)) return;

    let cancelled = false;

    const loadHighlights = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const [offersRes, webinarRes, classesRes] = await Promise.all([
          fetch(`${API_BASE_URL}/dashboard/offers`).catch(() => null),
          fetch(`${API_BASE_URL}/webinar/events`, { headers }).catch(() => null),
          fetch(`${API_BASE_URL}/classes`, { headers }).catch(() => null),
        ]);

        const now = Date.now();
        let foundOffer: any = null;
        let foundWebinar: any = null;
        let foundClass: any = null;

        if (offersRes && offersRes.ok) {
          const offersData = await offersRes.json().catch(() => []);
          const list = Array.isArray(offersData)
            ? offersData
            : Array.isArray(offersData?.data)
            ? offersData.data
            : [];
          foundOffer =
            list.find((o: any) => {
              const isActive = o.isActive !== false;
              const notStarted = o.startDate && new Date(o.startDate).getTime() > now;
              const notExpired = !o.endDate || new Date(o.endDate).getTime() >= now;
              return isActive && !notStarted && notExpired;
            }) || null;
        }

        if (webinarRes && webinarRes.ok) {
          const wData = await webinarRes.json().catch(() => ({}));
          const list = Array.isArray(wData?.data) ? wData.data : [];
          const upcoming = list
            .filter((w: any) => {
              if (w.status === 'completed' || w.status === 'cancelled') return false;
              const startMs = new Date(w.scheduledAt).getTime();
              const durationMs = (Number(w.durationMinutes) || 90) * 60 * 1000;
              return !isNaN(startMs) && startMs + durationMs >= now;
            })
            .sort(
              (a: any, b: any) =>
                new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
            );
          foundWebinar = upcoming[0] || null;
        }

        if (classesRes && classesRes.ok) {
          const cData = await classesRes.json().catch(() => ({}));
          const list = Array.isArray(cData?.data) ? cData.data : [];
          const upcoming = list
            .filter((c: any) => {
              if (c.status === 'completed' || c.status === 'cancelled') return false;
              const startMs = new Date(c.scheduledAt).getTime();
              const durationMs = (Number(c.durationMinutes) || 60) * 60 * 1000;
              return !isNaN(startMs) && startMs + durationMs >= now;
            })
            .sort(
              (a: any, b: any) =>
                new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
            );
          foundClass = upcoming[0] || null;
        }

        if (cancelled) return;

        if (foundOffer || foundWebinar || foundClass) {
          setOffer(foundOffer);
          setWebinar(foundWebinar);
          setLiveClass(foundClass);
          setIsOpen(true);
          sessionStorage.setItem(sessionKey, '1');
        }
      } catch (err) {
        console.error('Failed to load welcome highlights:', err);
      }
    };

    loadHighlights();
    return () => {
      cancelled = true;
    };
  }, [token, user?.id]);

  if (!isOpen) return null;

  const isLiveClassAccessible = ['L1', 'L2', 'L3', 'L3+'].includes(studentLevelCode);

  const formatDateParts = (iso?: string) => {
    if (!iso) return { dayNum: '--', monthShort: '', month: '', weekday: '', time: '', weekdayTime: '' };
    const d = new Date(iso);
    if (isNaN(d.getTime())) return { dayNum: '--', monthShort: '', month: '', weekday: '', time: '', weekdayTime: '' };
    const dayNum = String(d.getDate()).padStart(2, '0');
    const monthShort = d.toLocaleDateString('en-IN', { month: 'short' });
    const month = d.toLocaleDateString('en-IN', { month: 'long' });
    const weekday = d.toLocaleDateString('en-IN', { weekday: 'long' });
    const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    return {
      dayNum,
      monthShort,
      month,
      weekday,
      time,
      weekdayTime: `${weekday} · ${time}`,
    };
  };

  const webinarDate = formatDateParts(webinar?.scheduledAt);
  const classDate = formatDateParts(liveClass?.scheduledAt);

  type CardKey = 'offer' | 'webinar' | 'class';
  const availableCards: CardKey[] = [
    ...(offer ? (['offer'] as CardKey[]) : []),
    ...(webinar ? (['webinar'] as CardKey[]) : []),
    ...(liveClass ? (['class'] as CardKey[]) : []),
  ];
  const cardCount = availableCards.length;
  const safeActiveIdx = cardCount > 0 ? Math.min(activeSlide, cardCount - 1) : 0;

  const handlePrevSlide = () => {
    if (cardCount <= 1) return;
    setActiveSlide((prev) => (prev - 1 + cardCount) % cardCount);
  };

  const handleNextSlide = () => {
    if (cardCount <= 1) return;
    setActiveSlide((prev) => (prev + 1) % cardCount);
  };

  const renderCard = (key: CardKey, isFocused: boolean, positionClass: string) => {
    if (key === 'offer' && offer) {
      return (
        <div
          key="offer"
          onClick={() => setActiveSlide(availableCards.indexOf('offer'))}
          className={`relative w-full max-w-[17rem] sm:max-w-[18rem] min-h-[21.5rem] sm:min-h-[23rem] rounded-3xl overflow-hidden bg-stone-900 border border-[#ecdccb] shadow-xl transition-all duration-300 cursor-pointer select-none flex flex-col justify-between ${positionClass} ${
            isFocused ? 'z-20 md:scale-[1.03]' : 'z-10 opacity-95 hover:opacity-100'
          }`}
        >
          {/* Offer Image as Full Background */}
          <img
            src={offer.imageUrl ? getImageUrl(offer.imageUrl) : '/images/journey/level-1.jpg'}
            alt={offer.title || 'Special Offer'}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(0,0,0,0.10) 0%, rgba(0,0,0,0.38) 52%, rgba(0,0,0,0.82) 100%)',
            }}
          />

          <div className="relative z-10 flex-1 p-5 sm:p-6 flex flex-col justify-between text-white">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-sm border border-[#ecdccb] text-[#942008] text-xs font-bold shadow-xs">
                <Sparkles size={12} className="text-[#c4431d]" />
                <span>Special Offer</span>
              </span>
            </div>

            <div>
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-tight text-white">
                {offer.discountType === 'percentage'
                  ? `Get ${offer.discountValue}% Off`
                  : `Get ₹${offer.discountValue} Off`}
              </h3>
              <p className="text-xs sm:text-sm text-[#F5E6D8]/90 mt-1.5 line-clamp-2 leading-relaxed">
                {offer.bannerText && offer.bannerText !== offer.title
                  ? offer.bannerText
                  : offer.title || 'Unlock premium resin classes, workshops and creative resources.'}
              </p>

              <Link
                href={
                  offer.levelCode && offer.levelCode !== 'ALL'
                    ? `/student/courses?level=${encodeURIComponent(offer.levelCode)}`
                    : '/student/courses'
                }
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(false);
                }}
                className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#D8662B] hover:bg-[#C4531A] text-white text-xs sm:text-sm font-bold shadow-md transition-colors"
              >
                <span>Discover Offer</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      );
    }

    if (key === 'webinar' && webinar) {
      return (
        <div
          key="webinar"
          onClick={() => setActiveSlide(availableCards.indexOf('webinar'))}
          className={`relative w-full max-w-[17rem] sm:max-w-[18.5rem] min-h-[22rem] sm:min-h-[23.5rem] rounded-3xl overflow-hidden bg-[#F7F6EE] border border-[#E3E2CE] shadow-2xl transition-all duration-300 cursor-pointer select-none ${positionClass} ${
            isFocused ? 'z-30 md:scale-[1.04]' : 'z-10 opacity-95 hover:opacity-100'
          }`}
        >
          {/* Organic sage clip-path wave top-right */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 -right-2 w-48 h-48 bg-[#C5C8A3]/55"
            style={{
              clipPath: 'polygon(35% 0%, 100% 0%, 100% 85%, 72% 72%, 56% 42%, 28% 22%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 w-44 h-44 bg-[#D8DAC0]/75"
            style={{
              clipPath: 'ellipse(68% 58% at 88% 14%)',
            }}
          />
          {/* Organic sage clip-path wave bottom-left */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-2 -left-2 w-48 h-40 bg-[#D6D9BC]/65"
            style={{
              clipPath: 'ellipse(72% 55% at 18% 92%)',
            }}
          />
          {/* Subtle gold accent curve */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full"
            viewBox="0 0 280 360"
            fill="none"
          >
            <path
              d="M175 0 C 210 65, 235 120, 265 190 C 275 215, 265 250, 240 270"
              stroke="#C8A951"
              strokeWidth="1"
              strokeOpacity="0.55"
            />
            <path
              d="M0 295 C 45 270, 95 295, 130 360"
              stroke="#C8A951"
              strokeWidth="1"
              strokeOpacity="0.45"
            />
          </svg>

          <div className="relative z-10 h-full min-h-[22rem] sm:min-h-[23.5rem] p-5 sm:p-6 flex flex-col justify-between text-[#3B1F14]">
            <div>
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#D8D7B9] border border-[#B0B589] text-[#4A5026] flex items-center justify-center shadow-2xs">
                <Video size={20} />
              </div>

              <h3 className="mt-3.5 text-xl sm:text-2xl font-extrabold tracking-tight leading-tight text-[#3B1F14]">
                Upcoming
                <br />
                Webinar
              </h3>
              <p className="mt-1 text-xs font-semibold text-[#6A5A4D] line-clamp-1">
                {webinar.title}
              </p>

              <div className="mt-3 text-2xl sm:text-3xl font-black tracking-tight leading-none text-[#5D6430]">
                {webinarDate.dayNum} {webinarDate.monthShort}
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#5A4638]">
                <Calendar size={14} className="text-[#5D6430] shrink-0" />
                <span className="truncate">
                  {webinarDate.weekday} · {webinarDate.time}
                </span>
              </div>

              <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#EFEFE2] border border-[#D4D6BA] text-[#4C5229] text-xs font-semibold">
                <MonitorPlay size={13} className="shrink-0" />
                <span>{webinar.durationMinutes || 90} min · Online</span>
              </div>
            </div>

            <Link
              href="/student/webinar"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
              }}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#5F6632] hover:bg-[#4E5427] text-white text-xs sm:text-sm font-bold shadow-md transition-colors"
            >
              <span>{webinar.isRegistered ? 'Join Webinar' : 'Reserve Spot'}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      );
    }

    if (key === 'class' && liveClass) {
      return (
        <div
          key="class"
          onClick={() => setActiveSlide(availableCards.indexOf('class'))}
          className={`relative w-full max-w-[17rem] sm:max-w-[18rem] min-h-[21.5rem] sm:min-h-[23rem] rounded-3xl overflow-hidden bg-[#FCEEE7] border border-[#F2D8CB] shadow-xl transition-all duration-300 cursor-pointer select-none ${positionClass} ${
            isFocused ? 'z-20 md:scale-[1.03]' : 'z-10 opacity-95 hover:opacity-100'
          }`}
        >
          {/* Top-right concentric terracotta arcs */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 -right-2 w-28 h-28 text-[#DF9A7E]"
            viewBox="0 0 120 120"
            fill="none"
          >
            <circle cx="110" cy="10" r="34" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.6" />
            <circle cx="110" cy="10" r="52" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.5" />
            <circle cx="110" cy="10" r="70" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.4" />
            <circle cx="110" cy="10" r="88" stroke="currentColor" strokeWidth="1.2" strokeOpacity="0.28" />
          </svg>

          {/* Bottom-right peach/terracotta clip-path orb */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -right-8 w-44 h-44 bg-[#E6B39B]/65"
            style={{
              clipPath: 'circle(50% at 50% 50%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-10 left-12 w-20 h-20 bg-[#F3CFC0]/55"
            style={{
              clipPath: 'circle(48% at 50% 50%)',
            }}
          />

          <div className="relative z-10 h-full min-h-[21.5rem] sm:min-h-[23rem] p-5 sm:p-6 flex flex-col justify-between text-[#3B1F14]">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F9D8CB] text-[#9A3B23] text-xs font-bold">
                <Radio size={13} />
                <span>Live Class</span>
              </span>

              <h3 className="mt-4 text-lg sm:text-xl font-extrabold tracking-tight leading-snug text-[#3B1F14] line-clamp-2">
                {liveClass.title}
              </h3>

              <div className="mt-4 space-y-2 text-xs sm:text-sm font-medium text-[#5A4638]">
                <div className="flex items-center gap-2">
                  <Calendar size={14} className="text-[#9A3B23] shrink-0" />
                  <span className="truncate">
                    {classDate.dayNum} {classDate.monthShort} · {classDate.weekday}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock size={14} className="text-[#9A3B23] shrink-0" />
                  <span>
                    {classDate.time} · {liveClass.durationMinutes || 60} min
                  </span>
                </div>
              </div>
            </div>

            <Link
              href={isLiveClassAccessible ? '/student/classes' : '/student/courses'}
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
              }}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#C8593D] hover:bg-[#B2472C] text-white text-xs sm:text-sm font-bold shadow-md transition-colors"
            >
              <span>{isLiveClassAccessible ? 'Join Class' : 'Unlock Live Classes'}</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 bg-[#2A1810]/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-4xl rounded-3xl border border-[#EADDD0] bg-[#FDF6EF] shadow-2xl overflow-hidden text-[#3B1F14] animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col"
      >
        {/* Decorative Organic Corner Clip-Path Accents */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 w-60 h-44 bg-gradient-to-br from-[#E7D4C0]/70 via-[#F2E2D0]/55 to-transparent"
          style={{
            clipPath: 'polygon(18% 0%, 100% 0%, 100% 100%, 58% 72%, 34% 40%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-12 -left-10 w-64 h-40 bg-gradient-to-tr from-[#EBD8C5]/70 via-[#F5E8DA]/45 to-transparent"
          style={{
            clipPath: 'ellipse(68% 58% at 24% 88%)',
          }}
        />

        {/* Top-Right Close Button */}
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          aria-label="Close"
          className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-30 w-9 h-9 rounded-full bg-[#F2E7DC] hover:bg-[#E7D8C8] text-[#432818] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X size={17} strokeWidth={2.2} />
        </button>

        {/* Top Header */}
        <div className="relative z-10 px-6 sm:px-10 pt-5 sm:pt-6 pb-2 sm:pb-3 text-center shrink-0">
          <div className="inline-flex items-center justify-center gap-1.5 text-[#C68B59] mb-1">
            <Sparkles size={16} />
          </div>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#3B1F14] tracking-tight leading-tight">
            This week&apos;s creative picks
          </h2>
          <p className="text-xs sm:text-sm text-[#785D4E] mt-1">
            Special offer, upcoming webinar &amp; a live class — curated for your creative growth.
          </p>
        </div>

        {/* Center Fanned Cards Carousel */}
        <div className="relative z-10 px-4 sm:px-8 py-3 sm:py-4 flex-1 overflow-y-auto flex flex-col items-center justify-center">
          <div className="relative w-full flex items-center justify-center">
            {cardCount > 1 && (
              <button
                type="button"
                onClick={handlePrevSlide}
                aria-label="Previous card"
                className="flex absolute left-0 sm:left-1 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 hover:bg-white border border-[#E7D8C8] text-[#432818] shadow-sm items-center justify-center transition-all cursor-pointer"
              >
                <ChevronLeft size={18} />
              </button>
            )}

            {/* Desktop & Tablet 3-card fanned layout */}
            <div className="hidden md:flex items-center justify-center gap-3 lg:gap-5 py-3 px-10 w-full">
              {availableCards.map((key, idx) => {
                const isFocused = idx === safeActiveIdx;
                let tiltClass = '';
                if (cardCount === 3) {
                  tiltClass =
                    idx === 0
                      ? '-rotate-3 translate-y-2'
                      : idx === 2
                        ? 'rotate-3 translate-y-2'
                        : '';
                } else if (cardCount === 2) {
                  tiltClass = idx === 0 ? '-rotate-2 translate-y-1' : 'rotate-2 translate-y-1';
                }
                return renderCard(key, isFocused, tiltClass);
              })}
            </div>

            {/* Mobile single-card carousel */}
            <div className="flex md:hidden items-center justify-center w-full px-8 py-2">
              {availableCards[safeActiveIdx] &&
                renderCard(availableCards[safeActiveIdx], true, '')}
            </div>

            {cardCount > 1 && (
              <button
                type="button"
                onClick={handleNextSlide}
                aria-label="Next card"
                className="flex absolute right-0 sm:right-1 z-30 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 hover:bg-white border border-[#E7D8C8] text-[#432818] shadow-sm items-center justify-center transition-all cursor-pointer"
              >
                <ChevronRight size={18} />
              </button>
            )}
          </div>

          {/* Pagination Dots */}
          {cardCount > 1 && (
            <div className="flex items-center justify-center gap-2 mt-3">
              {availableCards.map((key, idx) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveSlide(idx)}
                  aria-label={`Show card ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    idx === safeActiveIdx
                      ? 'w-2.5 bg-[#5F6632]'
                      : 'w-2 bg-[#D8C7B8] hover:bg-[#BCA795]'
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="relative z-10 px-5 sm:px-8 py-3.5 sm:py-4 border-t border-[#EADDD0] bg-[#FDF6EF]/95 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm italic text-[#785D4E] font-medium">
            <Sparkles size={13} className="text-[#C68B59]" />
            <span>Stay inspired. Keep creating.</span>
          </span>

          <div className="flex items-center gap-4 ml-auto">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-xs sm:text-sm font-semibold text-[#6E5546] hover:text-[#3B1F14] transition-colors cursor-pointer"
            >
              Maybe later
            </button>

            <Link
              href="/student/dashboard"
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-[#5F6632] hover:bg-[#4E5427] text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer"
            >
              <span>Continue to dashboard</span>
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
