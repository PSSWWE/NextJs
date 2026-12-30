"use client";

import { motion } from "framer-motion";
import DutyTaxEstimatorContent from "@/components/DutyTaxEstimatorContent";
import { PublicToolShell } from "@/components/shared/PublicToolShell";

export default function DutyTaxEstimatorPage() {
  return (
    <PublicToolShell
      breadcrumbLabel="Duty & taxes estimator"
      toolFlag="dutyTax"
      containerClassName="w-full"
      wrapperClassName="min-h-screen bg-slate-50 py-4 sm:py-5 px-4 sm:px-6"
      breadcrumbClassName="mb-2 text-sm text-slate-500 text-left"
    >
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-6xl mx-auto"
      >
        <div className="text-center mb-4">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight">
            <span className="bg-linear-to-r from-[#0057FF] to-teal-500 bg-clip-text text-transparent">
              Duty &amp; Taxes
            </span>{" "}
            <span className="text-slate-800">Estimator</span>
          </h1>
          <p className="text-slate-500 mt-1 text-sm sm:text-base max-w-4xl mx-auto">
            Estimate customs duties, VAT/GST, de minimis exemptions, MPF/HMF fees, Incoterms payer
            liability, and total landed cost per SKU across global trade lanes.
          </p>
        </div>

        <DutyTaxEstimatorContent />
      </motion.div>
    </PublicToolShell>
  );
}
