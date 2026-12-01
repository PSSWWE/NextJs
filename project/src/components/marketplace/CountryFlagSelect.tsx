"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Country } from "country-state-city";
import { Check, ChevronDown, Search } from "lucide-react";

const ALL_COUNTRIES = Country.getAllCountries();

export function findCountryByName(name: string) {
  const normalized = name.trim().toLowerCase();
  return ALL_COUNTRIES.find((c) => c.name.toLowerCase() === normalized) ?? null;
}

export function CountryFlagSelect({
  value,
  onValueChange,
  placeholder = "Select country",
  className = "",
}: {
  value: string;
  onValueChange: (countryName: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selectedCountry = useMemo(
    () => findCountryByName(value),
    [value]
  );

  const filteredCountries = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ALL_COUNTRIES;
    return ALL_COUNTRIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.isoCode.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
        aria-expanded={open}
        className="w-full h-9 px-2.5 rounded-lg border border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm text-[#0B1F3A] dark:text-slate-100 flex items-center justify-between gap-2 hover:border-blue-300 dark:hover:border-zinc-600 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          {selectedCountry ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://flagcdn.com/w40/${selectedCountry.isoCode.toLowerCase()}.png`}
                srcSet={`https://flagcdn.com/w80/${selectedCountry.isoCode.toLowerCase()}.png 2x`}
                alt={selectedCountry.name}
                className="w-5 h-3.5 object-cover rounded-[2px] border border-slate-200 dark:border-zinc-700 shrink-0"
              />
              <span className="truncate font-medium">{selectedCountry.name}</span>
            </>
          ) : (
            <span className="truncate text-slate-400">
              {value || placeholder}
            </span>
          )}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1.5 w-full min-w-[240px] rounded-xl border border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xl z-50 overflow-hidden">
          <div className="p-2 border-b border-blue-100 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search country..."
                className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs text-[#0B1F3A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0057FF]/30"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100/80 dark:divide-zinc-800/70">
            {filteredCountries.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                No countries found
              </div>
            ) : (
              filteredCountries.map((country) => {
                const isSelected =
                  selectedCountry?.isoCode === country.isoCode;
                return (
                  <button
                    key={country.isoCode}
                    type="button"
                    onClick={() => {
                      onValueChange(country.name);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`w-full px-3 py-2 text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-blue-50 dark:bg-blue-950/50 text-[#0057FF] dark:text-sky-300 font-semibold"
                        : "text-[#0B1F3A] dark:text-slate-200 hover:bg-[#F5F9FF] dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://flagcdn.com/w40/${country.isoCode.toLowerCase()}.png`}
                        srcSet={`https://flagcdn.com/w80/${country.isoCode.toLowerCase()}.png 2x`}
                        alt={country.name}
                        loading="lazy"
                        className="w-5 h-3.5 object-cover rounded-[2px] border border-slate-200 dark:border-zinc-700 shrink-0"
                      />
                      <span className="truncate">{country.name}</span>
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[#0057FF] dark:text-sky-400 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
