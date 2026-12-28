import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { JsonLd } from "@/components/seo/JsonLd";
import { getFaqSchema, type FaqItem } from "@/lib/seo";

interface ToolSeoSectionProps {
  heading: string;
  faqs: FaqItem[];
  ctaTitle?: string;
  ctaDescription?: string;
}

export function ToolSeoSection({
  heading,
  faqs,
  ctaTitle = "Automate your entire courier & cargo operation",
  ctaDescription = "Import carrier rate sheets, manage remote-area surcharges, track shipments live, and run built-in double-entry accounting in Proxima Smart Solutions.",
}: ToolSeoSectionProps) {
  return (
    <section className="w-full bg-white dark:bg-slate-950 border-t border-slate-200/80 dark:border-slate-800 py-12 px-4 sm:px-6 lg:px-8">
      <JsonLd data={getFaqSchema(faqs)} />
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mb-4">
            {heading}
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
            {faqs.map((faq) => (
              <details key={faq.question} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  <span>{faq.question}</span>
                  <span className="shrink-0 text-slate-400 transition-transform group-open:rotate-45 text-lg leading-none">
                    +
                  </span>
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 dark:bg-slate-900 border border-slate-800 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <h3 className="text-lg font-bold text-white">{ctaTitle}</h3>
            <p className="text-sm text-slate-300">{ctaDescription}</p>
          </div>
          <Link
            href="/auth/signup"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0057FF] hover:bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors shrink-0 whitespace-nowrap"
          >
            Start Free Trial
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
