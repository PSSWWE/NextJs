"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import PublicNavbar from "./PublicNavbar";
import { LandingContactForm } from "./landing/LandingInteractive";
import { FaWhatsapp } from "react-icons/fa";
import { Mail, MapPin, Phone } from "lucide-react";

const WHATSAPP_NUMBER = "923398984321";
const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

const PRODUCT_LINKS = [
  { href: "/#workflow", label: "Operations workbench" },
  { href: "/#features", label: "Capabilities" },
  { href: "/#pricing", label: "Pricing plans" },
  { href: "/#faq", label: "Questions" },
  { href: "/tracking", label: "Real-time tracking" },
];

const ACCOUNT_LEGAL_LINKS = [
  { href: "/auth/signup", label: "Start 14-day free trial" },
  { href: "/auth/login", label: "Sign in to portal" },
  { href: "/privacy", label: "Privacy policy" },
  { href: "/terms", label: "Terms of service" },
];

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isHome = pathname === "/";

  const showPublicChrome =
    !pathname.startsWith("/dashboard") &&
    !pathname.startsWith("/auth") &&
    pathname !== "/tracking";

  return (
    <div className="flex min-h-screen flex-col">
      {showPublicChrome && <PublicNavbar />}
      <main className="flex-1">{children}</main>
      {showPublicChrome && (
        <footer
          id="contact"
          className="border-t border-blue-200/70 bg-gradient-to-b from-[#FFFFFF] via-[#F4F8FF] to-[#E8F1FF] text-[#475569] scroll-mt-24"
        >
          <div className="mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12 py-12 sm:py-14">
            {isHome ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
                {/* Left: Walkthrough Intro + Brand + Navigation + Contact */}
                <div className="lg:col-span-6 flex flex-col justify-between gap-8">
                  <div className="space-y-3">
                    <span className="inline-block text-xs font-bold uppercase tracking-[0.14em] text-[#0057FF]">
                      Get Started
                    </span>
                    <h2 className="font-display font-bold text-[#0B1F3A] text-[clamp(1.85rem,3.2vw,2.75rem)] leading-[1.06] tracking-[-0.03em]">
                      Book a walkthrough with our onboarding team
                    </h2>
                    <p className="text-base text-[#475569] leading-[1.6] max-w-[54ch]">
                      Need help migrating rate sheets, setting up multi-branch
                      workspaces, or activating your team? Reach out directly.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 pt-6 border-t border-blue-200/70">
                    <div className="sm:col-span-6 space-y-4">
                      <Link href="/" className="inline-flex items-center gap-2">
                        <Image
                          src="/SaaS-Logo.png"
                          alt="Proxima Smart Solutions (PSS)"
                          width={185}
                          height={50}
                          className="h-11 w-auto object-contain"
                        />
                      </Link>
                      <p className="text-sm text-[#475569] leading-relaxed">
                        Proxima Smart Solutions (PSS) is a cloud courier, cargo,
                        and logistics management platform for modern delivery
                        teams.
                      </p>
                      <ul className="space-y-2.5 text-sm text-[#475569] pt-1">
                        <li className="flex items-start gap-2.5">
                          <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#0057FF]" />
                          <span>
                            Office 1208, 12th Floor, Al Hafeez Heights, Galib
                            Road, Lahore 54660, PK
                          </span>
                        </li>
                        <li>
                          <a
                            href="tel:+923398984321"
                            className="flex items-center gap-2.5 hover:text-[#0057FF] transition-colors duration-200 tabular-nums"
                          >
                            <Phone className="w-4 h-4 shrink-0 text-[#0057FF]" />
                            <span>+92 33 9898 4321</span>
                          </a>
                        </li>
                        <li>
                          <a
                            href="mailto:support@psswwe.com"
                            className="flex items-center gap-2.5 hover:text-[#0057FF] transition-colors duration-200"
                          >
                            <Mail className="w-4 h-4 shrink-0 text-[#0057FF]" />
                            <span>support@psswwe.com</span>
                          </a>
                        </li>
                      </ul>
                    </div>

                    <div className="sm:col-span-3">
                      <h3 className="text-sm font-semibold text-[#0B1F3A] mb-3.5">
                        Product
                      </h3>
                      <ul className="space-y-2.5 text-sm text-[#475569]">
                        {PRODUCT_LINKS.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              className="hover:text-[#0057FF] transition-colors duration-200"
                            >
                              {item.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="sm:col-span-3">
                      <h3 className="text-sm font-semibold text-[#0B1F3A] mb-3.5">
                        Account &amp; legal
                      </h3>
                      <ul className="space-y-2.5 text-sm text-[#475569]">
                        {ACCOUNT_LEGAL_LINKS.map((item) => (
                          <li key={item.href}>
                            <Link
                              href={item.href}
                              className="hover:text-[#0057FF] transition-colors duration-200"
                            >
                              {item.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Right: Contact / Walkthrough Form */}
                <div className="lg:col-span-6 rounded-2xl border border-blue-200/80 bg-white p-6 sm:p-8 shadow-[0_12px_36px_-14px_rgba(11,31,58,0.1)] flex flex-col justify-center">
                  <LandingContactForm />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
                <div className="lg:col-span-4 space-y-4">
                  <Link href="/" className="inline-flex items-center gap-2">
                    <Image
                      src="/SaaS-Logo.png"
                      alt="Proxima Smart Solutions (PSS)"
                      width={190}
                      height={52}
                      className="h-11 sm:h-12 w-auto object-contain"
                    />
                  </Link>
                  <p className="text-base text-[#475569] leading-relaxed max-w-sm">
                    Proxima Smart Solutions (PSS) is a cloud courier, cargo, and
                    logistics management platform for modern delivery teams.
                  </p>
                </div>

                <div className="lg:col-span-2">
                  <h2 className="text-sm font-semibold text-[#0B1F3A] mb-4">
                    Product
                  </h2>
                  <ul className="space-y-2.5 text-sm text-[#475569]">
                    {PRODUCT_LINKS.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className="hover:text-[#0057FF] transition-colors duration-200"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-3">
                  <h2 className="text-sm font-semibold text-[#0B1F3A] mb-4">
                    Account &amp; legal
                  </h2>
                  <ul className="space-y-2.5 text-sm text-[#475569]">
                    {ACCOUNT_LEGAL_LINKS.map((item) => (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          className="hover:text-[#0057FF] transition-colors duration-200"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-3">
                  <h2 className="text-sm font-semibold text-[#0B1F3A] mb-4">
                    Contact
                  </h2>
                  <ul className="space-y-3 text-sm text-[#475569]">
                    <li className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#0057FF]" />
                      <span>
                        Office 1208, 12th Floor, Al Hafeez Heights,
                        <br />
                        Galib Road, Lahore 54660, PK
                      </span>
                    </li>
                    <li>
                      <a
                        href="tel:+923398984321"
                        className="flex items-center gap-2.5 hover:text-[#0057FF] transition-colors duration-200 tabular-nums"
                      >
                        <Phone className="w-4 h-4 shrink-0 text-[#0057FF]" />
                        <span>+92 33 9898 4321</span>
                      </a>
                    </li>
                    <li>
                      <a
                        href="mailto:support@psswwe.com"
                        className="flex items-center gap-2.5 hover:text-[#0057FF] transition-colors duration-200"
                      >
                        <Mail className="w-4 h-4 shrink-0 text-[#0057FF]" />
                        <span>support@psswwe.com</span>
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
            )}

            <div className="mt-10 pt-6 pb-16 sm:pb-0 sm:pr-16 border-t border-blue-200/70 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#475569]">
              <p>
                © {new Date().getFullYear()} Proxima Smart Solutions (PSS). All
                rights reserved.
              </p>
              <div className="flex items-center gap-6">
                <Link
                  href="/privacy"
                  className="hover:text-[#0057FF] transition-colors duration-200"
                >
                  Privacy policy
                </Link>
                <Link
                  href="/terms"
                  className="hover:text-[#0057FF] transition-colors duration-200"
                >
                  Terms of service
                </Link>
              </div>
            </div>
          </div>
        </footer>
      )}

      {showPublicChrome && (
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="fixed bottom-6 right-6 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-[#07131E] border border-white/20 text-[#25D366] shadow-xl transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#25D366] focus:ring-offset-2"
        >
          <FaWhatsapp className="h-6 w-6" />
        </a>
      )}
    </div>
  );
}
