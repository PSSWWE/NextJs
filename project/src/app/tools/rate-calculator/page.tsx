"use client";

import { motion } from "framer-motion";
import PublicRateCompareContent from "@/components/PublicRateCompareContent";
import { PublicToolShell } from "@/components/shared/PublicToolShell";

export default function ToolsRateCalculatorPage() {
  return (
    <PublicToolShell
      breadcrumbLabel="Rate calculator & comparison"
      toolFlag="rateCalculator"
      containerClassName="w-full"
      wrapperClassName="min-h-screen bg-slate-50 py-8 sm:py-10 px-4 sm:px-6"
      breadcrumbClassName="mb-4 text-sm text-slate-500 text-left"
    >
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-6xl mx-auto"
      >
        <div className="text-center mb-7">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight">
            <span className="bg-linear-to-r from-[#0057FF] to-sky-500 bg-clip-text text-transparent">
              Rate Calculation
            </span>{" "}
            <span className="text-slate-800">&amp; Comparison</span>
          </h1>
          <p className="text-slate-500 mt-2 text-sm sm:text-base max-w-2xl mx-auto">
            Compare live international shipping rates, transit windows, multi-currency totals, and
            remote-area status side by side across active courier services.
          </p>
        </div>

        <PublicRateCompareContent />
      </motion.div>
    </PublicToolShell>
  );
}
