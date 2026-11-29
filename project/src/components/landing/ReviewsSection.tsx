"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Globe2, Loader2, MessageSquarePlus, Shuffle, Star, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CustomerReview, ReviewSummary } from "@/lib/reviews";

const COUNTRY_OPTIONS = [
  { label: "Pakistan", code: "PK" },
  { label: "United Arab Emirates", code: "AE" },
  { label: "United Kingdom", code: "GB" },
  { label: "United States", code: "US" },
  { label: "Canada", code: "CA" },
  { label: "Germany", code: "DE" },
  { label: "Spain", code: "ES" },
  { label: "Malaysia", code: "MY" },
  { label: "Nigeria", code: "NG" },
  { label: "Saudi Arabia", code: "SA" },
  { label: "Australia", code: "AU" },
  { label: "Singapore", code: "SG" },
  { label: "Other", code: "" },
];

const SERVICE_OPTIONS = [
  "Rate Cards & Zones",
  "Public Tracking",
  "Multi-Branch ERP",
  "Double-Entry Accounting",
  "Air & Sea Cargo",
];

const RATING_LABELS: Record<number, string> = {
  1: "Needs improvement",
  2: "Fair",
  3: "Good",
  4: "Very good",
  5: "Excellent",
};

const AVATAR_TONES = [
  "bg-blue-100 text-[#0057FF]",
  "bg-indigo-100 text-indigo-700",
  "bg-sky-100 text-sky-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ReviewsSection({
  initialReviews,
  initialSummary,
}: {
  initialReviews: CustomerReview[];
  initialSummary: ReviewSummary;
}) {
  const shouldReduceMotion = useReducedMotion();
  const [reviews, setReviews] = useState<CustomerReview[]>(initialReviews);
  const [summary, setSummary] = useState<ReviewSummary>(initialSummary);
  const [ratingFilter, setRatingFilter] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("Pakistan");
  const [customCountry, setCustomCountry] = useState("");
  const [city, setCity] = useState("");
  const [serviceUsed, setServiceUsed] = useState("Rate Cards & Zones");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const filteredReviews = useMemo(() => {
    if (ratingFilter === null) return reviews;
    return reviews.filter((r) => Math.round(r.rating) === ratingFilter);
  }, [reviews, ratingFilter]);

  const visibleReviews = showAll ? filteredReviews : filteredReviews.slice(0, 6);

  const handleShuffle = () => {
    setReviews((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const countryName =
      selectedCountry === "Other" ? customCountry.trim() : selectedCountry;
    const countryMeta = COUNTRY_OPTIONS.find((c) => c.label === selectedCountry);

    if (name.trim().length < 2) {
      toast.error("Please enter your name.");
      return;
    }
    if (!countryName || countryName.length < 2) {
      toast.error("Please select or enter your country.");
      return;
    }
    if (comment.trim().length < 10) {
      toast.error("Please write at least 10 characters for your review.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          role: role.trim(),
          company: company.trim(),
          city: city.trim(),
          country: countryName,
          countryCode: countryMeta?.code ?? "",
          rating,
          serviceUsed,
          comment: comment.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to submit review.");
        return;
      }

      if (Array.isArray(data.reviews)) setReviews(data.reviews);
      if (data.summary) setSummary(data.summary);

      toast.success("Thank you for sharing your review!");
      setName("");
      setCompany("");
      setRole("");
      setCity("");
      setCustomCountry("");
      setComment("");
      setRating(5);
      setRatingFilter(null);
      setFormOpen(false);
    } catch {
      toast.error("Unable to submit review right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const activeStars = hoverRating ?? rating;

  return (
    <div className="space-y-8">
      {/* Header + Rating Summary Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#0057FF]">
              <span className="h-[2px] w-5 bg-[#0057FF]" aria-hidden="true" />
              Customer Reviews &amp; Ratings
            </span>
            <h2 className="font-display font-bold text-[#0B1F3A] text-[clamp(1.85rem,3.2vw,2.75rem)] leading-[1.08] tracking-[-0.03em]">
              Trusted by courier teams across borders.
            </h2>
            <p className="text-sm sm:text-base text-[#475569] leading-[1.6] max-w-[54ch]">
              Real feedback from freight coordinators, parcel dispatchers, and
              accounting teams operating PSS worldwide.
            </p>
          </div>

          {/* Filter + Action Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRatingFilter(null)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                ratingFilter === null
                  ? "bg-[#0057FF] text-white shadow-xs"
                  : "bg-white border border-blue-200/80 text-[#475569] hover:text-[#0B1F3A] hover:border-blue-300"
              }`}
            >
              All ({summary.totalCount})
            </button>
            {[5, 4, 3].map((stars) => {
              const count = summary.breakdown[stars as 1 | 2 | 3 | 4 | 5] ?? 0;
              if (count === 0 && ratingFilter !== stars) return null;
              return (
                <button
                  key={stars}
                  type="button"
                  onClick={() =>
                    setRatingFilter((prev) => (prev === stars ? null : stars))
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    ratingFilter === stars
                      ? "bg-[#0057FF] text-white shadow-xs"
                      : "bg-white border border-blue-200/80 text-[#475569] hover:text-[#0B1F3A] hover:border-blue-300"
                  }`}
                >
                  <span>{stars}</span>
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  <span className="opacity-80">({count})</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 rounded-full border border-blue-200/80 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1F3A] hover:border-[#0057FF] hover:text-[#0057FF] transition-all active:scale-95 cursor-pointer"
              title="Randomize review order"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Shuffle</span>
            </button>

            <button
              type="button"
              onClick={() => setFormOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0B1F3A] hover:bg-[#0057FF] px-4 py-1.5 text-xs font-semibold text-white transition-all active:scale-95 cursor-pointer shadow-xs"
            >
              {formOpen ? (
                <>
                  <X className="w-3.5 h-3.5" />
                  <span>Close form</span>
                </>
              ) : (
                <>
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Write a review</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Aggregate Rating Card */}
        <div className="lg:col-span-5 rounded-2xl border border-blue-200/80 bg-white p-5 sm:p-6 shadow-[0_10px_30px_-14px_rgba(11,31,58,0.1)] flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#0B1F3A] tabular-nums">
                  {summary.averageRating.toFixed(1)}
                </span>
                <span className="text-sm font-semibold text-[#475569]">/ 5.0</span>
              </div>
              <div className="flex items-center gap-1 mt-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 ${
                      n <= Math.round(summary.averageRating)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-200"
                    }`}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-xs text-[#475569]">
                Based on <span className="font-semibold text-[#0B1F3A]">{summary.totalCount}</span> customer reviews
              </p>
            </div>

            <div className="inline-flex flex-col items-end text-right">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200/80 px-3 py-1 text-xs font-semibold text-[#0057FF]">
                <Globe2 className="w-3.5 h-3.5" />
                {summary.countriesCount} Countries
              </span>
              <span className="text-[11px] text-[#475569] mt-1.5">
                Verified dispatch teams
              </span>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-blue-100">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = summary.breakdown[star as 1 | 2 | 3 | 4 | 5] ?? 0;
              const pct =
                summary.totalCount > 0 ? Math.round((count / summary.totalCount) * 100) : 0;
              return (
                <button
                  key={star}
                  type="button"
                  onClick={() =>
                    setRatingFilter((prev) => (prev === star ? null : star))
                  }
                  className="w-full flex items-center gap-2.5 text-xs group cursor-pointer"
                >
                  <span className="w-7 text-left font-semibold text-[#0B1F3A] tabular-nums">
                    {star} ★
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-blue-50 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0057FF] to-sky-400 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-[#475569] tabular-nums group-hover:text-[#0057FF]">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Expandable Review Submission Form */}
      <AnimatePresence initial={false}>
        {formOpen && (
          <motion.div
            key="review-form"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl border border-blue-200 bg-white p-6 sm:p-8 shadow-[0_14px_40px_-14px_rgba(0,87,255,0.14)]"
          >
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-blue-100">
                <div>
                  <h3 className="text-lg font-bold text-[#0B1F3A]">
                    Share your experience with PSS
                  </h3>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    Your rating updates our live customer score immediately.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className="flex items-center gap-1"
                    role="radiogroup"
                    aria-label="Star rating"
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(null)}
                        aria-label={`Rate ${star} out of 5 stars`}
                        className="p-1 transition-transform hover:scale-115 active:scale-95 cursor-pointer"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            star <= activeStars
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-[#0057FF] min-w-[80px]">
                    {RATING_LABELS[activeStars]}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="review-name" className="text-xs font-semibold text-[#0B1F3A]">
                    Your name *
                  </Label>
                  <Input
                    id="review-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Bilal Ahmed"
                    required
                    className="h-10 rounded-lg border-blue-200 bg-[#F8FBFF] text-sm text-[#0B1F3A]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="review-company" className="text-xs font-semibold text-[#0B1F3A]">
                    Company / Role
                  </Label>
                  <Input
                    id="review-company"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g., Horizon Express"
                    className="h-10 rounded-lg border-blue-200 bg-[#F8FBFF] text-sm text-[#0B1F3A]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#0B1F3A]">
                    Country *
                  </Label>
                  <Select value={selectedCountry} onValueChange={setSelectedCountry}>
                    <SelectTrigger className="w-full h-10 rounded-lg border-blue-200 bg-[#F8FBFF] text-sm text-[#0B1F3A]">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent className="bg-white text-[#0B1F3A] border-blue-200">
                      {COUNTRY_OPTIONS.map((c) => (
                        <SelectItem key={c.label} value={c.label}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-[#0B1F3A]">
                    Feature used
                  </Label>
                  <Select value={serviceUsed} onValueChange={setServiceUsed}>
                    <SelectTrigger className="w-full h-10 rounded-lg border-blue-200 bg-[#F8FBFF] text-sm text-[#0B1F3A]">
                      <SelectValue placeholder="Select feature" />
                    </SelectTrigger>
                    <SelectContent className="bg-white text-[#0B1F3A] border-blue-200">
                      {SERVICE_OPTIONS.map((opt) => (
                        <SelectItem key={opt} value={opt}>
                          {opt}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="review-city" className="text-xs font-semibold text-[#0B1F3A]">
                    City (optional)
                  </Label>
                  <Input
                    id="review-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g., Karachi"
                    className="h-10 rounded-lg border-blue-200 bg-[#F8FBFF] text-sm text-[#0B1F3A]"
                  />
                </div>
                {selectedCountry === "Other" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="review-custom-country" className="text-xs font-semibold text-[#0B1F3A]">
                      Country name *
                    </Label>
                    <Input
                      id="review-custom-country"
                      value={customCountry}
                      onChange={(e) => setCustomCountry(e.target.value)}
                      placeholder="Enter your country"
                      required
                      className="h-10 rounded-lg border-blue-200 bg-[#F8FBFF] text-sm text-[#0B1F3A]"
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="review-role" className="text-xs font-semibold text-[#0B1F3A]">
                      Job title (optional)
                    </Label>
                    <Input
                      id="review-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="e.g., Dispatch Manager"
                      className="h-10 rounded-lg border-blue-200 bg-[#F8FBFF] text-sm text-[#0B1F3A]"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="review-comment" className="text-xs font-semibold text-[#0B1F3A]">
                  Your review *
                </Label>
                <Textarea
                  id="review-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How has PSS helped your courier, cargo, or accounting operations?"
                  rows={3}
                  required
                  className="rounded-lg border-blue-200 bg-[#F8FBFF] text-sm text-[#0B1F3A]"
                />
              </div>

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setFormOpen(false)}
                  className="rounded-lg border-blue-200 text-[#0B1F3A] cursor-pointer"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white font-semibold px-6 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Publish review"
                  )}
                </Button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Review Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleReviews.map((item, idx) => {
          const tone = AVATAR_TONES[idx % AVATAR_TONES.length];
          const locationLabel = item.city
            ? `${item.city}, ${item.country}`
            : item.country;

          return (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-blue-200/80 bg-white p-5 sm:p-6 shadow-[0_6px_24px_-12px_rgba(11,31,58,0.08)] hover:-translate-y-0.5 hover:border-[#0057FF]/45 hover:shadow-[0_16px_34px_-14px_rgba(0,87,255,0.14)] transition-all duration-200"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-0.5" aria-label={`${item.rating} out of 5 stars`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= item.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-200"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="rounded-full bg-[#F0F6FF] border border-blue-200/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#0057FF] truncate max-w-[160px]">
                    {item.serviceUsed}
                  </span>
                </div>

                <p className="text-sm text-[#334155] leading-[1.65]">
                  &ldquo;{item.comment}&rdquo;
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-blue-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${tone}`}
                  >
                    {getInitials(item.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0B1F3A] truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-[#475569] truncate">
                      {[item.role, item.company].filter(Boolean).join(" · ") ||
                        "Verified Customer"}
                    </p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 shrink-0 rounded-full bg-slate-50 border border-slate-200/80 px-2.5 py-1 text-[11px] font-semibold text-[#0B1F3A]">
                  {item.countryCode && (
                    <span className="text-[#0057FF] font-bold">
                      {item.countryCode}
                    </span>
                  )}
                  <span className="truncate max-w-[110px]">{locationLabel}</span>
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {filteredReviews.length > 6 && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="rounded-full border border-blue-200 bg-white hover:border-[#0057FF] hover:text-[#0057FF] px-5 py-2 text-xs sm:text-sm font-semibold text-[#0B1F3A] transition-colors cursor-pointer shadow-2xs"
          >
            {showAll
              ? "Show fewer reviews"
              : `Show all ${filteredReviews.length} reviews`}
          </button>
        </div>
      )}
    </div>
  );
}
