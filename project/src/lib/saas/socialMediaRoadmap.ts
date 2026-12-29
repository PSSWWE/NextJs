export type SocialPlatformId =
  | "facebook"
  | "instagram"
  | "youtube"
  | "linkedin"
  | "tiktok"
  | "whatsapp";

export type SocialPostStatus = "idea" | "draft" | "scheduled" | "published";

export type SocialContentFormat =
  | "Post"
  | "Reel / Short"
  | "Carousel"
  | "Video"
  | "Story / Poll"
  | "Case Study";

export interface SocialPageConfig {
  id: SocialPlatformId;
  name: string;
  handle: string;
  url: string;
  enabled: boolean;
  followers: number;
  goal: number;
  bio: string;
  notes: string;
  updatedAt: string;
}

export interface SocialPostItem {
  id: string;
  day: number;
  week: 1 | 2 | 3 | 4;
  platform: SocialPlatformId | "all";
  format: SocialContentFormat;
  title: string;
  caption: string;
  hashtags: string;
  ctaUrl: string;
  imageUrl?: string;
  externalPostId?: string;
  publishedAt?: string;
  postTimePkt: string;
  status: SocialPostStatus;
  notes: string;
  updatedAt: string;
}

export type AdCampaignObjective = "traffic" | "whatsapp_leads" | "conversions" | "awareness";
export type AdCampaignStatus = "draft" | "active" | "paused" | "completed";

export interface SocialAdCampaign {
  id: string;
  name: string;
  platform: SocialPlatformId | "meta_both";
  objective: AdCampaignObjective;
  status: AdCampaignStatus;
  currency: string;
  dailyBudget: number;
  spend: number;
  impressions: number;
  clicks: number;
  leads: number;
  signups: number;
  audience: string;
  landingUrl: string;
  adCopy: string;
  startDate: string;
  endDate: string;
  source: "manual" | "meta";
  externalId?: string;
  notes: string;
  updatedAt: string;
}

export interface MetaConnectionPublic {
  graphVersion: string;
  fbPageId: string;
  fbPageName: string;
  igBusinessId: string;
  igUsername: string;
  adAccountId: string;
  hasAccessToken: boolean;
  maskedToken: string;
  lastCheckedAt: string;
  lastSyncAt: string;
}

export interface SocialMediaPayload {
  pages: SocialPageConfig[];
  posts: SocialPostItem[];
  campaigns: SocialAdCampaign[];
  metaConfig: MetaConnectionPublic;
  seoSameAsValue: string;
}

export const PLATFORM_META: Record<
  SocialPlatformId,
  { label: string; badgeCls: string; bestTimePkt: string; cadence: string }
> = {
  facebook: {
    label: "Facebook",
    badgeCls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900",
    bestTimePkt: "1:00 PM & 8:00 PM PKT",
    cadence: "5× / week",
  },
  instagram: {
    label: "Instagram",
    badgeCls: "bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/40 dark:text-pink-300 dark:border-pink-900",
    bestTimePkt: "6:00 PM – 9:00 PM PKT",
    cadence: "4–5× / week + daily Stories",
  },
  youtube: {
    label: "YouTube",
    badgeCls: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900",
    bestTimePkt: "5:00 PM – 8:00 PM PKT",
    cadence: "2 Shorts + 1 Video / week",
  },
  linkedin: {
    label: "LinkedIn",
    badgeCls: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900",
    bestTimePkt: "9:30 AM – 11:30 AM PKT",
    cadence: "3× / week",
  },
  tiktok: {
    label: "TikTok",
    badgeCls: "bg-slate-100 text-slate-800 border-slate-300 dark:bg-zinc-800 dark:text-zinc-200 dark:border-zinc-700",
    bestTimePkt: "7:00 PM – 10:00 PM PKT",
    cadence: "Repurpose YouTube Shorts",
  },
  whatsapp: {
    label: "WhatsApp Channel",
    badgeCls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
    bestTimePkt: "11:00 AM PKT",
    cadence: "2× / week tips + links",
  },
};

export const SOCIAL_PLATFORM_IDS: SocialPlatformId[] = [
  "facebook",
  "instagram",
  "youtube",
  "linkedin",
  "tiktok",
  "whatsapp",
];

