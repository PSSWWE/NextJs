"use client";

import { Building2, Mail, MapPin, Phone, Printer, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  computeSampleInvoiceTotals,
  escapeHtml,
  generateBarcodeBars,
  getAccentPreset,
  type InvoiceTemplateId,
  type PaymentMethodConfig,
} from "@/lib/brandingUtils";

export interface PaymentInvoicePreviewProps {
  orgName: string;
  currency: string;
  logoUrl: string;
  website: string;
  accentColor: string;
  supportEmail: string;
  supportPhone: string;
  supportAddress: string;
  invoiceTemplate: InvoiceTemplateId;
  invoicePrefix: string;
  invoiceTaxLabel: string;
  invoiceTaxRate: string;
  invoicePaymentTerms: string;
  invoiceDisclaimer: string;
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

const SAMPLE_SHIPMENT = {
  date: "27/12/26",
  bookingId: "619210",
  accountId: "2530",
  tracking: "2869585994",
  reference: "N/A",
  country: "United States",
  originCode: "PK",
  destCode: "US",
  service: "Wpx Express",
  type: "Wpx",
  pcs: 1,
  weight: "6.00 kg",
  dimensions: "30×25×20 cm",
  content: "Printed Material",
  declaredValue: "$45.00",
};

const SAMPLE_ITEMS = [
  { desc: "Printed Material", detail: "Wpx Express — 5 to 7 business days", qty: 1, rate: 42184 },
];

const SAMPLE_FSC = 0;
const SAMPLE_DISCOUNT = 0;

function BarcodeSvg({ code, height = 34 }: { code: string; height?: number }) {
  const { bars, width } = generateBarcodeBars(code);
  return (
    <div className="inline-flex flex-col items-center">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-28 h-8"
        preserveAspectRatio="none"
        aria-label={`Barcode ${code}`}
      >
        {bars.map((b, i) => (
          <rect key={i} x={b.x} y={0} width={b.width} height={height} fill="#0F172A" />
        ))}
      </svg>
      <span className="text-[7px] font-mono tracking-wider text-slate-700 leading-none mt-0.5">
        {code}
      </span>
    </div>
  );
}

function buildBarcodeSvgString(code: string, height = 44): string {
  const { bars, width } = generateBarcodeBars(code);
  const rects = bars
    .map((b) => `<rect x="${b.x}" y="0" width="${b.width}" height="${height}" fill="#0f172a"/>`)
    .join("");
  return `<div style="text-align:center;display:inline-block"><svg viewBox="0 0 ${width} ${height}" width="150" height="${height}" preserveAspectRatio="none">${rects}</svg><div style="font-family:monospace;font-size:10px;color:#334155;margin-top:2px">${escapeHtml(code)}</div></div>`;
}

export function PaymentInvoicePreview(props: PaymentInvoicePreviewProps) {
  const accent = getAccentPreset(props.accentColor);
  const template: InvoiceTemplateId =
    props.invoiceTemplate === "modern_gradient" || props.invoiceTemplate === "hybrid_executive"
      ? props.invoiceTemplate
      : "classic_barcode";

  const subtotal = SAMPLE_ITEMS.reduce((sum, i) => sum + i.qty * i.rate, 0);
  const taxableBase = Math.max(0, subtotal + SAMPLE_FSC - SAMPLE_DISCOUNT);
  const totals = computeSampleInvoiceTotals(
    taxableBase,
    props.invoiceShowTax ? props.invoiceTaxRate : "0"
  );
  const activeMethods = props.invoicePaymentMethods.filter((m) => m.enabled);
  const invoiceNo = `${props.invoicePrefix || "INV-"}${SAMPLE_SHIPMENT.bookingId}`;

  const fmtMoney = (n: number) =>
    `${props.currency || "PKR"} ${n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handlePrintSample = () => {
    const win = window.open("", "_blank", "width=880,height=960");
    if (!win) return;

    const barcodeHtml = buildBarcodeSvgString(SAMPLE_SHIPMENT.bookingId, 46);
    const pmHtml =
      props.invoiceShowBankDetails && activeMethods.length > 0
        ? activeMethods
            .map(
              (m) =>
                `<div style="margin-bottom:5px;font-size:11px"><strong>${escapeHtml(m.label)}</strong> · ${escapeHtml(m.accountTitle)} — <span style="font-family:monospace">${escapeHtml(m.accountNumber)}</span></div>`
            )
            .join("")
        : escapeHtml(props.invoiceBankDetails || "Bank Transfer / Cash");

    const rowsHtml = SAMPLE_ITEMS.map(
      (i) =>
        `<tr><td style="padding:10px;border-bottom:1px solid #e2e8f0"><strong>${escapeHtml(i.desc)}</strong><div style="font-size:11px;color:#64748b">${escapeHtml(i.detail)}</div></td><td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:center">${i.qty}</td><td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700">${escapeHtml(fmtMoney(i.rate))}</td></tr>`
    ).join("");

    const contactFooter = `<div style="margin-top:26px;border-top:5px solid ${accent.hex};padding-top:12px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;font-size:11px;color:#475569;text-align:center">
      <div><strong>Address</strong><br/>${escapeHtml(props.supportAddress)}</div>
      <div><strong>Phone</strong><br/>${escapeHtml(props.supportPhone)}</div>
      <div><strong>Email / Web</strong><br/>${escapeHtml(props.supportEmail)}<br/>${escapeHtml(props.website || "www.example.com")}</div>
    </div>`;

    const isGradient = template === "modern_gradient";
    const isHybrid = template === "hybrid_executive";

    const headerHtml = isGradient
      ? `<div style="background:linear-gradient(120deg,#312e81 0%,${accent.hex} 100%);color:#fff;padding:24px;border-radius:10px 10px 0 0;display:flex;justify-content:space-between;align-items:center">
          <div><div style="font-size:18px;font-weight:800;letter-spacing:.03em">▮ ${escapeHtml((props.orgName || "YOUR COMPANY").toUpperCase())} · INVOICE</div><div style="font-size:12px;opacity:.85;margin-top:4px">${escapeHtml(props.orgName || "Your Company")}</div></div>
          <div style="background:rgba(15,23,42,.55);border:1px solid rgba(255,255,255,.22);padding:12px 16px;border-radius:10px;min-width:210px;font-size:11px">
            <div style="text-align:right;font-weight:800;font-size:15px">${escapeHtml(invoiceNo)}</div>
            <div style="display:flex;justify-content:space-between;margin-top:6px"><span style="opacity:.8">Date:</span><strong>${SAMPLE_SHIPMENT.date}</strong></div>
            <div style="display:flex;justify-content:space-between;margin-top:3px"><span style="opacity:.8">Tracking:</span><strong>${SAMPLE_SHIPMENT.tracking}</strong></div>
            <div style="display:flex;justify-content:space-between;margin-top:6px"><span style="opacity:.8">Payment:</span><span style="background:#f59e0b;color:#fff;padding:1px 7px;border-radius:4px;font-weight:700">UNPAID</span></div>
          </div>
        </div>
        <div style="height:6px;background:repeating-linear-gradient(90deg,#10b981 0 18px,transparent 18px 26px);margin-bottom:18px"></div>`
      : isHybrid
        ? `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:14px">
            <div style="display:flex;align-items:center;gap:14px"><div><div style="font-size:20px;font-weight:900;color:#0f172a">${escapeHtml(props.orgName || "Company Name")}</div><div style="font-size:11px;color:#64748b">${escapeHtml(props.website || "www.example.com")}</div></div>${barcodeHtml}</div>
            <div style="background:#0f172a;color:#fff;padding:10px 16px;border-radius:10px;font-size:11px;min-width:190px">
              <div style="font-weight:800;font-size:14px;text-align:right">${escapeHtml(invoiceNo)}</div>
              <div style="display:flex;justify-content:space-between;margin-top:4px"><span style="opacity:.75">Status:</span><span style="background:#f59e0b;padding:1px 6px;border-radius:4px;font-weight:700">UNPAID</span></div>
            </div>
          </div>
          <div style="height:5px;background:repeating-linear-gradient(90deg,${accent.hex} 0 16px,transparent 16px 24px);margin:10px 0 18px"></div>`
        : `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:14px;margin-bottom:16px">
            <div><div style="font-size:24px;font-weight:900;color:${accent.hex}">${escapeHtml(props.orgName || "Company Name")}</div><div style="font-size:11px;color:#64748b">${escapeHtml(props.supportAddress)}</div></div>
            ${barcodeHtml}
          </div>`;

    win.document.write(`<!doctype html><html><head><title>Payment Invoice - ${escapeHtml(invoiceNo)}</title></head>
      <body style="font-family:Inter,Arial,sans-serif;color:#0f172a;padding:28px;max-width:780px;margin:0 auto">
        ${headerHtml}
        <h2 style="text-align:center;font-weight:600;color:#334155;margin:10px 0 16px;border-bottom:1px solid #e2e8f0;padding-bottom:8px">Payment Invoice</h2>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:18px;font-size:12px">
          <div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px">
            <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:4px">Customer / Bill To</div>
            <strong>We Custom Boxes</strong><br/>Attn: Muhammad Omer Naeem<br/>Azeem Mansion, 5 Royal Park, Lahore, PK
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px">
            <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:4px">Invoice &amp; Shipment</div>
            <div>Invoice: <strong>${escapeHtml(invoiceNo)}</strong> · Account: <strong>${SAMPLE_SHIPMENT.accountId}</strong></div>
            <div>Date: <strong>${SAMPLE_SHIPMENT.date}</strong> · Tracking: <strong>${SAMPLE_SHIPMENT.tracking}</strong></div>
            <div>${SAMPLE_SHIPMENT.service} · ${SAMPLE_SHIPMENT.country} · ${SAMPLE_SHIPMENT.pcs} pc · ${SAMPLE_SHIPMENT.weight}</div>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px">
          <thead><tr style="background:#f8fafc;color:#475569;text-align:left"><th style="padding:9px 10px;border-bottom:2px solid ${accent.hex}">Description</th><th style="padding:9px 10px;border-bottom:2px solid ${accent.hex};text-align:center">Qty</th><th style="padding:9px 10px;border-bottom:2px solid ${accent.hex};text-align:right">Value</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:18px;align-items:start">
          <div style="border:1px dashed #cbd5e1;border-radius:8px;padding:12px;font-size:11px;color:#475569">
            <div style="font-weight:700;color:#0f172a;margin-bottom:5px">Payment Methods &amp; Note</div>
            ${pmHtml}
            <div style="margin-top:8px">${escapeHtml(props.invoiceFooterNote)}</div>
          </div>
          <div style="border:1px solid #e2e8f0;border-radius:8px;padding:12px;font-size:12px">
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>Subtotal</span><span>${escapeHtml(fmtMoney(subtotal))}</span></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>FSC Charges</span><span>${escapeHtml(fmtMoney(SAMPLE_FSC))}</span></div>
            <div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>Discount</span><span>${escapeHtml(fmtMoney(SAMPLE_DISCOUNT))}</span></div>
            ${props.invoiceShowTax ? `<div style="display:flex;justify-content:space-between;margin-bottom:5px"><span>${escapeHtml(props.invoiceTaxLabel)} (${totals.taxPct}%)</span><span>${escapeHtml(fmtMoney(totals.tax))}</span></div>` : ""}
            <div style="display:flex;justify-content:space-between;border-top:2px solid ${accent.hex};padding-top:7px;font-weight:800;font-size:14px"><span>Total Due</span><span style="color:${accent.hex}">${escapeHtml(fmtMoney(totals.total))}</span></div>
          </div>
        </div>
        ${props.invoiceDisclaimer ? `<p style="margin-top:18px;font-size:11px;font-weight:700;color:#0f172a">${escapeHtml(props.invoiceDisclaimer)}</p>` : ""}
        ${contactFooter}
        <script>setTimeout(()=>window.print(),250);</script>
      </body></html>`);
    win.document.close();
  };

  const renderBrandLogo = (darkBg = false) => {
    if (!props.invoiceShowLogo) return null;
    if (props.logoUrl) {
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={props.logoUrl}
          alt="Brand logo"
          className={`h-8 max-w-[100px] object-contain ${darkBg ? "brightness-0 invert" : ""}`}
        />
      );
    }
    return (
      <div
        className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
          darkBg ? "bg-white/15 text-white" : "bg-slate-100 text-slate-600"
        }`}
      >
        <Building2 className="w-4 h-4" />
      </div>
    );
  };

  const renderPaymentAndQr = (dashedNote = false) => (
    <div className="grid grid-cols-12 gap-2 items-stretch">
      <div
        className={`${props.invoiceShowQr ? "col-span-9" : "col-span-12"} rounded-lg p-2 text-[8.5px] ${
          dashedNote
            ? "border border-dashed border-slate-300 bg-slate-50/50"
            : "border border-slate-200 bg-slate-50/70"
        }`}
      >
        <p className="font-bold uppercase tracking-wider text-slate-500 mb-1">
          {props.invoiceShowBankDetails ? "Payment Methods & Note" : "Notes / Terms"}
        </p>
        {props.invoiceShowBankDetails && activeMethods.length > 0 ? (
          <div className="space-y-0.5 mb-1">
            {activeMethods.slice(0, 2).map((pm) => (
              <div key={pm.id} className="leading-snug truncate">
                <span className="inline-block px-1 py-0.2 rounded bg-white border border-slate-200 font-bold text-slate-700 mr-1">
                  {pm.label}
                </span>
                <span className="font-mono text-[8px] text-slate-600">{pm.accountNumber}</span>
              </div>
            ))}
          </div>
        ) : props.invoiceShowBankDetails && props.invoiceBankDetails ? (
          <p className="text-slate-600 line-clamp-2 mb-1">{props.invoiceBankDetails}</p>
        ) : null}
        <p className="text-slate-500 leading-snug">{props.invoicePaymentTerms}</p>
      </div>
      {props.invoiceShowQr && (
        <div className="col-span-3 rounded-lg border border-slate-200 bg-white flex flex-col items-center justify-center p-1">
          <QrCode className="w-8 h-8 text-slate-800" />
          <span className="text-[7px] font-bold text-slate-500 leading-none mt-0.5">
            Scan to Track
          </span>
        </div>
      )}
    </div>
  );

  const renderTotalsBox = (showFscDiscount: boolean, borderedCard: boolean) => (
    <div
      className={`text-[9px] space-y-1 ${
        borderedCard ? "border border-slate-200 rounded-lg p-2 bg-white" : "pt-0.5"
      }`}
    >
      {showFscDiscount ? (
        <>
          <div className="flex justify-between text-slate-500">
            <span>Fsc Charges</span>
            <span className="tabular-nums font-medium text-slate-800">{fmtMoney(SAMPLE_FSC)}</span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Discount</span>
            <span className="tabular-nums font-medium text-slate-800">
              {fmtMoney(SAMPLE_DISCOUNT)}
            </span>
          </div>
        </>
      ) : (
        <div className="flex justify-between text-slate-500">
          <span>Subtotal</span>
          <span className="tabular-nums font-medium text-slate-800">{fmtMoney(subtotal)}</span>
        </div>
      )}
      {props.invoiceShowTax && (
        <div className="flex justify-between text-slate-500">
          <span>
            {props.invoiceTaxLabel || "Tax"} ({totals.taxPct}%)
          </span>
          <span className="tabular-nums font-medium text-slate-800">{fmtMoney(totals.tax)}</span>
        </div>
      )}
      <div
        className="flex justify-between pt-1 text-[10.5px] font-black"
        style={{ borderTop: `1.5px solid ${accent.hex}` }}
      >
        <span>{showFscDiscount ? "Total" : "Total Due"}</span>
        <span className="tabular-nums" style={{ color: accent.hex }}>
          {fmtMoney(totals.total)}
        </span>
      </div>
    </div>
  );

  const renderClassicFooterBar = () => (
    <div className="pt-2">
      <div className="relative h-2 w-full rounded-full" style={{ backgroundColor: accent.hex }}>
        <div className="grid grid-cols-3 absolute inset-x-0 -top-2">
          {[MapPin, Phone, Mail].map((Icon, i) => (
            <div key={i} className="flex justify-center">
              <div
                className="w-5 h-5 rounded-full bg-white border flex items-center justify-center shadow-xs"
                style={{ borderColor: accent.hex }}
              >
                <Icon className="w-2.5 h-2.5" style={{ color: accent.hex }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 pt-3.5 text-center text-[7.5px] text-slate-500 leading-snug">
        <p className="line-clamp-2">{props.supportAddress}</p>
        <p className="truncate font-medium">{props.supportPhone}</p>
        <p className="truncate">
          {props.supportEmail}
          <br />
          {props.website || "www.example.com"}
        </p>
      </div>
    </div>
  );

  return (
    <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xs overflow-hidden flex flex-col">
      <div className="px-3 py-2 border-b border-border/70 bg-slate-50/80 dark:bg-zinc-900 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: accent.hex }}
          />
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
            Live Payment Invoice Preview
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePrintSample}
          className="h-6 px-2 text-[10px] font-semibold gap-1 rounded-md"
        >
          <Printer className="w-3 h-3" /> Print Test
        </Button>
      </div>

      {/* Simulated A4 Paper */}
      <div className="relative bg-white text-slate-900 overflow-hidden m-3 rounded-lg border border-slate-200 shadow-sm">
        {props.invoiceShowWatermark && (
          <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0">
            <span className="text-4xl font-black tracking-[0.25em] text-slate-200/70 -rotate-24 uppercase">
              UNPAID
            </span>
          </div>
        )}

        {/* ===== TEMPLATE 1: CLASSIC BARCODE (PDF 1 + Payment Methods & QR) ===== */}
        {template === "classic_barcode" && (
          <div className="relative z-10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2 min-w-0">
                {renderBrandLogo()}
                <div className="min-w-0">
                  <p className="text-xs font-black truncate" style={{ color: accent.hex }}>
                    {props.orgName || "Your Company"}
                  </p>
                  <p className="text-[8px] text-slate-500 truncate">
                    {props.website || "www.example.com"}
                  </p>
                </div>
              </div>
              <BarcodeSvg code={SAMPLE_SHIPMENT.bookingId} />
            </div>

            <div className="grid grid-cols-2 gap-2 text-[8.5px]">
              <div className="leading-snug">
                <p className="font-bold text-slate-900">We Custom Boxes</p>
                <p className="text-slate-600">Attn: Muhammad Omer Naeem</p>
                <p className="text-slate-500">Azeem Mansion, 5 Royal Park, Lahore, PK</p>
              </div>
              <div className="text-right space-y-0.5 tabular-nums">
                <p>
                  <span className="font-semibold text-slate-500 mr-1.5">Invoice:</span>
                  <span className="font-bold text-slate-900">{invoiceNo}</span>
                </p>
                <p>
                  <span className="font-semibold text-slate-500 mr-1.5">Account Id:</span>
                  <span className="font-medium text-slate-800">{SAMPLE_SHIPMENT.accountId}</span>
                </p>
                <p>
                  <span className="font-semibold text-slate-500 mr-1.5">Invoice Date:</span>
                  <span className="font-medium text-slate-800">{SAMPLE_SHIPMENT.date}</span>
                </p>
              </div>
            </div>

            <p className="text-center text-[11px] font-semibold text-slate-700 py-1 border-y border-slate-200">
              Payment Invoice
            </p>

            {/* Shipment Strip */}
            <div className="overflow-x-auto">
              <table className="w-full text-[7.5px] border-b border-slate-200">
                <thead>
                  <tr className="text-slate-500 font-bold border-b border-slate-200">
                    <th className="py-1 text-left">Date</th>
                    <th className="py-1 text-left">Booking</th>
                    <th className="py-1 text-left">Tracking</th>
                    <th className="py-1 text-left">Country</th>
                    <th className="py-1 text-center">Type</th>
                    <th className="py-1 text-center">Pcs</th>
                    <th className="py-1 text-right">Wght</th>
                  </tr>
                </thead>
                <tbody className="text-slate-700 tabular-nums">
                  <tr>
                    <td className="py-1">{SAMPLE_SHIPMENT.date}</td>
                    <td className="py-1 font-medium">{SAMPLE_SHIPMENT.bookingId}</td>
                    <td className="py-1 font-mono">{SAMPLE_SHIPMENT.tracking}</td>
                    <td className="py-1">{SAMPLE_SHIPMENT.country}</td>
                    <td className="py-1 text-center">{SAMPLE_SHIPMENT.type}</td>
                    <td className="py-1 text-center">{SAMPLE_SHIPMENT.pcs}</td>
                    <td className="py-1 text-right">{SAMPLE_SHIPMENT.weight}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Description / Value */}
            <table className="w-full text-[8.5px]">
              <thead>
                <tr className="text-slate-500 font-bold border-b border-slate-200">
                  <th className="py-1 text-left">Description</th>
                  <th className="py-1 text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="py-1.5 text-slate-800 font-medium">{SAMPLE_ITEMS[0].desc}</td>
                  <td className="py-1.5 text-right font-bold tabular-nums">
                    {fmtMoney(SAMPLE_ITEMS[0].rate)}
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="grid grid-cols-12 gap-2.5 pt-1 border-t border-slate-200 items-start">
              <div className="col-span-7">{renderPaymentAndQr(false)}</div>
              <div className="col-span-5">{renderTotalsBox(true, false)}</div>
            </div>

            {props.invoiceDisclaimer && (
              <p className="text-[7.5px] font-bold text-slate-800 leading-snug pt-1">
                {props.invoiceDisclaimer}
              </p>
            )}

            {renderClassicFooterBar()}
          </div>
        )}

        {/* ===== TEMPLATE 2: MODERN GRADIENT (PDF 2 + Payment Methods & Barcode) ===== */}
        {template === "modern_gradient" && (
          <div className="relative z-10">
            {/* Vibrant Indigo Gradient Banner */}
            <div
              className="px-3.5 py-3 text-white flex items-center justify-between gap-2"
              style={{
                background: `linear-gradient(125deg, #312E81 0%, ${accent.hex} 100%)`,
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-1.5 h-8 rounded-full bg-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-black tracking-wide uppercase truncate">
                    {props.orgName || "Your Company"} · INVOICE
                  </p>
                  <p className="text-[8.5px] opacity-80 truncate">
                    {props.website || "www.example.com"}
                  </p>
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/45 border border-white/20 px-2.5 py-1.5 text-[7.5px] min-w-[116px] shrink-0">
                <p className="text-right text-[7px] uppercase tracking-wider opacity-75">Invoice</p>
                <p className="text-right text-[10px] font-black font-mono leading-tight">
                  {invoiceNo}
                </p>
                <div className="mt-1 flex justify-between opacity-85">
                  <span>Payment:</span>
                  <span className="px-1 rounded bg-amber-500 text-white font-bold text-[6.5px]">
                    UNPAID
                  </span>
                </div>
                <div className="mt-0.5 flex justify-between opacity-85">
                  <span>Shipment:</span>
                  <span className="px-1 rounded bg-slate-600 text-white font-bold text-[6.5px]">
                    PENDING
                  </span>
                </div>
              </div>
            </div>

            {/* Dashed Green Accent Divider */}
            <div
              className="h-1.5 w-full"
              style={{
                background:
                  "repeating-linear-gradient(90deg,#10B981 0px,#10B981 10px,transparent 10px,transparent 16px)",
              }}
            />

            <div className="p-3 space-y-2.5">
              {/* 2x2 Rounded Info Cards */}
              <div className="grid grid-cols-2 gap-1.5 text-[7.5px]">
                <div className="rounded-lg border border-slate-200 p-2">
                  <div className="flex justify-between items-center mb-0.5">
                    <span className="font-bold uppercase text-slate-400">Company / Carrier</span>
                    <span className="font-mono text-[6.5px] text-slate-400">CARRIER</span>
                  </div>
                  <p className="font-bold text-slate-900 truncate">{props.orgName || "Company"}</p>
                  <p className="text-slate-500 truncate">{props.supportEmail}</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2">
                  <div className="flex justify-between items-center mb-0.5">
                    <span className="font-bold uppercase text-slate-400">Customer / Bill To</span>
                    <span className="font-mono text-[6.5px] text-slate-400">
                      {SAMPLE_SHIPMENT.tracking}
                    </span>
                  </div>
                  <p className="font-bold text-slate-900 truncate">We Custom Boxes</p>
                  <p className="text-slate-500 truncate">Lahore, Pakistan</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2">
                  <div className="flex justify-between items-center mb-0.5">
                    <span className="font-bold uppercase text-slate-400">Shipment Details</span>
                    <span className="font-mono text-[6.5px] text-slate-500">
                      {SAMPLE_SHIPMENT.originCode} → {SAMPLE_SHIPMENT.destCode}
                    </span>
                  </div>
                  <p className="text-slate-700">
                    <strong>{SAMPLE_SHIPMENT.service}</strong> · {SAMPLE_SHIPMENT.pcs} pc
                  </p>
                  <p className="text-slate-500">
                    Wt: {SAMPLE_SHIPMENT.weight} · {SAMPLE_SHIPMENT.dimensions}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2">
                  <div className="flex justify-between items-center mb-0.5">
                    <span className="font-bold uppercase text-slate-400">Reference / Content</span>
                    <span className="font-mono text-[6.5px] text-slate-400">
                      #{SAMPLE_SHIPMENT.bookingId}
                    </span>
                  </div>
                  <p className="text-slate-700 truncate">Content: {SAMPLE_SHIPMENT.content}</p>
                  <p className="text-slate-500">Declared: {SAMPLE_SHIPMENT.declaredValue}</p>
                </div>
              </div>

              {/* Itemized Table */}
              <table className="w-full text-[8px]">
                <thead>
                  <tr className="text-slate-400 font-bold uppercase border-b border-slate-200">
                    <th className="py-1 text-left">Description</th>
                    <th className="py-1 text-center w-8">Qty</th>
                    <th className="py-1 text-right">Unit Price</th>
                    <th className="py-1 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-1.5">
                      <p className="font-bold text-slate-900">{SAMPLE_ITEMS[0].desc}</p>
                      <p className="text-[7px] text-slate-500">{SAMPLE_ITEMS[0].detail}</p>
                    </td>
                    <td className="py-1.5 text-center tabular-nums">{SAMPLE_ITEMS[0].qty}</td>
                    <td className="py-1.5 text-right tabular-nums text-slate-600">
                      {fmtMoney(SAMPLE_ITEMS[0].rate)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums font-bold">
                      {fmtMoney(SAMPLE_ITEMS[0].rate)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="grid grid-cols-12 gap-2 items-start">
                <div className="col-span-7">{renderPaymentAndQr(true)}</div>
                <div className="col-span-5">{renderTotalsBox(false, true)}</div>
              </div>

              {/* Bottom Barcode Strip (from PDF 2 Page 2 combined cleanly) */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <p className="text-[7.5px] text-slate-500 font-medium">{props.invoiceFooterNote}</p>
                <BarcodeSvg code={SAMPLE_SHIPMENT.tracking} height={24} />
              </div>
            </div>
          </div>
        )}

        {/* ===== TEMPLATE 3: HYBRID EXECUTIVE (Best of Both PDFs Combined) ===== */}
        {template === "hybrid_executive" && (
          <div className="relative z-10">
            <div className="px-3.5 pt-3 pb-2 bg-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                {renderBrandLogo()}
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-900 truncate">
                    {props.orgName || "Your Company"}
                  </p>
                  <p className="text-[7.5px] text-slate-500 truncate">{props.supportEmail}</p>
                </div>
              </div>
              <div className="rounded-lg bg-slate-900 text-white px-2.5 py-1.5 text-[7.5px] shrink-0 min-w-[118px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="uppercase opacity-70 text-[6.5px]">Invoice</span>
                  <span className="px-1 rounded bg-amber-500 text-white font-bold text-[6.5px]">
                    UNPAID
                  </span>
                </div>
                <p className="font-mono font-black text-[10px] leading-tight mt-0.5">{invoiceNo}</p>
                <p className="text-[6.5px] opacity-75">Date: {SAMPLE_SHIPMENT.date}</p>
              </div>
            </div>

            {/* Dashed Accent Strip */}
            <div
              className="h-1 w-full"
              style={{
                background: `repeating-linear-gradient(90deg,${accent.hex} 0px,${accent.hex} 12px,transparent 12px,transparent 18px)`,
              }}
            />

            <div className="p-3 space-y-2.5">
              {/* Bill To + Shipment Bar with Barcode */}
              <div className="grid grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 bg-slate-50/70 p-2 text-[8px]">
                <div className="col-span-4 leading-snug">
                  <p className="text-[7px] font-bold uppercase text-slate-400">Bill To</p>
                  <p className="font-bold text-slate-900 truncate">We Custom Boxes</p>
                  <p className="text-slate-500 truncate">Acct #{SAMPLE_SHIPMENT.accountId}</p>
                </div>
                <div className="col-span-4 leading-snug border-x border-slate-200 px-2">
                  <p className="text-[7px] font-bold uppercase text-slate-400">
                    Shipment ({SAMPLE_SHIPMENT.originCode} → {SAMPLE_SHIPMENT.destCode})
                  </p>
                  <p className="font-bold text-slate-900 truncate">{SAMPLE_SHIPMENT.service}</p>
                  <p className="text-slate-500">
                    {SAMPLE_SHIPMENT.pcs} pc · {SAMPLE_SHIPMENT.weight}
                  </p>
                </div>
                <div className="col-span-4 flex justify-end">
                  <BarcodeSvg code={SAMPLE_SHIPMENT.bookingId} height={26} />
                </div>
              </div>

              {/* Combined Itemized Table */}
              <table className="w-full text-[8px]">
                <thead>
                  <tr
                    className="text-slate-500 font-bold uppercase"
                    style={{ borderBottom: `2px solid ${accent.hex}` }}
                  >
                    <th className="py-1 text-left">Description / Tracking</th>
                    <th className="py-1 text-center">Pcs</th>
                    <th className="py-1 text-center">Wt</th>
                    <th className="py-1 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-100">
                    <td className="py-1.5">
                      <p className="font-bold text-slate-900">{SAMPLE_ITEMS[0].desc}</p>
                      <p className="text-[7px] font-mono text-slate-500">
                        TRK: {SAMPLE_SHIPMENT.tracking} · {SAMPLE_SHIPMENT.country}
                      </p>
                    </td>
                    <td className="py-1.5 text-center tabular-nums">{SAMPLE_SHIPMENT.pcs}</td>
                    <td className="py-1.5 text-center tabular-nums">{SAMPLE_SHIPMENT.weight}</td>
                    <td className="py-1.5 text-right font-bold tabular-nums">
                      {fmtMoney(SAMPLE_ITEMS[0].rate)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="grid grid-cols-12 gap-2 items-start">
                <div className="col-span-7">{renderPaymentAndQr(true)}</div>
                <div className="col-span-5">{renderTotalsBox(true, true)}</div>
              </div>

              {props.invoiceShowSignature && (
                <div className="flex justify-end pt-1">
                  <div className="border-t border-slate-300 pt-0.5 w-28 text-center text-[7.5px] font-semibold text-slate-500">
                    Authorized Signature
                  </div>
                </div>
              )}

              {props.invoiceDisclaimer && (
                <p className="text-[7px] font-bold text-slate-700 leading-snug">
                  {props.invoiceDisclaimer}
                </p>
              )}

              {renderClassicFooterBar()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
