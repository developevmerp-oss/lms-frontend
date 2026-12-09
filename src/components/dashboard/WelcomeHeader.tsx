"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { getLevelTitle } from "@/components/layout/StudentNav";
import {
  Layers,
  Star,
  Flame,
  Search,
  Bell,
  Check,
} from "lucide-react";

interface WelcomeHeaderProps {
  user: any;
  level: string;
  xp: number;
  streak: number;
  weekStatus?: any[];
  progress?: number;
  nextGoal?: string;
  currentTier?: any;
  badges?: any[];
  salesRecords?: any[];
  notifications?: any[];
  onOpenProfile?: () => void;
  hideActivityCard?: boolean;
}

export const ActivityDaysCard = ({
  weekStatus = [],
  streak = 0,
}: {
  weekStatus?: any[];
  streak?: number;
}) => {
  const [todayChecked, setTodayChecked] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("habit_today_checked_" + new Date().toDateString());
        if (stored !== null) return stored === "true";
      } catch (_) { }
    }
    return true;
  });

  const handleToggleToday = () => {
    const next = !todayChecked;
    setTodayChecked(next);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("habit_today_checked_" + new Date().toDateString(), String(next));
      } catch (_) { }
    }
  };

  const formatMMDDYYYY = (d: Date) => {
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${mm}-${dd}-${yyyy}`;
  };

  const daysOfWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weekDaysWithDates = (() => {
    const now = new Date();
    const currentDayIndex = (now.getDay() + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - currentDayIndex);

    return daysOfWeek.map((dayName, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const isToday = d.toDateString() === now.toDateString();
      return {
        day: dayName,
        dateNum: d.getDate(),
        fullDate: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        isToday,
      };
    });
  })();

  const currentDayIndex = (new Date().getDay() + 6) % 7;
  const dayItems = weekDaysWithDates.map((item, i) => {
    const isPastDay = i < currentDayIndex;
    const isToday = item.isToday;
    const isCompleted = isToday
      ? todayChecked
      : (weekStatus && weekStatus[i]?.status === "completed") ||
        (streak > 0 && isPastDay) ||
        isPastDay;
    return { ...item, isPastDay, isCompleted };
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="bg-white/95 border border-[#ecdccb] rounded-2xl p-4 sm:p-5 h-full min-h-[7rem] shadow-[0_8px_20px_-10px_rgba(90,55,20,0.06)] flex flex-col justify-between"
    >
      <div className="flex items-center justify-between mb-2 sm:mb-2.5">
        <p className="text-xs text-stone-500 font-medium">Activity</p>
        <span className="text-xs font-bold text-[#c4431d] bg-[#fff2ea] px-2 py-0.5 rounded-md border border-[#fbdcd0] font-mono">
          {formatMMDDYYYY(new Date())}
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {dayItems.map((item) => (
          <div
            key={item.day}
            onClick={item.isToday ? handleToggleToday : undefined}
            className={`rounded-xl py-2 px-0.5 flex flex-col items-center justify-center gap-1.5 border transition-all min-w-0 ${
              item.isToday
                ? "bg-[#fde5d6] border-[#f5c7ae] shadow-2xs cursor-pointer select-none group"
                : "bg-white border-[#f2e6df] cursor-default"
            }`}
            title={
              item.isToday
                ? `Today (${formatMMDDYYYY(new Date())}) - Click to toggle`
                : `${item.day}`
            }
          >
            <span
              className={`text-xs font-bold text-center truncate ${
                item.isToday ? "text-[#7c2d12]" : "text-stone-800"
              }`}
            >
              {item.day}
            </span>
            <div
              className={`w-5 h-5 sm:w-5.5 sm:h-5.5 rounded-full flex items-center justify-center transition-all ${
                item.isCompleted
                  ? "bg-[#e86034] text-white shadow-2xs"
                  : "border border-stone-300 bg-white"
              } ${
                item.isToday
                  ? "ring-2 ring-[#c4431d]/25 group-hover:scale-110 active:scale-95 cursor-pointer"
                  : "opacity-90"
              }`}
            >
              {item.isCompleted && <Check size={11} strokeWidth={3} />}
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
};

export const WelcomeHeader = ({
  user,
  level,
  xp = 0,
  streak = 0,
  weekStatus = [],
  currentTier,
  notifications = [],
  onOpenProfile,
  hideActivityCard = false,
}: WelcomeHeaderProps) => {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [todayChecked, setTodayChecked] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("habit_today_checked_" + new Date().toDateString());
        if (stored !== null) return stored === "true";
      } catch (_) { }
    }
    return true;
  });

  const handleToggleToday = () => {
    const next = !todayChecked;
    setTodayChecked(next);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("habit_today_checked_" + new Date().toDateString(), String(next));
      } catch (_) { }
    }
  };

  const formatMMDDYYYY = (d: Date) => {
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${mm}-${dd}-${yyyy}`;
  };

  // Membership Levels Config for targeted search
  const MEMBERSHIP_LEVELS = [
    { code: "L0", tag: "L0", name: "Fast Track: Resin FastStart Bundle", sub: "Foundations, chemistry, and first creations" },
    { code: "L1", tag: "L1", name: "Silver Membership: Explore Membership", sub: "Core techniques, first client sale, and portfolio building" },
    { code: "L2", tag: "L2", name: "Gold Membership: Master Membership", sub: "High-ticket geode clocks, bridal preservation, and consistent revenue" },
    { code: "L3", tag: "L3", name: "Diamond Membership: Renaissance Certification", sub: "Scale beyond ₹50K/month, furniture river tables, and corporate orders" },
  ];

  // Determine display name (e.g., "Shreya")
  const rawName = user?.name && user.name.trim().toLowerCase() !== "admin" ? user.name.trim() : "Shreya";
  const firstName = rawName.split(" ")[0];
  const displayName = firstName.charAt(0).toUpperCase() + firstName.slice(1);
  const userInitial = displayName.charAt(0).toUpperCase();

  // Normalize level code (e.g., "L0")
  const levelCode = currentTier?.code || (level && level.includes("L") ? level.match(/L\d\+?/)?.[0] : "L0") || "L0";

  // Days of week configuration: Mon - Sun matching Image 4
  const daysOfWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Compute dates for each day in the current week (Mon - Sun)
  const weekDaysWithDates = (() => {
    const now = new Date();
    // In JS getDay(): 0 is Sunday, 1 is Monday ... 6 is Saturday
    // Convert to Monday = 0, ..., Sunday = 6
    const currentDayIndex = (now.getDay() + 6) % 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - currentDayIndex);

    return daysOfWeek.map((dayName, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const isToday = d.toDateString() === now.toDateString();
      return {
        day: dayName,
        dateNum: d.getDate(),
        fullDate: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        isToday,
      };
    });
  })();

  // Filter membership levels based on search query
  const filteredLevels = MEMBERSHIP_LEVELS.filter((lvl) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      lvl.code.toLowerCase().includes(q) ||
      lvl.name.toLowerCase().includes(q) ||
      lvl.sub.toLowerCase().includes(q)
    );
  });

  const navigateToLevel = (code: string) => {
    setSearchQuery("");
    setShowDropdown(false);
    router.push(`/student/courses?level=${code}&search=${encodeURIComponent(code)}`);
  };

  // Search submit handler: user only searches level membership card name
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;

    const matched = MEMBERSHIP_LEVELS.find(
      (lvl) =>
        lvl.code.toLowerCase() === q ||
        lvl.name.toLowerCase().includes(q) ||
        lvl.sub.toLowerCase().includes(q) ||
        q.includes(lvl.code.toLowerCase())
    ) || filteredLevels[0] || MEMBERSHIP_LEVELS[0];

    navigateToLevel(matched.code);
  };

  const unreadCount = notifications.filter((n) => !n.isRead && !n.read).length;

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Top Bar: Welcome Greeting on Left, Search + Bell + Avatar on Right */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Greeting & Subtitle */}
        <div>
          {/*
          <div className="flex items-center gap-1.5 text-xs text-stone-500 mb-1 font-medium">
            <span>Student Hub</span>
            <span className="text-stone-300">/</span>
            <span className="text-stone-700 font-medium">Dashboard</span>
          </div>
          */}
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold text-stone-900 tracking-tight">
            Welcome back, {displayName}
            {/* <span className="text-xl sm:text-2xl animate-pulse">👋</span> */}
          </h1>
          {/*
          <p className="text-stone-500 text-xs sm:text-sm mt-0.5">
            Continue your resin art journey and create something amazing today.
          </p>
          */}
        </div>

        {/* Right: Search + Bell + Avatar (Desktop & Tablet) - Searchbar removed per user request */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">

          {/*
          // Notifications Bell & Profile Avatar commented out from dashboard page per user request (already available in top bar)
          <Link
            href="/student/notifications"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white/95 border border-[#ecdccb] hover:border-[#c4431d]/40 text-stone-600 hover:text-stone-900 flex items-center justify-center relative shadow-[0_4px_12px_-4px_rgba(90,55,20,0.05)] transition-colors cursor-pointer shrink-0"
            title="Notifications"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-[#e86034] rounded-full ring-2 ring-white" />
            )}
          </Link>

          <button
            type="button"
            onClick={onOpenProfile}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-[#ecdccb] overflow-hidden bg-[#fde5d6] flex items-center justify-center text-xs font-bold text-[#942008] cursor-pointer shadow-[0_4px_12px_-4px_rgba(90,55,20,0.05)] hover:scale-105 transition-transform shrink-0"
            title="My Profile"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{userInitial}</span>
            )}
          </button>
          */}
        </div>
      </div>

      {/* Row 1: 4 Cards (or 3 Cards when Activity card is shown beside the highlights slider) */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          hideActivityCard ? "lg:grid-cols-3" : "lg:grid-cols-4"
        } gap-3.5 sm:gap-4 md:gap-5 items-stretch`}
      >
        {/* Card 1: Current Level */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="bg-white/95 border border-[#ecdccb] rounded-2xl p-4 sm:p-4.5 h-full min-h-[108px] sm:min-h-[114px] shadow-[0_8px_20px_-10px_rgba(90,55,20,0.06)] flex items-center gap-3.5"
        >
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#fff2ea] border border-[#fbdcd0] flex items-center justify-center text-[#c4431d] shrink-0 shadow-2xs">
            <Layers size={22} />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-stone-500 font-medium">Current Level</p>
            <p className="text-base sm:text-lg font-black text-stone-900 tracking-tight truncate mt-0.5">
              {currentTier?.name || getLevelTitle(levelCode)}
            </p>
          </div>
        </motion.div>

        {/* Card 2: Total XP */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white/95 border border-[#ecdccb] rounded-2xl p-4 sm:p-4.5 h-full min-h-[108px] sm:min-h-[114px] shadow-[0_8px_20px_-10px_rgba(90,55,20,0.06)] flex items-center gap-3.5"
        >
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#fff2ea] border border-[#fbdcd0] flex items-center justify-center text-[#c4431d] shrink-0 shadow-2xs">
            <Star size={22} className="fill-[#c4431d]/20" />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-stone-500 font-medium">Total XP</p>
            <p className="text-base sm:text-lg font-black text-stone-900 tracking-tight truncate mt-0.5">
              {(xp || 0).toLocaleString()} XP
            </p>
          </div>
        </motion.div>

        {/* Card 3: Streak with Today's Date */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-white/95 border border-[#ecdccb] rounded-2xl p-4 sm:p-4.5 h-full min-h-[108px] sm:min-h-[114px] shadow-[0_8px_20px_-10px_rgba(90,55,20,0.06)] flex items-center gap-3.5"
        >
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#fff2ea] border border-[#fbdcd0] flex items-center justify-center text-[#c4431d] shrink-0 shadow-2xs">
            <Flame size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between">
              <p className="text-xs text-stone-500 font-medium">Streak</p>
              <span className="text-xs text-[#c4431d] font-bold bg-[#fff2ea] px-1.5 py-0.5 rounded border border-[#fbdcd0]">
                Today
              </span>
            </div>
            <p className="text-base sm:text-lg font-black text-stone-900 tracking-tight truncate mt-0.5">
              {streak || 0} Days
            </p>
            <p className="text-xs text-stone-500 font-medium mt-0.5 truncate">
              {new Date().toLocaleDateString("en-IN", {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>
        </motion.div>

        {/* Card 4: Mon - Sun Days of Week Tracker (shown here when highlights slider is hidden) */}
        {!hideActivityCard && (
          <ActivityDaysCard weekStatus={weekStatus} streak={streak} />
        )}
      </div>
    </div>
  );
};
