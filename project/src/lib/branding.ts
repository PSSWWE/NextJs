"use client";

import {
  DEFAULT_PAYMENT_METHODS,
  type InvoiceTemplateId,
  type PaymentMethodConfig,
} from "./brandingUtils";

/**
 * Organization branding — sourced from org-scoped AppSettings (server) with
 * localStorage as an offline cache.
 */

export interface Branding {
  accentColor: string;
  invoiceDisclaimer: string;
  supportEmail: string;
  supportPhone: string;
  supportAddress: string;
  // Payment invoice templates & options
  invoiceTemplate: InvoiceTemplateId;
  invoicePrefix: string;
  invoiceTaxLabel: string;
  invoiceTaxRate: string;
  invoicePaymentTerms: string;
  invoiceFooterNote: string;
  invoiceShowLogo: boolean;
  invoiceShowQr: boolean;
  invoiceShowTax: boolean;
  invoiceShowBankDetails: boolean;
  invoiceShowSignature: boolean;
  invoiceShowWatermark: boolean;
  invoiceBankDetails: string;
  invoicePaymentMethods: PaymentMethodConfig[];
}

export const DEFAULT_BRANDING: Branding = {
  accentColor: "blue",
  invoiceDisclaimer:
    "No cash, Cash equivalent, Gold jewelary or Dangerous goods accepted. Insurance is compulsory from shipper side, PSS is not responsible for any loss and damage goods.",
  supportEmail: "support@psswwe.com",
  supportPhone: "+92 33 9898 4321",
  supportAddress: "Office 1208, 12th Floor, Al Hafeez Heights, Galib Road, Lahore 54660, PK",
  invoiceTemplate: "classic_corporate",
  invoicePrefix: "INV-",
  invoiceTaxLabel: "GST / VAT",
  invoiceTaxRate: "0%",
  invoicePaymentTerms: "Payment is due within 7 days of invoice date.",
  invoiceFooterNote: "Thank you for shipping with us.",
  invoiceShowLogo: true,
  invoiceShowQr: true,
  invoiceShowTax: true,
  invoiceShowBankDetails: true,
  invoiceShowSignature: false,
  invoiceShowWatermark: false,
  invoiceBankDetails: "",
  invoicePaymentMethods: DEFAULT_PAYMENT_METHODS,
};

const CACHE_KEY = "org_branding_cache";

/** One-time migration from the old per-feature localStorage keys. */
function readLegacyKeys(): Partial<Branding> {
  const legacy: Record<string, string | undefined> = {
    accentColor: localStorage.getItem("brand_accent_color") ?? undefined,
    invoiceDisclaimer: localStorage.getItem("brand_invoice_disclaimer") ?? undefined,
    supportEmail: localStorage.getItem("brand_support_email") ?? undefined,
    supportPhone: localStorage.getItem("brand_support_phone") ?? undefined,
    supportAddress: localStorage.getItem("brand_support_address") ?? undefined,
  };
  return Object.fromEntries(
    Object.entries(legacy).filter(([, v]) => v != null)
  ) as Partial<Branding>;
}

function readCache(): Partial<Branding> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return JSON.parse(raw);
    return readLegacyKeys();
  } catch {
    return {};
  }
}

let hydrationScheduled = false;
export function readCachedBranding(): Branding {
  if (!hydrationScheduled && typeof window !== "undefined") {
    hydrationScheduled = true;
    void fetchBranding();
  }
  const cached = readCache();
  return {
    ...DEFAULT_BRANDING,
    ...cached,
    invoicePaymentMethods: Array.isArray(cached.invoicePaymentMethods)
      ? cached.invoicePaymentMethods
      : DEFAULT_PAYMENT_METHODS,
  };
}

export async function fetchBranding(): Promise<Branding> {
  try {
    const res = await fetch("/api/settings/custom?key=settings_branding");
    if (res.ok) {
      const data = await res.json();
      if (data?.value) {
        const parsed = JSON.parse(data.value) as Partial<Branding>;
        const merged: Branding = {
          ...DEFAULT_BRANDING,
          ...parsed,
          invoicePaymentMethods: Array.isArray(parsed.invoicePaymentMethods)
            ? parsed.invoicePaymentMethods
            : DEFAULT_PAYMENT_METHODS,
        };
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(merged));
        } catch {
          // ignore storage errors
        }
        return merged;
      }
    }
  } catch {
    // network failure — fall back to cache
  }
  return readCachedBranding();
}

export async function saveBranding(branding: Branding): Promise<boolean> {
  const res = await fetch("/api/settings/custom", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: "settings_branding", value: JSON.stringify(branding) }),
  });
  if (res.ok) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(branding));
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event("orgBrandingUpdated"));
    return true;
  }
  return false;
}
