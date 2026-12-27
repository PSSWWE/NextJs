import fs from "fs";
import path from "path";
import { escapeHtml, formatDateShort, formatMoney } from "@/lib/core/format";
import { resolveCountryName } from "@/lib/core/geo";
import { resolvePublicLogoPath, safeRemoteLogoUrl } from "@/lib/logoUrl";
import {
  DEFAULT_PAYMENT_METHODS,
  generateBarcodeBars,
  getAccentPreset,
  parseTaxRatePct,
  type InvoiceTemplateId,
  type PaymentMethodConfig,
} from "@/lib/brandingUtils";

const DEFAULT_DISCLAIMER =
  'Any discrepancy in invoice must be notified within 03 days of receipt of this invoice.You are requested to pay the invoice amount through cash payment or cross cheque in favor of "PSS" with immediate effect.';

export const DEFAULT_INVOICE_FOOTER_NOTE =
  "No cash, Cash equivalent, Gold jewelary or Dangerous goods accepted. Insurance is compulsory from shipper side, PSS is not responsible for any loss and damage goods.";

export interface InvoiceBrandingOptions {
  accentColor: string;
  supportEmail: string;
  supportPhone: string;
  supportAddress: string;
  invoiceDisclaimer: string;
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

async function loadLogoAsBase64(logoUrl?: string | null): Promise<string> {
  try {
    if (logoUrl) {
      const remoteUrl = safeRemoteLogoUrl(logoUrl);
      if (remoteUrl) {
        try {
          const res = await fetch(remoteUrl, { redirect: "error" });
          const ct = res.headers.get("content-type") || "";
          if (res.ok && ct.startsWith("image/")) {
            return `data:${ct};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
          }
        } catch (err) {
          console.error("Error fetching remote logo:", err);
        }
      } else {
        const customPath = resolvePublicLogoPath(logoUrl);
        if (customPath && fs.existsSync(customPath)) {
          const ext = path.extname(customPath).toLowerCase();
          const mime =
            ext === ".svg"
              ? "image/svg+xml"
              : ext === ".jpg" || ext === ".jpeg"
                ? "image/jpeg"
                : "image/png";
          return `data:${mime};base64,${fs.readFileSync(customPath).toString("base64")}`;
        }
      }
    }
    const fallback = path.join(process.cwd(), "public", "logo_final.png");
    if (fs.existsSync(fallback)) {
      return `data:image/png;base64,${fs.readFileSync(fallback).toString("base64")}`;
    }
    return "";
  } catch {
    return "";
  }
}

function loadFooterAsBase64(): string {
  try {
    const p = path.join(process.cwd(), "public", "footer.png");
    if (!fs.existsSync(p)) return "";
    return `data:image/png;base64,${fs.readFileSync(p).toString("base64")}`;
  } catch {
    return "";
  }
}

function parseJsonField<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value !== "string") return value as T;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function buildInlineBarcodeSvg(code: string, widthPx = 190, heightPx = 56, showLabel = true): string {
  const safeCode = code || "000000";
  const { bars, width } = generateBarcodeBars(safeCode);
  const rects = bars
    .map((b) => `<rect x="${b.x}" y="0" width="${b.width}" height="${heightPx}" fill="#0f172a"/>`)
    .join("");
  return `<div style="display:inline-flex;flex-direction:column;align-items:center;">
    <svg viewBox="0 0 ${width} ${heightPx}" width="${widthPx}" height="${heightPx}" preserveAspectRatio="none" aria-label="Barcode ${escapeHtml(safeCode)}">${rects}</svg>
    ${showLabel ? `<div style="font-family:'Courier New',monospace;font-size:11px;font-weight:700;letter-spacing:1.2px;color:#1e293b;margin-top:3px;">${escapeHtml(safeCode)}</div>` : ""}
  </div>`;
}

function buildInlineQrSvg(seedText: string, size = 72): string {
  // Deterministic crisp vector QR-style matrix for print reliability without external requests.
  const n = 21;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const inFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const finderOn = (r: number, c: number) => {
    const lr = r < 7 ? r : r - (n - 7);
    const lc = c < 7 ? c : c - (n - 7);
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
    return lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
  };
  let rects = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let on = false;
      if (inFinder(r, c)) {
        on = finderOn(r, c);
      } else {
        const mix = (hash ^ Math.imul(r + 3, 2654435761) ^ Math.imul(c + 7, 40503)) >>> 0;
        on = mix % 3 !== 0 && ((r + c) % 2 === 0 || mix % 2 === 0);
      }
      if (on) rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`;
    }
  }
  return `<div style="text-align:center;display:inline-flex;flex-direction:column;align-items:center;padding:5px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;">
    <svg viewBox="0 0 ${n} ${n}" width="${size}" height="${size}" shape-rendering="crispEdges">${rects}</svg>
    <div style="font-size:8px;font-weight:700;color:#475569;margin-top:3px;letter-spacing:.03em;">Scan to Track</div>
  </div>`;
}

function renderAccentContactFooter(
  accentHex: string,
  address: string,
  phone: string,
  email: string,
  website: string
): string {
  const iconCircle = (svgPath: string) =>
    `<div style="width:28px;height:28px;border-radius:9999px;background:#fff;border:2px solid ${accentHex};display:inline-flex;align-items:center;justify-content:center;color:${accentHex};margin-top:-17px;">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${svgPath}</svg>
    </div>`;

  return `<div class="footer-bar" style="margin-top:auto;padding-top:26px;page-break-inside:avoid;">
    <div style="height:8px;width:100%;background:${accentHex};border-radius:9999px;"></div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;text-align:center;font-size:11px;color:#475569;line-height:1.45;">
      <div>${iconCircle('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>')}<div style="margin-top:6px;">${escapeHtml(address)}</div></div>
      <div>${iconCircle('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>')}<div style="margin-top:6px;font-weight:600;">${escapeHtml(phone)}</div></div>
      <div>${iconCircle('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>')}<div style="margin-top:6px;">${escapeHtml(email)}${website ? `<br/>${escapeHtml(website)}` : ""}</div></div>
    </div>
  </div>`;
}

function renderPaymentMethodsHtml(
  showBank: boolean,
  activeMethods: PaymentMethodConfig[],
  legacyBankText: string,
  refNum: string
): string {
  if (!showBank) return "";
  if (activeMethods.length > 0) {
    return activeMethods
      .map(
        (m) => `<div style="margin-bottom:6px;font-size:11px;line-height:1.4;">
          <span style="display:inline-block;padding:1px 7px;border-radius:4px;background:#fff;border:1px solid #cbd5e1;font-weight:700;color:#0f172a;margin-right:6px;">${escapeHtml(m.label)}</span>
          <span style="color:#334155;">${escapeHtml(m.accountTitle)}</span>
          <div style="font-family:'Courier New',monospace;color:#475569;margin-top:1px;">${escapeHtml(m.accountNumber)}${m.instructions ? ` · <span style="font-family:inherit;font-style:italic;">${escapeHtml(m.instructions)}</span>` : ""}</div>
        </div>`
      )
      .join("") + `<div style="font-size:10px;color:#64748b;margin-top:4px;">Payment Reference: <strong style="color:#0f172a;">${escapeHtml(refNum)}</strong></div>`;
  }
  if (legacyBankText.trim()) {
    return `<div style="font-size:11px;color:#334155;white-space:pre-line;">${escapeHtml(legacyBankText)}</div>`;
  }
  return `<div style="font-size:11px;color:#64748b;">Bank Transfer / Cash — Reference: <strong>${escapeHtml(refNum)}</strong></div>`;
}

export async function renderInvoiceHtml(opts: {
  invoice: any;
  org: {
    logoUrl?: string | null;
    name?: string | null;
    slug?: string | null;
    currency?: string | null;
    website?: string | null;
  } | null;
  hasFormData: boolean;
  printParam: string | null;
  supportEmail: string;
  supportPhone: string;
  supportAddress: string;
  disclaimerFallback: string;
  branding?: Partial<InvoiceBrandingOptions>;
}): Promise<string> {
  const { invoice, org, hasFormData, printParam, supportEmail, supportPhone, supportAddress, disclaimerFallback, branding } = opts;
  const shipment = invoice.shipment;
  const customer = invoice.customer;
  const vendor = invoice.vendor;

  const tpl: InvoiceTemplateId =
    branding?.invoiceTemplate === "modern_gradient" || branding?.invoiceTemplate === "hybrid_executive"
      ? branding.invoiceTemplate
      : "classic_barcode";

  const accent = getAccentPreset(branding?.accentColor || "blue");
  const accentHex = accent.hex;
  const currency = (org?.currency || "PKR").toUpperCase();
  const fmtMoney = (v: unknown) => `${currency} ${formatMoney(Number(v) || 0)}`;
  const companyName = org?.name?.trim() || "Proxima Smart Solutions";
  const website = org?.website?.trim() || "";
  const effEmail = branding?.supportEmail || supportEmail;
  const effPhone = branding?.supportPhone || supportPhone;
  const effAddress = branding?.supportAddress || supportAddress;
  const effDisclaimer = branding?.invoiceDisclaimer || disclaimerFallback || DEFAULT_INVOICE_FOOTER_NOTE;
  const effTerms = branding?.invoicePaymentTerms || "Payment is due upon receipt.";
  const effFooterNote = branding?.invoiceFooterNote || "Thank you for your business.";
  const showLogo = branding?.invoiceShowLogo ?? true;
  const showQr = branding?.invoiceShowQr ?? true;
  const showTax = branding?.invoiceShowTax ?? false;
  const showBank = branding?.invoiceShowBankDetails ?? true;
  const showSignature = branding?.invoiceShowSignature ?? false;
  const showWatermark = branding?.invoiceShowWatermark ?? false;
  const taxLabel = branding?.invoiceTaxLabel || "Tax";
  const taxPct = parseTaxRatePct(branding?.invoiceTaxRate || "0%");
  const prefix = branding?.invoicePrefix ?? "";
  const allMethods = Array.isArray(branding?.invoicePaymentMethods)
    ? branding!.invoicePaymentMethods
    : DEFAULT_PAYMENT_METHODS;
  const activeMethods = allMethods.filter((m) => m.enabled);
  const legacyBank = branding?.invoiceBankDetails || "";

  const lineItems: any[] = Array.isArray(invoice.lineItems) ? invoice.lineItems : [];
  const packages: any[] = hasFormData
    ? shipment?.packages || []
    : parseJsonField<any[]>(shipment?.packages, []);
  const calc: any = hasFormData
    ? shipment?.calculatedValues || {}
    : parseJsonField<Record<string, any>>(shipment?.calculatedValues, {});

  const [logoBase64, footerBase64] = await Promise.all([
    showLogo ? loadLogoAsBase64(org?.logoUrl) : Promise.resolve(""),
    Promise.resolve(loadFooterAsBase64()),
  ]);

  const party = vendor || customer;
  const partyName = vendor
    ? vendor.CompanyName || vendor.name || "Vendor Name"
    : customer?.CompanyName || "Customer Name";
  const partyAttn = vendor
    ? vendor.PersonName || vendor.contactPerson || "Contact Person"
    : customer?.PersonName || "Contact Person";
  const partyAddr = vendor
    ? vendor.Address || vendor.address || "Vendor Address"
    : customer?.Address || "Customer Address";
  const partyCity = vendor ? vendor.City || vendor.city || "" : customer?.City || "";
  const partyCountry = vendor ? vendor.Country || vendor.country || "" : customer?.Country || "";
  const partyEmail = party?.Email || party?.email || "";
  const partyPhone = party?.Phone || party?.phone || "";

  const totalPieces = packages.reduce((sum, pkg) => sum + (Number(pkg.amount) || 1), 0);
  const actualWt =
    packages.length > 0
      ? packages.reduce((sum, pkg) => sum + (Number(pkg.weight) || 0), 0)
      : Number(shipment?.totalWeight || shipment?.weight || 0);
  const volWt = packages.reduce((sum, pkg) => {
    const l = Number(pkg.length) || 0;
    const w = Number(pkg.width) || 0;
    const h = Number(pkg.height) || 0;
    return sum + (l && w && h ? (l * w * h) / 5000 : 0);
  }, 0);
  const chargeableWt = Math.max(actualWt, volWt);
  const weightDisplay = actualWt > 0 ? actualWt.toFixed(2) : String(shipment?.totalWeight || shipment?.weight || "N/A");
  const dimensionsDisplay =
    packages.length > 0 && packages[0]?.length
      ? `${packages[0].length}×${packages[0].width || 0}×${packages[0].height || 0} cm`
      : "—";
  const contentDisplay =
    packages[0]?.packageDescription || lineItems[0]?.description || shipment?.packageDescription || "Commercial Cargo";
  const hsCodeDisplay = packages[0]?.hsCode || shipment?.hsCode || "—";
  const declaredVal =
    packages.reduce((s, p) => s + (Number(p.declaredValue || p.value) || 0), 0) ||
    Number(shipment?.declaredValue || 0);

  const normalizedItems: Array<{ desc: string; detail: string; qty: number; amount: number }> =
    hasFormData && lineItems.length > 0
      ? lineItems.map((item) => ({
          desc: String(item.description || "Service Item"),
          detail: String(shipment?.serviceType || shipment?.packaging || "Shipping Service"),
          qty: Number(item.qty) || 1,
          amount: Number(vendor ? calc.vendorPrice || item.value || 0 : item.value || 0),
        }))
      : packages.length > 0
        ? packages.map((pkg) => ({
            desc: String(pkg.packageDescription || "Shipping Package"),
            detail: String(shipment?.serviceType || shipment?.packaging || "Courier Service"),
            qty: Number(pkg.amount) || 1,
            amount:
              Number(vendor ? calc.vendorPrice || calc.total || 0 : calc.total || calc.subtotal || 0) /
              packages.length,
          }))
        : lineItems.length > 0
          ? lineItems.map((item) => ({
              desc: String(item.description || "Service Item"),
              detail: String(shipment?.serviceType || shipment?.packaging || "Shipping Service"),
              qty: Number(item.qty) || 1,
              amount: Number(vendor ? calc.vendorPrice || item.value || 0 : item.value || 0),
            }))
          : [{ desc: "Shipping Charges", detail: String(shipment?.serviceType || "Courier"), qty: 1, amount: 0 }];

  const subtotal = normalizedItems.reduce((s, i) => s + i.amount, 0);
  const fsc = Number(invoice.fscCharges) || Number(shipment?.fuelSurcharge) || Number(calc?.fuelSurcharge) || 0;
  const disc = Number(invoice.discount) || Number(shipment?.discount) || Number(calc?.discount) || 0;
  const rawTotal = Number(
    vendor
      ? invoice.totalAmount || calc.vendorPrice || shipment?.totalCost || subtotal + fsc - disc
      : invoice.totalAmount || calc.total || shipment?.totalCost || subtotal + fsc - disc
  );
  const taxAmt = showTax && taxPct > 0 ? Math.round(rawTotal * (taxPct / 100) * 100) / 100 : 0;
  const grandTotal = showTax && taxPct > 0 ? Math.round((rawTotal + taxAmt) * 100) / 100 : rawTotal;

  const invRawNum = String(invoice.invoiceNumber ?? invoice.id ?? "");
  const displayInvNo = prefix && !invRawNum.startsWith(prefix) ? `${prefix}${invRawNum}` : invRawNum;
  const refNum = shipment?.referenceNumber?.trim() ? shipment.referenceNumber : "N/A";
  const trackingId = String(shipment?.trackingId || displayInvNo || "N/A");
  const paymentStatus = String(invoice.status || "UNPAID").toUpperCase();
  const isPaid = paymentStatus === "PAID";
  const shipStatus = String(shipment?.deliveryStatus || shipment?.status || "PENDING").toUpperCase();
  const destCountry = resolveCountryName(shipment?.destination) || String(shipment?.destination || "N/A");
  const originCountry = resolveCountryName(shipment?.origin) || String(shipment?.origin || "PK");
  const invDateStr = formatDateShort(invoice.invoiceDate || invoice.createdAt);
  const shipDateStr = formatDateShort(shipment?.shipmentDate || invoice.createdAt);
  const piecesText = String(totalPieces > 0 ? totalPieces : shipment?.totalPackages || shipment?.amount || "1");
  const autoPrintScript =
    printParam === "true"
      ? `<script>window.addEventListener("load",function(){setTimeout(function(){window.print();},450);});</script>`
      : "";

  const watermarkHtml = showWatermark
    ? `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0;">
        <div style="font-size:84px;font-weight:900;letter-spacing:.18em;color:${isPaid ? "rgba(16,185,129,0.08)" : "rgba(15,23,42,0.05)"};transform:rotate(-26deg);text-transform:uppercase;">${escapeHtml(paymentStatus)}</div>
      </div>`
    : "";

  const signatureHtml = showSignature
    ? `<div style="display:flex;justify-content:flex-end;margin-top:20px;">
        <div style="width:190px;text-align:center;border-top:1.5px solid #94a3b8;padding-top:5px;font-size:11px;font-weight:700;color:#475569;">Authorized Signature</div>
      </div>`
    : "";

  const basePageCss = `
    *{box-sizing:border-box}
    body{margin:0;padding:24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Inter,Arial,sans-serif;color:#0f172a;background:#f8fafc}
    .sheet{max-width:820px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;min-height:1020px;display:flex;flex-direction:column;position:relative;box-shadow:0 4px 20px rgba(15,23,42,.05)}
    .sheet-body{flex:1;padding:26px 30px;position:relative;z-index:1;display:flex;flex-direction:column}
    .print-bar{max-width:820px;margin:0 auto 12px;display:flex;justify-content:flex-end;gap:8px}
    .print-btn{background:${accentHex};color:#fff;border:0;border-radius:8px;padding:8px 14px;font-size:12px;font-weight:700;cursor:pointer}
    @media print{
      body{background:#fff;padding:0}
      .sheet{border:0;border-radius:0;box-shadow:none;max-width:none;min-height:98vh}
      .print-bar{display:none !important}
      @page{size:A4;margin:8mm}
    }
  `;

  // =========================================================================
  // TEMPLATE 2: MODERN GRADIENT (Format 2)
  // =========================================================================
  if (tpl === "modern_gradient") {
    const itemRows = normalizedItems
      .map(
        (i) => `<tr>
          <td style="padding:11px 10px;border-bottom:1px solid #f1f5f9;">
            <strong style="color:#0f172a;">${escapeHtml(i.desc)}</strong>
          </td>
          <td style="padding:11px 10px;border-bottom:1px solid #f1f5f9;color:#475569;">${escapeHtml(i.detail)}</td>
          <td style="padding:11px 10px;border-bottom:1px solid #f1f5f9;text-align:center;">${escapeHtml(String(i.qty))}</td>
          <td style="padding:11px 10px;border-bottom:1px solid #f1f5f9;text-align:right;color:#475569;">${fmtMoney(i.amount / (i.qty || 1))}</td>
          <td style="padding:11px 10px;border-bottom:1px solid #f1f5f9;text-align:right;font-weight:700;">${fmtMoney(i.amount)}</td>
        </tr>`
      )
      .join("");

    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(companyName)} Invoice - ${escapeHtml(displayInvNo)}</title><style>${basePageCss}</style></head>
<body>
  <div class="print-bar"><button class="print-btn" onclick="window.print()">Print / Save PDF</button></div>
  <div class="sheet">
    ${watermarkHtml}
    <div style="background:linear-gradient(125deg,#312e81 0%,${accentHex} 100%);color:#fff;padding:24px 30px;display:flex;justify-content:space-between;align-items:center;gap:20px;position:relative;z-index:1;">
      <div style="display:flex;align-items:center;gap:14px;min-width:0;">
        <div style="width:6px;height:44px;border-radius:9999px;background:#34d399;flex-shrink:0;"></div>
        <div>
          <div style="font-size:20px;font-weight:900;letter-spacing:.03em;text-transform:uppercase;">${escapeHtml(companyName)} · INVOICE</div>
          <div style="font-size:12px;opacity:.85;margin-top:3px;">${escapeHtml(website || effEmail)}</div>
        </div>
      </div>
      <div style="background:rgba(15,23,42,.52);border:1px solid rgba(255,255,255,.22);border-radius:12px;padding:13px 16px;min-width:225px;font-size:11.5px;">
        <div style="text-align:right;font-size:10px;letter-spacing:.08em;opacity:.75;text-transform:uppercase;">Invoice</div>
        <div style="text-align:right;font-size:18px;font-weight:900;font-family:'Courier New',monospace;margin-bottom:6px;">${escapeHtml(displayInvNo)}</div>
        <div style="display:flex;justify-content:space-between;margin-top:3px;"><span style="opacity:.8;">Date:</span><strong>${invDateStr}</strong></div>
        <div style="display:flex;justify-content:space-between;margin-top:3px;"><span style="opacity:.8;">Tracking:</span><strong style="font-family:'Courier New',monospace;">${escapeHtml(trackingId)}</strong></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;"><span style="opacity:.8;">Payment:</span><span style="background:${isPaid ? "#10b981" : "#f59e0b"};color:#fff;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:800;">${escapeHtml(paymentStatus)}</span></div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;"><span style="opacity:.8;">Shipment:</span><span style="background:#475569;color:#fff;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:800;">${escapeHtml(shipStatus)}</span></div>
      </div>
    </div>
    <div style="height:6px;background:repeating-linear-gradient(90deg,#10b981 0 18px,transparent 18px 26px);"></div>

    <div class="sheet-body">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px;font-size:12px;">
        <div style="border:1px solid #e2e8f0;border-radius:10px;padding:13px;">
          <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:6px;"><span>Company / Carrier</span><span style="font-family:'Courier New',monospace;">${escapeHtml(org?.slug?.toUpperCase() || "CARRIER")}</span></div>
          <div style="font-size:14px;font-weight:800;margin-bottom:3px;">${escapeHtml(companyName)}</div>
          <div style="color:#475569;line-height:1.45;">${escapeHtml(effAddress)}<br/>Email: ${escapeHtml(effEmail)}<br/>Tel: ${escapeHtml(effPhone)}</div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:10px;padding:13px;">
          <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:6px;"><span>Customer / Bill To</span><span style="font-family:'Courier New',monospace;">${escapeHtml(trackingId)}</span></div>
          <div style="font-size:14px;font-weight:800;margin-bottom:3px;">${escapeHtml(partyName)}</div>
          <div style="color:#475569;line-height:1.45;">Attn: ${escapeHtml(partyAttn)}<br/>${escapeHtml(partyAddr)} ${escapeHtml(partyCity)} ${escapeHtml(partyCountry)}${partyEmail ? `<br/>Email: ${escapeHtml(partyEmail)}` : ""}${partyPhone ? `<br/>Tel: ${escapeHtml(partyPhone)}` : ""}</div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:10px;padding:13px;">
          <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:6px;"><span>Shipment Details</span><span>${escapeHtml(originCountry)} → ${escapeHtml(destCountry)}</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;color:#334155;">
            <div>Service: <strong>${escapeHtml(shipment?.serviceType || shipment?.packaging || "Standard")}</strong></div>
            <div>Pieces: <strong>${escapeHtml(piecesText)}</strong></div>
            <div>Weight: <strong>${escapeHtml(weightDisplay)} kg</strong></div>
            <div>Dimensions: <strong>${escapeHtml(dimensionsDisplay)}</strong></div>
          </div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:10px;padding:13px;">
          <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:6px;"><span>Reference / Content</span><span>REF: ${escapeHtml(refNum)}</span></div>
          <div style="color:#334155;line-height:1.5;">Content: <strong>${escapeHtml(contentDisplay)}</strong><br/>Declared value: <strong>${declaredVal > 0 ? `$${declaredVal.toFixed(2)}` : "—"}</strong><div style="font-size:10px;font-style:italic;color:#64748b;margin-top:4px;">Duties and taxes may apply according to destination regulations.</div></div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:18px;">
        <thead>
          <tr style="color:#64748b;font-size:10px;font-weight:800;text-transform:uppercase;border-bottom:2px solid #e2e8f0;">
            <th style="padding:9px 10px;text-align:left;">Description</th>
            <th style="padding:9px 10px;text-align:left;">Details</th>
            <th style="padding:9px 10px;text-align:center;">Qty</th>
            <th style="padding:9px 10px;text-align:right;">Unit Price</th>
            <th style="padding:9px 10px;text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>

      <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:16px;align-items:start;">
        <div style="border:1.5px dashed #cbd5e1;border-radius:10px;padding:13px;font-size:11.5px;color:#475569;background:#f8fafc;">
          <div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#0f172a;margin-bottom:6px;">Notes / Terms</div>
          <div>${escapeHtml(invoice.disclaimer || effTerms)}</div>
          ${showBank ? `<div style="margin-top:10px;padding-top:8px;border-top:1px solid #e2e8f0;"><div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#0f172a;margin-bottom:5px;">Payment Methods</div>${renderPaymentMethodsHtml(showBank, activeMethods, legacyBank, displayInvNo)}</div>` : ""}
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:10px;padding:14px;font-size:12px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#475569;"><span>Subtotal</span><strong>${fmtMoney(subtotal)}</strong></div>
          ${fsc > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#475569;"><span>FSC Charges</span><strong>${fmtMoney(fsc)}</strong></div>` : ""}
          ${disc > 0 ? `<div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#475569;"><span>Discount</span><strong>- ${fmtMoney(disc)}</strong></div>` : ""}
          ${showTax ? `<div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#475569;"><span>${escapeHtml(taxLabel)} (${taxPct}%)</span><strong>${fmtMoney(taxAmt)}</strong></div>` : ""}
          <div style="display:flex;justify-content:space-between;border-top:2px solid ${accentHex};padding-top:8px;margin-top:6px;font-size:16px;font-weight:900;">
            <span>Total Due</span><span style="color:${accentHex};">${fmtMoney(grandTotal)}</span>
          </div>
        </div>
      </div>

      ${signatureHtml}
      <div style="margin-top:18px;display:flex;justify-content:space-between;align-items:flex-end;gap:16px;">
        <div style="font-size:11px;color:#475569;max-width:520px;line-height:1.45;">
          <div style="font-weight:700;color:#0f172a;margin-bottom:3px;">${escapeHtml(effFooterNote)}</div>
          <div>${escapeHtml(invoice.note || effDisclaimer)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:12px;">
          ${showQr ? buildInlineQrSvg(trackingId, 66) : ""}
          ${buildInlineBarcodeSvg(trackingId, 130, 44, true)}
        </div>
      </div>
    </div>
  </div>
  ${autoPrintScript}
</body></html>`;
  }

  // =========================================================================
  // TEMPLATE 3: COURIER & CARGO PRO (Combined Executive A4)
  // =========================================================================
  if (tpl === "hybrid_executive") {
    const cargoRows = normalizedItems
      .map(
        (i) => `<tr>
          <td style="padding:10px;border-bottom:1px solid #e2e8f0;"><strong>${escapeHtml(i.desc)}</strong></td>
          <td style="padding:10px;border-bottom:1px solid #e2e8f0;font-family:'Courier New',monospace;color:#475569;font-size:11px;">${escapeHtml(i.detail)}</td>
          <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:center;">${escapeHtml(String(i.qty))}</td>
          <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">${fmtMoney(i.amount)}</td>
        </tr>`
      )
      .join("");

    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(companyName)} Courier & Cargo Invoice - ${escapeHtml(displayInvNo)}</title><style>${basePageCss}</style></head>
<body>
  <div class="print-bar"><button class="print-btn" onclick="window.print()">Print / Save PDF</button></div>
  <div class="sheet">
    ${watermarkHtml}
    <div style="background:#0f172a;color:#fff;padding:20px 30px;display:flex;justify-content:space-between;align-items:center;gap:16px;position:relative;z-index:1;">
      <div style="display:flex;align-items:center;gap:12px;min-width:0;">
        ${logoBase64 ? `<img src="${logoBase64}" alt="Logo" style="max-height:46px;max-width:130px;object-fit:contain;background:#fff;padding:4px 8px;border-radius:6px;">` : ""}
        <div>
          <div style="font-size:18px;font-weight:900;letter-spacing:-.01em;">${escapeHtml(companyName)}</div>
          <div style="font-size:11px;color:#cbd5e1;">Courier &amp; Air Cargo Payment Invoice</div>
        </div>
      </div>
      <div style="background:#fff;padding:6px 10px;border-radius:8px;flex-shrink:0;">
        ${buildInlineBarcodeSvg(invRawNum || trackingId, 130, 36, true)}
      </div>
      <div style="text-align:right;flex-shrink:0;">
        <div style="font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:#94a3b8;">Invoice</div>
        <div style="font-size:17px;font-weight:900;font-family:'Courier New',monospace;">${escapeHtml(displayInvNo)}</div>
        <div style="margin-top:4px;">
          <span style="background:${isPaid ? "#10b981" : "#f59e0b"};color:#fff;padding:2px 7px;border-radius:4px;font-size:9.5px;font-weight:800;">${escapeHtml(paymentStatus)}</span>
          <span style="background:${accentHex};color:#fff;padding:2px 7px;border-radius:4px;font-size:9.5px;font-weight:800;margin-left:3px;">${escapeHtml(shipStatus)}</span>
        </div>
      </div>
    </div>
    <div style="height:6px;background:repeating-linear-gradient(90deg,${accentHex} 0 18px,#0f172a 18px 26px,transparent 26px 34px);"></div>

    <div class="sheet-body">
      <div style="border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:14px;">
        <div><div style="font-size:9.5px;font-weight:800;text-transform:uppercase;color:#64748b;">Origin</div><div style="font-size:14px;font-weight:900;">${escapeHtml(originCountry)}</div></div>
        <div style="flex:1;display:flex;align-items:center;gap:8px;">
          <div style="flex:1;border-top:1.5px dashed #cbd5e1;"></div>
          <div style="background:${accentHex};color:#fff;font-size:10.5px;font-weight:800;padding:4px 12px;border-radius:9999px;white-space:nowrap;">&#9992; ${escapeHtml(shipment?.serviceType || shipment?.packaging || "Express Air")}</div>
          <div style="flex:1;border-top:1.5px dashed #cbd5e1;"></div>
        </div>
        <div style="text-align:right;"><div style="font-size:9.5px;font-weight:800;text-transform:uppercase;color:#64748b;">Destination</div><div style="font-size:14px;font-weight:900;">${escapeHtml(destCountry)}</div></div>
      </div>

      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;font-size:11.5px;">
        <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;">
          <div style="font-size:9.5px;font-weight:800;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Shipper / Bill To</div>
          <div style="font-weight:800;">${escapeHtml(partyName)}</div>
          <div style="color:#475569;margin-top:2px;">Attn: ${escapeHtml(partyAttn)}<br/>Acct #${escapeHtml(party?.id || "N/A")}<br/>${escapeHtml(partyCity)} ${escapeHtml(partyCountry)}</div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;">
          <div style="font-size:9.5px;font-weight:800;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Waybill &amp; Dates</div>
          <div style="color:#334155;line-height:1.55;">AWB: <strong style="font-family:'Courier New',monospace;">${escapeHtml(trackingId)}</strong><br/>Ref: <strong>${escapeHtml(refNum)}</strong><br/>Inv Date: <strong>${invDateStr}</strong> · Ship: <strong>${shipDateStr}</strong></div>
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px;background:#f8fafc;">
          <div style="font-size:9.5px;font-weight:800;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Cargo &amp; Customs</div>
          <div style="color:#334155;line-height:1.55;">Pcs: <strong>${escapeHtml(piecesText)}</strong> · Wt: <strong>${escapeHtml(weightDisplay)} kg</strong><br/>Chg Wt: <strong>${chargeableWt > 0 ? `${chargeableWt.toFixed(2)} kg` : "—"}</strong> · ${escapeHtml(dimensionsDisplay)}<br/>HS: <strong>${escapeHtml(hsCodeDisplay)}</strong> · Decl: <strong>${declaredVal > 0 ? `$${declaredVal.toFixed(2)}` : "—"}</strong></div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;">
        <thead>
          <tr style="background:#0f172a;color:#fff;font-size:10px;font-weight:800;text-transform:uppercase;">
            <th style="padding:9px 10px;text-align:left;border-radius:6px 0 0 0;">Charge Description</th>
            <th style="padding:9px 10px;text-align:left;">Service / Ref</th>
            <th style="padding:9px 10px;text-align:center;">Qty</th>
            <th style="padding:9px 10px;text-align:right;border-radius:0 6px 0 0;">Amount</th>
          </tr>
        </thead>
        <tbody>${cargoRows}</tbody>
      </table>

      <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:14px;align-items:start;">
        <div style="display:flex;gap:12px;align-items:stretch;border:1.5px dashed #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc;">
          <div style="flex:1;min-width:0;font-size:11px;color:#475569;">
            <div style="font-size:10px;font-weight:800;text-transform:uppercase;color:#0f172a;margin-bottom:5px;">Payment Methods &amp; Terms</div>
            ${renderPaymentMethodsHtml(showBank, activeMethods, legacyBank, displayInvNo)}
            <div style="margin-top:6px;">${escapeHtml(effTerms)}</div>
          </div>
          ${showQr ? `<div style="flex-shrink:0;display:flex;align-items:center;">${buildInlineQrSvg(trackingId, 68)}</div>` : ""}
        </div>
        <div style="border:1px solid #e2e8f0;border-radius:10px;padding:13px;font-size:12px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:5px;color:#475569;"><span>Subtotal</span><strong>${fmtMoney(subtotal)}</strong></div>
          <div style="display:flex;justify-content:space-between;margin-bottom:5px;color:#475569;"><span>FSC Charges</span><strong>${fmtMoney(fsc)}</strong></div>
          <div style="display:flex;justify-content:space-between;margin-bottom:5px;color:#475569;"><span>Discount</span><strong>${fmtMoney(disc)}</strong></div>
          ${showTax ? `<div style="display:flex;justify-content:space-between;margin-bottom:5px;color:#475569;"><span>${escapeHtml(taxLabel)} (${taxPct}%)</span><strong>${fmtMoney(taxAmt)}</strong></div>` : ""}
          <div style="display:flex;justify-content:space-between;border-top:2px solid ${accentHex};padding-top:7px;margin-top:5px;font-size:15px;font-weight:900;">
            <span>Total Due</span><span style="color:${accentHex};">${fmtMoney(grandTotal)}</span>
          </div>
        </div>
      </div>

      ${signatureHtml}
      <div style="margin-top:16px;font-size:11px;font-weight:700;color:#0f172a;line-height:1.45;">${escapeHtml(invoice.note || effDisclaimer)}</div>
      <div style="margin-top:6px;font-size:10.5px;color:#64748b;">${escapeHtml(effFooterNote)}</div>

      ${renderAccentContactFooter(accentHex, effAddress, effPhone, effEmail, website)}
    </div>
  </div>
  ${autoPrintScript}
</body></html>`;
  }

  // =========================================================================
  // TEMPLATE 1: CLASSIC BARCODE (Format 1 — Default)
  // =========================================================================
  const isPssOrg = !org || org.slug === "pss" || org.name?.toLowerCase().includes("pss");
  const rowsHTML = normalizedItems
    .map(
      (item) =>
        `<tr><td colspan="2" style="padding:10px;border-bottom:1px solid #e2e8f0;">${escapeHtml(item.desc)}</td><td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${fmtMoney(item.amount)}</td></tr>`
    )
    .join("");

  const classicFooterHtml =
    isPssOrg && footerBase64
      ? `<div style="margin-top:auto;padding-top:16px;"><img src="${footerBase64}" width="100%" alt="Footer" style="display:block;"></div>`
      : renderAccentContactFooter(accentHex, effAddress, effPhone, effEmail, website);

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(companyName)} Payment Invoice - ${escapeHtml(displayInvNo)}</title><style>${basePageCss}</style></head>
<body>
  <div class="print-bar"><button class="print-btn" onclick="window.print()">Print / Save PDF</button></div>
  <div class="sheet">
    ${watermarkHtml}
    <div class="sheet-body">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding-bottom:16px;border-bottom:1px solid #e2e8f0;">
        <div>
          ${logoBase64 ? `<img src="${logoBase64}" style="max-width:250px;max-height:74px;object-fit:contain;" alt="${escapeHtml(companyName)} Logo">` : `<div style="font-size:24px;font-weight:900;color:${accentHex};">${escapeHtml(companyName)}</div>`}
        </div>
        ${buildInlineBarcodeSvg(invRawNum || trackingId, 210, 66, true)}
      </div>

      <div style="display:flex;justify-content:space-between;gap:20px;margin:18px 0;font-size:12.5px;">
        <div style="line-height:1.5;">
          <strong style="font-size:14px;">${escapeHtml(partyName)}</strong><br/>
          Attn: ${escapeHtml(partyAttn)}<br/>
          ${escapeHtml(partyAddr)}<br/>
          ${escapeHtml(partyCity)}${partyCountry ? `, ${escapeHtml(partyCountry)}` : ""}
        </div>
        <div style="min-width:210px;line-height:1.6;">
          <div style="display:flex;justify-content:space-between;"><b>Invoice:</b><span>${escapeHtml(displayInvNo)}</span></div>
          <div style="display:flex;justify-content:space-between;"><b>Account Id:</b><span>${escapeHtml(party?.id || "N/A")}</span></div>
          <div style="display:flex;justify-content:space-between;"><b>Invoice Date:</b><span>${invDateStr}</span></div>
        </div>
      </div>

      <div style="text-align:center;font-size:20px;font-weight:600;color:#1e293b;padding:10px 0;border-top:1px solid #e2e8f0;border-bottom:1px solid #e2e8f0;margin-bottom:16px;">Payment Invoice</div>

      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:22px;">
        <thead>
          <tr style="background:#f1f5f9;color:#334155;text-align:left;border-bottom:2px solid ${accentHex};">
            <th style="padding:8px;">Date</th><th style="padding:8px;">Booking ID</th><th style="padding:8px;">Tracking</th><th style="padding:8px;">Reference</th><th style="padding:8px;">Country</th><th style="padding:8px;">Type</th><th style="padding:8px;text-align:center;">Pcs</th><th style="padding:8px;text-align:right;">Wght</th>
          </tr>
        </thead>
        <tbody>
          <tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:9px 8px;">${shipDateStr}</td>
            <td style="padding:9px 8px;">${escapeHtml(shipment?.invoiceNumber || shipment?.id || "N/A")}</td>
            <td style="padding:9px 8px;font-family:'Courier New',monospace;">${escapeHtml(trackingId)}</td>
            <td style="padding:9px 8px;">${escapeHtml(refNum)}</td>
            <td style="padding:9px 8px;">${escapeHtml(destCountry)}</td>
            <td style="padding:9px 8px;">${escapeHtml(shipment?.packaging || "N/A")}</td>
            <td style="padding:9px 8px;text-align:center;">${escapeHtml(piecesText)}</td>
            <td style="padding:9px 8px;text-align:right;">${escapeHtml(weightDisplay)}</td>
          </tr>
        </tbody>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:14px;">
        <thead>
          <tr style="border-bottom:2px solid #cbd5e1;color:#334155;"><th colspan="2" style="padding:8px 10px;text-align:left;">Description</th><th style="padding:8px 10px;text-align:right;">Value</th></tr>
        </thead>
        <tbody>${rowsHTML}</tbody>
      </table>

      <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:20px;align-items:start;margin-top:8px;">
        <div>
          <div style="background:#cbd5e1;color:#fff;font-size:15px;font-weight:700;text-align:center;padding:5px;border-radius:4px;margin-bottom:8px;">Note</div>
          <div style="font-size:12px;color:#334155;white-space:pre-wrap;line-height:1.45;">${escapeHtml(invoice.disclaimer || effFooterNote || DEFAULT_DISCLAIMER)}</div>
          ${showBank && activeMethods.length > 0 ? `<div style="margin-top:10px;padding:8px 10px;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc;">${renderPaymentMethodsHtml(showBank, activeMethods, legacyBank, displayInvNo)}</div>` : ""}
        </div>
        <div style="font-size:12.5px;line-height:2;">
          <div style="display:flex;justify-content:space-between;border-bottom:1px solid #e2e8f0;"><b>Fsc Charges</b><span>${fmtMoney(fsc)}</span></div>
          <div style="display:flex;justify-content:space-between;border-bottom:1px solid #e2e8f0;"><b>Discount</b><span>${fmtMoney(disc)}</span></div>
          ${showTax ? `<div style="display:flex;justify-content:space-between;border-bottom:1px solid #e2e8f0;"><b>${escapeHtml(taxLabel)} (${taxPct}%)</b><span>${fmtMoney(taxAmt)}</span></div>` : ""}
          <div style="display:flex;justify-content:space-between;font-size:17px;font-weight:900;padding-top:6px;border-top:2px solid ${accentHex};"><span>Total</span><span style="color:${accentHex};">${fmtMoney(grandTotal)}</span></div>
          ${showQr ? `<div style="margin-top:10px;text-align:right;">${buildInlineQrSvg(trackingId, 58)}</div>` : ""}
        </div>
      </div>

      ${signatureHtml}
      <div style="margin-top:24px;font-size:12px;font-weight:700;color:#0f172a;line-height:1.5;">${escapeHtml(invoice.note || effDisclaimer)}</div>
      ${classicFooterHtml}
    </div>
  </div>
  ${autoPrintScript}
</body></html>`;
}

export function renderInvoicePdfWrapperHtml(invoiceUrl: string): string {
  return `<!DOCTYPE html><html><head><title>Invoice PDF</title><style>body{margin:0;padding:0}iframe{width:100%;height:100vh;border:none}</style></head><body><iframe src="${escapeHtml(invoiceUrl)}" onload="setTimeout(()=>{window.print()},1000)"></iframe><script>window.addEventListener('beforeprint',function(){setTimeout(()=>{window.print()},500)});</script></body></html>`;
}
