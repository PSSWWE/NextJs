import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createHandler, HttpError } from "@/lib/api/handler";
import { findOrgInvoice } from "@/lib/core/tenant";
import {
  DEFAULT_INVOICE_FOOTER_NOTE,
  renderInvoiceHtml,
  type InvoiceBrandingOptions,
} from "@/lib/accounts/invoiceHtml";
import {
  DEFAULT_PAYMENT_METHODS,
  type InvoiceTemplateId,
} from "@/lib/brandingUtils";

function parseBrandingJson(raw?: string | null): Partial<InvoiceBrandingOptions> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Partial<InvoiceBrandingOptions>) : {};
  } catch {
    return {};
  }
}

export const GET = createHandler(
  { permission: "view_revenue", errorMessage: "Failed to generate invoice" },
  async ({ session, params, searchParams }) => {
    const shipmentId = params.id;
    const invID = searchParams.get("invID");
    const formData = searchParams.get("data");
    if (!invID) throw new HttpError(400, "Invoice ID is required");

    let invoice: any;
    if (formData) {
      try {
        invoice = JSON.parse(formData);
      } catch {
        throw new HttpError(400, "Invalid form data");
      }
    } else {
      invoice = await findOrgInvoice(
        session,
        parseInt(invID, 10),
        { shipmentId: parseInt(shipmentId, 10) },
        { shipment: true, customer: true, vendor: true }
      );
      if (!invoice) {
        throw new HttpError(404, "Invoice not found", { details: { shipmentId, invID } });
      }
    }

    const [org, brandingSetting] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: session.organizationId },
        select: { logoUrl: true, name: true, slug: true, currency: true, website: true },
      }),
      prisma.appSetting.findUnique({
        where: { key: `org${session.organizationId}:settings_branding` },
      }),
    ]);

    const saved = parseBrandingJson(brandingSetting?.value);
    const tplParam = searchParams.get("template");
    const effectiveTemplate: InvoiceTemplateId =
      tplParam === "classic_barcode" ||
      tplParam === "modern_gradient" ||
      tplParam === "hybrid_executive"
        ? tplParam
        : saved.invoiceTemplate === "modern_gradient" ||
            saved.invoiceTemplate === "hybrid_executive"
          ? saved.invoiceTemplate
          : "classic_barcode";

    const branding: InvoiceBrandingOptions = {
      accentColor: saved.accentColor || "blue",
      supportEmail: saved.supportEmail || searchParams.get("support_email") || "support@psswwe.com",
      supportPhone: saved.supportPhone || searchParams.get("support_phone") || "+92 33 9898 4321",
      supportAddress:
        saved.supportAddress ||
        searchParams.get("support_address") ||
        "Office 1208, 12th Floor, Al Hafeez Heights, Galib Road, Lahore 54660, PK",
      invoiceDisclaimer:
        saved.invoiceDisclaimer || searchParams.get("disclaimer") || DEFAULT_INVOICE_FOOTER_NOTE,
      invoiceTemplate: effectiveTemplate,
      invoicePrefix: saved.invoicePrefix ?? "",
      invoiceTaxLabel: saved.invoiceTaxLabel || "Tax",
      invoiceTaxRate: saved.invoiceTaxRate || "0%",
      invoicePaymentTerms: saved.invoicePaymentTerms || "Payment is due upon receipt.",
      invoiceFooterNote: saved.invoiceFooterNote || "Thank you for your business.",
      invoiceShowLogo: saved.invoiceShowLogo ?? true,
      invoiceShowQr: saved.invoiceShowQr ?? true,
      invoiceShowTax: saved.invoiceShowTax ?? false,
      invoiceShowBankDetails: saved.invoiceShowBankDetails ?? true,
      invoiceShowSignature: saved.invoiceShowSignature ?? false,
      invoiceShowWatermark: saved.invoiceShowWatermark ?? false,
      invoiceBankDetails: saved.invoiceBankDetails || "",
      invoicePaymentMethods: Array.isArray(saved.invoicePaymentMethods)
        ? saved.invoicePaymentMethods
        : DEFAULT_PAYMENT_METHODS,
    };

    const html = await renderInvoiceHtml({
      invoice,
      org,
      hasFormData: Boolean(formData),
      printParam: searchParams.get("print"),
      supportEmail: branding.supportEmail,
      supportPhone: branding.supportPhone,
      supportAddress: branding.supportAddress,
      disclaimerFallback: branding.invoiceDisclaimer,
      branding,
    });

    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
);
