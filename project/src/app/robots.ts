import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/marketplace",
          "/tracking",
          "/rate-calculator",
          "/tools",
          "/tools/",
          "/about",
          "/services",
          "/contact",
          "/privacy",
          "/terms",
          "/refund-policy",
          "/auth/login",
          "/auth/signup",
        ],
        disallow: [
          "/dashboard/",
          "/api/",
          "/auth/reset-password",
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
