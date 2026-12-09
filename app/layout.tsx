
import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import { Geist, Geist_Mono } from "next/font/google";

import "./globals.css";


import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { CommandPalette } from "@/components/command-palette";
import { Toasts } from "@/components/ui/toast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "https://askalong.ai");

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark light",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "AskAlong — Your Intelligent AI Workspace",
    template: "%s · AskAlong",
  },
  description:
    "Your intelligent AI workspace for deep web research, personalized memory, and step-by-step execution across projects, freelancing, and product building.",
  applicationName: "AskAlong",
  keywords: [
    "AskAlong",
    "AI workspace",
    "AI assistant",
    "web research AI",
    "personalized AI memory",
    "freelance AI",
    "productivity",
    "Gemini AI",
  ],
  authors: [{ name: "AskAlong" }],
  creator: "AskAlong",
  publisher: "AskAlong",
  category: "Productivity",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/brand/logo-mark-bg-dark.png", type: "image/png" },
    ],
    apple: [{ url: "/brand/logo-mark-bg-dark.png", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "AskAlong",
    title: "AskAlong — What's your next move?",
    description:
      "Your intelligent AI workspace for real-time web research, personalized memory, and focused project execution.",
    images: [
      {
        url: "/brand/logo-lockup-bg-dark.png",
        width: 1200,
        height: 630,
        alt: "AskAlong — Your Intelligent AI Workspace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AskAlong — What's your next move?",
    description:
      "Your intelligent AI workspace for real-time web research, personalized memory, and focused project execution.",
    images: ["/brand/logo-lockup-bg-dark.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "AskAlong",
  url: siteUrl,
  applicationCategory: "ProductivityApplication",
  operatingSystem: "Web",
  description:
    "Your intelligent AI workspace for real-time web research, personalized memory, and step-by-step execution.",
};

export default function RootLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <SidebarProvider
          defaultOpen={true}
          className="min-h-dvh w-full"
          style={
            {
              "--sidebar-width": "260px",
              "--sidebar-width-icon": "52px",
            } as CSSProperties
          }
        >
          {/* Application sidebar */}
          <AppSidebar />

          {/* Main workspace */}
          <SidebarInset className="relative min-h-dvh min-w-0 flex-1 bg-background">

            {/* Mobile sidebar trigger */}
            <SidebarTrigger
              className="
                absolute left-3 top-3 z-30
                size-8 rounded-md
                text-muted-foreground
                transition-colors duration-200
                hover:bg-accent
                hover:text-foreground
                md:hidden
              "
            />

            {/* Page content */}
            <div className="flex min-h-dvh w-full min-w-0 flex-1 flex-col">
              {children}
            </div>

          </SidebarInset>
        </SidebarProvider>
        <CommandPalette />
        <Toasts />
      </body>
    </html>
  );
}
