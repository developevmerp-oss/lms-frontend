"use client";

import React, { useEffect, useRef, useState, Suspense } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { API_BASE_URL } from "@/config/api";
import { trackingService, PublicTrackingConfig } from "@/services/trackingService";

function GARouteWatcher({ gaId }: { gaId: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!gaId || typeof window === "undefined" || typeof window.gtag !== "function") return;
    const fullUrl = `${pathname}${searchParams?.toString() ? `?${searchParams.toString()}` : ""}`;
    window.gtag("config", gaId, {
      page_path: fullUrl,
      page_title: typeof document !== "undefined" ? document.title : "",
    });
  }, [pathname, searchParams, gaId]);

  return null;
}

/**
 * GoogleAnalyticsProvider
 * Handles asynchronous injection of Google Analytics 4 (gtag.js) script
 * and monitors single-page application (SPA) route transitions.
 */
export function GoogleAnalyticsProvider() {
  const envGaId = process.env.NEXT_PUBLIC_GA_ID || process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "";
  const [gaId, setGaId] = useState<string>(envGaId);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;

    // Dynamically fetch configuration from backend (allows real-time toggle from Admin Panel)
    fetch(`${API_BASE_URL}/marketing-tracking/config`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PublicTrackingConfig | null) => {
        if (!data) return;
        trackingService.setConfig(data);

        const fetchedId = data.googleAnalytics?.enabled && data.googleAnalytics?.measurementId
          ? data.googleAnalytics.measurementId.trim()
          : "";

        if (fetchedId) {
          setGaId(fetchedId);
        } else if (envGaId) {
          setGaId(envGaId);
        }
      })
      .catch((err) => {
        // Silently fail: tracking errors must NEVER break user experience
        console.warn("Marketing tracking config note:", err?.message);
        if (envGaId) {
          setGaId(envGaId);
        }
      });
  }, [envGaId]);

  if (!gaId) {
    return null;
  }

  return (
    <>
      {/* Official Google Analytics 4 gtag.js */}
      <Script
        id="google-analytics-script"
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <Script
        id="google-analytics-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${gaId}', {
              page_path: window.location.pathname,
              send_page_view: true
            });
            window.__ga_initialized = true;
          `,
        }}
      />
      <Suspense fallback={null}>
        <GARouteWatcher gaId={gaId} />
      </Suspense>
    </>
  );
}
