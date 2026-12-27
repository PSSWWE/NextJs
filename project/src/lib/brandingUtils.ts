export type InvoiceTemplateId =
  | "classic_barcode"
  | "modern_gradient"
  | "hybrid_executive";

export interface PaymentMethodConfig {
  id: string;
  provider: string;
  label: string;
  accountTitle: string;
  accountNumber: string;
  instructions?: string;
  enabled: boolean;
}

export interface InvoiceTemplateMeta {
  id: InvoiceTemplateId;
  name: string;
  tagline: string;
  layoutBadge: string;
  primaryHex: string;
  headerBg: string;
  surfaceTint: string;
}

export const INVOICE_TEMPLATES: InvoiceTemplateMeta[] = [
  {
    id: "classic_barcode",
    name: "Classic Barcode",
    tagline:
      "Original Format 1: logo & barcode header, 8-column shipment strip, FSC/Discount/Total, disclaimer & 3-column contact bar.",
    layoutBadge: "Format 1",
    primaryHex: "#0EA5E9",
    headerBg: "#FFFFFF",
    surfaceTint: "#F0F9FF",
  },
  {
    id: "modern_gradient",
    name: "Modern Gradient",
    tagline:
      "Original Format 2: indigo gradient banner, frosted status card, green dashed bar, 2×2 info cards, itemized table, QR & Payment Methods.",
    layoutBadge: "Format 2",
    primaryHex: "#4F46E5",
    headerBg: "#312E81",
    surfaceTint: "#EEF2FF",
  },
  {
    id: "hybrid_executive",
    name: "Courier & Cargo Pro",
    tagline:
      "Combined executive A4 invoice: navy banner + barcode + status card, air corridor strip, Shipper/Consignee/Customs cards, freight breakdown, QR & footer.",
    layoutBadge: "Combined Pro",
    primaryHex: "#0F172A",
    headerBg: "#0F172A",
    surfaceTint: "#F8FAFC",
  },
];

export interface AccentPreset {
  name: string;
  value: string;
  hex: string;
  bgCls: string;
  softCls: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { name: "Ocean Blue", value: "blue", hex: "#0057FF", bgCls: "bg-[#0057FF]", softCls: "bg-blue-50 text-blue-700 border-blue-200" },
  { name: "Indigo", value: "indigo", hex: "#4F46E5", bgCls: "bg-indigo-600", softCls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { name: "Cyan Sky", value: "cyan", hex: "#0EA5E9", bgCls: "bg-sky-500", softCls: "bg-sky-50 text-sky-700 border-sky-200" },
  { name: "Emerald", value: "emerald", hex: "#059669", bgCls: "bg-emerald-600", softCls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { name: "Rose", value: "rose", hex: "#E11D48", bgCls: "bg-rose-600", softCls: "bg-rose-50 text-rose-700 border-rose-200" },
  { name: "Amber", value: "amber", hex: "#D97706", bgCls: "bg-amber-500", softCls: "bg-amber-50 text-amber-800 border-amber-200" },
  { name: "Violet", value: "violet", hex: "#7C3AED", bgCls: "bg-violet-600", softCls: "bg-violet-50 text-violet-700 border-violet-200" },
  { name: "Slate", value: "zinc", hex: "#334155", bgCls: "bg-slate-700", softCls: "bg-slate-100 text-slate-700 border-slate-300" },
];

export const PAYMENT_PROVIDER_PRESETS = [
  "Bank Transfer",
  "JazzCash",
  "EasyPaisa",
  "SadaPay",
  "Card / Online Link",
  "Cash on Pickup",
];

export const DEFAULT_PAYMENT_METHODS: PaymentMethodConfig[] = [
  {
    id: "pm-bank",
    provider: "Bank Transfer",
    label: "Bank Wire / IBAN",
    accountTitle: "Proxima Smart Solutions",
    accountNumber: "PK00 XXXX 0000 0000 0000 0000",
    instructions: "Use invoice number as payment reference.",
    enabled: true,
  },
  {
    id: "pm-cash",
    provider: "Cash on Pickup",
    label: "Cash / Counter Payment",
    accountTitle: "PSS Accounts Desk",
    accountNumber: "Pay at nearest branch office",
    instructions: "Request stamped payment receipt.",
    enabled: false,
  },
];

export function getInvoiceTemplateMeta(id?: string): InvoiceTemplateMeta {
  return INVOICE_TEMPLATES.find((t) => t.id === id) ?? INVOICE_TEMPLATES[0];
}

export function getAccentPreset(value?: string): AccentPreset {
  return ACCENT_PRESETS.find((a) => a.value === value) ?? ACCENT_PRESETS[0];
}

export function parseTaxRatePct(raw?: string): number {
  const num = parseFloat(String(raw ?? "").replace(/%/g, "").trim());
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.min(100, num);
}

export function computeSampleInvoiceTotals(subtotal: number, taxRateRaw?: string) {
  const safeSub = Number.isFinite(subtotal) && subtotal > 0 ? subtotal : 0;
  const pct = parseTaxRatePct(taxRateRaw);
  const tax = Math.round(safeSub * (pct / 100) * 100) / 100;
  const total = Math.round((safeSub + tax) * 100) / 100;
  return { subtotal: safeSub, taxPct: pct, tax, total };
}

export interface BarcodeBar {
  x: number;
  width: number;
}

/** Deterministic SVG barcode bar pattern for visual invoice previews and print HTML. */
export function generateBarcodeBars(rawCode: string): { bars: BarcodeBar[]; width: number } {
  const code = (rawCode || "619210").trim();
  const bars: BarcodeBar[] = [];
  let x = 0;

  const pushPattern = (widths: number[]) => {
    for (let i = 0; i < widths.length; i++) {
      const w = widths[i];
      if (i % 2 === 0) bars.push({ x, width: w });
      x += w;
    }
  };

  // Start guard
  pushPattern([2, 1, 1, 2, 1, 1]);
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    const w1 = (c % 3) + 1;
    const g1 = ((c >> 2) % 2) + 1;
    const w2 = ((c >> 3) % 3) + 1;
    const g2 = ((c >> 4) % 2) + 1;
    const w3 = ((c + i) % 2) + 1;
    const g3 = 1;
    pushPattern([w1, g1, w2, g2, w3, g3]);
  }
  // End guard
  pushPattern([2, 1, 1, 1, 2, 2]);
  return { bars, width: x };
}

export function validatePaymentMethod(raw: Partial<PaymentMethodConfig>):
  | { ok: true; data: PaymentMethodConfig }
  | { ok: false; error: string } {
  const provider = String(raw.provider ?? "").trim();
  const label = String(raw.label ?? provider).trim();
  const accountTitle = String(raw.accountTitle ?? "").trim();
  const accountNumber = String(raw.accountNumber ?? "").trim();
  const instructions = String(raw.instructions ?? "").trim();

  if (!provider) return { ok: false, error: "Payment provider is required." };
  if (!label) return { ok: false, error: "Display label is required." };
  if (!accountTitle) return { ok: false, error: "Account title is required." };
  if (!accountNumber) return { ok: false, error: "Account number / IBAN / handle is required." };

  return {
    ok: true,
    data: {
      id: raw.id && String(raw.id).trim() ? String(raw.id).trim() : `pm-${Date.now()}`,
      provider: provider.slice(0, 60),
      label: label.slice(0, 80),
      accountTitle: accountTitle.slice(0, 120),
      accountNumber: accountNumber.slice(0, 120),
      instructions: instructions.slice(0, 240),
      enabled: Boolean(raw.enabled),
    },
  };
}

export function escapeHtml(str: string): string {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
