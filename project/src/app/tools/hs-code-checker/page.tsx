"use client";

import { motion } from "framer-motion";
import HsCodeCheckerContent from "@/components/HsCodeCheckerContent";
import { PublicToolShell } from "@/components/shared/PublicToolShell";

export default function HsCodeCheckerPage() {
  return (
    <PublicToolShell
      breadcrumbLabel="HS code checker"
      toolFlag="hsCode"
      containerClassName="w-full"
      wrapperClassName="min-h-screen bg-slate-50 py-6 sm:py-8 px-4 sm:px-6"
      breadcrumbClassName="mb-3 text-sm text-slate-500 text-left"
    >
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-6xl mx-auto"
      >
        <div className="text-center mb-6">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight">
            <span className="bg-linear-to-r from-[#0057FF] to-sky-500 bg-clip-text text-transparent">
              HS Code
            </span>{" "}
            <span className="text-slate-800">Checker</span>
          </h1>
          <p className="text-slate-500 mt-1.5 text-sm sm:text-base max-w-2xl mx-auto">
            Search the global Harmonized System (WCO HS 2022) tariff catalog by product keyword,
            chapter, or 8-digit code for accurate commercial invoices and customs clearance.
          </p>
        </div>

        <HsCodeCheckerContent publicView />
      </motion.div>
    </PublicToolShell>
  );
}