export const DEFAULT_SOCIAL_PAGES: SocialPageConfig[] = [
  {
    id: "facebook",
    name: "Facebook Page",
    handle: "@psswwe",
    url: "",
    enabled: false,
    followers: 0,
    goal: 500,
    bio: "All-in-one courier & freight SaaS + free Rate Calculator, Remote Area Lookup, 8-Digit HS Code Checker & Volumetric Calculator.",
    notes: "Pin the launch post & join Pakistani courier/export groups.",
    updatedAt: "",
  },
  {
    id: "instagram",
    name: "Instagram",
    handle: "@psswwe",
    url: "",
    enabled: false,
    followers: 0,
    goal: 500,
    bio: "Smart Logistics & Courier SaaS. Free tools: Rates · Remote Areas · 8-Digit HS Codes · Volumetric Wt. Link: psswwe.com/tools",
    notes: "Use Reels for tool demos + Story polls every week.",
    updatedAt: "",
  },
  {
    id: "youtube",
    name: "YouTube Channel",
    handle: "@psswwe",
    url: "",
    enabled: false,
    followers: 0,
    goal: 200,
    bio: "Quick tutorials on international shipping rates, DHL/FedEx/UPS remote area checks, 8-digit HS codes, volumetric weight & courier ERP workflows.",
    notes: "Cross-post Shorts to Instagram Reels & TikTok.",
    updatedAt: "",
  },
  {
    id: "linkedin",
    name: "LinkedIn Page",
    handle: "proxima-smart-solutions",
    url: "",
    enabled: false,
    followers: 0,
    goal: 250,
    bio: "Cloud courier, cargo & freight management SaaS helping logistics teams automate bookings, rate cards, tracking & double-entry accounting.",
    notes: "Best channel for B2B courier owners & logistics directors.",
    updatedAt: "",
  },
  {
    id: "tiktok",
    name: "TikTok",
    handle: "@psswwe",
    url: "",
    enabled: false,
    followers: 0,
    goal: 500,
    bio: "30-second shipping hacks: rates, HS codes, remote areas & volumetric weight.",
    notes: "Repurpose vertical YouTube Shorts — zero extra filming.",
    updatedAt: "",
  },
  {
    id: "whatsapp",
    name: "WhatsApp Channel",
    handle: "PSS Shipping Tips",
    url: "",
    enabled: false,
    followers: 0,
    goal: 300,
    bio: "Weekly shipping tool updates, tariff tips & courier ERP walkthroughs from Proxima Smart Solutions.",
    notes: "Share direct tool links + trial CTA twice a week.",
    updatedAt: "",
  },
];

export const WEEKLY_STRATEGY: Array<{
  week: 1 | 2 | 3 | 4;
  title: string;
  goal: string;
  focus: string;
  kpiTarget: string;
}> = [
  {
    week: 1,
    title: "Week 1: Foundation & Free Tools Launch",
    goal: "Establish trust, optimize all profiles & announce all 4 free shipping tools.",
    focus: "Profile polish, pinned posts, logo/banner consistency, SEO sameAs linking, first 4 tool spotlights.",
    kpiTarget: "All pages live · 7 posts published · 50+ tool visits",
  },
  {
    week: 2,
    title: "Week 2: Problem → Tool Demos",
    goal: "Show real shipping headaches (hidden surcharges, wrong HS codes, dim weight surprises) solved in 30 seconds.",
    focus: "Screen-recorded Reels/Shorts, step-by-step carousels, Myth vs Fact education, group engagement.",
    kpiTarget: "7 posts published · 25+ saves/shares · 150+ tool visits",
  },
  {
    week: 3,
    title: "Week 3: SaaS ERP & Conversion",
    goal: "Bridge free-tool visitors into PSS SaaS trial users (rate cards, tracking, invoicing, accounting).",
    focus: "Dashboard walkthroughs, before/after Excel vs PSS comparisons, B2B LinkedIn posts, WhatsApp demo invites.",
    kpiTarget: "8 posts published · 10+ demo inquiries · 5+ trial signups",
  },
  {
    week: 4,
    title: "Week 4: Community, Proof & Scale",
    goal: "Review top performers, answer FAQs, showcase workflows & double down on winning formats.",
    focus: "Q&A Shorts, FAQ carousels, founder story, month-end offer post, analytics review for Month 2.",
    kpiTarget: "8 posts published · 15+ leads · Month 2 content plan locked",
  },
];

