"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, CalendarDays, SlidersHorizontal, ReceiptText, BarChart3 } from "lucide-react";

const TABS = [
  { href: "/admin/one-to-one", label: "Bookings", icon: Inbox },
  { href: "/admin/one-to-one/availability", label: "Availability & slots", icon: CalendarDays },
  { href: "/admin/one-to-one/invoices", label: "Invoices", icon: ReceiptText },
  { href: "/admin/one-to-one/reports", label: "Reports", icon: BarChart3 },
  { href: "/admin/one-to-one/settings", label: "Settings", icon: SlidersHorizontal },
];

/** Sub-navigation shared by the admin 1:1 screens. */
export function OneToOneAdminTabs() {
  const pathname = usePathname() || "";
  return (
    <nav aria-label="1:1 sections" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="inline-flex gap-1 whitespace-nowrap rounded-2xl border border-[#ecdccb] bg-white/95 p-1.5">
        {TABS.map((t) => {
          const active = t.href === "/admin/one-to-one" ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all sm:text-sm ${
                active ? "bg-gradient-to-r from-[#942008] via-[#c4431d] to-[#ea580c] text-white shadow-md" : "text-stone-600 hover:bg-stone-100"
              }`}
            >
              <t.icon size={15} className="shrink-0" />
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
