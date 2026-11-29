"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import TrackingResultsDialog from "@/components/TrackingResultsDialog";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { BackCloseButton } from "@/components/ui/back-close-button";

export default function TrackingPageClient() {
  const searchParams = useSearchParams();
  const bookingId = searchParams.get("bookingId") ?? "";
  const [organization, setOrganization] = useState<{
    id: number;
    name: string;
    logoUrl: string | null;
  } | null>(null);

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center px-4 py-16 relative bg-[#F4F5F9] dark:bg-zinc-950 transition-colors duration-500">
      <h1 className="sr-only">Track Your Shipment</h1>

      <div className="absolute top-8 left-8 z-20 select-none hidden sm:block">
        {organization ? (
          <div className="flex items-center gap-3">
            {organization.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={organization.logoUrl}
                alt={organization.name}
                className="h-12 w-auto max-w-[160px] object-contain"
              />
            ) : (
              <div className="h-11 w-11 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl flex items-center justify-center font-bold text-lg border border-indigo-100 dark:border-indigo-900/40">
                {organization.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-sm font-bold text-slate-800 dark:text-white leading-tight">
                {organization.name}
              </p>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/30 mt-1">
                Active Shipment
              </span>
            </div>
          </div>
        ) : (
          <Link href="/" aria-label="Proxima Smart Solutions Home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/SaaS-Logo.png"
              alt="Proxima Smart Solutions (PSS) Logo"
              className="h-20 w-auto object-contain"
            />
          </Link>
        )}
      </div>

      <div className="absolute top-6 right-6 z-20 flex items-center gap-2.5">
        <ThemeToggle />
        <BackCloseButton />
      </div>

      <div className="w-full max-w-4xl relative z-10">
        <TrackingResultsDialog
          asPage
          initialBookingId={bookingId}
          autoSearch
          onOrganizationLoaded={(org) =>
            setOrganization(
              org
                ? {
                    id: org.id,
                    name: org.name,
                    logoUrl: (org as { logoUrl?: string | null }).logoUrl ?? null,
                  }
                : null
            )
          }
        />
      </div>

      <p className="mt-8 sm:mt-0 sm:absolute sm:bottom-6 sm:left-8 text-left w-full sm:w-auto text-xs text-slate-400 dark:text-zinc-500 z-10 pr-16 sm:pr-0">
        © {new Date().getFullYear()} Proxima Smart Solutions (PSS). All rights reserved.
      </p>
    </div>
  );
}
