'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  BookOpen,
  Calendar,
  Video,
  Tag,
  Layers,
  Compass,
  Lock,
} from 'lucide-react';
import { API_BASE_URL } from '@/config/api';
import { useAuth } from '@/context/AuthContext';

export interface SearchNavItem {
  name: string;
  path: string;
  description?: string;
  isAccessible: boolean;
  requiredLevel?: string;
  requiredPoints?: number;
}

interface StudentGlobalSearchProps {
  navItems: SearchNavItem[];
  isLiveClassAccessible: boolean;
  onLockedClick: (item: SearchNavItem) => void;
}

interface SearchResultItem {
  id: string;
  category: 'Page' | 'Course' | 'Membership' | 'Webinar' | 'Live Class' | 'Offer';
  title: string;
  subtitle?: string;
  href: string;
  lockedItem?: SearchNavItem;
}

export const StudentGlobalSearch = ({
  navItems,
  isLiveClassAccessible,
  onLockedClick,
}: StudentGlobalSearchProps) => {
  const { token } = useAuth();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [hasLoadedRemote, setHasLoadedRemote] = useState(false);

  const [courses, setCourses] = useState<any[]>([]);
  const [levels, setLevels] = useState<any[]>([]);
  const [webinars, setWebinars] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const loadSearchIndex = async () => {
    if (hasLoadedRemote || !token) return;
    setHasLoadedRemote(true);
    const headers = { Authorization: `Bearer ${token}` };

    try {
      const [cRes, lRes, wRes, clRes, oRes] = await Promise.all([
        fetch(`${API_BASE_URL}/courses`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/dashboard/levels`).catch(() => null),
        fetch(`${API_BASE_URL}/webinar/events`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/classes`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/dashboard/offers`).catch(() => null),
      ]);

      if (cRes?.ok) {
        const d = await cRes.json().catch(() => []);
        const list = Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
        setCourses(list.filter((c: any) => c.isPublished !== false));
      }
      if (lRes?.ok) {
        const d = await lRes.json().catch(() => []);
        if (Array.isArray(d)) setLevels(d);
      }
      if (wRes?.ok) {
        const d = await wRes.json().catch(() => ({}));
        if (Array.isArray(d?.data)) setWebinars(d.data);
      }
      if (clRes?.ok) {
        const d = await clRes.json().catch(() => ({}));
        if (Array.isArray(d?.data)) setClasses(d.data);
      }
      if (oRes?.ok) {
        const d = await oRes.json().catch(() => []);
        const list = Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
        setOffers(list.filter((o: any) => o.isActive !== false));
      }
    } catch {
      // Ignore transient search index errors
    }
  };

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const items: SearchResultItem[] = [];

    // 1. Pages
    navItems.forEach((nav) => {
      if (
        !q ||
        nav.name.toLowerCase().includes(q) ||
        (nav.description || '').toLowerCase().includes(q)
      ) {
        items.push({
          id: `page_${nav.path}`,
          category: 'Page',
          title: nav.name,
          subtitle: nav.description,
          href: nav.path,
          lockedItem: !nav.isAccessible ? nav : undefined,
        });
      }
    });

    if (!q) {
      return items.slice(0, 6);
    }

    // 2. Memberships
    levels.forEach((lvl: any) => {
      const code = lvl.code || lvl.levelCode || '';
      const name = lvl.name || lvl.title || '';
      if (`${code} ${name} ${lvl.description || ''}`.toLowerCase().includes(q)) {
        items.push({
          id: `lvl_${code || name}`,
          category: 'Membership',
          title: code ? `${code} — ${name}` : name,
          subtitle: lvl.description,
          href: code ? `/student/courses?level=${encodeURIComponent(code)}` : '/student/courses',
        });
      }
    });

    // 3. Courses
    courses.forEach((c: any) => {
      if (`${c.title || ''} ${c.description || ''} ${c.levelCode || ''}`.toLowerCase().includes(q)) {
        const lvl = String(c.levelCode || '').toUpperCase().trim();
        const isMembershipCourse = lvl && lvl !== 'NONE' && lvl !== 'STANDALONE';
        items.push({
          id: `course_${c.id}`,
          category: 'Course',
          title: c.title,
          subtitle: isMembershipCourse ? `${lvl} Course` : 'Standalone Course',
          href: isMembershipCourse
            ? `/student/courses?level=${encodeURIComponent(lvl)}&courseId=${encodeURIComponent(c.id)}&action=open`
            : `/student/courses?courseId=${encodeURIComponent(c.id)}&action=open`,
        });
      }
    });

    // 4. Webinars
    webinars.forEach((w: any) => {
      if (`${w.title || ''} ${w.description || ''}`.toLowerCase().includes(q)) {
        items.push({
          id: `webinar_${w.id}`,
          category: 'Webinar',
          title: w.title,
          subtitle: w.scheduledAt
            ? new Date(w.scheduledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
            : 'Webinar',
          href: '/student/webinar',
        });
      }
    });

    // 5. Live Classes
    const liveClassNavItem = navItems.find((n) => n.path === '/student/classes');
    classes.forEach((cl: any) => {
      if (`${cl.title || ''} ${cl.instructor || ''}`.toLowerCase().includes(q)) {
        items.push({
          id: `class_${cl.id}`,
          category: 'Live Class',
          title: cl.title,
          subtitle: cl.instructor ? `With ${cl.instructor}` : 'Live Class',
          href: '/student/classes',
          lockedItem: !isLiveClassAccessible ? liveClassNavItem : undefined,
        });
      }
    });

    // 6. Special Offers
    offers.forEach((o: any) => {
      if (`${o.title || ''} ${o.description || ''}`.toLowerCase().includes(q)) {
        items.push({
          id: `offer_${o.id || o.title}`,
          category: 'Offer',
          title: o.title || 'Special Offer',
          subtitle: o.description,
          href: '/student/courses',
        });
      }
    });

    return items.slice(0, 12);
  }, [query, navItems, levels, courses, webinars, classes, offers, isLiveClassAccessible]);

  const handleSelect = (item: SearchResultItem) => {
    setIsOpen(false);
    if (item.lockedItem) {
      onLockedClick(item.lockedItem);
      return;
    }
    router.push(item.href);
    if (typeof window !== 'undefined' && item.href.startsWith('/student/courses')) {
      const queryPart = item.href.includes('?') ? `?${item.href.split('?')[1]}` : '';
      if (queryPart) {
        setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('student-course-search', { detail: { search: queryPart } })
          );
        }, 60);
      }
    }
  };

  const getCategoryIcon = (category: SearchResultItem['category']) => {
    switch (category) {
      case 'Course':
        return <BookOpen size={14} className="text-[#c4431d]" />;
      case 'Membership':
        return <Layers size={14} className="text-[#942008]" />;
      case 'Webinar':
        return <Calendar size={14} className="text-amber-600" />;
      case 'Live Class':
        return <Video size={14} className="text-emerald-600" />;
      case 'Offer':
        return <Tag size={14} className="text-[#c4431d]" />;
      default:
        return <Compass size={14} className="text-stone-500" />;
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onFocus={() => {
            setIsOpen(true);
            loadSearchIndex();
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            loadSearchIndex();
          }}
          placeholder="Search courses, webinars, pages..."
          className="w-36 sm:w-56 md:w-72 bg-stone-50 hover:bg-white focus:bg-white border border-stone-200 focus:border-[#c4431d] rounded-2xl pl-9 pr-8 py-2 text-xs sm:text-sm text-stone-800 placeholder:text-stone-400 outline-none transition-all"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="fixed left-3 right-3 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 rounded-2xl bg-white border border-[#ecdccb] shadow-2xl p-2 z-50 max-h-80 overflow-y-auto custom-scrollbar animate-in fade-in duration-150">
          <div className="px-2.5 py-1 text-[11px] font-bold text-stone-400 uppercase tracking-wider">
            {query.trim() ? 'Search Results' : 'Quick Navigation'}
          </div>
          {results.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-stone-400">
              No results found for &quot;{query}&quot;
            </div>
          ) : (
            <div className="space-y-0.5">
              {results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#fff5ee] transition-colors flex items-center justify-between gap-2.5 group cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-stone-50 border border-stone-200/80 flex items-center justify-center shrink-0">
                      {getCategoryIcon(item.category)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-800 group-hover:text-[#942008] truncate">
                        {item.title}
                      </p>
                      {item.subtitle && (
                        <p className="text-[11px] text-stone-400 truncate">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.lockedItem && (
                      <Lock size={11} className="text-[#c4431d]" />
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-500 text-[10px] font-bold">
                      {item.category}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