const TAGS_TOOLS = "#ShippingTools #LogisticsSaaS #CourierSoftware #InternationalShipping #PSSWWE #ProximaSmartSolutions";
const TAGS_EXPORT = "#ExportBusiness #FreightForwarding #HSCode #CustomsClearance #SupplyChain #EcommerceShipping #PSSWWE";
const TAGS_SAAS = "#CourierERP #LogisticsManagement #FreightSoftware #SmallBusinessSaaS #Automation #PSSWWE";

export const DEFAULT_30_DAY_ROADMAP: Omit<SocialPostItem, "updatedAt">[] = [
  // Week 1 — Foundation & Launch
  {
    id: "day-01",
    day: 1,
    week: 1,
    platform: "facebook",
    format: "Post",
    title: "Official Launch: PSS + 4 Free Shipping Tools",
    caption: "Running a courier, cargo, or export business? Stop juggling Excel sheets and manual rate lookups. Proxima Smart Solutions (PSS) is live with 4 free tools: Rate Calculator, Remote Area Lookup, 8-Digit HS Code Checker & Volumetric Weight Calculator.",
    hashtags: TAGS_TOOLS,
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "8:00 PM PKT",
    status: "idea",
    notes: "Pin this post to top of Facebook Page.",
  },
  {
    id: "day-02",
    day: 2,
    week: 1,
    platform: "instagram",
    format: "Reel / Short",
    title: "30-Second Tour of psswwe.com/tools",
    caption: "Check international rates, DHL/FedEx/UPS remote areas, 8-digit HS codes & volumetric weight in one place — 100% free. Link in bio! Save this post for your next shipment.",
    hashtags: TAGS_TOOLS,
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "7:30 PM PKT",
    status: "idea",
    notes: "Screen record all 4 tools in 30 seconds with upbeat captions.",
  },
  {
    id: "day-03",
    day: 3,
    week: 1,
    platform: "youtube",
    format: "Video",
    title: "Full Walkthrough: Free International Shipping Toolkit",
    caption: "In this 3-minute walkthrough, see how to compare live courier rates, check remote-area surcharges, look up 8-digit WCO HS 2022 codes, and calculate chargeable weight using PSS free tools.",
    hashtags: TAGS_TOOLS,
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "6:00 PM PKT",
    status: "idea",
    notes: "Add chapter timestamps in description + links to all 4 tools.",
  },
  {
    id: "day-04",
    day: 4,
    week: 1,
    platform: "facebook",
    format: "Carousel",
    title: "Spotlight #1: Rate Calculation & Comparison",
    caption: "Tired of switching between carrier portals? Compare rates, transit windows, multi-currency totals, and remote-area flags side by side across active courier services in seconds.",
    hashtags: TAGS_TOOLS,
    ctaUrl: "https://psswwe.com/tools/rate-calculator",
    postTimePkt: "1:00 PM PKT",
    status: "idea",
    notes: "Attach 3 screenshots: Step 1 route, Step 2 package dims, comparison cards.",
  },
  {
    id: "day-05",
    day: 5,
    week: 1,
    platform: "instagram",
    format: "Carousel",
    title: "Spotlight #2: Remote Area Lookup (DHL, FedEx, UPS)",
    caption: "One surprise remote-area surcharge can wipe out your margin on an export parcel. Verify any country, city, or postal code across DHL, FedEx & UPS before quoting your customer.",
    hashtags: TAGS_EXPORT,
    ctaUrl: "https://psswwe.com/tools/remote-area-lookup",
    postTimePkt: "8:00 PM PKT",
    status: "idea",
    notes: "Show Standard Area (green) vs Remote Area (amber) result cards.",
  },
  {
    id: "day-06",
    day: 6,
    week: 1,
    platform: "linkedin",
    format: "Post",
    title: "Why We Built Free Tools for Logistics Teams",
    caption: "Courier owners and exporters waste hours every week checking postal codes, HS codes, and volumetric weight. We opened those exact workflows free at psswwe.com/tools so any shipper can quote accurately faster.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "10:30 AM PKT",
    status: "idea",
    notes: "Founder voice — invite logistics owners to comment their biggest daily headache.",
  },
  {
    id: "day-07",
    day: 7,
    week: 1,
    platform: "whatsapp",
    format: "Post",
    title: "Weekly Bookmark: 4 Free Shipping Links",
    caption: "Bookmark these 4 free tools from PSS for daily quoting & customs work: Rate Calculator, Remote Area Lookup, 8-Digit HS Code Checker & Volumetric Calculator.",
    hashtags: "#PSSWWE #ShippingTools",
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "11:00 AM PKT",
    status: "idea",
    notes: "Also share in relevant business contacts/status.",
  },

  // Week 2 — Problem → Tool Demos
  {
    id: "day-08",
    day: 8,
    week: 2,
    platform: "youtube",
    format: "Reel / Short",
    title: "How to Find an 8-Digit HS Code in 10 Seconds",
    caption: "Need an 8-digit HS code for a commercial invoice? Search by product keyword (like cotton t-shirt, laptop, or medicine) across 5,613+ WCO HS 2022 codes in 97 chapters.",
    hashtags: TAGS_EXPORT,
    ctaUrl: "https://psswwe.com/tools/hs-code-checker",
    postTimePkt: "7:00 PM PKT",
    status: "idea",
    notes: "Cross-post vertically to Instagram Reels & TikTok.",
  },
  {
    id: "day-09",
    day: 9,
    week: 2,
    platform: "facebook",
    format: "Post",
    title: "Costly Mistake: Billing Actual vs Volumetric Weight",
    caption: "Sending a lightweight but bulky box? Carriers bill whichever is higher: actual weight or volumetric weight (L × W × H ÷ 5000). Check your chargeable weight BEFORE quoting your client.",
    hashtags: TAGS_TOOLS,
    ctaUrl: "https://psswwe.com/tools/volumetric-calculator",
    postTimePkt: "1:00 PM PKT",
    status: "idea",
    notes: "Use a real example: 40×30×30 cm = 7.2 kg volumetric vs 5 kg actual.",
  },
  {
    id: "day-10",
    day: 10,
    week: 2,
    platform: "instagram",
    format: "Story / Poll",
    title: "Poll: What Delays Your Quotes the Most?",
    caption: "Quick poll for courier & export pros: What slows down your shipping quotes the most? A) Rate sheets B) Remote area checks C) HS codes D) Dim weight math.",
    hashtags: TAGS_TOOLS,
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "6:30 PM PKT",
    status: "idea",
    notes: "DM everyone who votes with the matching direct tool link.",
  },
  {
    id: "day-11",
    day: 11,
    week: 2,
    platform: "instagram",
    format: "Reel / Short",
    title: "6-Digit vs 8-Digit HS Codes Explained",
    caption: "The first 6 digits of an HS code are global (WCO HS 2022). Digits 7–8 are country-specific (Pakistan PCT, EU CN8, US HTS). Always verify national splits before declaring customs.",
    hashtags: TAGS_EXPORT,
    ctaUrl: "https://psswwe.com/tools/hs-code-checker",
    postTimePkt: "8:00 PM PKT",
    status: "idea",
    notes: "Show the Full Breakdown hierarchy modal in the HS Code Checker.",
  },
  {
    id: "day-12",
    day: 12,
    week: 2,
    platform: "facebook",
    format: "Post",
    title: "Don't Eat Remote-Area Surcharges!",
    caption: "Ever quoted a standard rate only to get billed a remote-area fee on your vendor invoice? Run a 3-second check across DHL, FedEx & UPS before confirming any booking.",
    hashtags: TAGS_EXPORT,
    ctaUrl: "https://psswwe.com/tools/remote-area-lookup",
    postTimePkt: "8:00 PM PKT",
    status: "idea",
    notes: "Post inside 2–3 relevant freight/export Facebook groups with helpful tone (no spam).",
  },
  {
    id: "day-13",
    day: 13,
    week: 2,
    platform: "linkedin",
    format: "Carousel",
    title: "5 Checks Every Exporter Should Run Before Booking",
    caption: "1) Chargeable weight 2) Remote area status 3) Accurate 8-digit HS code 4) Multi-carrier rate & transit comparison 5) Commercial invoice match. Save this checklist for your ops team.",
    hashtags: TAGS_EXPORT,
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "10:00 AM PKT",
    status: "idea",
    notes: "Upload as clean 6-slide PDF carousel on LinkedIn.",
  },
  {
    id: "day-14",
    day: 14,
    week: 2,
    platform: "tiktok",
    format: "Reel / Short",
    title: "Calculate CBM & Chargeable Weight in 15 Seconds",
    caption: "Express 5000 vs Air 6000 vs Ground 4000 vs Sea LCL 1000 — compare all carrier ratios on one screen.",
    hashtags: TAGS_TOOLS,
    ctaUrl: "https://psswwe.com/tools/volumetric-calculator",
    postTimePkt: "8:30 PM PKT",
    status: "idea",
    notes: "Repurpose screen recording from YouTube/Instagram.",
  },

  // Week 3 — SaaS ERP & Conversion
  {
    id: "day-15",
    day: 15,
    week: 3,
    platform: "facebook",
    format: "Post",
    title: "Excel vs Cloud Courier ERP (PSS)",
    caption: "Outgrowing spreadsheets? PSS replaces scattered rate files, manual invoices, and WhatsApp tracking updates with one multi-branch cloud workspace — bookings, live tracking, vendor bills & double-entry accounting.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com/auth/signup",
    postTimePkt: "1:00 PM PKT",
    status: "idea",
    notes: "Side-by-side graphic: 'Before (Excel + WhatsApp)' vs 'After (PSS Cloud)'.",
  },
  {
    id: "day-16",
    day: 16,
    week: 3,
    platform: "youtube",
    format: "Video",
    title: "Inside PSS: Multi-Carrier Rate Cards & Delivery Times",
    caption: "See how courier agencies upload Excel vendor rate sheets, link custom delivery windows (3–4 BD, 4–5 BD, 5–6 BD), and quote customers accurately in seconds.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com",
    postTimePkt: "6:00 PM PKT",
    status: "idea",
    notes: "Walkthrough of Services & Statuses + Rate Calculator.",
  },
  {
    id: "day-17",
    day: 17,
    week: 3,
    platform: "instagram",
    format: "Carousel",
    title: "Dashboard Tour: Manage Every Shipment Lifecycle",
    caption: "From Booked → In Transit → Delivered with instant KPI counts, total value tracking, PDF invoices & customer tracking links — all under your own company brand.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com/auth/signup",
    postTimePkt: "7:30 PM PKT",
    status: "idea",
    notes: "Show clean blurred-data screenshot of Shipments dashboard.",
  },
  {
    id: "day-18",
    day: 18,
    week: 3,
    platform: "linkedin",
    format: "Post",
    title: "Why Double-Entry Accounting Matters for Couriers",
    caption: "Revenue looks great until vendor bills and unpaid invoices pile up. PSS automatically posts every shipment invoice, payment, and vendor charge to your ledger so profit per shipment is always clear.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com",
    postTimePkt: "10:30 AM PKT",
    status: "idea",
    notes: "Target courier owners, finance leads, and cargo agency partners.",
  },
  {
    id: "day-19",
    day: 19,
    week: 3,
    platform: "facebook",
    format: "Post",
    title: "Offer: Book a Free 10-Min Live Demo",
    caption: "Want to see PSS running with your own carrier rate sheets and logo? Comment 'DEMO' or start your free trial at psswwe.com — we'll help you set up your workspace.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com/auth/signup",
    postTimePkt: "8:00 PM PKT",
    status: "idea",
    notes: "Reply promptly to every comment/message within 15 minutes.",
  },
  {
    id: "day-20",
    day: 20,
    week: 3,
    platform: "instagram",
    format: "Reel / Short",
    title: "Live Branded Tracking Portal Demo",
    caption: "Stop answering 'Where is my parcel?' all day. Give customers a clean self-service tracking page branded with your logo and live milestones.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com/tracking",
    postTimePkt: "8:00 PM PKT",
    status: "idea",
    notes: "Show searching a tracking number on psswwe.com/tracking.",
  },
  {
    id: "day-21",
    day: 21,
    week: 3,
    platform: "whatsapp",
    format: "Post",
    title: "Trial Reminder + Free Onboarding Help",
    caption: "Haven't tried PSS yet? Start your free trial this week and send us one sample rate card — we'll show you how instant multi-vendor quoting works.",
    hashtags: "#PSSWWE #CourierSoftware",
    ctaUrl: "https://psswwe.com/auth/signup",
    postTimePkt: "11:00 AM PKT",
    status: "idea",
    notes: "Include direct WhatsApp inquiry contact.",
  },
  {
    id: "day-22",
    day: 22,
    week: 3,
    platform: "youtube",
    format: "Reel / Short",
    title: "Compare Shipping Rates in 2 Steps",
    caption: "Step 1: Enter From & To. Step 2: Add package weight & dimensions. Instantly compare carrier rates, delivery times & remote-area flags side by side.",
    hashtags: TAGS_TOOLS,
    ctaUrl: "https://psswwe.com/tools/rate-calculator",
    postTimePkt: "7:00 PM PKT",
    status: "idea",
    notes: "Show Individual/Business toggle & Import flip checkbox.",
  },

  // Week 4 — Community, Proof & Scale
  {
    id: "day-23",
    day: 23,
    week: 4,
    platform: "facebook",
    format: "Case Study",
    title: "Workflow Story: Quote to Invoice in Under 2 Minutes",
    caption: "Check remote area → verify chargeable weight → pick best vendor rate → book shipment → send tracking & PDF invoice. What used to take 20 minutes across 4 apps takes under 2 minutes in PSS.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com",
    postTimePkt: "1:00 PM PKT",
    status: "idea",
    notes: "Use visual 5-step flow diagram.",
  },
  {
    id: "day-24",
    day: 24,
    week: 4,
    platform: "instagram",
    format: "Carousel",
    title: "Top 5 Shipping FAQs Answered",
    caption: "How is volumetric weight calculated? Why do remote-area fees apply? What are 8-digit HS codes? How do multi-branch permissions work? Swipe through our quick FAQ guide.",
    hashtags: TAGS_EXPORT,
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "7:30 PM PKT",
    status: "idea",
    notes: "Pull real questions asked in comments/DMs over Weeks 1–3.",
  },
  {
    id: "day-25",
    day: 25,
    week: 4,
    platform: "linkedin",
    format: "Post",
    title: "Multi-Branch Courier Teams: Role-Based Control",
    caption: "Give staff booking access, accountants ledger visibility, and owners full profit analytics — all inside an isolated cloud workspace. Ready to modernize your branches?",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com/auth/signup",
    postTimePkt: "10:00 AM PKT",
    status: "idea",
    notes: "Focus on security, branch separation & permission controls.",
  },
  {
    id: "day-26",
    day: 26,
    week: 4,
    platform: "youtube",
    format: "Video",
    title: "Full Q&A + How to Set Up Your First Workspace",
    caption: "Walk through signup, uploading your first rate/zone sheet, linking delivery times, syncing 5,613 global 8-digit HS codes, and creating your first shipment.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com/auth/signup",
    postTimePkt: "6:00 PM PKT",
    status: "idea",
    notes: "Keep under 6 minutes; link timestamps in description.",
  },
  {
    id: "day-27",
    day: 27,
    week: 4,
    platform: "tiktok",
    format: "Reel / Short",
    title: "3 Tools Every E-Commerce Exporter Needs",
    caption: "Before shipping your next international order: check Remote Area, HS Code & Volumetric Weight — all free at psswwe.com/tools.",
    hashtags: TAGS_EXPORT,
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "8:30 PM PKT",
    status: "idea",
    notes: "Quick talking-head or kinetic text + screen recording.",
  },
  {
    id: "day-28",
    day: 28,
    week: 4,
    platform: "facebook",
    format: "Post",
    title: "Ask Us Anything: Shipping, Customs & Courier Tech",
    caption: "Drop your toughest question about volumetric ratios, HS codes, remote areas, or running a courier agency below — our team will reply with practical answers & direct tool links.",
    hashtags: TAGS_TOOLS,
    ctaUrl: "https://psswwe.com/tools",
    postTimePkt: "8:00 PM PKT",
    status: "idea",
    notes: "Engagement booster before month-end close.",
  },
  {
    id: "day-29",
    day: 29,
    week: 4,
    platform: "instagram",
    format: "Reel / Short",
    title: "Month 1 Recap: 4 Free Tools + Live Trial",
    caption: "One month, 4 free global shipping tools, and a full courier ERP ready for your team. Try PSS free today at psswwe.com.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com/auth/signup",
    postTimePkt: "7:30 PM PKT",
    status: "idea",
    notes: "Highlight top saved post & thank early supporters.",
  },
  {
    id: "day-30",
    day: 30,
    week: 4,
    platform: "facebook",
    format: "Post",
    title: "Month-End CTA + Plan Month 2",
    caption: "Closing out Month 1! If your courier or cargo business is still on spreadsheets, start a free 7-day trial at psswwe.com/auth/signup and tell us which tool or feature you want to see next.",
    hashtags: TAGS_SAAS,
    ctaUrl: "https://psswwe.com/auth/signup",
    postTimePkt: "8:00 PM PKT",
    status: "idea",
    notes: "Review insights (reach, clicks, saves, trials) and update follower counts in Super Admin.",
  },
];

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function buildSeoSameAsValue(pages: SocialPageConfig[]): string {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const p of pages) {
    if (!p.enabled) continue;
    const u = p.url.trim();
    if (!u || !isSafeHttpUrl(u)) continue;
    if (!seen.has(u)) {
      seen.add(u);
      urls.push(u);
    }
  }
  return urls.join(",");
}

