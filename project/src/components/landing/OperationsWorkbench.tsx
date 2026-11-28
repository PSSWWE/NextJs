"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, MapPin, Shield } from "lucide-react";

type WorkbenchMode = "dispatch" | "tracking" | "ledger" | "branches";

const MODES: Array<{ id: WorkbenchMode; label: string }> = [
  { id: "dispatch", label: "Dispatch & rates" },
  { id: "tracking", label: "Public tracking" },
  { id: "ledger", label: "Double-entry ledger" },
  { id: "branches", label: "Multi-branch control" },
];

type CorridorOption = {
  id: string;
  label: string;
  zone: string;
  baseRate: number;
  perKg: number;
  transitDays: string;
  remoteSurcharge: number;
};

const CORRIDORS: CorridorOption[] = [
  {
    id: "lhe-lhr",
    label: "Lahore to London",
    zone: "Zone 4 (UK)",
    baseRate: 8400,
    perKg: 2150,
    transitDays: "3 to 4 business days",
    remoteSurcharge: 4800,
  },
  {
    id: "khi-dxb",
    label: "Karachi to Dubai",
    zone: "Zone 2 (GCC)",
    baseRate: 4600,
    perKg: 1350,
    transitDays: "1 to 2 business days",
    remoteSurcharge: 3200,
  },
  {
    id: "isb-jfk",
    label: "Islamabad to New York",
    zone: "Zone 6 (North America)",
    baseRate: 11200,
    perKg: 2750,
    transitDays: "4 to 5 business days",
    remoteSurcharge: 5400,
  },
];

const CARRIERS = [
  { id: "dhl", name: "DHL Express", factor: 1.08, divisor: 5000 },
  { id: "fedex", name: "FedEx", factor: 1.0, divisor: 5000 },
  { id: "ups", name: "UPS", factor: 1.04, divisor: 5000 },
  { id: "skynet", name: "Skynet", factor: 0.92, divisor: 5000 },
];

const SAMPLE_SHIPMENTS = [
  {
    id: "420001",
    corridor: "Lahore (LHE) to London (LHR)",
    carrier: "DHL Express",
    weight: "6.5 kg",
    status: "Out for final delivery",
    progress: 0.84,
    events: [
      { stage: "Booking confirmed", location: "Lahore Gulberg Hub", time: "Day 1, 09:14" },
      { stage: "Export customs cleared", location: "Allama Iqbal Cargo", time: "Day 1, 22:40" },
      { stage: "Arrived destination hub", location: "London Heathrow", time: "Day 3, 06:15" },
      { stage: "Out for final delivery", location: "Westminster Courier Van", time: "Day 3, 11:05" },
    ],
  },
  {
    id: "420184",
    corridor: "Karachi (KHI) to Dubai (DXB)",
    carrier: "Skynet",
    weight: "12.0 kg",
    status: "Customs released at destination",
    progress: 0.62,
    events: [
      { stage: "Consignment manifested", location: "Karachi Shahrah Hub", time: "Day 1, 14:20" },
      { stage: "Airway bill uplifted", location: "Jinnah Air Freight", time: "Day 1, 23:10" },
      { stage: "Customs released", location: "Dubai Al Quoz Facility", time: "Day 2, 08:30" },
      { stage: "Scheduled local dispatch", location: "Dubai Hub", time: "Pending" },
    ],
  },
  {
    id: "420309",
    corridor: "Islamabad (ISB) to New York (JFK)",
    carrier: "FedEx",
    weight: "3.2 kg",
    status: "In transit across Atlantic",
    progress: 0.45,
    events: [
      { stage: "Parcel picked up", location: "Islamabad Blue Area", time: "Day 1, 11:00" },
      { stage: "Export manifest closed", location: "Islamabad Intl Hub", time: "Day 1, 19:45" },
      { stage: "Transit scan", location: "Cologne European Sort", time: "Day 2, 16:12" },
      { stage: "JFK arrival & delivery", location: "New York JFK", time: "Scheduled" },
    ],
  },
];

