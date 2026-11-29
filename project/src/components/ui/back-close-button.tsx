"use client";

import { useRouter } from "next/navigation";
import { X } from "lucide-react";

/**
 * Circular close/back button paired alongside ThemeToggle on standalone auth
 * and tracking pages. Navigates back when browser history exists, falling back
 * to `fallbackHref` (default `/`).
 */
export function BackCloseButton({
  fallbackHref = "/",
  className = "",
}: {
  fallbackHref?: string;
  className?: string;
}) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Go back to previous page"
      title="Go back"
      className={`w-10 h-10 rounded-full bg-white/80 dark:bg-white/10 backdrop-blur-md border border-slate-200/80 dark:border-white/20 hover:bg-white dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 transition-all duration-200 hover:scale-110 active:scale-90 flex items-center justify-center shadow-lg cursor-pointer ${className}`}
    >
      <X className="h-4 w-4 stroke-[2.25]" />
    </button>
  );
}
