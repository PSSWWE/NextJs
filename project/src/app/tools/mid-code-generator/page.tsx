"use client";

import { motion } from "framer-motion";
import MidCodeGeneratorContent from "@/components/MidCodeGeneratorContent";
import { PublicToolShell } from "@/components/shared/PublicToolShell";

export default function MidCodeGeneratorPage() {
  return (
    <PublicToolShell
      breadcrumbLabel="MID code generator"
      toolFlag="midCode"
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
              Manufacturer Identification Code
            </span>{" "}
            <span className="text-slate-800">(MID) Generator</span>
          </h1>
          <p className="text-slate-500 mt-1.5 text-sm sm:text-base max-w-3xl mx-auto">
            Generate compliant U.S. CBP Manufacturer Identification Codes for any country, with
            Canadian province mapping, rule-by-rule breakdown, and bulk CSV export.
          </p>
        </div>

        <MidCodeGeneratorContent />
      </motion.div>
    </PublicToolShell>
  );
}
