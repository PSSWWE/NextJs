import type { ReactNode } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { ToolSeoSection } from "@/components/seo/ToolSeoSection";
import { buildPageMetadata, getBreadcrumbSchema, type FaqItem } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "International Shipping Rate Calculator",
  description:
    "Compare international courier and cargo rates by destination country, document type, actual weight, and box dimensions across express, standard, and economy services.",
  path: "/rate-calculator",
  keywords: [
    "shipping rate calculator",
    "courier rate calculator",
    "international parcel rate calculator",
    "DHL FedEx UPS rate comparison",
    "Pakistan courier rates",
    "freight quote calculator",
  ],
});

const FAQS: FaqItem[] = [
  {
    question: "How are international shipping rates calculated?",
    answer:
      "Rates are matched by destination zone, shipment type (Document, Non Document, FedEx Pak, or Envelope), and the higher of actual weight or volumetric weight ((L × W × H) ÷ 5000).",
  },
  {
    question: "Can courier agencies upload their own vendor rate sheets?",
    answer:
      "Yes. Inside Proxima Smart Solutions (PSS), you can import Excel zone and rate lists for every vendor and service, configure fixed charges and profit margins, and quote customers in seconds.",
  },
  {
    question: "Why does box size affect the shipping price?",
    answer:
      "Light but bulky parcels take up more cargo space. When volumetric weight exceeds actual scale weight, carriers charge using the rounded-up volumetric weight.",
  },
];

export default function RateCalculatorLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={getBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Rate Calculator", path: "/rate-calculator" },
        ])}
      />
      {children}
      <ToolSeoSection heading="Rate Calculator FAQs" faqs={FAQS} />
    </>
  );
}
