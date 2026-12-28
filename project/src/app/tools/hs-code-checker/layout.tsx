import type { ReactNode } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { ToolSeoSection } from "@/components/seo/ToolSeoSection";
import { buildPageMetadata, getBreadcrumbSchema, type FaqItem } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "HS Code Checker — Free Customs Tariff Code Lookup",
  description:
    "Search Harmonized System (HS) customs tariff codes by product keyword, description, or category to prepare accurate commercial invoices and speed up international clearance.",
  path: "/tools/hs-code-checker",
  keywords: [
    "HS code checker",
    "HS code lookup",
    "harmonized tariff code search",
    "customs code finder",
    "export invoice HS code",
    "Pakistan customs HS code",
  ],
});

const FAQS: FaqItem[] = [
  {
    question: "What is an HS code used for in international shipping?",
    answer:
      "A Harmonized System (HS) code is a standardized numerical classification used by customs authorities worldwide to identify products, assess duties and taxes, and check import/export rules.",
  },
  {
    question: "How do I find the right HS code for my shipment?",
    answer:
      "Search by the product name, material, or category in the checker above, then match the closest description to include the accurate code on your commercial invoice and airway bill.",
  },
  {
    question: "Can PSS store HS codes for recurring shipments?",
    answer:
      "Yes. Proxima Smart Solutions lets courier and cargo teams maintain searchable HS code tables and reuse them directly on bookings and generated invoice PDFs.",
  },
];

export default function HsCodeCheckerLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={getBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Tools", path: "/tools" },
          { name: "HS Code Checker", path: "/tools/hs-code-checker" },
        ])}
      />
      {children}
      <ToolSeoSection heading="HS Code Checker FAQs" faqs={FAQS} />
    </>
  );
}
