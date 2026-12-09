import type { Metadata } from "next";
import { Fraunces, Inter, Nunito_Sans, Caveat } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeSelector } from "@/components/ui/ThemeSelector";
import { MetaPixelProvider } from "@/components/marketing/MetaPixelProvider";
import { GoogleAnalyticsProvider } from "@/components/marketing/GoogleAnalyticsProvider";
import { ArtAdvisorChatbot } from "@/components/chat/ArtAdvisorChatbot";

const inter = Inter({ subsets: ["latin"] });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const nunito = Nunito_Sans({ subsets: ["latin"], variable: "--font-landing" });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-script" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.ravishingarthub.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Ravishing Art Hub | Online Resin Art Courses & Business Academy",
    template: "%s | Ravishing Art Hub",
  },
  description:
    "Learn resin art online at Ravishing Art Hub with Vrajangna Patel. Master epoxy resin casting, ocean wave art, geode clocks, bridal varmala floral preservation, and build a profitable creative business.",
  keywords: [
    "Ravishing Art Hub",
    "Vrajangna Patel",
    "online resin art courses",
    "resin art classes India",
    "epoxy resin art training",
    "bridal varmala preservation",
    "floral resin preservation",
    "geode resin art",
    "ocean wave resin art",
    "resin art business coaching",
  ],
  authors: [{ name: "Vrajangna Patel", url: siteUrl }],
  creator: "Ravishing Art Hub Learning Academy",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "Ravishing Art Hub",
    title: "Ravishing Art Hub | Online Resin Art Courses & Business Academy",
    description:
      "Master epoxy resin art, floral preservation, geode clocks, and ocean wave pouring with structured online classes and business mentorship.",
    images: [
      {
        url: "/images/hero/hero-studio-bg.jpg",
        width: 1200,
        height: 630,
        alt: "Ravishing Art Hub Resin Art Studio",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Ravishing Art Hub | Online Resin Art Courses & Business Academy",
    description:
      "Learn resin art online with Vrajangna Patel — from bubble-free epoxy casting to launching your creative studio.",
    images: ["/images/hero/hero-studio-bg.jpg"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/new_favicon.png",
    shortcut: "/new_favicon.png",
    apple: "/new_favicon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`theme-orange ${fraunces.variable} ${nunito.variable} ${caveat.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Alex+Brush&family=Montserrat:wght@600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className={`${inter.className} text-text-primary min-h-screen bg-background`}>
        <AuthProvider>
          <MetaPixelProvider />
          <GoogleAnalyticsProvider />
          {children}
          <ArtAdvisorChatbot />
          {/* <ThemeSelector /> */}
        </AuthProvider>
      </body>
    </html>
  );
}
