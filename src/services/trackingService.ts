/**
 * Centralized Marketing & Conversion Tracking Service
 * Safely controls and fires Meta/Facebook Pixel & Google Analytics 4 (GA4) events
 * based on dynamic database configuration and environment settings.
 * Fully decoupled and resilient: tracking issues will never break application functionality.
 */

export interface TrackingEvents {
  pageView: boolean;
  viewContent: boolean;
  lead: boolean;
  registration: boolean;
  contact: boolean;
  booking: boolean;
  checkout: boolean;
  purchase: boolean;
}

export type MetaTrackingEvents = TrackingEvents;

export interface PublicTrackingConfig {
  meta: {
    enabled: boolean;
    pixelId: string;
    events: TrackingEvents;
  };
  googleAnalytics?: {
    enabled: boolean;
    measurementId: string;
    events: TrackingEvents;
  };
}

declare global {
  interface Window {
    fbq?: (...args: any[]) => void;
    _fbq?: any;
    __fbq_initialized?: boolean;
    __fbq_last_pageview?: string;
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
    __ga_initialized?: boolean;
    __ga_last_pageview?: string;
  }
}

class TrackingService {
  private config: PublicTrackingConfig = {
    meta: {
      enabled: false,
      pixelId: "",
      events: {
        pageView: true,
        viewContent: true,
        lead: true,
        registration: true,
        contact: true,
        booking: true,
        checkout: true,
        purchase: true,
      },
    },
    googleAnalytics: {
      enabled: false,
      measurementId: "",
      events: {
        pageView: true,
        viewContent: true,
        lead: true,
        registration: true,
        contact: true,
        booking: true,
        checkout: true,
        purchase: true,
      },
    },
  };

  /**
   * Update internal configuration loaded from public API
   */
  public setConfig(newConfig: PublicTrackingConfig) {
    if (newConfig) {
      if (newConfig.meta) {
        this.config.meta = {
          enabled: Boolean(newConfig.meta.enabled),
          pixelId: (newConfig.meta.pixelId || "").trim(),
          events: {
            pageView: newConfig.meta.events?.pageView !== false,
            viewContent: newConfig.meta.events?.viewContent !== false,
            lead: newConfig.meta.events?.lead !== false,
            registration: newConfig.meta.events?.registration !== false,
            contact: newConfig.meta.events?.contact !== false,
            booking: newConfig.meta.events?.booking !== false,
            checkout: newConfig.meta.events?.checkout !== false,
            purchase: newConfig.meta.events?.purchase !== false,
          },
        };
      }

      if (newConfig.googleAnalytics) {
        this.config.googleAnalytics = {
          enabled: Boolean(newConfig.googleAnalytics.enabled),
          measurementId: (newConfig.googleAnalytics.measurementId || "").trim(),
          events: {
            pageView: newConfig.googleAnalytics.events?.pageView !== false,
            viewContent: newConfig.googleAnalytics.events?.viewContent !== false,
            lead: newConfig.googleAnalytics.events?.lead !== false,
            registration: newConfig.googleAnalytics.events?.registration !== false,
            contact: newConfig.googleAnalytics.events?.contact !== false,
            booking: newConfig.googleAnalytics.events?.booking !== false,
            checkout: newConfig.googleAnalytics.events?.checkout !== false,
            purchase: newConfig.googleAnalytics.events?.purchase !== false,
          },
        };
      }
    }
  }

  public getConfig(): PublicTrackingConfig {
    return this.config;
  }

  public isMetaEnabled(): boolean {
    return Boolean(this.config.meta.enabled && this.config.meta.pixelId);
  }

  public isGAEnabled(): boolean {
    const gaId = this.config.googleAnalytics?.measurementId || process.env.NEXT_PUBLIC_GA_ID;
    return Boolean(gaId && (this.config.googleAnalytics?.enabled !== false));
  }

  /**
   * Helper to execute fbq safely with event check
   */
  private fireMetaEvent(eventName: string, eventFlag: keyof TrackingEvents, data?: Record<string, any>) {
    try {
      if (!this.isMetaEnabled()) return;
      if (!this.config.meta.events[eventFlag]) return;

      if (typeof window !== "undefined" && typeof window.fbq === "function") {
        if (data && Object.keys(data).length > 0) {
          window.fbq("track", eventName, data);
        } else {
          window.fbq("track", eventName);
        }
      }
    } catch (_) {}
  }

  /**
   * Helper to execute GA gtag('event', ...) safely
   */
  private fireGAEvent(eventName: string, eventFlag: keyof TrackingEvents, params?: Record<string, any>) {
    try {
      if (!this.isGAEnabled()) return;
      if (this.config.googleAnalytics?.events && !this.config.googleAnalytics.events[eventFlag]) return;

      if (typeof window !== "undefined" && typeof window.gtag === "function") {
        if (params && Object.keys(params).length > 0) {
          window.gtag("event", eventName, params);
        } else {
          window.gtag("event", eventName);
        }
      }
    } catch (_) {}
  }

