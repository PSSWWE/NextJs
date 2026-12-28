import type { ReactNode } from "react";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Free Courier & Logistics Tools",
  description:
    "Free online shipping tools by Proxima Smart Solutions (PSS): remote area surcharge lookup, HS code checker, volumetric & chargeable weight calculator, rate calculator, and live shipment tracking.",
  path: "/tools",
  keywords: [
    "free courier tools",
    "logistics calculators",
    "shipping tools online",
    "courier rate calculator",
    "remote area checker",
    "HS code lookup",
  ],
});

export default function ToolsLayout({ children }: { children: ReactNode }) {
  return children;
}
