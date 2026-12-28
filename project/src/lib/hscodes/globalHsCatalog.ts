import rawData from "@/data/globalHsCodes.json";

export interface GlobalHsSection {
  id: string;
  name: string;
  fullName: string;
}

export interface GlobalHsChapterInfo {
  section: string;
  category: string;
  title: string;
}

export interface GlobalHsDataset {
  version: string;
  sections: GlobalHsSection[];
  chapters: Record<string, GlobalHsChapterInfo>;
  headings: Record<string, string>;
  codes: Array<[string, string, string]>;
}

export interface EnrichedHsCodeItem {
  code: string;
  digits: string;
  description: string;
  category: string;
  chapter: string;
  chapterTitle: string;
  heading: string;
  headingTitle: string;
  section: string;
  sectionName: string;
  sectionFullName: string;
  level: number;
  source: "custom" | "global";
}

export interface BaseHsRecord {
  code: string;
  description: string;
  category: string;
  source?: "custom" | "global";
}

export interface HsFacetCount {
  value: string;
  label: string;
  count: number;
}

const dataset = rawData as unknown as GlobalHsDataset;

const SECTION_BY_ID = new Map<string, GlobalHsSection>(
  dataset.sections.map((s) => [s.id, s])
);

const GLOBAL_BASE_RECORDS: BaseHsRecord[] = dataset.codes.map(([code, description, ch]) => ({
  code,
  description,
  category: dataset.chapters[ch]?.category || "General",
  source: "global",
}));

const GLOBAL_CODE_SET = new Set<string>(dataset.codes.map(([code]) => code));

export const GLOBAL_HS_VERSION = dataset.version;
export const GLOBAL_HS_TOTAL = dataset.codes.length;
export const GLOBAL_HS_CHAPTER_COUNT = Object.keys(dataset.chapters).length;
export const GLOBAL_HS_SECTION_COUNT = dataset.sections.length;

export function getGlobalHsSections(): GlobalHsSection[] {
  return dataset.sections;
}