const LEDGER_EVENTS = [
  {
    id: "invoice",
    label: "Shipment invoice",
    reference: "INV-2026-4201",
    note: "Customer billed upon waybill confirmation",
    rows: [
      { account: "1100 Accounts Receivable", debit: 24800, credit: 0 },
      { account: "4000 International Freight Revenue", debit: 0, credit: 21400 },
      { account: "2200 Fuel & Remote Surcharge Payable", debit: 0, credit: 3400 },
    ],
  },
  {
    id: "payment",
    label: "Customer payment",
    reference: "RCP-2026-1892",
    note: "Partial or full settlement allocated across open invoices",
    rows: [
      { account: "1020 Bank Checking (PKR)", debit: 24800, credit: 0 },
      { account: "1100 Accounts Receivable", debit: 0, credit: 24800 },
    ],
  },
  {
    id: "vendor",
    label: "Vendor carrier bill",
    reference: "VND-DHL-9084",
    note: "Carrier uplift cost posted directly to COGS and AP",
    rows: [
      { account: "5100 Linehaul & Carrier Cost", debit: 16200, credit: 0 },
      { account: "2000 Accounts Payable (DHL)", debit: 0, credit: 16200 },
    ],
  },
];

const BRANCHES = [
  {
    id: "lhe",
    name: "Lahore HQ",
    prefix: "PSS-LHE",
    currency: "PKR",
    users: 12,
    monthlyVolume: "1,480 shipments",
    permissions: [
      { role: "Owner", dispatch: true, rates: true, ledger: true, revoke: true },
      { role: "Branch Admin", dispatch: true, rates: true, ledger: false, revoke: true },
      { role: "Accountant", dispatch: false, rates: false, ledger: true, revoke: false },
      { role: "Desk Staff", dispatch: true, rates: false, ledger: false, revoke: false },
    ],
  },
  {
    id: "khi",
    name: "Karachi Port",
    prefix: "PSS-KHI",
    currency: "PKR / USD",
    users: 8,
    monthlyVolume: "920 shipments",
    permissions: [
      { role: "Owner", dispatch: true, rates: true, ledger: true, revoke: true },
      { role: "Branch Admin", dispatch: true, rates: true, ledger: false, revoke: false },
      { role: "Accountant", dispatch: false, rates: false, ledger: true, revoke: false },
      { role: "Desk Staff", dispatch: true, rates: false, ledger: false, revoke: false },
    ],
  },
  {
    id: "isb",
    name: "Islamabad Desk",
    prefix: "PSS-ISB",
    currency: "PKR",
    users: 5,
    monthlyVolume: "540 shipments",
    permissions: [
      { role: "Owner", dispatch: true, rates: true, ledger: true, revoke: true },
      { role: "Branch Admin", dispatch: true, rates: false, ledger: false, revoke: false },
      { role: "Accountant", dispatch: false, rates: false, ledger: true, revoke: false },
      { role: "Desk Staff", dispatch: true, rates: false, ledger: false, revoke: false },
    ],
  },
];

const BARCODE_WIDTHS = [2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 2, 1, 1, 2, 3];

