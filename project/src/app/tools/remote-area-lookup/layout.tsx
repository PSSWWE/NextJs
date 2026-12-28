import type { ReactNode } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { ToolSeoSection } from "@/components/seo/ToolSeoSection";
import { buildPageMetadata, getBreadcrumbSchema, type FaqItem } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "Remote Area Lookup — DHL, FedEx & UPS Surcharge Checker",
  description:
    "Check whether a city or postal code is classified as a remote or extended delivery area across DHL, FedEx, UPS, and courier networks before booking your shipment.",
  path: "/tools/remote-area-lookup",
  keywords: [
    "remote area lookup",
    "DHL remote area list",
    "FedEx remote area surcharge checker",
    "UPS extended area lookup",
    "courier remote area postcode checker",
    "out of delivery area check",
  ],
});

const FAQS: FaqItem[] = [
  {
    question: "How do I check if a postal code is a remote area?",
    answer:
      "Select the destination country, enter the city or postal code, and run the lookup to see matching carrier remote area classifications before quoting your customer.",
  },
  {
    question: "Why do couriers charge a remote area surcharge?",
    answer:
      "International carriers such as DHL, FedEx, and UPS apply a remote or extended area surcharge when a pickup or delivery address lies outside standard metropolitan service zones.",
  },
  {
    question: "Can I manage my own carrier remote area lists inside PSS?",
    answer:
      "Yes. Inside Proxima Smart Solutions (PSS), courier and cargo teams can upload carrier remote area files, test postal codes instantly, and flag remote shipments automatically during booking.",
  },
];

export default function RemoteAreaLookupLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={getBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Tools", path: "/tools" },
          { name: "Remote Area Lookup", path: "/tools/remote-area-lookup" },
        ])}
      />
      {children}
      <ToolSeoSection heading="Remote Area Lookup FAQs" faqs={FAQS} />
    </>
  );
}
