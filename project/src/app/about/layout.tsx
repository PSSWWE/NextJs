import type { ReactNode } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata, getBreadcrumbSchema } from "@/lib/seo";

export const metadata: Metadata = buildPageMetadata({
  title: "About Us",
  description:
    "Learn about Proxima Smart Solutions (PSS) — our mission, story, and commitment to helping courier, cargo, and logistics businesses automate operations and ship globally.",
  path: "/about",
  keywords: [
    "about Proxima Smart Solutions",
    "PSS logistics software",
    "courier SaaS company Pakistan",
    "cargo software Lahore",
  ],
});

export default function AboutLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <JsonLd
        data={getBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "About Us", path: "/about" },
        ])}
      />
      {children}
    </>
  );
}
