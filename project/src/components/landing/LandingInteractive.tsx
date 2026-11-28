"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Search, Check, Plus, Send, ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import type { FaqItem } from "@/lib/seo";

export type PublicPlan = {
  id: number;
  code: string;
  name: string;
  priceMonthly: number;
  currency: string;
  maxUsers: number;
  maxShipmentsPerMonth: number;
  description: string;
  featuresList: string[];
  yearlyDiscountPercent: number;
};

export function QuickTrackForm() {
  const router = useRouter();
  const [bookingId, setBookingId] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = bookingId.trim();
    if (!trimmed) {
      router.push("/tracking");
      return;
    }
    router.push(`/tracking?bookingId=${encodeURIComponent(trimmed)}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full max-w-xl"
      role="search"
      aria-label="Track a shipment by booking ID"
    >
      <div className="relative flex-1">
        <Search className="w-4 h-4 text-[#9FB0C2] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          type="text"
          value={bookingId}
          onChange={(e) => setBookingId(e.target.value)}
          placeholder="Booking ID (e.g. 420001)"
          aria-label="Booking ID"
          className="h-12 pl-11 pr-4 rounded-md bg-[#10202E]/90 border-white/20 text-base text-white placeholder:text-[#9FB0C2] tabular-nums focus-visible:ring-[#C93412]"
        />
      </div>
      <Button
        type="submit"
        className="h-12 px-6 rounded-md bg-white text-[#07131E] hover:bg-[#F4F5F7] text-base font-semibold shrink-0 cursor-pointer transition-colors duration-200"
      >
        Track shipment
      </Button>
    </form>
  );
}

const FREE_TRIAL_FEATURES = [
  "Full shipment booking & tracking",
  "Customer & vendor portals",
  "Invoice PDF & waybill generation",
  "No credit card required",
];

export function PricingSectionClient({ plans }: { plans: PublicPlan[] }) {
  const [annual, setAnnual] = useState(false);

  const formatMoney = (amount: number, currency: string) => {
    const rounded = Math.round(amount);
    if (currency === "USD") return `$${rounded.toLocaleString()}`;
    if (currency === "EUR") return `€${rounded.toLocaleString()}`;
    if (currency === "GBP") return `£${rounded.toLocaleString()}`;
    return `${currency} ${rounded.toLocaleString()}`;
  };

  const totalCards = 1 + plans.length;
  const desktopGridColsClass =
    totalCards >= 5
      ? "lg:grid-cols-5"
      : totalCards === 4
        ? "lg:grid-cols-4"
        : totalCards === 3
          ? "lg:grid-cols-3"
          : "lg:grid-cols-2";

  return (
    <div>
      {/* Connected Segmented Billing Control */}
      <div className="flex justify-start sm:justify-center mb-10">
        <div
          role="radiogroup"
          aria-label="Billing interval"
          className="inline-flex items-center gap-1 rounded-full border border-[#07131E]/15 bg-[#F4F5F7] p-1 shadow-xs"
        >
          <button
            type="button"
            role="radio"
            aria-checked={!annual}
            onClick={() => setAnnual(false)}
            className={`px-5 py-2 text-sm font-semibold rounded-full transition-all duration-200 cursor-pointer ${
              !annual
                ? "bg-[#07131E] text-white shadow-sm"
                : "text-[#4A5868] hover:text-[#07131E]"
            }`}
          >
            Monthly billing
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={annual}
            onClick={() => setAnnual(true)}
            className={`inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-full transition-all duration-200 cursor-pointer ${
              annual
                ? "bg-[#07131E] text-white shadow-sm"
                : "text-[#4A5868] hover:text-[#07131E]"
            }`}
          >
            <span>Annual</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tracking-tight transition-colors ${
                annual
                  ? "bg-[#C93412] text-white"
                  : "bg-[#C93412]/10 text-[#C93412]"
              }`}
            >
              Save 20%
            </span>
          </button>
        </div>
      </div>

      {/* 5-Column Pricing Grid */}
      <div
        className={`grid grid-cols-1 md:grid-cols-2 ${desktopGridColsClass} gap-4 xl:gap-5 items-stretch`}
      >
        {/* Free Trial Tier */}
        <div className="relative flex flex-col justify-between rounded-2xl border border-dashed border-[#07131E]/25 bg-[#F8FAFC] p-5 xl:p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#07131E]/40 hover:bg-white hover:shadow-[0_16px_36px_-14px_rgba(7,19,30,0.12)]">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold tracking-tight text-[#07131E]">
                14-day free trial
              </h3>
              <span className="shrink-0 rounded-full bg-[#07131E]/8 px-2.5 py-0.5 text-[11px] font-semibold text-[#07131E]">
                Trial
              </span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#4A5868] min-h-[3.5rem]">
              Explore the complete courier and cargo platform with zero upfront
              commitment.
            </p>
            <div className="mt-5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="font-display text-[1.55rem] xl:text-[1.85rem] 2xl:text-[2.1rem] leading-[1.05] tracking-[-0.03em] font-bold text-[#07131E] tabular-nums whitespace-nowrap">
                {formatMoney(0, plans[0]?.currency || "PKR")}
              </span>
              <span className="text-xs font-medium text-[#4A5868]">
                / 14 days
              </span>
            </div>
            <p className="mt-1.5 min-h-[1.25rem] text-xs font-medium text-[#4A5868]/85">
              No card required
            </p>
            <div className="my-5 border-t border-[#07131E]/10" />
            <ul className="space-y-2.5 text-sm text-[#07131E]/90">
              {FREE_TRIAL_FEATURES.map((feature) => (
                <li key={feature} className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#C93412]/10 text-[#C93412]">
                    <Check className="h-2.5 w-2.5 stroke-[2.75]" />
                  </span>
                  <span className="leading-snug">{feature}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-7">
            <Link
              href="/auth/signup"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#07131E]/20 bg-white hover:bg-[#07131E] hover:border-[#07131E] py-2.5 px-4 text-sm font-semibold text-[#07131E] hover:text-white transition-all duration-200 shadow-xs"
            >
              <span>Start free trial</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* Paid Tiers */}
        {plans.map((plan) => {
          const isPopular = plan.code === "growth" || plan.code === "business";
          const displayPrice = annual
            ? plan.priceMonthly * (1 - plan.yearlyDiscountPercent / 100)
            : plan.priceMonthly;

          return (
            <div
              key={plan.code}
              className={`relative flex flex-col justify-between rounded-2xl p-5 xl:p-6 transition-all duration-300 ${
                isPopular
                  ? "overflow-hidden border border-[#C93412]/50 bg-gradient-to-b from-[#0C1D2E] via-[#07131E] to-[#050D15] text-white shadow-[0_22px_48px_-14px_rgba(7,19,30,0.48)] ring-1 ring-[#C93412]/25 hover:-translate-y-1.5"
                  : "border border-[#07131E]/12 bg-white text-[#07131E] shadow-[0_2px_14px_-4px_rgba(7,19,30,0.06)] hover:-translate-y-1 hover:border-[#07131E]/25 hover:shadow-[0_18px_38px_-14px_rgba(7,19,30,0.14)]"
              }`}
            >
              {isPopular && (
                <>
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#C93412] via-[#FF5A36] to-[#C93412]"
                    aria-hidden="true"
                  />
                  <div
                    className="pointer-events-none absolute -top-24 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-[#C93412]/15 blur-2xl"
                    aria-hidden="true"
                  />
                </>
              )}

              <div className="relative">
                <div className="flex items-center justify-between gap-2">
                  <h3
                    className={`text-base font-bold tracking-tight capitalize ${
                      isPopular ? "text-white" : "text-[#07131E]"
                    }`}
                  >
                    {plan.name}
                  </h3>
                  {isPopular && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#C93412] px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm">
                      <Sparkles className="h-2.5 w-2.5" />
                      Popular
                    </span>
                  )}
                </div>
                <p
                  className={`mt-2 text-sm leading-relaxed min-h-[3.5rem] ${
                    isPopular ? "text-[#9FB0C2]" : "text-[#4A5868]"
                  }`}
                >
                  {plan.description}
                </p>
                <div className="mt-5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span
                    className={`font-display text-[1.55rem] xl:text-[1.85rem] 2xl:text-[2.1rem] leading-[1.05] tracking-[-0.03em] font-bold tabular-nums whitespace-nowrap ${
                      isPopular ? "text-white" : "text-[#07131E]"
                    }`}
                  >
                    {formatMoney(displayPrice, plan.currency)}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      isPopular ? "text-[#9FB0C2]" : "text-[#4A5868]"
                    }`}
                  >
                    / month
                  </span>
                </div>
                <div className="mt-1.5 min-h-[1.25rem]">
                  {annual ? (
                    <p
                      className={`text-xs font-medium tabular-nums flex items-center gap-1.5 ${
                        isPopular ? "text-[#D4DFEA]" : "text-[#4A5868]"
                      }`}
                    >
                      <span className="line-through opacity-60">
                        {formatMoney(plan.priceMonthly, plan.currency)}
                      </span>
                      <span
                        className={
                          isPopular
                            ? "text-[#FF8A70] font-semibold"
                            : "text-[#C93412] font-semibold"
                        }
                      >
                        Save {plan.yearlyDiscountPercent}% annually
                      </span>
                    </p>
                  ) : (
                    <p
                      className={`text-xs font-medium ${
                        isPopular ? "text-[#9FB0C2]/80" : "text-[#4A5868]/85"
                      }`}
                    >
                      Billed monthly
                    </p>
                  )}
                </div>

                <div
                  className={`my-5 border-t ${
                    isPopular ? "border-white/12" : "border-[#07131E]/10"
                  }`}
                />
                <ul
                  className={`space-y-2.5 text-sm ${
                    isPopular ? "text-[#D4DFEA]" : "text-[#07131E]/90"
                  }`}
                >
                  {plan.featuresList.map((feature, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                          isPopular
                            ? "bg-[#C93412]/25 text-[#FF7A59]"
                            : "bg-[#C93412]/10 text-[#C93412]"
                        }`}
                      >
                        <Check className="h-2.5 w-2.5 stroke-[2.75]" />
                      </span>
                      <span className="leading-snug">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="relative mt-7">
                <Link
                  href="/auth/signup"
                  className={`group inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-sm font-semibold transition-all duration-200 ${
                    isPopular
                      ? "bg-[#C93412] hover:bg-[#AD2B0E] text-white shadow-md shadow-[#C93412]/30"
                      : "bg-[#07131E] hover:bg-[#10202E] text-white"
                  }`}
                >
                  <span>Choose {plan.name}</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function FaqAccordion({ faqs }: { faqs: FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="border-t border-[#07131E]/15 divide-y divide-[#07131E]/15 border-b">
      {faqs.map((item, idx) => {
        const isOpen = openIndex === idx;
        const cleanAnswer = item.answer.replace(/—/g, ", ");
        return (
          <div key={item.question}>
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : idx)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between gap-6 py-5 text-left text-[#07131E] hover:text-[#C93412] transition-colors duration-200 cursor-pointer"
            >
              <span className="text-base font-semibold">{item.question}</span>
              <Plus
                className={`w-5 h-5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isOpen ? "rotate-45 text-[#C93412]" : "text-[#4A5868]"
                }`}
              />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="content"
                  initial={
                    shouldReduceMotion ? { opacity: 1 } : { height: 0, opacity: 0 }
                  }
                  animate={{ height: "auto", opacity: 1 }}
                  exit={
                    shouldReduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }
                  }
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <div className="pb-6 pr-8 text-base text-[#4A5868] leading-[1.6] max-w-[65ch]">
                    {cleanAnswer}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

const DEMO_SERVICES = [
  "Platform Demo",
  "Multi-Branch Enterprise Setup",
  "Rate & Accounting Migration",
  "Custom Carrier Integration",
  "General Inquiry",
];

export function LandingContactForm() {
  const [formData, setFormData] = useState({
    company: "",
    name: "",
    phone: "",
    email: "",
    service: "",
    message: "",
  });
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !formData.name.trim() ||
      !formData.email.trim() ||
      !formData.message.trim()
    ) {
      toast.error("Please fill in Name, Email and Message.");
      return;
    }
    if (!privacyAccepted) {
      toast.error("Please accept the privacy policy.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: formData.company || undefined,
          name: formData.name,
          phone: formData.phone || undefined,
          email: formData.email,
          service: formData.service || undefined,
          message: formData.message,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(
          data.error || "Failed to send. Please try again or email us directly."
        );
        return;
      }
      toast.success("Thank you for your message! Our team will reach out shortly.");
      setFormData({
        company: "",
        name: "",
        phone: "",
        email: "",
        service: "",
        message: "",
      });
      setPrivacyAccepted(false);
    } catch {
      toast.error("Failed to send. Please try again or email us directly.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label
            htmlFor="landing-company"
            className="text-sm font-medium text-[#07131E]"
          >
            Company
          </Label>
          <Input
            id="landing-company"
            name="company"
            value={formData.company}
            onChange={handleChange}
            placeholder="Your courier company"
            className="h-11 rounded-md border-[#07131E]/20 bg-white text-base text-[#07131E] placeholder:text-[#4A5868]/70"
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="landing-name"
            className="text-sm font-medium text-[#07131E]"
          >
            Name *
          </Label>
          <Input
            id="landing-name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Your full name"
            required
            className="h-11 rounded-md border-[#07131E]/20 bg-white text-base text-[#07131E] placeholder:text-[#4A5868]/70"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label
            htmlFor="landing-phone"
            className="text-sm font-medium text-[#07131E]"
          >
            Phone
          </Label>
          <Input
            id="landing-phone"
            name="phone"
            type="tel"
            value={formData.phone}
            onChange={handleChange}
            placeholder="+92 300 000 0000"
            className="h-11 rounded-md border-[#07131E]/20 bg-white text-base text-[#07131E] placeholder:text-[#4A5868]/70 tabular-nums"
          />
        </div>
        <div className="space-y-1.5">
          <Label
            htmlFor="landing-email"
            className="text-sm font-medium text-[#07131E]"
          >
            Work email *
          </Label>
          <Input
            id="landing-email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="you@company.com"
            required
            className="h-11 rounded-md border-[#07131E]/20 bg-white text-base text-[#07131E] placeholder:text-[#4A5868]/70"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm font-medium text-[#07131E]">Topic</Label>
        <Select
          value={formData.service}
          onValueChange={(value) =>
            setFormData((prev) => ({ ...prev, service: value }))
          }
        >
          <SelectTrigger className="w-full h-11 rounded-md border-[#07131E]/20 bg-white text-base text-[#07131E]">
            <SelectValue placeholder="Select an inquiry topic" />
          </SelectTrigger>
          <SelectContent className="bg-white text-[#07131E] border-[#07131E]/15">
            {DEMO_SERVICES.map((topic) => (
              <SelectItem key={topic} value={topic}>
                {topic}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label
          htmlFor="landing-message"
          className="text-sm font-medium text-[#07131E]"
        >
          Message *
        </Label>
        <Textarea
          id="landing-message"
          name="message"
          value={formData.message}
          onChange={handleChange}
          placeholder="Tell us about your shipment volume, branches, or onboarding goals."
          rows={4}
          required
          className="rounded-md border-[#07131E]/20 bg-white text-base text-[#07131E] placeholder:text-[#4A5868]/70"
        />
      </div>

      <div className="flex items-start gap-2.5">
        <Checkbox
          id="landing-privacy"
          checked={privacyAccepted}
          onCheckedChange={(v) => setPrivacyAccepted(!!v)}
          className="mt-1 border-[#07131E]/30 data-[state=checked]:bg-[#C93412] data-[state=checked]:border-[#C93412]"
        />
        <label
          htmlFor="landing-privacy"
          className="text-sm text-[#4A5868] cursor-pointer leading-relaxed"
        >
          I agree to the processing of my inquiry in accordance with the{" "}
          <Link
            href="/privacy"
            className="text-[#07131E] underline underline-offset-4 hover:text-[#C93412] font-medium transition-colors duration-200"
          >
            Privacy policy
          </Link>
          .
        </label>
      </div>

      <Button
        type="submit"
        disabled={loading}
        className="w-full h-12 rounded-md bg-[#C93412] hover:bg-[#AD2B0E] text-white text-base font-semibold cursor-pointer transition-colors duration-200"
      >
        {loading ? (
          "Sending..."
        ) : (
          <>
            <Send className="w-4 h-4 mr-2" />
            Request demo or send message
          </>
        )}
      </Button>
    </form>
  );
}
