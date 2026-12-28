import { prisma } from "@/lib/prisma";
import { createHandler, ok } from "@/lib/api/handler";
import {
  getGlobalHsCategories,
  getGlobalHsChapters,
  getGlobalHsSections,
  GLOBAL_HS_CHAPTER_COUNT,
  GLOBAL_HS_SECTION_COUNT,
  GLOBAL_HS_TOTAL,
  GLOBAL_HS_VERSION,
  mergeOrgAndGlobalHsCodes,
  searchHsCatalog,
} from "@/lib/hscodes/globalHsCatalog";
import { getPublicToolsFlags, resolvePublicCatalogOrgId } from "@/lib/publicToolsConfig";

export const GET = createHandler(
  {
    auth: "none",
    rateLimit: { requests: 60, windowMs: 60_000 },
    errorMessage: "Failed to search HS codes",
  },
  async ({ searchParams }) => {
    const flags = await getPublicToolsFlags();
    if (!flags.hsCodeEnabled) {
      return ok({ success: false, error: "HS Code Checker is currently disabled." }, 403);
    }

    const isMetaOnly = searchParams.get("meta") === "1";
    const orgId = await resolvePublicCatalogOrgId("hsCode");

    const orgRows = orgId
      ? await prisma.hsCode.findMany({
          where: { organizationId: orgId },
          select: { code: true, description: true, category: true, active: true },
        })
      : [];

    const { merged, orgActiveCount, customCount } = mergeOrgAndGlobalHsCodes(orgRows);

    const categorySet = new Set<string>(getGlobalHsCategories());
    for (const r of merged) {
      if (r.category) categorySet.add(r.category);
    }
    const categories = Array.from(categorySet).sort((a, b) => a.localeCompare(b));

    if (isMetaOnly) {
      return ok({
        success: true,
        version: GLOBAL_HS_VERSION,
        totalCatalog: merged.length,
        globalTotal: GLOBAL_HS_TOTAL,
        sectionsCount: GLOBAL_HS_SECTION_COUNT,
        chaptersCount: GLOBAL_HS_CHAPTER_COUNT,
        orgActiveCount,
        customCount,
        sections: getGlobalHsSections(),
        chapters: getGlobalHsChapters(),
        categories,
      });
    }

    const query = (searchParams.get("q") || "").trim();
    const category = (searchParams.get("category") || "all").trim();
    const chapter = (searchParams.get("chapter") || "all").trim();
    const section = (searchParams.get("section") || "all").trim();
    const sortRaw = (searchParams.get("sort") || "relevance").trim();
    const sort: "relevance" | "code_asc" | "code_desc" =
      sortRaw === "code_asc" || sortRaw === "code_desc" ? sortRaw : "relevance";
    const page = parseInt(searchParams.get("page") || "1", 10) || 1;
    const limit = parseInt(searchParams.get("limit") || "24", 10) || 24;

    const searchResult = searchHsCatalog(merged, {
      query,
      category,
      chapter,
      section,
      sort,
      page,
      limit,
    });

    return ok({
      success: true,
      version: GLOBAL_HS_VERSION,
      totalCatalog: merged.length,
      globalTotal: GLOBAL_HS_TOTAL,
      orgActiveCount,
      customCount,
      query,
      category,
      chapter,
      section,
      sort,
      categories,
      results: searchResult.items,
      bestMatch: searchResult.bestMatch,
      total: searchResult.total,
      page: searchResult.page,
      limit: searchResult.limit,
      totalPages: searchResult.totalPages,
      chaptersCovered: searchResult.chaptersCovered,
      chapterFacets: searchResult.chapterFacets,
      categoryFacets: searchResult.categoryFacets,
    });
  }
);
