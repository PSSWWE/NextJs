import type { ReactNode } from "react";
import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "MID Code Generator — U.S. CBP Manufacturer Identification Code",
  description:
    "Generate compliant U.S. CBP Manufacturer Identification Codes (MID) following 19 CFR Part 102 Appendix guidelines for all countries, including Canadian province codes and batch CSV export.",
  path: "/tools/mid-code-generator",
  keywords: [
    "MID code generator",
    "manufacturer identification code",
    "US CBP MID generator",
    "19 CFR 102 MID",
    "customs manufacturer code",
    "bulk MID CSV generator",
  ],
});

export default function MidCodeGeneratorLayout({ children }: { children: ReactNode }) {
  return children;
}