  /**
   * Track PageView on initial load or SPA route transition
   */
  public trackPageView(url?: string, title?: string) {
    try {
      const currentPath = url || (typeof window !== "undefined" ? window.location.pathname + window.location.search : "");
      
      // Avoid duplicate instantaneous PageViews for the exact same URL
      if (typeof window !== "undefined" && window.__fbq_last_pageview === currentPath) {
        return;
      }
      if (typeof window !== "undefined") {
        window.__fbq_last_pageview = currentPath;
      }

      this.fireMetaEvent("PageView", "pageView", {
        page_path: currentPath,
        page_title: title || (typeof document !== "undefined" ? document.title : ""),
      });

      // Update GA4 pageview
      if (this.isGAEnabled() && typeof window !== "undefined" && typeof window.gtag === "function") {
        const gaId = this.config.googleAnalytics?.measurementId || process.env.NEXT_PUBLIC_GA_ID;
        if (gaId) {
          window.gtag("config", gaId, {
            page_path: currentPath,
            page_title: title || (typeof document !== "undefined" ? document.title : ""),
          });
        }
      }
    } catch (_) {}
  }

  /**
   * Track ViewContent / view_item (e.g. Viewing course details, curriculum, subscription tiers)
   */
  public trackViewContent(data: {
    id?: string;
    name?: string;
    category?: string;
    value?: number;
    currency?: string;
  }) {
    this.fireMetaEvent("ViewContent", "viewContent", {
      content_ids: data.id ? [data.id] : undefined,
      content_name: data.name,
      content_category: data.category || "Online Course",
      value: data.value,
      currency: data.currency || "INR",
    });

    this.fireGAEvent("view_item", "viewContent", {
      currency: data.currency || "INR",
      value: data.value,
      items: [
        {
          item_id: data.id,
          item_name: data.name,
          item_category: data.category || "Online Course",
          price: data.value,
        },
      ],
    });
  }

  /**
   * Track Lead / generate_lead (e.g. Free webinar signup, inquiries, consultation bookings)
   */
  public trackLead(data?: { source?: string; value?: number; currency?: string }) {
    this.fireMetaEvent("Lead", "lead", {
      content_name: data?.source || "Lead Form",
      value: data?.value,
      currency: data?.currency || "INR",
    });

    this.fireGAEvent("generate_lead", "lead", {
      value: data?.value,
      currency: data?.currency || "INR",
      lead_source: data?.source || "Lead Form",
    });
  }

  /**
   * Track CompleteRegistration / sign_up (e.g. New student account created)
   */
  public trackRegistration(data?: { method?: string }) {
    this.fireMetaEvent("CompleteRegistration", "registration", {
      status: "completed",
      registration_method: data?.method || "email",
    });

    this.fireGAEvent("sign_up", "registration", {
      method: data?.method || "email",
    });
  }

  /**
   * Track Contact / Form submission
   */
  public trackContact(data?: { form?: string }) {
    this.fireMetaEvent("Contact", "contact", {
      content_name: data?.form || "Contact Form",
    });

    this.fireGAEvent("contact", "contact", {
      form_name: data?.form || "Contact Form",
    });
  }

  /**
   * Track Booking / book_appointment (e.g. Masterclass or 1-on-1 session booked)
   */
  public trackBooking(data?: { service?: string; date?: string; value?: number; currency?: string }) {
    this.fireMetaEvent("Schedule", "booking", {
      content_name: data?.service || "Masterclass Booking",
      scheduled_date: data?.date,
      value: data?.value,
      currency: data?.currency || "INR",
    });

    this.fireGAEvent("book_appointment", "booking", {
      service_name: data?.service || "Masterclass Booking",
      appointment_date: data?.date,
      value: data?.value,
      currency: data?.currency || "INR",
    });
  }

  /**
   * Track InitiateCheckout / begin_checkout (e.g. Opened Tier or Course checkout modal)
   */
  public trackInitiateCheckout(data: {
    id?: string;
    name?: string;
    value: number;
    currency?: string;
  }) {
    this.fireMetaEvent("InitiateCheckout", "checkout", {
      content_ids: data.id ? [data.id] : undefined,
      content_name: data.name,
      value: data.value,
      currency: data.currency || "INR",
    });

    this.fireGAEvent("begin_checkout", "checkout", {
      currency: data.currency || "INR",
      value: data.value,
      items: [
        {
          item_id: data.id,
          item_name: data.name,
          price: data.value,
        },
      ],
    });
  }

  /**
   * Track Purchase / Successful Conversion
   * ONLY fired after successful payment confirmation from Razorpay!
   */
  public trackPurchase(data: {
    transactionId?: string;
    value: number;
    currency?: string;
    items?: any[];
  }) {
    this.fireMetaEvent("Purchase", "purchase", {
      order_id: data.transactionId,
      value: data.value,
      currency: data.currency || "INR",
      num_items: data.items ? data.items.length : 1,
    });

    this.fireGAEvent("purchase", "purchase", {
      transaction_id: data.transactionId,
      value: data.value,
      currency: data.currency || "INR",
      items: data.items,
    });
  }
}

export const trackingService = new TrackingService();
