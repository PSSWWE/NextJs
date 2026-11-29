"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowRight } from "lucide-react";

const NAV_LINKS = [
  { href: "/#features", label: "Capabilities" },
  { href: "/#workflow", label: "Workflow" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/tracking", label: "Track Shipment" },
  { href: "/marketplace", label: "Marketplace" },
];

export default function PublicNavbar() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const headerClass = isHome
    ? `fixed top-0 left-0 right-0 z-50 w-full transition-[background-color,border-color,box-shadow,backdrop-filter] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        scrolled || mobileOpen
          ? "bg-white/95 backdrop-blur-md border-b border-blue-200/80 shadow-sm shadow-blue-950/5"
          : "bg-white/88 backdrop-blur-md border-b border-blue-100/80"
      }`
    : "sticky top-0 z-50 w-full border-b border-blue-100 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-950/85 backdrop-blur-md";

  return (
    <header className={headerClass}>
      <div className="w-full max-w-screen-2xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex h-20 items-center justify-between gap-6">
          <Link
            href="/"
            className="flex items-center gap-3 shrink-0 group"
            aria-label="Proxima Smart Solutions (PSS) Home"
          >
            <Image
              src="/SaaS-Logo.png"
              alt="Proxima Smart Solutions (PSS)"
              width={210}
              height={56}
              priority
              className="h-12 sm:h-13 w-auto object-contain"
            />
          </Link>

          <nav
            aria-label="Primary navigation"
            className={`hidden md:flex items-center gap-2 text-sm font-medium ${
              isHome ? "text-[#334155]" : "text-slate-600 dark:text-slate-300"
            }`}
          >
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={
                  isHome
                    ? "rounded-full px-3.5 py-1.5 transition-all duration-200 hover:bg-blue-50/90 hover:text-[#0057FF] active:scale-95 cursor-pointer"
                    : "rounded-full px-3.5 py-1.5 transition-all duration-200 hover:bg-slate-100 dark:hover:bg-zinc-800/80 hover:text-[#07131E] dark:hover:text-white active:scale-95 cursor-pointer"
                }
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-5 shrink-0">
            <Link
              href="/auth/login"
              className={`text-sm font-semibold transition-colors duration-200 ${
                isHome
                  ? "text-[#0B1F3A] hover:text-[#0057FF]"
                  : "text-slate-700 dark:text-slate-200 hover:text-[#07131E] dark:hover:text-white"
              }`}
            >
              Sign in
            </Link>
            <Link
              href="/auth/signup"
              className="inline-flex items-center gap-2 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#0057FF]/20 transition-colors duration-200"
            >
              Start free trial
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className={`md:hidden inline-flex items-center justify-center rounded-md p-2 transition-colors duration-200 ${
              isHome
                ? "text-[#0B1F3A] hover:bg-blue-50"
                : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-zinc-900"
            }`}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div
            className={`md:hidden border-t py-6 space-y-5 ${
              isHome
                ? "min-h-[calc(100dvh-5rem)] border-blue-100 bg-white pb-10"
                : "border-slate-200 dark:border-zinc-800"
            }`}
          >
            <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-md px-3 py-2.5 text-base font-medium transition-colors duration-200 ${
                    isHome
                      ? "text-[#334155] hover:bg-blue-50 hover:text-[#0057FF]"
                      : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-zinc-900"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="pt-2 flex flex-col gap-2.5">
              <Link
                href="/auth/login"
                onClick={() => setMobileOpen(false)}
                className={`w-full rounded-lg border px-4 py-2.5 text-center text-base font-semibold transition-colors duration-200 ${
                  isHome
                    ? "border-blue-200 text-[#0B1F3A] hover:bg-blue-50"
                    : "border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-slate-200"
                }`}
              >
                Sign in
              </Link>
              <Link
                href="/auth/signup"
                onClick={() => setMobileOpen(false)}
                className="w-full rounded-lg bg-[#0057FF] hover:bg-[#0046D5] px-4 py-2.5 text-center text-base font-semibold text-white transition-colors duration-200"
              >
                Start free trial
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
