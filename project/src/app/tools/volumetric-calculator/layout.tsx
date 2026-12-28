import type { ReactNode } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { ToolSeoSection } from "@/components/seo/ToolSeoSection";
import { buildPageMetadata, getBreadcrumbSchema, type FaqItem } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Volumetric & Chargeable Weight Calculator (Air, Courier & Sea)",
  description:
    "Calculate volumetric weight, chargeable weight, and CBM for single or multi-package shipments using carrier dimensional divisors (5000, 4000, 6000) with instant unit conversions.",
  path: "/tools/volumetric-calculator",
  keywords: [
    "volumetric weight calculator",
    "chargeable weight calculator",
    "dimensional weight calculator",
    "CBM calculator",
    "air freight volumetric weight",
    "DHL FedEx UPS divisor 5000",
  ],
});

const FAQS: FaqItem[] = [
  {
    question: "How is volumetric weight calculated for courier shipments?",
    answer:
      "For most international express couriers (DHL, FedEx, UPS), volumetric weight in kg is calculated as (Length × Width × Height in cm) ÷ 5000. Carriers bill based on the greater of actual weight or volumetric weight.",
  },
  {
    question: "What is the difference between actual, volumetric, and chargeable weight?",
    answer:
      "Actual weight is the parcel's scale weight, volumetric weight reflects the space it occupies inside an aircraft or truck, and chargeable weight is whichever value is higher for billing.",
  },
  {
    question: "Can I calculate multi-package shipments and CBM?",
    answer:
      "Yes. Add multiple cartons with different dimensions and quantities to compare carrier divisors, total CBM, rounding rules, and shipping cost impact.",
  },
];

export default function VolumetricCalculatorLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={getBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Tools", path: "/tools" },
          { name: "Volumetric & Chargeable Calculator", path: "/tools/volumetric-calculator" },
        ])}
      />
      {children}
      <ToolSeoSection heading="Volumetric Weight Calculator FAQs" faqs={FAQS} />
    </>
  );
}
