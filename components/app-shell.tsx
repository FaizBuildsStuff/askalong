"use client";

import type { CSSProperties, ReactNode } from "react";
import { usePathname } from "next/navigation";

import {
  SidebarProvider,
  SidebarInset,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { CommandPalette } from "@/components/command-palette";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isBillingRoute = pathname?.startsWith("/billing");

  if (isBillingRoute) {
    return (
      <div className="flex min-h-dvh w-full flex-col">{children}</div>
    );
  }

  return (
    <>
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
    </>
  );
}