export function getGlobalHsChapters(): Array<{
  code: string;
  title: string;
  section: string;
  category: string;
}> {
  return Object.entries(dataset.chapters)
    .map(([code, info]) => ({
      code,
      title: info.title,
      section: info.section,
      category: info.category,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

export function getGlobalHsCategories(): string[] {
  return dataset.sections.map((s) => s.name);
}

export function getGlobalHsBaseRecords(): BaseHsRecord[] {
  return GLOBAL_BASE_RECORDS;
}

export function getGlobalHsSeedRows(organizationId: number): Array<{
  organizationId: number;
  code: string;
  description: string;
  category: string;
  active: boolean;
}> {
  return GLOBAL_BASE_RECORDS.map((item) => ({
    organizationId,
    code: item.code,
    description: item.description,
    category: item.category,
    active: true,
  }));
}

export function normalizeHsDigits(raw: string): string {
  return String(raw ?? "").replace(/\D/g, "");
}

export function to8DigitHsDigits(raw: string): string {
  const digits = normalizeHsDigits(raw);
  if (digits.length === 6) return `${digits}00`;
  return digits;
}

export function formatHsDisplay(raw: string): string {
  const digits = normalizeHsDigits(raw);
  if (digits.length === 6) return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.00`;
  if (digits.length === 8) return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6, 8)}`;
  if (digits.length === 10) {
    return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6, 8)}.${digits.slice(8, 10)}`;
  }
  return String(raw ?? "").trim();
}

export function enrichHsCodeItem(item: BaseHsRecord): EnrichedHsCodeItem {
  const digits = to8DigitHsDigits(item.code);
  const formatted = formatHsDisplay(item.code) || item.code;
  const chapter = digits.slice(0, 2);
  const heading = digits.slice(0, 4);
  const chapterInfo = dataset.chapters[chapter];
  const sectionObj = chapterInfo ? SECTION_BY_ID.get(chapterInfo.section) : undefined;
  const headingTitle = dataset.headings[heading] || "";

  return {
    code: formatted,
    digits,
    description: item.description,
    category: item.category || chapterInfo?.category || "General",
    chapter,
    chapterTitle: chapterInfo?.title || "",
    heading,
    headingTitle,
    section: chapterInfo?.section || "",
    sectionName: sectionObj?.name || item.category || "General",
    sectionFullName: sectionObj?.fullName || "",
    level: digits.length >= 10 ? 10 : digits.length >= 8 ? 8 : digits.length >= 6 ? 6 : digits.length >= 4 ? 4 : 2,
    source: item.source ?? (GLOBAL_CODE_SET.has(formatted) ? "global" : "custom"),
  };
}

export function countExistingGlobalCodes(existingCodes: Iterable<string>): number {
  let count = 0;
  for (const code of existingCodes) {
    if (GLOBAL_CODE_SET.has(formatHsDisplay(code))) count++;
  }
  return count;
}

export function mergeOrgAndGlobalHsCodes(
  orgRows: Array<{ code: string; description: string; category: string; active: boolean }>
): {
  merged: BaseHsRecord[];
  orgActiveCount: number;
  customCount: number;
} {
  const byFormatted = new Map<string, BaseHsRecord>();
  const disabledFormatted = new Set<string>();
  let orgActiveCount = 0;
  let customCount = 0;

  for (const row of orgRows) {
    const key = formatHsDisplay(row.code) || row.code.trim();
    if (!row.active) {
      disabledFormatted.add(key);
      continue;
    }
    orgActiveCount++;
    const isGlobal = GLOBAL_CODE_SET.has(key);
    if (!isGlobal) customCount++;
    byFormatted.set(key, {
      code: row.code,
      description: row.description,
      category: row.category || "General",
      source: isGlobal ? "global" : "custom",
    });
  }

  for (const g of GLOBAL_BASE_RECORDS) {
    if (disabledFormatted.has(g.code)) continue;
    if (!byFormatted.has(g.code)) {
      byFormatted.set(g.code, g);
    }
  }

  return {
    merged: Array.from(byFormatted.values()),
    orgActiveCount,
    customCount,
  };
}

const COMMON_SYNONYMS: Record<string, string[]> = {
  laptop: ["automatic data processing", "portable", "computer"],
  laptops: ["automatic data processing", "portable", "computer"],
  computer: ["automatic data processing"],
  phone: ["telephone", "smartphone", "cellular"],
  mobile: ["telephone", "cellular", "wireless"],
  shoes: ["footwear"],
  shoe: ["footwear"],
  sneakers: ["footwear", "sports"],
  medicine: ["medicament", "pharmaceutical"],
  medicines: ["medicament", "pharmaceutical"],
  drug: ["medicament", "pharmaceutical"],
  tshirt: ["t-shirt", "jersey"],
  clothes: ["garment", "apparel", "clothing"],
  shirt: ["shirt", "t-shirt", "blouse"],
  jewelry: ["jewellery"],
  car: ["motor vehicle"],
  auto: ["motor vehicle"],
  battery: ["accumulator", "battery"],
  batteries: ["accumulator", "battery"],
  cosmetics: ["beauty", "make-up", "skin care"],
  makeup: ["beauty", "make-up"],
};

export function searchHsCatalog(
  records: BaseHsRecord[],
  options: {
    query?: string;
    category?: string;
    chapter?: string;
    section?: string;
    sort?: "relevance" | "code_asc" | "code_desc";
    page?: number;
    limit?: number;
  }
): {
  items: EnrichedHsCodeItem[];
  bestMatch: EnrichedHsCodeItem | null;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  chaptersCovered: number;
  chapterFacets: HsFacetCount[];
  categoryFacets: HsFacetCount[];
} {
  const query = (options.query || "").trim();
  const qLower = query.toLowerCase();
  const qDigits = normalizeHsDigits(query);
  const tokens = qLower
    .split(/[\s,;/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1);
  const expandedTokens = Array.from(
    new Set([
      ...tokens,
      ...tokens.flatMap((t) => COMMON_SYNONYMS[t] ?? []),
    ])
  );

  const categoryFilter = options.category && options.category !== "all" ? options.category.trim().toLowerCase() : "";
  const chapterFilter = options.chapter && options.chapter !== "all" ? options.chapter.trim().padStart(2, "0") : "";
  const sectionFilter = options.section && options.section !== "all" ? options.section.trim().toUpperCase() : "";
  const sort = options.sort || "relevance";
  const limit = Math.min(100, Math.max(1, Number(options.limit) || 24));
  const requestedPage = Math.max(1, Number(options.page) || 1);

  const preFiltered: Array<{ item: EnrichedHsCodeItem; score: number }> = [];

  for (const raw of records) {
    const item = enrichHsCodeItem(raw);

    if (categoryFilter && item.category.toLowerCase() !== categoryFilter && item.sectionName.toLowerCase() !== categoryFilter) {
      continue;
    }
    if (sectionFilter && item.section.toUpperCase() !== sectionFilter) {
      continue;
    }

    let score = 1;
    if (query) {
      score = 0;
      const codeLower = item.code.toLowerCase();
      const descLower = item.description.toLowerCase();
      const chTitleLower = item.chapterTitle.toLowerCase();
      const hdTitleLower = item.headingTitle.toLowerCase();
      const catLower = item.category.toLowerCase();

      if (codeLower === qLower || (qDigits.length >= 4 && item.digits === qDigits)) score += 160;
      else if (codeLower.startsWith(qLower) || (qDigits.length >= 2 && item.digits.startsWith(qDigits))) score += 110;
      else if (codeLower.includes(qLower) || (qDigits.length >= 3 && item.digits.includes(qDigits))) score += 70;

      if (descLower === qLower) score += 140;
      else if (descLower.startsWith(qLower)) score += 90;
      else if (descLower.includes(qLower)) score += 65;

      if (hdTitleLower.includes(qLower)) score += 40;
      if (chTitleLower.includes(qLower)) score += 25;
      if (catLower.includes(qLower)) score += 20;

      if (expandedTokens.length > 0) {
        let tokenHits = 0;
        for (const t of expandedTokens) {
          const tDigits = normalizeHsDigits(t);
          if (descLower.includes(t)) {
            score += 18;
            tokenHits++;
          } else if (hdTitleLower.includes(t)) {
            score += 11;
            tokenHits++;
          } else if (chTitleLower.includes(t)) {
            score += 7;
            tokenHits++;
          } else if (catLower.includes(t)) {
            score += 5;
            tokenHits++;
          } else if (tDigits.length >= 2 && item.digits.startsWith(tDigits)) {
            score += 16;
            tokenHits++;
          }
        }
        if (tokens.length > 1 && tokenHits >= tokens.length) score += 40;
      }

      if (score === 0) continue;
    }

    preFiltered.push({ item, score });
  }

  // Compute facets before chapter filter so users can switch between matching chapters
  const chapterMap = new Map<string, number>();
  const categoryMap = new Map<string, number>();
  for (const { item } of preFiltered) {
    if (item.chapter) chapterMap.set(item.chapter, (chapterMap.get(item.chapter) ?? 0) + 1);
    if (item.category) categoryMap.set(item.category, (categoryMap.get(item.category) ?? 0) + 1);
  }

  const chapterFacets: HsFacetCount[] = Array.from(chapterMap.entries())
    .map(([ch, count]) => ({
      value: ch,
      label: `Ch ${ch} · ${dataset.chapters[ch]?.title || ""}`.trim(),
      count,
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
    .slice(0, 12);

  const categoryFacets: HsFacetCount[] = Array.from(categoryMap.entries())
    .map(([cat, count]) => ({ value: cat, label: cat, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const finalMatches = chapterFilter
    ? preFiltered.filter(({ item }) => item.chapter === chapterFilter)
    : preFiltered;

  finalMatches.sort((a, b) => {
    if (sort === "code_asc") return a.item.code.localeCompare(b.item.code);
    if (sort === "code_desc") return b.item.code.localeCompare(a.item.code);
    return b.score - a.score || a.item.code.localeCompare(b.item.code);
  });

  const total = finalMatches.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * limit;
  const items = finalMatches.slice(offset, offset + limit).map((x) => x.item);

  const bestMatch = query && finalMatches.length > 0 ? finalMatches[0].item : null;

  return {
    items,
    bestMatch,
    total,
    page,
    limit,
    totalPages,
    chaptersCovered: chapterMap.size,
    chapterFacets,
    categoryFacets,
  };
}
