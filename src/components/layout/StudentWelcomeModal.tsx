'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  Video,
  MonitorPlay,
  ArrowUpRight,
  ArrowRight,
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
            .filter(
              (w: any) =>
                w.status === 'live' ||
                (w.status !== 'completed' &&
                  w.status !== 'cancelled' &&
                  new Date(w.scheduledAt).getTime() >= now)
            )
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
            .filter(
              (c: any) =>
                c.status === 'live' ||
                (c.status !== 'completed' &&
                  c.status !== 'cancelled' &&
                  new Date(c.scheduledAt).getTime() >= now)
            )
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
    if (!iso) return { dayNum: '--', month: '', weekdayTime: '' };
    const d = new Date(iso);
    if (isNaN(d.getTime())) return { dayNum: '--', month: '', weekdayTime: '' };
    const dayNum = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleDateString('en-IN', { month: 'long' });
    const weekday = d.toLocaleDateString('en-IN', { weekday: 'long' });
    const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    return {
      dayNum,
      month,
      weekdayTime: `${weekday} · ${time}`,
    };
  };

  const webinarDate = formatDateParts(webinar?.scheduledAt);
  const classDate = formatDateParts(liveClass?.scheduledAt);
  const hasDates = Boolean(webinar || liveClass);

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-5 bg-stone-900/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-3xl rounded-3xl border border-stone-200/90 bg-white shadow-2xl overflow-hidden text-stone-900 animate-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col"
      >
        {/* Top Header */}
        <div className="relative px-6 sm:px-7 pt-5 pb-4 shrink-0">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Close"
            className="absolute right-5 top-5 w-8 h-8 rounded-full hover:bg-stone-100 text-stone-400 hover:text-stone-700 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>

          {/* <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#b4532a]">
            <Sparkles size={13} />
            <span>The Ravishing Edit</span>
          </div> */}
          <h2 className="text-xl sm:text-2xl font-bold text-stone-900 mt-1.5 tracking-tight">
            Your creative week, curated.
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Fresh opportunities, exclusive offers and moments to learn.
          </p>
        </div>

        {/* Scrollable Editorial Body */}
        <div className="px-6 sm:px-7 pb-5 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
            {/* Left Column: Special Offer */}
            {offer && (
              <div
                className={`${
                  hasDates ? 'md:col-span-6' : 'md:col-span-12'
                } rounded-2xl bg-[#faf7f4] border border-stone-200/80 overflow-hidden flex flex-col justify-between`}
              >
                <div className="aspect-video w-full overflow-hidden bg-[#fde5d6]/50">
                  <img
                    src={
                      offer.imageUrl
                        ? getImageUrl(offer.imageUrl)
                        : '/images/journey/level-1.jpg'
                    }
                    alt={offer.title || 'Special Offer'}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#b4532a]">
                      Student Exclusive
                    </span>
                    <div className="text-3xl sm:text-4xl font-bold text-stone-900 mt-1 tracking-tight">
                      {offer.discountType === 'percentage'
                        ? `${offer.discountValue}% OFF`
                        : `₹${offer.discountValue} OFF`}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-stone-900 mt-2 leading-snug">
                      {offer.title || 'Make more. Spend less.'}
                    </h3>
                    <p className="text-xs text-stone-500 mt-1 line-clamp-2 leading-relaxed">
                      {offer.bannerText && offer.bannerText !== offer.title
                        ? offer.bannerText
                        : 'Unlock your next resin art course at a special price.'}
                    </p>
                  </div>

                  <Link
                    href={
                      offer.levelCode && offer.levelCode !== 'ALL'
                        ? `/student/courses?level=${encodeURIComponent(offer.levelCode)}`
                        : '/student/courses'
                    }
                    onClick={() => setIsOpen(false)}
                    className="mt-4 w-full flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#d46534] hover:bg-[#c4431d] text-white text-xs sm:text-sm font-bold transition-colors shadow-xs"
                  >
                    <span>Discover offer</span>
                    <ArrowUpRight size={15} />
                  </Link>
                </div>
              </div>
            )}

            {/* Right Column: Save the dates (Webinar + Live Class) */}
            {hasDates && (
              <div
                className={`${
                  offer ? 'md:col-span-6' : 'md:col-span-12'
                } flex flex-col`}
              >
                <h3 className="text-sm font-bold text-stone-800 mb-3">
                  Save the dates
                </h3>

                <div className="space-y-3 flex-1 flex flex-col justify-between">
                  {/* 01 / WEBINAR */}
                  {webinar && (
                    <div className="p-4 rounded-2xl border border-stone-200/80 bg-white flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#b4532a]">
                          01 / Webinar
                        </span>
                        <Video size={14} className="text-[#b4532a]" />
                      </div>

                      <div className="flex items-center gap-3 mt-2.5">
                        <span className="text-3xl font-bold text-stone-900 leading-none tracking-tight">
                          {webinarDate.dayNum}
                        </span>
                        <div className="leading-tight">
                          <div className="text-xs font-bold text-stone-800">
                            {webinarDate.month}
                          </div>
                          <div className="text-[11px] text-stone-500 mt-0.5">
                            {webinarDate.weekdayTime}
                          </div>
                        </div>
                      </div>

                      <h4 className="text-sm font-bold text-stone-900 mt-2.5 leading-snug">
                        {webinar.title}
                      </h4>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {webinar.durationMinutes || 60} min · Online session
                      </p>

                      <Link
                        href="/student/webinar"
                        onClick={() => setIsOpen(false)}
                        className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#b4532a] hover:text-[#942008] transition-colors w-fit"
                      >
                        <span>{webinar.isRegistered ? 'Join webinar' : 'Register now'}</span>
                        <ArrowUpRight size={13} />
                      </Link>
                    </div>
                  )}

                  {/* 02 / LIVE CLASS */}
                  {liveClass && (
                    <div className="p-4 rounded-2xl bg-[#faf7f4] border border-stone-200/80 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-[#b4532a]">
                          {webinar ? '02 / Live Class' : '01 / Live Class'}
                        </span>
                        <MonitorPlay size={14} className="text-[#b4532a]" />
                      </div>

                      <div className="flex items-center gap-3 mt-2.5">
                        <span className="text-3xl font-bold text-stone-900 leading-none tracking-tight">
                          {classDate.dayNum}
                        </span>
                        <div className="leading-tight">
                          <div className="text-xs font-bold text-stone-800">
                            {classDate.month}
                          </div>
                          <div className="text-[11px] text-stone-500 mt-0.5">
                            {classDate.weekdayTime}
                          </div>
                        </div>
                      </div>

                      <h4 className="text-sm font-bold text-stone-900 mt-2.5 leading-snug">
                        {liveClass.title}
                      </h4>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        {liveClass.durationMinutes || 60} min · Interactive session
                      </p>

                      <Link
                        href={isLiveClassAccessible ? '/student/classes' : '/student/courses'}
                        onClick={() => setIsOpen(false)}
                        className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#b4532a] hover:text-[#942008] transition-colors w-fit"
                      >
                        <span>{isLiveClassAccessible ? 'View class' : 'Unlock live classes'}</span>
                        <ArrowUpRight size={13} />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 sm:px-7 py-3.5 bg-white border-t border-stone-100 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-stone-400 font-medium">
            Stay inspired. Keep creating.
          </span>
          <Link
            href="/student/dashboard"
            onClick={() => setIsOpen(false)}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-stone-700 hover:text-stone-950 transition-colors cursor-pointer"
          >
            <span>Continue to dashboard</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </div>
  );
};
