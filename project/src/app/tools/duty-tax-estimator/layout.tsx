import type { ReactNode } from "react";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Duty & Taxes Estimator — Landed Cost, VAT/GST & Customs Calculator",
  description:
    "Estimate international import duties, VAT/GST, de minimis thresholds, FOB/CIF customs valuation, U.S. MPF/HMF fees, and multi-SKU landed cost with live HS code search.",
  path: "/tools/duty-tax-estimator",
  keywords: [
    "duty and tax calculator",
    "customs duty estimator",
    "landed cost calculator",
    "import VAT GST calculator",
    "de minimis calculator",
    "DDP DAP estimator",
  ],
});

export default function DutyTaxEstimatorLayout({ children }: { children: ReactNode }) {
  return children;
}
