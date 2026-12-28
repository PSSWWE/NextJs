import type { ReactNode } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { ToolSeoSection } from "@/components/seo/ToolSeoSection";
import { buildPageMetadata, getBreadcrumbSchema, type FaqItem } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Shipping Rate Calculator & Carrier Comparison Tool",
  description:
    "Compare live international courier and cargo rates across DHL, FedEx, UPS, and express partners with multi-currency conversion, volumetric weight, transit comparison, and remote-area checks.",
  path: "/tools/rate-calculator",
  keywords: [
    "shipping rate comparison tool",
    "courier rate calculator",
    "compare DHL FedEx UPS rates",
    "international parcel quote comparison",
    "multi-currency shipping calculator",
    "cargo rate tool",
  ],
});

const FAQS: FaqItem[] = [
  {
    question: "How does the rate comparison tool calculate chargeable weight?",
    answer:
      "When box dimensions are entered, volumetric weight is calculated as (Length × Width × Height in cm) ÷ 5000. Quotes automatically use whichever is higher: actual weight or rounded-up volumetric weight.",
  },
  {
    question: "Can I compare multiple courier services side by side?",
    answer:
      "Yes. Select up to 4 returned carrier quotes using the Compare button or checkboxes to open a side-by-side comparison showing total price, price per kg, transit estimate, zone, and remote-area status.",
  },
  {
    question: "Does the tool check remote-area surcharge risk?",
    answer:
      "Yes. If you enter an optional destination city or postal code, the calculator checks active carrier remote-area records and flags options where extended delivery surcharges may apply.",
  },
];

export default function ToolsRateCalculatorLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={getBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Tools", path: "/tools" },
          { name: "Rate Calculator & Comparison", path: "/tools/rate-calculator" },
        ])}
      />
      {children}
      <ToolSeoSection heading="Rate Calculator & Comparison FAQs" faqs={FAQS} />
    </>
  );
}
