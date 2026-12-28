import type { ReactNode } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata, getBreadcrumbSchema } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Us",
  description:
    "Contact Proxima Smart Solutions (PSS) for a live demo, onboarding support, custom carrier integrations, or pricing inquiries. Reach us by phone, email, or at our Lahore office.",
  path: "/contact",
  keywords: [
    "contact Proxima Smart Solutions",
    "PSS courier software demo",
    "logistics SaaS support",
    "PSS Lahore office",
  ],
});

export default function ContactLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={getBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Contact Us", path: "/contact" },
        ])}
      />
      {children}
    </>
  );
}