export function buildUtmUrl(input: {
  baseUrl: string;
  source: string;
  medium: string;
  campaign: string;
  content?: string;
}): string {
  const raw = input.baseUrl.trim();
  if (!raw || !isSafeHttpUrl(raw)) return "";
  try {
    const parsed = new URL(raw);
    if (input.source.trim()) parsed.searchParams.set("utm_source", input.source.trim());
    if (input.medium.trim()) parsed.searchParams.set("utm_medium", input.medium.trim());
    if (input.campaign.trim()) {
      parsed.searchParams.set(
        "utm_campaign",
        input.campaign.trim().toLowerCase().replace(/\s+/g, "_")
      );
    }
    if (input.content?.trim()) {
      parsed.searchParams.set(
        "utm_content",
        input.content.trim().toLowerCase().replace(/\s+/g, "_")
      );
    }
    return parsed.toString();
  } catch {
    return "";
  }
}

export function computeCampaignMetrics(c: Pick<
  SocialAdCampaign,
  "impressions" | "clicks" | "spend" | "leads" | "signups"
>): {
  ctrPct: number;
  cpc: number;
  cpl: number;
  conversionPct: number;
} {
  const ctrPct = c.impressions > 0 ? Number(((c.clicks / c.impressions) * 100).toFixed(2)) : 0;
  const cpc = c.clicks > 0 ? Number((c.spend / c.clicks).toFixed(2)) : 0;
  const cpl = c.leads > 0 ? Number((c.spend / c.leads).toFixed(2)) : 0;
  const conversionPct = c.leads > 0 ? Number(((c.signups / c.leads) * 100).toFixed(1)) : 0;
  return { ctrPct, cpc, cpl, conversionPct };
}

