import type { Metadata } from "next";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata, getBreadcrumbSchema } from "@/lib/seo";
import {
  getMarketplaceSnapshot,
  parseOwnedRfqCookie,
  RFQ_COOKIE_NAME,
  VENDOR_COOKIE_NAME,
} from "@/lib/marketplace/store";
import MarketplaceClient from "@/components/marketplace/MarketplaceClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Global Courier, Cargo & Freight Quotation Marketplace",
  description:
    "Connect with verified courier companies, freight forwarders, cargo agents, and shipping lines worldwide. Post B2B & B2C shipping inquiries and compare competitive freight quotes.",
  path: "/marketplace",
  keywords: [
    "freight marketplace",
    "global courier quotation marketplace",
    "B2B cargo RFQ platform",
    "compare air and sea freight quotes",
    "international freight forwarders directory",
    "cargo agents quotation portal",
    "Proxima Smart Solutions marketplace",
  ],
});

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams?: Promise<{ rfqId?: string; rfqToken?: string; acceptQuoteId?: string }>;
}) {
  const [session, cookieStore, resolvedParams] = await Promise.all([
    getSession().catch(() => null),
    cookies(),
    searchParams ??
      Promise.resolve(
        {} as { rfqId?: string; rfqToken?: string; acceptQuoteId?: string }
      ),
  ]);

  const rawRfqId = Number(resolvedParams?.rfqId || "");
  const initialSelectedInquiryId =
    Number.isInteger(rawRfqId) && rawRfqId > 0 ? rawRfqId : null;
  const initialRfqToken =
    typeof resolvedParams?.rfqToken === "string" && resolvedParams.rfqToken.trim()
      ? resolvedParams.rfqToken.trim()
      : null;
  const rawAcceptQuoteId = Number(resolvedParams?.acceptQuoteId || "");
  const initialAcceptQuoteId =
    Number.isInteger(rawAcceptQuoteId) && rawAcceptQuoteId > 0 ? rawAcceptQuoteId : null;

  const cookieOwnedTokens = parseOwnedRfqCookie(
    cookieStore.get(RFQ_COOKIE_NAME)?.value
  );
  const ownedTokens =
    initialSelectedInquiryId && initialRfqToken
      ? { ...cookieOwnedTokens, [initialSelectedInquiryId]: initialRfqToken }
      : cookieOwnedTokens;
  const vendorCookieRaw = cookieStore.get(VENDOR_COOKIE_NAME)?.value;
  const vendorCookieId =
    vendorCookieRaw && !Number.isNaN(Number(vendorCookieRaw))
      ? Number(vendorCookieRaw)
      : null;

  let orgName = "";
  if (session?.organizationId) {
    try {
      const org = await prisma.organization.findUnique({
        where: { id: session.organizationId },
        select: { name: true },
      });
      orgName = org?.name ?? "";
    } catch {
      orgName = "";
    }
  }

  const snapshot = await getMarketplaceSnapshot({
    ownedTokens,
    sessionUserId: session?.userId ?? null,
    sessionOrgId: session?.organizationId ?? null,
    sessionEmail: session?.email ?? null,
    vendorCookieId,
  });

  return (
    <>
      <JsonLd
        data={getBreadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Global Marketplace", path: "/marketplace" },
        ])}
      />
      <MarketplaceClient
        initialSnapshot={snapshot}
        isAuthenticated={Boolean(session?.userId)}
        isSuperAdmin={session?.platformRole === "SUPER_ADMIN"}
        defaultCompanyName={orgName}
        defaultEmail={session?.email ?? ""}
        defaultName={session?.name ?? ""}
        initialSelectedInquiryId={initialSelectedInquiryId}
        initialRfqToken={initialRfqToken}
        initialAcceptQuoteId={initialAcceptQuoteId}
      />
    </>
  );
}
