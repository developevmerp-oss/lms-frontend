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
  Users,
  Compass,
} from 'lucide-react';
import { API_BASE_URL } from '@/config/api';
import { useAuth } from '@/context/AuthContext';

export interface AdminSearchNavItem {
  name: string;
  path: string;
}

interface AdminGlobalSearchProps {
  navItems: AdminSearchNavItem[];
}

interface AdminSearchResultItem {
  id: string;
  category: 'Page' | 'Student' | 'Course' | 'Webinar' | 'Live Class' | 'Offer';
  title: string;
  subtitle?: string;
  href: string;
}

export const AdminGlobalSearch = ({ navItems }: AdminGlobalSearchProps) => {
  const { token } = useAuth();
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [hasLoadedRemote, setHasLoadedRemote] = useState(false);

  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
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
      const [sRes, cRes, wRes, clRes, oRes] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/students/summary`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/courses`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/webinar/events`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/classes`, { headers }).catch(() => null),
        fetch(`${API_BASE_URL}/dashboard/offers`).catch(() => null),
      ]);

      if (sRes?.ok) {
        const d = await sRes.json().catch(() => []);
        if (Array.isArray(d)) setStudents(d);
      }
      if (cRes?.ok) {
        const d = await cRes.json().catch(() => []);
        const list = Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : [];
        setCourses(list);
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
        setOffers(list);
      }
    } catch {
      // Ignore transient search index errors
    }
  };

  const results = useMemo<AdminSearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const items: AdminSearchResultItem[] = [];

    // 1. Admin Pages
    navItems.forEach((nav) => {
      if (!q || nav.name.toLowerCase().includes(q) || nav.path.toLowerCase().includes(q)) {
        items.push({
          id: `page_${nav.path}`,
          category: 'Page',
          title: nav.name,
          subtitle: nav.path,
          href: nav.path,
        });
      }
    });

    if (!q) {
      return items.slice(0, 6);
    }

    // 2. Students
    students.forEach((s: any) => {
      if (`${s.name || ''} ${s.email || ''} ${s.membershipLevel || ''}`.toLowerCase().includes(q)) {
        items.push({
          id: `student_${s.id}`,
          category: 'Student',
          title: s.name || 'Student',
          subtitle: `${s.email || ''}${s.membershipLevel ? ` · ${s.membershipLevel}` : ''}`,
          href: '/admin/students',
        });
      }
    });

    // 3. Courses
    courses.forEach((c: any) => {
      if (`${c.title || ''} ${c.levelCode || ''}`.toLowerCase().includes(q)) {
        items.push({
          id: `course_${c.id}`,
          category: 'Course',
          title: c.title,
          subtitle: c.levelCode && c.levelCode !== 'NONE' ? `${c.levelCode} Course` : 'Standalone Course',
          href: '/admin/courses',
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
          href: '/admin/webinar',
        });
      }
    });

    // 5. Live Classes
    classes.forEach((cl: any) => {
      if (`${cl.title || ''} ${cl.instructor || ''}`.toLowerCase().includes(q)) {
        items.push({
          id: `class_${cl.id}`,
          category: 'Live Class',
          title: cl.title,
          subtitle: cl.instructor ? `With ${cl.instructor}` : 'Live Class',
          href: '/admin/classes',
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
          href: '/admin/offers',
        });
      }
    });

    return items.slice(0, 12);
  }, [query, navItems, students, courses, webinars, classes, offers]);

  const handleSelect = (item: AdminSearchResultItem) => {
    setIsOpen(false);
    router.push(item.href);
  };

  const getCategoryIcon = (category: AdminSearchResultItem['category']) => {
    switch (category) {
      case 'Student':
        return <Users size={14} className="text-[#942008]" />;
      case 'Course':
        return <BookOpen size={14} className="text-[#c4431d]" />;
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
          placeholder="Search students, courses, pages..."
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
                  <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-500 text-[10px] font-bold shrink-0">
                    {item.category}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

