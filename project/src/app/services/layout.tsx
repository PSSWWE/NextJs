import type { ReactNode } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata, getBreadcrumbSchema } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Courier & Logistics Services",
  description:
    "Explore express delivery, freight solutions, international customs support, packaging, competitive rate comparison, and real-time shipment tracking with Proxima Smart Solutions (PSS).",
  path: "/services",
  keywords: [
    "courier services",
    "international express delivery",
    "cargo and freight solutions",
    "real-time shipment tracking",
    "logistics management services",
  ],
});

export default function ServicesLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={getBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Services", path: "/services" },
        ])}
      />
      {children}
    </>
  );
}