export const STARTER_AD_CAMPAIGNS: Omit<SocialAdCampaign, "updatedAt">[] = [
  {
    id: "camp-tools-traffic",
    name: "Free Shipping Tools — Cold Traffic (PK)",
    platform: "meta_both",
    objective: "traffic",
    status: "draft",
    currency: "PKR",
    dailyBudget: 1500,
    spend: 0,
    impressions: 0,
    clicks: 0,
    leads: 0,
    signups: 0,
    audience: "Lahore, Karachi, Islamabad, Faisalabad, Sialkot · Age 23–55 · Courier, DHL, FedEx, UPS, Logistics, Export",
    landingUrl: "https://psswwe.com/tools/rate-calculator?utm_source=meta&utm_medium=paid&utm_campaign=tools_launch",
    adCopy: "Stop checking shipping rates, remote areas & 8-digit HS codes on 4 different websites. Use all 4 PSS shipping tools 100% free today.",
    startDate: "",
    endDate: "",
    source: "manual",
    notes: "70% of test budget. Pause creative if CTR < 1% after 5 days.",
  },
  {
    id: "camp-whatsapp-demo",
    name: "Courier ERP — WhatsApp Live Demo Leads",
    platform: "meta_both",
    objective: "whatsapp_leads",
    status: "draft",
    currency: "PKR",
    dailyBudget: 1000,
    spend: 0,
    impressions: 0,
    clicks: 0,
    leads: 0,
    signups: 0,
    audience: "Pakistan logistics owners, cargo agencies, freight forwarders · Age 25–55",
    landingUrl: "https://psswwe.com/auth/signup?utm_source=meta&utm_medium=paid&utm_campaign=erp_demo",
    adCopy: "Outgrowing Excel & WhatsApp? Manage bookings, vendor rate cards, live branded tracking & double-entry accounting in one cloud workspace. Message us 'DEMO' for a free 10-min setup.",
    startDate: "",
    endDate: "",
    source: "manual",
    notes: "30% of test budget. Reply within 15 minutes during business hours.",
  },
];
