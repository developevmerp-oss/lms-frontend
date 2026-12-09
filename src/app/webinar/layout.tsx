import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Free Live Resin Art Masterclass | Webinar Registration",
  description:
    "Reserve your free seat for the 90-minute live resin art masterclass with Vrajangna Patel. Learn epoxy resin technique sequencing, mindset, pricing, and how to turn your resin art into a business.",
  keywords: [
    "free resin art webinar",
    "live resin art masterclass",
    "learn epoxy resin art online",
    "resin art business workshop",
    "Vrajangna Patel webinar",
    "Ravishing Art Hub masterclass",
  ],
  alternates: {
    canonical: "/webinar",
  },
  openGraph: {
    title: "Free Live Resin Art Masterclass | Ravishing Art Hub",
    description:
      "Join the 90-minute live resin art masterclass with Vrajangna Patel covering Mastery, Mindset, and Monetization.",
    url: "/webinar",
    type: "website",
  },
};

export default function WebinarLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