export default function OperationsWorkbench() {
  const shouldReduceMotion = useReducedMotion();
  const [mode, setMode] = useState<WorkbenchMode>("dispatch");

  // Dispatch & Rates state
  const [corridorId, setCorridorId] = useState("lhe-lhr");
  const [carrierId, setCarrierId] = useState("dhl");
  const [weight, setWeight] = useState(6.5);
  const [isRemoteArea, setIsRemoteArea] = useState(false);

  // Tracking state
  const [shipmentId, setShipmentId] = useState("420001");

  // Ledger state
  const [ledgerEventId, setLedgerEventId] = useState("invoice");

  // Branch state
  const [branchId, setBranchId] = useState("lhe");

  const activeCorridor = CORRIDORS.find((c) => c.id === corridorId) ?? CORRIDORS[0];
  const activeCarrier = CARRIERS.find((c) => c.id === carrierId) ?? CARRIERS[0];
  const volumetricWeight = Number((weight * 1.12).toFixed(1));
  const chargeableWeight = Math.max(weight, volumetricWeight);
  const freightSubtotal = Math.round(
    (activeCorridor.baseRate + chargeableWeight * activeCorridor.perKg) *
      activeCarrier.factor
  );
  const remoteFee = isRemoteArea ? activeCorridor.remoteSurcharge : 0;
  const totalQuote = freightSubtotal + remoteFee;

  const activeShipment =
    SAMPLE_SHIPMENTS.find((s) => s.id === shipmentId) ?? SAMPLE_SHIPMENTS[0];
  const activeLedger =
    LEDGER_EVENTS.find((e) => e.id === ledgerEventId) ?? LEDGER_EVENTS[0];
  const activeBranch = BRANCHES.find((b) => b.id === branchId) ?? BRANCHES[0];

  const ledgerTotalDebit = activeLedger.rows.reduce((sum, r) => sum + r.debit, 0);
  const ledgerTotalCredit = activeLedger.rows.reduce((sum, r) => sum + r.credit, 0);

  return (
    <div className="border border-[#07131E]/15 bg-white text-[#07131E]">
      {/* Connected Segmented Mode Bar */}
      <div
        role="tablist"
        aria-label="Operations workbench views"
        className="grid grid-cols-2 lg:grid-cols-4 border-b border-[#07131E]/12 bg-[#F4F5F7] select-none"
      >
        {MODES.map((item) => {
          const selected = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setMode(item.id)}
              className={`relative px-5 py-4 text-left text-base font-semibold transition-colors duration-200 cursor-pointer border-b lg:border-b-0 lg:border-r last:border-r-0 border-[#07131E]/12 ${
                selected
                  ? "text-[#07131E] bg-white"
                  : "text-[#4A5868] hover:text-[#07131E] hover:bg-white/60"
              }`}
            >
              {selected && (
                <motion.span
                  layoutId={shouldReduceMotion ? undefined : "workbench-tab-bar"}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute bottom-0 left-0 right-0 h-[3px] bg-[#C93412]"
                />
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Mode 1: Dispatch & Rates */}
      {mode === "dispatch" && (
        <div
          role="tabpanel"
          className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#07131E]/12"
        >
          <div className="lg:col-span-7 p-6 sm:p-10 space-y-8">
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-[#07131E]">
                Shipping corridor
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#07131E]/15 divide-y sm:divide-y-0 sm:divide-x divide-[#07131E]/15">
                {CORRIDORS.map((corridor) => {
                  const active = corridor.id === corridorId;
                  return (
                    <button
                      key={corridor.id}
                      type="button"
                      onClick={() => setCorridorId(corridor.id)}
                      className={`px-4 py-3 text-left text-sm font-medium transition-colors duration-200 cursor-pointer ${
                        active
                          ? "bg-[#07131E] text-white"
                          : "bg-white text-[#07131E] hover:bg-[#F4F5F7]"
                      }`}
                    >
                      {corridor.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-semibold text-[#07131E]">
                Carrier rate sheet
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 border border-[#07131E]/15 divide-x divide-[#07131E]/15">
                {CARRIERS.map((carrier) => {
                  const active = carrier.id === carrierId;
                  return (
                    <button
                      key={carrier.id}
                      type="button"
                      onClick={() => setCarrierId(carrier.id)}
                      className={`px-3 py-2.5 text-center text-sm font-medium transition-colors duration-200 cursor-pointer ${
                        active
                          ? "bg-[#07131E] text-white"
                          : "bg-white text-[#07131E] hover:bg-[#F4F5F7]"
                      }`}
                    >
                      {carrier.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="workbench-weight"
                  className="text-sm font-semibold text-[#07131E]"
                >
                  Actual parcel weight
                </label>
                <span className="text-base font-bold text-[#07131E] tabular-nums">
                  {weight.toFixed(1)} kg
                </span>
              </div>
              <input
                id="workbench-weight"
                type="range"
                min={0.5}
                max={30}
                step={0.5}
                value={weight}
                onChange={(e) => setWeight(parseFloat(e.target.value))}
                className="w-full accent-[#C93412] cursor-pointer"
              />
              <div className="flex items-center justify-between text-sm text-[#4A5868] tabular-nums">
                <span>0.5 kg</span>
                <span>Volumetric: {volumetricWeight.toFixed(1)} kg</span>
                <span>30.0 kg</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#07131E]/10">
              <div>
                <p className="text-base font-semibold text-[#07131E]">
                  Remote area postal check
                </p>
                <p className="text-sm text-[#4A5868]">
                  Automatically adds carrier remote-delivery surcharge when matched.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isRemoteArea}
                aria-label="Toggle remote area surcharge"
                onClick={() => setIsRemoteArea((prev) => !prev)}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  isRemoteArea ? "bg-[#C93412]" : "bg-[#07131E]/20"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 ${
                    isRemoteArea ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Live Waybill & Quote Sheet */}
          <div className="lg:col-span-5 bg-[#07131E] text-white p-6 sm:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <div className="flex items-start justify-between border-b border-white/15 pb-5">
                <div>
                  <p className="text-sm text-[#9FB0C2]">Waybill draft</p>
                  <p className="text-base font-semibold text-white tabular-nums mt-0.5">
                    PSS-420814
                  </p>
                </div>
                <svg
                  viewBox="0 0 120 32"
                  className="h-8 w-28 text-white/85"
                  aria-hidden="true"
                >
                  {BARCODE_WIDTHS.reduce<{ x: number; nodes: React.ReactNode[] }>(
                    (acc, w, idx) => {
                      const node = (
                        <rect
                          key={idx}
                          x={acc.x}
                          y={2}
                          width={w * 1.8}
                          height={28}
                          fill="currentColor"
                        />
                      );
                      return { x: acc.x + w * 1.8 + 2, nodes: [...acc.nodes, node] };
                    },
                    { x: 0, nodes: [] }
                  ).nodes}
                </svg>
              </div>

              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[#9FB0C2]">Route &amp; zone</dt>
                  <dd className="font-medium text-white">
                    {activeCorridor.label} ({activeCorridor.zone})
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9FB0C2]">Carrier &amp; transit</dt>
                  <dd className="font-medium text-white">
                    {activeCarrier.name}, {activeCorridor.transitDays}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9FB0C2]">Chargeable weight</dt>
                  <dd className="font-medium text-white tabular-nums">
                    {chargeableWeight.toFixed(1)} kg
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9FB0C2]">Base freight</dt>
                  <dd className="font-medium text-white tabular-nums">
                    PKR {freightSubtotal.toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#9FB0C2]">Remote surcharge</dt>
                  <dd className="font-medium text-white tabular-nums">
                    {remoteFee > 0 ? `PKR ${remoteFee.toLocaleString()}` : "Standard zone"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="border-t border-white/15 pt-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-sm text-[#9FB0C2]">Estimated client quote</p>
                <p className="font-display text-[clamp(2rem,3vw,2.75rem)] leading-[1.06] tracking-[-0.03em] font-bold text-white tabular-nums mt-1">
                  PKR {totalQuote.toLocaleString()}
                </p>
              </div>
              <Link
                href="/rate-calculator"
                className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-[#D4DFEA] transition-colors duration-200 shrink-0"
              >
                Full calculator
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: Public Tracking */}
      {mode === "tracking" && (
        <div
          role="tabpanel"
          className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#07131E]/12"
        >
          <div className="lg:col-span-6 p-6 sm:p-10 space-y-6">
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-[#07131E]">
                Select sample consignment
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#07131E]/15 divide-y sm:divide-y-0 sm:divide-x divide-[#07131E]/15">
                {SAMPLE_SHIPMENTS.map((shipment) => {
                  const active = shipment.id === shipmentId;
                  return (
                    <button
                      key={shipment.id}
                      type="button"
                      onClick={() => setShipmentId(shipment.id)}
                      className={`px-4 py-3 text-left text-sm font-medium tabular-nums transition-colors duration-200 cursor-pointer ${
                        active
                          ? "bg-[#07131E] text-white"
                          : "bg-white text-[#07131E] hover:bg-[#F4F5F7]"
                      }`}
                    >
                      #{shipment.id}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#07131E] p-6 text-white space-y-4">
              <div className="flex items-center justify-between text-sm text-[#9FB0C2]">
                <span>{activeShipment.corridor}</span>
                <span className="tabular-nums">{activeShipment.weight}</span>
              </div>
              <svg viewBox="0 0 420 120" className="w-full h-28" aria-hidden="true">
                <path
                  d="M 28 88 Q 210 14 392 88"
                  fill="none"
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <path
                  d="M 28 88 Q 210 14 392 88"
                  fill="none"
                  stroke="#C93412"
                  strokeWidth="2.5"
                  pathLength={100}
                  strokeDasharray={`${activeShipment.progress * 100} 100`}
                />
                <circle cx="28" cy="88" r="4" fill="#FFFFFF" />
                <circle cx="392" cy="88" r="4" fill="rgba(255,255,255,0.45)" />
                <circle
                  cx={28 + (392 - 28) * activeShipment.progress}
                  cy={
                    (1 - activeShipment.progress) * (1 - activeShipment.progress) * 88 +
                    2 * (1 - activeShipment.progress) * activeShipment.progress * 14 +
                    activeShipment.progress * activeShipment.progress * 88
                  }
                  r="5.5"
                  fill="#C93412"
                />
              </svg>
              <div className="flex items-center justify-between border-t border-white/12 pt-4">
                <span className="text-base font-semibold text-white">
                  {activeShipment.status}
                </span>
                <span className="text-sm text-[#9FB0C2]">
                  {activeShipment.carrier}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-6">
            <div className="divide-y divide-[#07131E]/10">
              {activeShipment.events.map((evt, index) => {
                const reached = index < 3 || activeShipment.progress > 0.7;
                return (
                  <div
                    key={evt.stage}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <MapPin
                        className={`w-4 h-4 mt-1 shrink-0 ${
                          reached ? "text-[#C93412]" : "text-[#4A5868]/45"
                        }`}
                      />
                      <div>
                        <p className="text-base font-semibold text-[#07131E]">
                          {evt.stage}
                        </p>
                        <p className="text-sm text-[#4A5868]">{evt.location}</p>
                      </div>
                    </div>
                    <span className="text-sm text-[#4A5868] tabular-nums shrink-0">
                      {evt.time}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-[#07131E]/12 flex items-center justify-between">
              <p className="text-sm text-[#4A5868]">
                Branded with your tenant logo on public tracking pages.
              </p>
              <Link
                href={`/tracking?bookingId=${activeShipment.id}`}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#C93412] hover:text-[#AD2B0E] transition-colors duration-200 shrink-0"
              >
                Inspect live view
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Mode 3: Double-Entry Ledger */}
      {mode === "ledger" && (
        <div role="tabpanel" className="p-6 sm:p-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#07131E]">
                Automated journal posting preview
              </h3>
              <p className="text-sm text-[#4A5868] mt-0.5">
                {activeLedger.note}
              </p>
            </div>
            <div className="grid grid-cols-3 border border-[#07131E]/15 divide-x divide-[#07131E]/15 shrink-0">
              {LEDGER_EVENTS.map((evt) => {
                const active = evt.id === ledgerEventId;
                return (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => setLedgerEventId(evt.id)}
                    className={`px-3.5 py-2 text-sm font-medium transition-colors duration-200 cursor-pointer ${
                      active
                        ? "bg-[#07131E] text-white"
                        : "bg-white text-[#07131E] hover:bg-[#F4F5F7]"
                    }`}
                  >
                    {evt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="overflow-x-auto border border-[#07131E]/12">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F4F5F7] border-b border-[#07131E]/12 text-sm font-semibold text-[#07131E]">
                  <th className="py-3.5 px-5">Account</th>
                  <th className="py-3.5 px-5">Voucher ref</th>
                  <th className="py-3.5 px-5 text-right">Debit (PKR)</th>
                  <th className="py-3.5 px-5 text-right">Credit (PKR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#07131E]/10 text-base">
                {activeLedger.rows.map((row) => (
                  <tr key={row.account}>
                    <td className="py-3.5 px-5 font-medium text-[#07131E]">
                      {row.account}
                    </td>
                    <td className="py-3.5 px-5 text-sm text-[#4A5868] tabular-nums">
                      {activeLedger.reference}
                    </td>
                    <td className="py-3.5 px-5 text-right tabular-nums text-[#07131E]">
                      {row.debit > 0 ? row.debit.toLocaleString() : "-"}
                    </td>
                    <td className="py-3.5 px-5 text-right tabular-nums text-[#07131E]">
                      {row.credit > 0 ? row.credit.toLocaleString() : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#07131E] text-white text-sm font-semibold">
                  <td colSpan={2} className="py-3.5 px-5">
                    Balanced general ledger entry
                  </td>
                  <td className="py-3.5 px-5 text-right tabular-nums">
                    PKR {ledgerTotalDebit.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-5 text-right tabular-nums">
                    PKR {ledgerTotalCredit.toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Mode 4: Multi-Branch Control */}
      {mode === "branches" && (
        <div
          role="tabpanel"
          className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#07131E]/12"
        >
          <div className="lg:col-span-5 p-6 sm:p-10 space-y-6">
            <div className="space-y-3">
              <label className="block text-sm font-semibold text-[#07131E]">
                Tenant branch office
              </label>
              <div className="grid grid-cols-1 divide-y border border-[#07131E]/15 divide-[#07131E]/15">
                {BRANCHES.map((branch) => {
                  const active = branch.id === branchId;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      onClick={() => setBranchId(branch.id)}
                      className={`px-4 py-3.5 flex items-center justify-between text-left transition-colors duration-200 cursor-pointer ${
                        active
                          ? "bg-[#07131E] text-white"
                          : "bg-white text-[#07131E] hover:bg-[#F4F5F7]"
                      }`}
                    >
                      <span className="text-base font-semibold">{branch.name}</span>
                      <span
                        className={`text-sm tabular-nums ${
                          active ? "text-[#9FB0C2]" : "text-[#4A5868]"
                        }`}
                      >
                        {branch.prefix}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <dl className="border-t border-[#07131E]/12 pt-5 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-[#4A5868]">Invoice prefix</dt>
                <dd className="font-semibold text-[#07131E] tabular-nums">
                  {activeBranch.prefix}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#4A5868]">Billing currency</dt>
                <dd className="font-semibold text-[#07131E]">
                  {activeBranch.currency}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#4A5868]">Active staff</dt>
                <dd className="font-semibold text-[#07131E] tabular-nums">
                  {activeBranch.users} seats
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#4A5868]">Monthly volume</dt>
                <dd className="font-semibold text-[#07131E] tabular-nums">
                  {activeBranch.monthlyVolume}
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-7 p-6 sm:p-10 space-y-5">
            <div className="flex items-center gap-2.5">
              <Shield className="w-5 h-5 text-[#C93412]" />
              <h3 className="text-base font-semibold text-[#07131E]">
                Role-based permission matrix ({activeBranch.name})
              </h3>
            </div>
            <div className="overflow-x-auto border border-[#07131E]/12">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F4F5F7] border-b border-[#07131E]/12 text-sm font-semibold text-[#07131E]">
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Dispatch</th>
                    <th className="py-3 px-4">Rate sheets</th>
                    <th className="py-3 px-4">General ledger</th>
                    <th className="py-3 px-4">Session revoke</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#07131E]/10 text-sm">
                  {activeBranch.permissions.map((perm) => (
                    <tr key={perm.role}>
                      <td className="py-3 px-4 font-semibold text-[#07131E]">
                        {perm.role}
                      </td>
                      {[perm.dispatch, perm.rates, perm.ledger, perm.revoke].map(
                        (allowed, i) => (
                          <td key={i} className="py-3 px-4">
                            {allowed ? (
                              <Check className="w-4 h-4 text-[#C93412]" />
                            ) : (
                              <span className="text-[#4A5868]">-</span>
                            )}
                          </td>
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
