
import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Geist, Geist_Mono } from "next/font/google";

import "./globals.css";


import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { Toasts } from "@/components/ui/toast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AskAlong — What's your next move?",
  description:
    "Your intelligent AI workspace. Get personalized guidance for whatever you're working on.",
  applicationName: "AskAlong",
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
        <Toasts />
      </body>
    </html>
  );
}
