"use client";

import { Building2, Printer, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  computeSampleInvoiceTotals,
  escapeHtml,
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

const SAMPLE_ITEMS = [
  { desc: "International Express Courier — DHL_PK (11.5 kg, Zone 4)", qty: 1, rate: 62000 },
  { desc: "Fuel Surcharge & Remote Area Handling", qty: 1, rate: 8500 },
  { desc: "Export Documentation & Clearance", qty: 1, rate: 2500 },
];

export function PaymentInvoicePreview(props: PaymentInvoicePreviewProps) {
  const accent = getAccentPreset(props.accentColor);
  const template = props.invoiceTemplate;
  const subtotal = SAMPLE_ITEMS.reduce((sum, i) => sum + i.qty * i.rate, 0);
  const totals = computeSampleInvoiceTotals(subtotal, props.invoiceShowTax ? props.invoiceTaxRate : "0");
  const activeMethods = props.invoicePaymentMethods.filter((m) => m.enabled);
  const fmtMoney = (n: number) =>
    `${props.currency || "PKR"} ${n.toLocaleString("en-US", {
      minimumFractionDigits: n % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;

  const isDarkHeader = template === "executive_dark";
  const isAccentBand = template === "modern_stripe";
  const isExpress = template === "express_bold";
  const isMinimal = template === "minimal_slate";

  const headerStyle = isDarkHeader
    ? { backgroundColor: "#0F172A", color: "#FFFFFF" }
    : isAccentBand
      ? { backgroundColor: accent.hex, color: "#FFFFFF" }
      : isExpress
        ? { backgroundColor: "#FEF2F2", borderBottom: `3px solid ${accent.hex}`, color: "#0F172A" }
        : isMinimal
          ? { backgroundColor: "#FFFFFF", borderBottom: "1px solid #E2E8F0", color: "#0F172A" }
          : { backgroundColor: "#FFFFFF", borderTop: `4px solid ${accent.hex}`, borderBottom: "1px solid #E2E8F0", color: "#0F172A" };

  const handlePrintSample = () => {
    const win = window.open("", "_blank", "width=840,height=920");
    if (!win) return;
    const rowsHtml = SAMPLE_ITEMS.map(
      (i) =>
        `<tr><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0">${escapeHtml(i.desc)}</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:center">${i.qty}</td><td style="padding:8px 10px;border-bottom:1px solid #e2e8f0;text-align:right">${escapeHtml(fmtMoney(i.rate))}</td></tr>`
    ).join("");
    const pmHtml =
      props.invoiceShowBankDetails && activeMethods.length > 0
        ? activeMethods
            .map(
              (m) =>
                `<div style="margin-bottom:6px"><strong>${escapeHtml(m.label)}</strong> · ${escapeHtml(m.accountTitle)} — <span style="font-family:monospace">${escapeHtml(m.accountNumber)}</span></div>`
            )
            .join("")
        : escapeHtml(props.invoiceBankDetails || "");

    const headerBg = isDarkHeader ? "#0f172a" : isAccentBand ? accent.hex : isExpress ? "#fef2f2" : "#ffffff";
    const headerFg = isDarkHeader || isAccentBand ? "#ffffff" : "#0f172a";
    win.document.write(`<!doctype html><html><head><title>Invoice Preview</title></head><body style="font-family:Inter,Arial,sans-serif;color:#0f172a;padding:28px;max-width:760px;margin:0 auto">
      <div style="background:${headerBg};color:${headerFg};padding:20px;border-radius:10px;display:flex;justify-content:space-between;align-items:flex-start;border-top:${!isDarkHeader && !isAccentBand && !isMinimal ? `4px solid ${accent.hex}` : "none"}">
        <div><div style="font-size:20px;font-weight:800">${escapeHtml(props.orgName || "Company Name")}</div><div style="font-size:11px;opacity:.8;margin-top:4px">${escapeHtml(props.supportAddress)}</div><div style="font-size:11px;opacity:.8">${escapeHtml(props.supportPhone)} · ${escapeHtml(props.supportEmail)}</div></div>
        <div style="text-align:right"><div style="font-size:11px;text-transform:uppercase;letter-spacing:.1em;opacity:.75">Payment Invoice</div><div style="font-size:18px;font-weight:800;font-family:monospace">${escapeHtml(props.invoicePrefix || "INV-")}2026048</div><div style="font-size:11px;opacity:.8;margin-top:2px">Template: ${escapeHtml(template.replace(/_/g, " "))}</div></div>
      </div>
      <table style="width:100%;border-collapse:collapse;margin-top:22px;font-size:12px">
        <thead><tr style="background:#f8fafc;border-bottom:2px solid ${accent.hex}"><th style="text-align:left;padding:8px 10px">Description</th><th style="text-align:center;padding:8px 10px">Qty</th><th style="text-align:right;padding:8px 10px">Amount</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div style="margin-top:14px;margin-left:auto;max-width:260px;font-size:12px">
        <div style="display:flex;justify-content:space-between;padding:4px 0"><span>Subtotal</span><span>${escapeHtml(fmtMoney(totals.subtotal))}</span></div>
        ${props.invoiceShowTax ? `<div style="display:flex;justify-content:space-between;padding:4px 0"><span>${escapeHtml(props.invoiceTaxLabel || "Tax")} (${totals.taxPct}%)</span><span>${escapeHtml(fmtMoney(totals.tax))}</span></div>` : ""}
        <div style="display:flex;justify-content:space-between;padding:8px 0;margin-top:4px;border-top:2px solid ${accent.hex};font-weight:800;font-size:15px"><span>Total Due</span><span style="color:${accent.hex}">${escapeHtml(fmtMoney(totals.total))}</span></div>
      </div>
      ${pmHtml ? `<div style="margin-top:20px;padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:11px"><div style="font-weight:700;text-transform:uppercase;margin-bottom:6px;font-size:10px;color:#475569">Payment Options</div>${pmHtml}</div>` : ""}
      <div style="margin-top:16px;font-size:10px;color:#64748b"><strong>Terms:</strong> ${escapeHtml(props.invoicePaymentTerms)}</div>
      <div style="margin-top:6px;font-size:10px;color:#64748b">${escapeHtml(props.invoiceDisclaimer)}</div>
      <div style="margin-top:16px;text-align:center;font-size:11px;font-weight:600;color:#475569;border-top:1px dashed #cbd5e1;padding-top:10px">${escapeHtml(props.invoiceFooterNote)}</div>
    </body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Live Payment Invoice Preview
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePrintSample}
          className="h-7 px-2.5 text-[11px] font-semibold gap-1 rounded-lg"
        >
          <Printer className="w-3 h-3" /> Print Test
        </Button>
      </div>

      <div className="relative rounded-xl border border-slate-200 dark:border-zinc-700 bg-white text-slate-900 shadow-sm overflow-hidden">
        {props.invoiceShowWatermark && (
          <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0">
            <span className="rotate-[-28deg] text-5xl font-black tracking-[0.25em] text-emerald-500/10 uppercase">
              UNPAID
            </span>
          </div>
        )}

        {/* Header */}
        <div className="relative z-10 p-4 flex items-start justify-between gap-3" style={headerStyle}>
          <div className="flex items-start gap-2.5 min-w-0">
            {props.invoiceShowLogo && (
              <div className="w-14 h-9 rounded-md border border-slate-200/70 bg-white flex items-center justify-center p-1 shrink-0 overflow-hidden">
                {props.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={props.logoUrl} alt="Logo" className="max-h-full max-w-full object-contain" />
                ) : (
                  <Building2 className="w-4 h-4 text-slate-400" />
                )}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-extrabold leading-tight truncate">
                {props.orgName || "Your Company"}
              </p>
              <p className="text-[10px] opacity-80 mt-0.5 truncate">{props.supportAddress}</p>
              <p className="text-[10px] opacity-80 truncate">
                {props.supportPhone} · {props.supportEmail}
              </p>
              {props.website && (
                <p className="text-[10px] opacity-75 truncate">{props.website}</p>
              )}
            </div>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[9px] font-bold uppercase tracking-widest opacity-75">
              Payment Invoice
            </p>
            <p className="text-xs font-black font-mono mt-0.5">
              {props.invoicePrefix || "INV-"}2026048
            </p>
            <p className="text-[9px] opacity-75 mt-0.5">Due: Net 7 Days</p>
          </div>
        </div>

        {/* Bill-To Strip */}
        <div className="relative z-10 px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2 text-[10px]">
          <div>
            <span className="font-bold uppercase text-slate-400">Bill To: </span>
            <span className="font-semibold text-slate-800">Acme Trading Co.</span>
            <span className="text-slate-500"> · United States</span>
          </div>
          <span
            className="px-2 py-0.5 rounded-full text-[9px] font-bold text-white"
            style={{ backgroundColor: accent.hex }}
          >
            {props.currency || "PKR"}
          </span>
        </div>

        {/* Line Items */}
        <div className="relative z-10 px-4 pt-3 pb-2">
          <table className="w-full text-[10px]">
            <thead>
              <tr style={{ borderBottom: `2px solid ${accent.hex}` }} className="text-slate-500 uppercase">
                <th className="py-1.5 text-left font-bold">Description</th>
                <th className="py-1.5 text-center font-bold w-10">Qty</th>
                <th className="py-1.5 text-right font-bold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SAMPLE_ITEMS.map((item) => (
                <tr key={item.desc}>
                  <td className="py-1.5 pr-2 text-slate-700">{item.desc}</td>
                  <td className="py-1.5 text-center tabular-nums text-slate-500">{item.qty}</td>
                  <td className="py-1.5 text-right tabular-nums font-semibold whitespace-nowrap">
                    {fmtMoney(item.rate)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Totals */}
          <div className="mt-2.5 ml-auto max-w-[200px] space-y-1 text-[10px]">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span className="tabular-nums font-medium text-slate-800">{fmtMoney(totals.subtotal)}</span>
            </div>
            {props.invoiceShowTax && (
              <div className="flex justify-between text-slate-500">
                <span>
                  {props.invoiceTaxLabel || "Tax"} ({totals.taxPct}%)
                </span>
                <span className="tabular-nums font-medium text-slate-800">{fmtMoney(totals.tax)}</span>
              </div>
            )}
            <div
              className="flex justify-between pt-1.5 text-xs font-black"
              style={{ borderTop: `2px solid ${accent.hex}` }}
            >
              <span>Total Due</span>
              <span className="tabular-nums" style={{ color: accent.hex }}>
                {fmtMoney(totals.total)}
              </span>
            </div>
          </div>
        </div>

        {/* Payment Options + QR */}
        {(props.invoiceShowBankDetails || props.invoiceShowQr) && (
          <div className="relative z-10 mx-4 mb-2.5 p-2.5 rounded-lg border border-slate-200/80 bg-slate-50/70 flex items-start justify-between gap-3">
            {props.invoiceShowBankDetails && (
              <div className="space-y-1 text-[9.5px] min-w-0 flex-1">
                <p className="font-bold uppercase tracking-wider text-slate-500">
                  Payment Methods
                </p>
                {activeMethods.length > 0 ? (
                  activeMethods.slice(0, 3).map((pm) => (
                    <div key={pm.id} className="leading-snug">
                      <span className="font-bold text-slate-800">{pm.label}</span>
                      <span className="text-slate-500"> · {pm.accountTitle}</span>
                      <div className="font-mono text-[9px] text-slate-600 truncate">
                        {pm.accountNumber}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-500 whitespace-pre-line">
                    {props.invoiceBankDetails || "Enable a payment method in the Payment Options tab."}
                  </p>
                )}
              </div>
            )}
            {props.invoiceShowQr && (
              <div className="w-12 h-12 rounded-md border border-slate-200 bg-white flex flex-col items-center justify-center shrink-0">
                <QrCode className="w-7 h-7 text-slate-700" />
                <span className="text-[7px] font-bold text-slate-400 leading-none">PAY QR</span>
              </div>
            )}
          </div>
        )}

        {/* Signature & Footer */}
        <div className="relative z-10 px-4 pb-3 space-y-1.5 text-[9px] text-slate-500">
          {props.invoiceShowSignature && (
            <div className="pt-3 flex justify-end">
              <div className="text-center border-t border-slate-300 pt-1 w-32 text-[9px] font-semibold text-slate-600">
                Authorized Signature
              </div>
            </div>
          )}
          <p className="leading-snug">
            <strong className="text-slate-700">Terms:</strong> {props.invoicePaymentTerms}
          </p>
          {props.invoiceDisclaimer && (
            <p className="leading-snug opacity-85">{props.invoiceDisclaimer}</p>
          )}
          <p className="pt-1.5 border-t border-dashed border-slate-200 text-center font-semibold text-slate-600">
            {props.invoiceFooterNote}
          </p>
        </div>
      </div>
    </div>
  );
}
