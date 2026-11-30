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

export const metadata: Metadata = {
  title: "Ravishing Art Hub",
  description: "Learn and master digital and traditional art.",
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
