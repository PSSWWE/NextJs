"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Anchor,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileUp,
  Globe2,
  Handshake,
  Languages,
  LayoutGrid,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Navigation,
  Package,
  Paperclip,
  Pencil,
  Phone,
  Plane,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Table2,
  TrainFront,
  Trash2,
  Truck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { BackCloseButton } from "@/components/ui/back-close-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CARGO_TYPES,
  CUSTOMER_SEGMENTS,
  GLOBAL_REGIONS,
  INCOTERMS,
  PRICE_RANGE_TIERS,
  PROVIDER_TYPES,
  RFQ_VISIBILITIES,
  SERVICE_MODES,
  SHIPMENT_STAGES,
  SUPPORTED_CURRENCIES,
  getCustomerSegmentLabel,
  getListingDayInfo,
  getProviderTypeLabel,
  getServiceModeLabel,
  getShipmentStageLabel,
  type MarketplaceSnapshot,
  type PublicInquiry,
  type PublicQuote,
  type PublicVendor,
  type RfqAttachment,
} from "@/lib/marketplace/types";
import {
  convertCurrency,
  formatMoney,
  getDefaultUsdRates,
} from "@/lib/marketplace/currency";
import {
  GLOBAL_TIMEZONES,
  formatIntlDateTime,
  getCountryBusinessProfile,
} from "@/lib/marketplace/international";
import {
  buildWhatsAppRfqUrl,
  matchProvidersForInquiry,
} from "@/lib/marketplace/matching";
import {
  MARKETPLACE_LANGUAGES,
  getMarketplaceDirection,
  getMarketplaceTranslations,
  type MarketplaceLocale,
} from "@/lib/marketplace/i18n";
import MarketplaceAdminPanel from "@/components/marketplace/MarketplaceAdminPanel";
import MarketplaceDashboard from "@/components/marketplace/MarketplaceDashboard";
import MarketplaceNotificationCenter from "@/components/marketplace/MarketplaceNotificationCenter";
import MarketplaceProviderDirectory from "@/components/marketplace/MarketplaceProviderDirectory";
import MarketplaceRfqTable from "@/components/marketplace/MarketplaceRfqTable";
import {
  CitySelect,
  CountryFlagSelect,
  findCountryByName,
} from "@/components/marketplace/CountryFlagSelect";

type MarketplaceTab = "dashboard" | "board" | "vendors" | "post" | "register" | "admin";

function ServiceModeIcon({ mode, className = "w-4 h-4" }: { mode: string; className?: string }) {
  switch (mode) {
    case "AIR_FREIGHT":
      return <Plane className={className} />;
    case "SEA_FCL":
    case "SEA_LCL":
      return <Anchor className={className} />;
    case "ROAD_FREIGHT":
      return <Truck className={className} />;
    case "RAIL_FREIGHT":
      return <TrainFront className={className} />;
    default:
      return <Package className={className} />;
  }
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    OPEN: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70",
    QUOTED:
      "bg-blue-50 text-[#0057FF] border-blue-200 dark:bg-blue-950/50 dark:text-sky-300 dark:border-blue-800/70",
    AWARDED:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70",
    CLOSED:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
        styles[status] ?? styles.OPEN
      }`}
    >
      {status}
    </span>
  );
}

export default function MarketplaceClient({
  initialSnapshot,
  isAuthenticated = false,
  isSuperAdmin = false,
  defaultCompanyName = "",
  defaultEmail = "",
  defaultName = "",
  initialSelectedInquiryId = null,
  initialRfqToken = null,
  initialAcceptQuoteId = null,
}: {
  initialSnapshot: MarketplaceSnapshot;
  isAuthenticated?: boolean;
  isSuperAdmin?: boolean;
  defaultCompanyName?: string;
  defaultEmail?: string;
  defaultName?: string;
  initialSelectedInquiryId?: number | null;
  initialRfqToken?: string | null;
  initialAcceptQuoteId?: number | null;
}) {
  const [snapshot, setSnapshot] = useState<MarketplaceSnapshot>(initialSnapshot);
  const [activeTab, setActiveTab] = useState<MarketplaceTab>("board");
  const [selectedInquiryId, setSelectedInquiryId] = useState<number | null>(
    initialSelectedInquiryId &&
      initialSnapshot.inquiries.some((i) => i.id === initialSelectedInquiryId)
      ? initialSelectedInquiryId
      : (initialSnapshot.inquiries[0]?.id ?? null)
  );

  // Global Localization, Timezone, & Live FX Currency Comparison
  const [locale, setLocale] = useState<MarketplaceLocale>("en");
  const [displayCurrency, setDisplayCurrency] = useState<string>("USD");
  const [timeZone, setTimeZone] = useState<string>("UTC");
  const [liveRates, setLiveRates] = useState<Record<string, number>>(() =>
    getDefaultUsdRates()
  );
  const [fxSource, setFxSource] = useState<"live" | "fallback">("fallback");
  const [quoteViewMode, setQuoteViewMode] = useState<"cards" | "matrix">("cards");
  const [boardLayout, setBoardLayout] = useState<"split" | "table">("split");
  const t = useMemo(() => getMarketplaceTranslations(locale), [locale]);
  const dir = useMemo(() => getMarketplaceDirection(locale), [locale]);

  useEffect(() => {
    try {
      const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detectedTz) setTimeZone(detectedTz);
    } catch {
      // keep UTC
    }
    fetch("/api/marketplace/exchange-rates")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.rates) {
          setLiveRates(data.rates);
          setFxSource(data.source === "live" ? "live" : "fallback");
        }
      })
      .catch(() => {});
  }, []);

  // Board Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<string>("ALL");
  const [customerTypeFilter, setCustomerTypeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [listingDayFilter, setListingDayFilter] = useState<string>("ALL");
  const [quoteSort, setQuoteSort] = useState<"price" | "speed">("price");

  // Directory Search
  const [vendorSearch, setVendorSearch] = useState("");

  // Inquiry Form State
  const [rfqCustomerType, setRfqCustomerType] = useState<"B2B" | "B2C">("B2B");
  const [rfqCustomerSegment, setRfqCustomerSegment] = useState<string>("B2B_ENTERPRISE");
  const [rfqName, setRfqName] = useState(defaultName);
  const [rfqCompany, setRfqCompany] = useState(defaultCompanyName);
  const [rfqEmail, setRfqEmail] = useState(defaultEmail);
  const [rfqPhone, setRfqPhone] = useState("");
  const [rfqMode, setRfqMode] = useState<string>("AIR_FREIGHT");
  const [rfqCargoType, setRfqCargoType] = useState<string>(CARGO_TYPES[0]);
  const [rfqOriginCountry, setRfqOriginCountry] = useState("Pakistan");
  const [rfqOriginCity, setRfqOriginCity] = useState("");
  const [rfqDestCountry, setRfqDestCountry] = useState("United Kingdom");
  const [rfqDestCity, setRfqDestCity] = useState("");
  const [rfqWeight, setRfqWeight] = useState("250");
  const [rfqVolumeCbm, setRfqVolumeCbm] = useState("");
  const [rfqPieces, setRfqPieces] = useState("10");
  const [rfqIncoterm, setRfqIncoterm] = useState<string>("DDP");
  const [rfqTargetDate, setRfqTargetDate] = useState("");
  const [rfqBudget, setRfqBudget] = useState("");
  const [rfqCurrency, setRfqCurrency] = useState("USD");
  const [rfqNotes, setRfqNotes] = useState("");
  const [rfqOriginPostalCode, setRfqOriginPostalCode] = useState("");
  const [rfqDestPostalCode, setRfqDestPostalCode] = useState("");
  const [rfqPickupRequired, setRfqPickupRequired] = useState(true);
  const [rfqDeliveryRequired, setRfqDeliveryRequired] = useState(true);
  const [rfqLengthCm, setRfqLengthCm] = useState("");
  const [rfqWidthCm, setRfqWidthCm] = useState("");
  const [rfqHeightCm, setRfqHeightCm] = useState("");
  const [rfqPreferredDelivery, setRfqPreferredDelivery] = useState("");
  const [rfqExpiresAt, setRfqExpiresAt] = useState("");
  const [rfqVisibility, setRfqVisibility] = useState<"PUBLIC" | "PRIVATE" | "INVITE_ONLY">("PUBLIC");
  const [rfqInsuranceRequired, setRfqInsuranceRequired] = useState(false);
  const [rfqCustomsRequired, setRfqCustomsRequired] = useState(false);
  const [rfqSpecialHandling, setRfqSpecialHandling] = useState("");
  const [rfqAttachments, setRfqAttachments] = useState<RfqAttachment[]>([]);
  const [rfqInvitedVendorIds, setRfqInvitedVendorIds] = useState<number[]>([]);
  const [invitingVendorId, setInvitingVendorId] = useState<number | null>(null);
  const [rfqSubmitting, setRfqSubmitting] = useState(false);

  const computedDimStats = useMemo(() => {
    const l = Number(rfqLengthCm);
    const w = Number(rfqWidthCm);
    const h = Number(rfqHeightCm);
    const pcs = Math.max(1, Number(rfqPieces) || 1);
    const actual = Number(rfqWeight) || 0;
    if (l > 0 && w > 0 && h > 0) {
      const volWeight = Number((((l * w * h) / 5000) * pcs).toFixed(2));
      const cbm = Number((((l * w * h) / 1000000) * pcs).toFixed(4));
      return {
        volWeight,
        chargeableWeight: Math.max(actual, volWeight),
        cbm,
      };
    }
    return null;
  }, [rfqLengthCm, rfqWidthCm, rfqHeightCm, rfqPieces, rfqWeight]);

  // Vendor Quote Submission State
  const [quotePrice, setQuotePrice] = useState("");
  const [quoteCurrency, setQuoteCurrency] = useState("USD");
  const [quoteDaysMin, setQuoteDaysMin] = useState("3");
  const [quoteDaysMax, setQuoteDaysMax] = useState("5");
  const [quoteValidUntil, setQuoteValidUntil] = useState("");
  const [quoteServiceIncluded, setQuoteServiceIncluded] = useState(
    "Door-to-Door DDP + Customs Clearance"
  );
  const [quoteCustoms, setQuoteCustoms] = useState(true);
  const [quoteInsurance, setQuoteInsurance] = useState(false);
  const [quoteNotes, setQuoteNotes] = useState("");
  const [quoteSubmitting, setQuoteSubmitting] = useState(false);
  const [awardingId, setAwardingId] = useState<number | null>(null);
  const [messageText, setMessageText] = useState("");
  const [msgQuoteId, setMsgQuoteId] = useState<string>("NONE");
  const [msgAttachments, setMsgAttachments] = useState<RfqAttachment[]>([]);
  const [messageSubmitting, setMessageSubmitting] = useState(false);

  // Price Negotiation State
  const [negotiateQuoteId, setNegotiateQuoteId] = useState<number | null>(null);
  const [counterPriceInput, setCounterPriceInput] = useState("");
  const [counterNoteInput, setCounterNoteInput] = useState("");
  const [negotiateSubmitting, setNegotiateSubmitting] = useState(false);
  const [reviseQuoteId, setReviseQuoteId] = useState<number | null>(null);
  const [revisePriceInput, setRevisePriceInput] = useState("");
  const [reviseNoteInput, setReviseNoteInput] = useState("");

  // Shipment Journey Update State (Winning Provider / Admin)
  const [journeyStageInput, setJourneyStageInput] = useState("BOOKING_CONFIRMED");
  const [journeyTrackingInput, setJourneyTrackingInput] = useState("");
  const [journeyLocationInput, setJourneyLocationInput] = useState("");
  const [journeyNoteInput, setJourneyNoteInput] = useState("");
  const [journeySubmitting, setJourneySubmitting] = useState(false);

  // Vendor Onboarding State
  const [vCompany, setVCompany] = useState(defaultCompanyName);
  const [vType, setVType] = useState<string>("FREIGHT_FORWARDER");
  const [vCountry, setVCountry] = useState("Pakistan");
  const [vCity, setVCity] = useState("");
  const [vModes, setVModes] = useState<string[]>(["COURIER_PARCEL", "AIR_FREIGHT"]);
  const [vRegions, setVRegions] = useState<string[]>(["South Asia", "Middle East & GCC", "Europe"]);
  const [vEmail, setVEmail] = useState(defaultEmail);
  const [vPhone, setVPhone] = useState("");
  const [vWebsite, setVWebsite] = useState("");
  const [vHeadquarters, setVHeadquarters] = useState("");
  const [vLogoUrl, setVLogoUrl] = useState("");
  const [vRegistrationNumber, setVRegistrationNumber] = useState("");
  const [vYearsInOperation, setVYearsInOperation] = useState("5");
  const [vServiceAvailability, setVServiceAvailability] = useState("24/7 Global Desk");
  const [vPriceRangeTier, setVPriceRangeTier] = useState("MID_MARKET");
  const [vTypicalDeliveryDays, setVTypicalDeliveryDays] = useState("2-5 Days");
  const [vOperatingCountries, setVOperatingCountries] = useState("");
  const [vDescription, setVDescription] = useState("");
  const [vSubmitting, setVSubmitting] = useState(false);

  // Guest Email Verification State (bypassed automatically for signed-in SaaS users)
  const [pendingVerification, setPendingVerification] = useState<{
    target: "inquiry" | "vendor";
    id: number;
    email: string;
    label: string;
  } | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const verificationCardRef = useRef<HTMLDivElement | null>(null);

  // Owner Inquiry Edit / Delete State
  const [editingInquiryId, setEditingInquiryId] = useState<number | null>(null);
  const [editOriginCity, setEditOriginCity] = useState("");
  const [editDestCity, setEditDestCity] = useState("");
  const [editWeightKg, setEditWeightKg] = useState("");
  const [editPieces, setEditPieces] = useState("");
  const [editBudgetMax, setEditBudgetMax] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [deletingInquiryId, setDeletingInquiryId] = useState<number | null>(null);

  // Provider Directory: View Profile & Direct Message State
  const [selectedVendorProfile, setSelectedVendorProfile] = useState<PublicVendor | null>(null);
  const [directMsgVendor, setDirectMsgVendor] = useState<PublicVendor | null>(null);
  const [dmSenderName, setDmSenderName] = useState(defaultName);
  const [dmSenderEmail, setDmSenderEmail] = useState(defaultEmail);
  const [dmSenderCompany, setDmSenderCompany] = useState(defaultCompanyName);
  const [dmSubject, setDmSubject] = useState("");
  const [dmMessage, setDmMessage] = useState("");
  const [dmSending, setDmSending] = useState(false);

  const openDirectMessage = (vendor: PublicVendor) => {
    setDirectMsgVendor(vendor);
    setDmSubject(`Shipping Inquiry for ${vendor.companyName}`);
    setDmMessage("");
  };

  const handleSendDirectMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directMsgVendor) return;
    setDmSending(true);
    try {
      const res = await fetch(`/api/marketplace/vendors/${directMsgVendor.id}/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderName: dmSenderName,
          senderEmail: dmSenderEmail,
          senderCompany: dmSenderCompany,
          subject: dmSubject,
          message: dmMessage,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to send direct message.");
        return;
      }
      toast.success(`Direct message sent to ${directMsgVendor.companyName}!`);
      setDirectMsgVendor(null);
      setDmMessage("");
    } catch {
      toast.error("Failed to send direct message.");
    } finally {
      setDmSending(false);
    }
  };

  const refreshSnapshot = async () => {
    try {
      const res = await fetch("/api/marketplace", { cache: "no-store" });
      if (!res.ok) return;
      const fresh = await res.json();
      if (fresh?.inquiries) {
        setSnapshot(fresh);
      }
    } catch {
      // Ignore transient refresh failure
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (tabParam === "admin" && isSuperAdmin) {
      setActiveTab("admin");
    }
    const inquiryIdParam = params.get("inquiryId");
    if (inquiryIdParam && !Number.isNaN(Number(inquiryIdParam))) {
      setSelectedInquiryId(Number(inquiryIdParam));
      setActiveTab("board");
    }

    const verifyType = params.get("verifyType");
    const token = params.get("token");
    if ((verifyType === "inquiry" || verifyType === "vendor") && token) {
      let active = true;
      void (async () => {
        try {
          const res = await fetch("/api/marketplace/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "verify", type: verifyType, token }),
          });
          const data = await res.json().catch(() => ({}));
          if (!active) return;
          if (!res.ok) {
            toast.error(data.error || "Email verification link is invalid or expired.");
            return;
          }
          if (data.snapshot) setSnapshot(data.snapshot);
          if (data.inquiryId) setSelectedInquiryId(data.inquiryId);
          setActiveTab(verifyType === "vendor" ? "vendors" : "board");
          toast.success(
            verifyType === "inquiry"
              ? `Email verified! Inquiry ${data.referenceCode ?? ""} is now live on the marketplace.`
              : `Email verified! ${data.companyName ?? "Provider profile"} is now live on the marketplace.`
          );
          const url = new URL(window.location.href);
          url.searchParams.delete("verifyType");
          url.searchParams.delete("token");
          window.history.replaceState({}, "", url.toString());
        } catch {
          if (active) toast.error("Failed to verify email link.");
        }
      })();
      return () => {
        active = false;
      };
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    const cv = snapshot.currentVendor;
    if (!cv) return;
    setVCompany(cv.companyName);
    setVType(cv.providerType);
    setVCountry(cv.country);
    setVCity(cv.city);
    if (cv.serviceModes.length > 0) setVModes(cv.serviceModes);
    if (cv.regionsServed.length > 0) setVRegions(cv.regionsServed);
    setVWebsite(cv.website || "");
    setVDescription(cv.description);
  }, [snapshot.currentVendor]);

  useEffect(() => {
    if (!pendingVerification) return;
    requestAnimationFrame(() => {
      verificationCardRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    });
  }, [pendingVerification]);

  const filteredInquiries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.inquiries.filter((inq) => {
      if (modeFilter !== "ALL" && inq.serviceMode !== modeFilter) return false;
      if (customerTypeFilter !== "ALL" && inq.customerType !== customerTypeFilter) return false;
      if (statusFilter !== "ALL" && inq.status !== statusFilter) return false;
      if (listingDayFilter !== "ALL") {
        const info = getListingDayInfo(inq.createdAt);
        if (listingDayFilter === "today" && info.bucket !== "today") return false;
        if (listingDayFilter === "yesterday" && info.bucket !== "yesterday") return false;
        if (
          listingDayFilter === "week" &&
          info.bucket !== "today" &&
          info.bucket !== "yesterday" &&
          info.bucket !== "week"
        ) {
          return false;
        }
        if (
          listingDayFilter === "month" &&
          info.bucket !== "today" &&
          info.bucket !== "yesterday" &&
          info.bucket !== "week" &&
          info.bucket !== "month"
        ) {
          return false;
        }
      }
      if (!q) return true;
      return (
        inq.referenceCode.toLowerCase().includes(q) ||
        inq.originCountry.toLowerCase().includes(q) ||
        inq.originCity.toLowerCase().includes(q) ||
        inq.destinationCountry.toLowerCase().includes(q) ||
        inq.destinationCity.toLowerCase().includes(q) ||
        inq.cargoType.toLowerCase().includes(q) ||
        (inq.companyName ?? "").toLowerCase().includes(q)
      );
    });
  }, [snapshot.inquiries, modeFilter, customerTypeFilter, statusFilter, listingDayFilter, searchQuery]);

  const handleSelectInquiry = (inqId: number) => {
    setSelectedInquiryId(inqId);
    if (!snapshot.currentVendor) return;
    fetch(`/api/marketplace/inquiries/${inqId}/view`, { method: "POST" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.viewCount === "number") {
          setSnapshot((prev) => ({
            ...prev,
            inquiries: prev.inquiries.map((item) =>
              item.id === inqId ? { ...item, viewCount: data.viewCount } : item
            ),
          }));
        }
      })
      .catch(() => {});
  };

  const selectedInquiry: PublicInquiry | null = useMemo(() => {
    if (filteredInquiries.length === 0) return null;
    return (
      filteredInquiries.find((i) => i.id === selectedInquiryId) ??
      filteredInquiries[0]
    );
  }, [filteredInquiries, selectedInquiryId]);

  const sortedQuotes: PublicQuote[] = useMemo(() => {
    if (!selectedInquiry) return [];
    const list = [...selectedInquiry.quotes];
    if (quoteSort === "speed") {
      list.sort((a, b) => a.transitDaysMin - b.transitDaysMin || a.price - b.price);
    } else {
      list.sort((a, b) => a.price - b.price || a.transitDaysMin - b.transitDaysMin);
    }
    return list;
  }, [selectedInquiry, quoteSort]);

  const lowestQuoteId = useMemo(() => {
    if (!selectedInquiry || selectedInquiry.quotes.length === 0) return null;
    return [...selectedInquiry.quotes].sort((a, b) => a.price - b.price)[0]?.id ?? null;
  }, [selectedInquiry]);

  const fastestQuoteId = useMemo(() => {
    if (!selectedInquiry || selectedInquiry.quotes.length === 0) return null;
    return [...selectedInquiry.quotes].sort(
      (a, b) => a.transitDaysMin - b.transitDaysMin
    )[0]?.id ?? null;
  }, [selectedInquiry]);

  const matchedProviders = useMemo(() => {
    if (!selectedInquiry) return [];
    return matchProvidersForInquiry(
      selectedInquiry,
      snapshot.vendors,
      selectedInquiry.invitedVendorEmails
    ).slice(0, 4);
  }, [selectedInquiry, snapshot.vendors]);

  const handleInviteVendor = async (inquiryId: number, vendorId: number) => {
    setInvitingVendorId(vendorId);
    try {
      const res = await fetch(`/api/marketplace/inquiries/${inquiryId}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vendorIds: [vendorId] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to invite provider.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      toast.success("Provider invited and notified via email!");
    } catch {
      toast.error("Failed to invite provider.");
    } finally {
      setInvitingVendorId(null);
    }
  };

  const handleAttachmentUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next: RfqAttachment[] = [...rfqAttachments];
    for (const file of Array.from(files).slice(0, 5 - next.length)) {
      if (file.size > 1024 * 1024) {
        toast.error(`${file.name} exceeds 1 MB limit.`);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(file);
      });
      next.push({ name: file.name, size: file.size, type: file.type, dataUrl });
    }
    setRfqAttachments(next);
  };

  const handleDuplicateInquiry = (inq: PublicInquiry) => {
    setRfqCustomerType(inq.customerType === "B2C" ? "B2C" : "B2B");
    setRfqCustomerSegment(inq.customerSegment || "B2B_ENTERPRISE");
    setRfqMode(inq.serviceMode);
    setRfqCargoType(inq.cargoType);
    setRfqOriginCountry(inq.originCountry);
    setRfqOriginCity(inq.originCity);
    setRfqOriginPostalCode(inq.originPostalCode || "");
    setRfqDestCountry(inq.destinationCountry);
    setRfqDestCity(inq.destinationCity);
    setRfqDestPostalCode(inq.destinationPostalCode || "");
    setRfqWeight(String(inq.weightKg));
    setRfqVolumeCbm(inq.volumeCbm ? String(inq.volumeCbm) : "");
    setRfqPieces(String(inq.pieces));
    setRfqIncoterm(inq.incoterm);
    setRfqCurrency(inq.currency);
    setRfqNotes(inq.notes);
    setRfqVisibility((inq.visibility as "PUBLIC" | "PRIVATE" | "INVITE_ONLY") || "PUBLIC");
    setRfqInsuranceRequired(inq.insuranceRequired);
    setRfqCustomsRequired(inq.customsRequired);
    setRfqSpecialHandling(inq.specialHandling || "");
    setActiveTab("post");
    toast.success(`Duplicated ${inq.referenceCode} into the RFQ form.`);
  };

  const handleUpdateInquiryStatus = async (inquiryId: number, status: "OPEN" | "CANCELLED") => {
    try {
      const res = await fetch(`/api/marketplace/inquiries/${inquiryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to update RFQ status.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      toast.success(status === "OPEN" ? "Draft RFQ published!" : "RFQ cancelled.");
    } catch {
      toast.error("Failed to update RFQ status.");
    }
  };

  const submitInquiry = async (saveAsDraft: boolean) => {
    setRfqSubmitting(true);
    try {
      const res = await fetch("/api/marketplace/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerType: rfqCustomerType,
          customerSegment: rfqCustomerSegment,
          customerName: rfqName,
          companyName: rfqCompany,
          customerEmail: rfqEmail,
          customerPhone: rfqPhone,
          serviceMode: rfqMode,
          cargoType: rfqCargoType,
          originCountry: rfqOriginCountry,
          originCity: rfqOriginCity,
          originPostalCode: rfqOriginPostalCode,
          destinationCountry: rfqDestCountry,
          destinationCity: rfqDestCity,
          destinationPostalCode: rfqDestPostalCode,
          pickupRequired: rfqPickupRequired,
          deliveryRequired: rfqDeliveryRequired,
          weightKg: Number(rfqWeight),
          lengthCm: rfqLengthCm ? Number(rfqLengthCm) : undefined,
          widthCm: rfqWidthCm ? Number(rfqWidthCm) : undefined,
          heightCm: rfqHeightCm ? Number(rfqHeightCm) : undefined,
          volumeCbm: rfqVolumeCbm
            ? Number(rfqVolumeCbm)
            : computedDimStats?.cbm,
          pieces: Number(rfqPieces) || 1,
          incoterm: rfqIncoterm,
          targetDate: rfqTargetDate,
          preferredDeliveryTime: rfqPreferredDelivery,
          expiresAt: rfqExpiresAt,
          visibility: rfqVisibility,
          invitedVendorIds: rfqInvitedVendorIds,
          insuranceRequired: rfqInsuranceRequired,
          customsRequired: rfqCustomsRequired,
          specialHandling: rfqSpecialHandling,
          attachments: rfqAttachments,
          budgetMax: rfqBudget ? Number(rfqBudget) : undefined,
          currency: rfqCurrency,
          notes: rfqNotes,
          saveAsDraft,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to submit shipping inquiry.");
        return;
      }

      if (data.requiresVerification) {
        setPendingVerification({
          target: "inquiry",
          id: data.id,
          email: data.email || rfqEmail,
          label: data.referenceCode || "Your Shipping Inquiry",
        });
        setVerificationCode("");
        toast.success(
          `Verification code sent to ${data.email || rfqEmail}. Enter it below to publish your inquiry live.`
        );
        return;
      }

      if (data.snapshot) setSnapshot(data.snapshot);
      if (data.inquiryId) setSelectedInquiryId(data.inquiryId);
      setActiveTab("board");
      setRfqNotes("");
      toast.success(
        `Inquiry ${data.referenceCode ?? ""} published! Global vendors can now submit quotes.`
      );
    } catch {
      toast.error("Failed to publish shipping inquiry.");
    } finally {
      setRfqSubmitting(false);
    }
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitInquiry(false);
  };

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry) return;
    if (!snapshot.currentVendor) {
      toast.error("Register your logistics company first to submit competitive quotes.");
      setActiveTab("register");
      return;
    }

    setQuoteSubmitting(true);
    try {
      const res = await fetch("/api/marketplace/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiryId: selectedInquiry.id,
          price: Number(quotePrice),
          currency: quoteCurrency,
          transitDaysMin: Number(quoteDaysMin),
          transitDaysMax: Number(quoteDaysMax),
          validUntil: quoteValidUntil,
          serviceIncluded: quoteServiceIncluded,
          customsIncluded: quoteCustoms,
          insuranceIncluded: quoteInsurance,
          notes: quoteNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to submit quote.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      setQuotePrice("");
      setQuoteNotes("");
      toast.success("Quotation submitted to the marketplace!");
    } catch {
      toast.error("Failed to submit quotation.");
    } finally {
      setQuoteSubmitting(false);
    }
  };

  const handleAwardQuote = async (inquiryId: number, quoteId: number) => {
    setAwardingId(quoteId);
    try {
      const res = await fetch(`/api/marketplace/inquiries/${inquiryId}/award`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteId,
          ...(initialRfqToken && initialSelectedInquiryId === inquiryId
            ? { rfqToken: initialRfqToken }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to award quote.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      toast.success("Winning quote accepted! Your shipment inquiry is now awarded.");
    } catch {
      toast.error("Failed to award quote.");
    } finally {
      setAwardingId(null);
    }
  };

  const handleCustomerCounter = async (quote: PublicQuote) => {
    const priceNum = Number(counterPriceInput);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      toast.error("Enter a valid counter-offer price.");
      return;
    }
    setNegotiateSubmitting(true);
    try {
      const res = await fetch(`/api/marketplace/quotes/${quote.id}/negotiate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CUSTOMER_COUNTER",
          counterPrice: priceNum,
          counterNote: counterNoteInput,
          ...(initialRfqToken && initialSelectedInquiryId === quote.inquiryId
            ? { rfqToken: initialRfqToken }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to submit counter-offer.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      setNegotiateQuoteId(null);
      setCounterPriceInput("");
      setCounterNoteInput("");
      toast.success("Counter-offer sent to provider!");
    } catch {
      toast.error("Failed to send counter-offer.");
    } finally {
      setNegotiateSubmitting(false);
    }
  };

  const handleVendorRevise = async (quote: PublicQuote) => {
    const priceNum = Number(revisePriceInput);
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      toast.error("Enter a valid revised price.");
      return;
    }
    setNegotiateSubmitting(true);
    try {
      const res = await fetch(`/api/marketplace/quotes/${quote.id}/negotiate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "VENDOR_REVISE",
          revisedPrice: priceNum,
          revisedNote: reviseNoteInput,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to revise quote.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      setReviseQuoteId(null);
      setRevisePriceInput("");
      setReviseNoteInput("");
      toast.success("Revised quotation published!");
    } catch {
      toast.error("Failed to revise quotation.");
    } finally {
      setNegotiateSubmitting(false);
    }
  };

  const handleUpdateJourney = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry || !journeyNoteInput.trim()) return;
    setJourneySubmitting(true);
    try {
      const res = await fetch(`/api/marketplace/inquiries/${selectedInquiry.id}/journey`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shipmentStage: journeyStageInput,
          trackingReference: journeyTrackingInput,
          location: journeyLocationInput,
          note: journeyNoteInput,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to update shipment milestone.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      setJourneyNoteInput("");
      setJourneyLocationInput("");
      toast.success("Shipment milestone updated & customer notified!");
    } catch {
      toast.error("Failed to update shipment milestone.");
    } finally {
      setJourneySubmitting(false);
    }
  };

  const handleMsgAttachmentUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next: RfqAttachment[] = [...msgAttachments];
    for (const file of Array.from(files).slice(0, 5 - next.length)) {
      if (file.size > 1024 * 1024) {
        toast.error(`${file.name} exceeds 1 MB limit.`);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(file);
      });
      next.push({ name: file.name, size: file.size, type: file.type, dataUrl });
    }
    setMsgAttachments(next);
  };

  useEffect(() => {
    if (!selectedInquiry) return;
    if (!selectedInquiry.canManage && !snapshot.currentVendor) return;
    const otherType = selectedInquiry.canManage ? "VENDOR" : "CUSTOMER";
    const hasUnread = selectedInquiry.messages.some(
      (m) => m.senderType === otherType && !m.isRead
    );
    if (!hasUnread) return;
    fetch("/api/marketplace/messages/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inquiryId: selectedInquiry.id }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.snapshot) setSnapshot(d.snapshot);
      })
      .catch(() => {});
  }, [selectedInquiry, snapshot.currentVendor]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry || !messageText.trim()) return;
    setMessageSubmitting(true);
    try {
      const res = await fetch(
        `/api/marketplace/inquiries/${selectedInquiry.id}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: messageText.trim(),
            ...(msgQuoteId !== "NONE" ? { quoteId: Number(msgQuoteId) } : {}),
            ...(msgAttachments.length > 0 ? { attachments: msgAttachments } : {}),
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not post message.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      setMessageText("");
      setMsgQuoteId("NONE");
      setMsgAttachments([]);
      toast.success("Message sent and counterparty notified.");
    } catch {
      toast.error("Network error while sending message.");
    } finally {
      setMessageSubmitting(false);
    }
  };

  const handleRegisterVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    const countryMeta = findCountryByName(vCountry);
    setVSubmitting(true);
    try {
      const res = await fetch("/api/marketplace/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: vCompany,
          providerType: vType,
          country: vCountry,
          countryCode: countryMeta?.isoCode ?? "",
          city: vCity,
          serviceModes: vModes,
          regionsServed: vRegions,
          contactEmail: vEmail,
          contactPhone: vPhone,
          website: vWebsite,
          headquarters: vHeadquarters,
          logoUrl: vLogoUrl,
          registrationNumber: vRegistrationNumber,
          yearsInOperation: Number(vYearsInOperation) || 5,
          serviceAvailability: vServiceAvailability,
          priceRangeTier: vPriceRangeTier,
          typicalDeliveryDays: vTypicalDeliveryDays,
          operatingCountries: vOperatingCountries
            ? vOperatingCountries.split(",").map((s) => s.trim()).filter(Boolean)
            : [],
          description: vDescription,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to register provider.");
        return;
      }

      if (data.requiresVerification) {
        setPendingVerification({
          target: "vendor",
          id: data.id,
          email: data.email || vEmail,
          label: data.companyName || vCompany,
        });
        setVerificationCode("");
        toast.success(
          `Verification code sent to ${data.email || vEmail}. Enter it below to activate your logistics profile.`
        );
        return;
      }

      if (data.snapshot) setSnapshot(data.snapshot);
      toast.success("Provider profile active! You can now bid on open shipping inquiries.");
      setActiveTab("board");
    } catch {
      toast.error("Failed to register logistics provider.");
    } finally {
      setVSubmitting(false);
    }
  };

  const handleConfirmVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingVerification || !verificationCode.trim()) return;
    setVerifyingCode(true);
    try {
      const res = await fetch("/api/marketplace/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          type: pendingVerification.target,
          id: pendingVerification.id,
          email: pendingVerification.email,
          code: verificationCode.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Invalid verification code.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      if (data.inquiryId) setSelectedInquiryId(data.inquiryId);
      const target = pendingVerification.target;
      setPendingVerification(null);
      setVerificationCode("");
      if (target === "inquiry") {
        setRfqNotes("");
        setActiveTab("board");
        toast.success(
          `Email verified! Inquiry ${data.referenceCode ?? ""} is now published live on the site.`
        );
      } else {
        setActiveTab("board");
        toast.success(
          `Email verified! ${data.companyName ?? "Your provider profile"} is now live and ready to quote.`
        );
      }
    } catch {
      toast.error("Verification request failed.");
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingVerification) return;
    setResendingCode(true);
    try {
      const res = await fetch("/api/marketplace/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "resend",
          type: pendingVerification.target,
          id: pendingVerification.id,
          email: pendingVerification.email,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not resend verification email.");
        return;
      }
      toast.success(
        data.message || `Fresh verification code sent to ${pendingVerification.email}.`
      );
    } catch {
      toast.error("Network error while resending verification code.");
    } finally {
      setResendingCode(false);
    }
  };

  const startEditingInquiry = (inq: PublicInquiry) => {
    setEditingInquiryId(inq.id);
    setEditOriginCity(inq.originCity);
    setEditDestCity(inq.destinationCity);
    setEditWeightKg(String(inq.weightKg));
    setEditPieces(String(inq.pieces));
    setEditBudgetMax(inq.budgetMax ? String(inq.budgetMax) : "");
    setEditNotes(inq.notes);
  };

  const handleSaveInquiryEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInquiryId) return;
    setEditSaving(true);
    try {
      const res = await fetch(`/api/marketplace/inquiries/${editingInquiryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originCity: editOriginCity,
          destinationCity: editDestCity,
          weightKg: Number(editWeightKg),
          pieces: Number(editPieces) || 1,
          budgetMax: editBudgetMax.trim() ? Number(editBudgetMax) : null,
          notes: editNotes,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to update inquiry.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      setEditingInquiryId(null);
      toast.success("Shipping inquiry updated.");
    } catch {
      toast.error("Failed to update inquiry.");
    } finally {
      setEditSaving(false);
    }
  };

  const handleToggleInquiryStatus = async (inq: PublicInquiry) => {
    const nextStatus = inq.status === "CLOSED" ? "OPEN" : "CLOSED";
    try {
      const res = await fetch(`/api/marketplace/inquiries/${inq.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to update inquiry status.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      toast.success(
        nextStatus === "CLOSED" ? "Inquiry closed." : "Inquiry reopened for bids."
      );
    } catch {
      toast.error("Failed to update inquiry status.");
    }
  };

  const handleDeleteInquiry = async (inq: PublicInquiry) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Delete shipping inquiry ${inq.referenceCode} (${inq.originCity} -> ${inq.destinationCity})? This cannot be undone.`
      )
    ) {
      return;
    }
    setDeletingInquiryId(inq.id);
    try {
      const res = await fetch(`/api/marketplace/inquiries/${inq.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Unable to delete inquiry.");
        return;
      }
      if (data.snapshot) {
        setSnapshot(data.snapshot);
        setSelectedInquiryId(data.snapshot.inquiries[0]?.id ?? null);
      }
      setEditingInquiryId(null);
      toast.success(`Inquiry ${inq.referenceCode} deleted.`);
    } catch {
      toast.error("Failed to delete inquiry.");
    } finally {
      setDeletingInquiryId(null);
    }
  };

  const renderVerificationCard = (target: "inquiry" | "vendor") => {
    if (!pendingVerification || pendingVerification.target !== target) return null;
    return (
      <div
        ref={verificationCardRef}
        className="mb-6 rounded-2xl border-2 border-[#0057FF]/50 bg-[#F0F6FF] dark:bg-blue-950/30 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0057FF] text-white flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">
              Verify Your Email to Publish{" "}
              {target === "inquiry" ? pendingVerification.label : pendingVerification.label}
            </h3>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              We sent a 6-digit code and one-click confirmation link to{" "}
              <strong className="text-[#0B1F3A] dark:text-white">
                {pendingVerification.email}
              </strong>
              . Your {target === "inquiry" ? "shipping inquiry" : "logistics provider profile"} will
              appear live on the marketplace immediately after verification.
            </p>
          </div>
        </div>

        <form onSubmit={handleConfirmVerification} className="flex flex-col sm:flex-row gap-3">
          <Input
            value={verificationCode}
            onChange={(e) => setVerificationCode(e.target.value)}
            placeholder="Enter 6-digit code (e.g. 482910)"
            maxLength={10}
            required
            className="h-11 rounded-xl border-blue-300 dark:border-blue-800 bg-white dark:bg-zinc-950 text-base font-bold tracking-[0.2em] sm:max-w-xs"
          />
          <Button
            type="submit"
            disabled={verifyingCode || !verificationCode.trim()}
            className="h-11 rounded-xl bg-[#0057FF] hover:bg-[#0046D5] text-white font-semibold px-6 cursor-pointer"
          >
            {verifyingCode ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Verifying...
              </>
            ) : (
              "Verify & Publish Live"
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={resendingCode}
            onClick={handleResendVerification}
            className="h-11 rounded-xl border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 cursor-pointer"
          >
            {resendingCode ? "Sending..." : "Resend Code"}
          </Button>
        </form>
      </div>
    );
  };

  const toggleSelection = (
    current: string[],
    value: string,
    setter: (next: string[]) => void
  ) => {
    if (current.includes(value)) {
      if (current.length === 1) return;
      setter(current.filter((item) => item !== value));
    } else {
      setter([...current, value]);
    }
  };

  return (
    <div
      dir={dir}
      className="min-h-screen flex flex-col bg-[#F5F9FF] dark:bg-zinc-950 text-[#0B1F3A] dark:text-slate-100 transition-colors duration-500"
    >
      {/* ————————————————──────────────── STANDALONE──────────────── TOP──────────────── BAR (LOGO +──────────────── THEME +──────────────── CLOSE) ————————————————— */}
      <header className="w-full border-b border-blue-200/70 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md sticky top-0 z-40 transition-colors">
        <div className="mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12 h-20 flex items-center justify-between gap-4">
          <Link
            href="/"
            aria-label="Proxima Smart Solutions Home"
            className="flex items-center gap-3 shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/SaaS-Logo.png"
              alt="Proxima Smart Solutions (PSS) Logo"
              className="h-11 sm:h-12 w-auto object-contain rounded-lg dark:bg-white/95 dark:px-2 dark:py-1"
            />
          </Link>

          {/* Global Marketplace Search */}
          <div className="hidden md:block flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={activeTab === "vendors" ? vendorSearch : searchQuery}
              onChange={(e) => {
                if (activeTab === "vendors") {
                  setVendorSearch(e.target.value);
                } else {
                  setSearchQuery(e.target.value);
                  if (activeTab === "dashboard") setActiveTab("board");
                }
              }}
              placeholder="Global search across RFQs, lanes, cargo, or providers..."
              className="pl-9 h-9 rounded-xl border-blue-200/80 dark:border-zinc-800 bg-[#F8FBFF] dark:bg-zinc-900 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Display Currency Switcher + Live FX indicator */}
            <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-blue-200/80 dark:border-zinc-800 bg-[#F8FBFF] dark:bg-zinc-900 px-2 py-1">
              <span className="text-[11px] font-medium text-[#475569] dark:text-slate-400">
                {t.displayCurrency}:
              </span>
              <select
                aria-label="Display comparison currency"
                value={displayCurrency}
                onChange={(e) => setDisplayCurrency(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#0057FF] dark:text-sky-400 focus:outline-none cursor-pointer"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c} className="bg-white dark:bg-zinc-900 text-[#0B1F3A] dark:text-white">
                    {c}
                  </option>
                ))}
              </select>
              {fxSource === "live" && (
                <span className="rounded bg-emerald-100 dark:bg-emerald-950/60 px-1 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                  LIVE FX
                </span>
              )}
            </div>

            {/* Timezone Switcher */}
            <div className="hidden xl:flex items-center gap-1 rounded-lg border border-blue-200/80 dark:border-zinc-800 bg-[#F8FBFF] dark:bg-zinc-900 px-2 py-1">
              <Clock className="w-3.5 h-3.5 text-[#0057FF] dark:text-sky-400 shrink-0" />
              <select
                aria-label="Marketplace timezone"
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value)}
                className="bg-transparent text-xs font-medium text-[#0B1F3A] dark:text-slate-200 focus:outline-none cursor-pointer max-w-[140px]"
              >
                {!GLOBAL_TIMEZONES.some((tz) => tz.value === timeZone) && (
                  <option value={timeZone} className="bg-white dark:bg-zinc-900">
                    {timeZone}
                  </option>
                )}
                {GLOBAL_TIMEZONES.map((tz) => (
                  <option key={tz.value} value={tz.value} className="bg-white dark:bg-zinc-900">
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Language Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-blue-200/80 dark:border-zinc-800 bg-[#F8FBFF] dark:bg-zinc-900 px-2 py-1">
              <Languages className="w-3.5 h-3.5 text-[#0057FF] dark:text-sky-400 shrink-0" />
              <select
                aria-label="Marketplace language"
                value={locale}
                onChange={(e) => setLocale(e.target.value as MarketplaceLocale)}
                className="bg-transparent text-xs font-semibold text-[#0B1F3A] dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                {MARKETPLACE_LANGUAGES.map((lang) => (
                  <option
                    key={lang.code}
                    value={lang.code}
                    className="bg-white dark:bg-zinc-900 text-[#0B1F3A] dark:text-white"
                  >
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
            </div>

            <MarketplaceNotificationCenter
              isAuthenticated={isAuthenticated}
              onSelectInquiry={(id) => {
                setSelectedInquiryId(id);
                setActiveTab("board");
              }}
            />
            <ThemeToggle />
            <BackCloseButton fallbackHref="/" />
          </div>
        </div>
      </header>

      {/* ————————————————──────────────── HERO──────────────── COMMAND──────────────── HEADER ————————————————— */}
      <section className="bg-gradient-to-br from-[#FFFFFF] via-[#F0F6FF] to-[#DFECFF] dark:from-zinc-950 dark:via-zinc-900 dark:to-slate-900/90 border-b border-blue-200/70 dark:border-zinc-800 pt-6 pb-7 sm:pt-7 sm:pb-8 transition-colors">
        <div className="mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-7 space-y-2.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 dark:border-sky-800/70 bg-white/95 dark:bg-zinc-900/90 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0057FF] dark:text-sky-400 shadow-xs">
                <Globe2 className="w-3.5 h-3.5" />
                <span>Global B2B &amp; B2C Freight Marketplace</span>
              </div>
              <h1 className="font-display font-extrabold text-[#0B1F3A] dark:text-white text-[clamp(1.75rem,3.1vw,2.75rem)] leading-[1.06] tracking-[-0.03em]">
                Compare global courier, cargo &amp;{" "}
                <span className="text-[#0057FF] dark:text-sky-400">freight quotes</span> in one place.
              </h1>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-slate-300 leading-[1.55] max-w-2xl">
                {t.heroSubtitle}
              </p>
            </div>

            {/* Upper-Right Tab-Specific Live Tiles */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
              {(() => {
                const newInquiriesCount = snapshot.inquiries.filter(
                  (i) => (i.viewCount ?? 0) === 0 && i.quotes.length === 0
                ).length;
                const matchedVendorsCount = snapshot.vendors.filter((v) =>
                  v.serviceModes.includes(rfqMode)
                ).length;

                const tiles =
                  activeTab === "dashboard"
                    ? [
                        {
                          label: "Total Shipping RFQs",
                          value: snapshot.stats.totalInquiries.toLocaleString(),
                          sub: `${snapshot.stats.openInquiries.toLocaleString()} active open`,
                          badge: "OVERVIEW",
                          cardClass:
                            "from-sky-50/90 via-white to-blue-50/70 border-sky-200/80 dark:from-sky-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-sky-900/50",
                          badgeClass: "bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300",
                        },
                        {
                          label: "Verified Providers",
                          value: snapshot.stats.verifiedVendors.toLocaleString(),
                          sub: `of ${snapshot.stats.totalVendors.toLocaleString()} registered`,
                          badge: "TRUST",
                          cardClass:
                            "from-emerald-50/90 via-white to-teal-50/70 border-emerald-200/80 dark:from-emerald-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-emerald-900/50",
                          badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
                        },
                        {
                          label: "Total Freight Value",
                          value: formatMoney(
                            convertCurrency(snapshot.stats.totalFreightValueUsd, "USD", displayCurrency, liveRates),
                            displayCurrency
                          ),
                          sub: `${snapshot.stats.completedShipments.toLocaleString()} delivered`,
                          badge: "VOLUME",
                          cardClass:
                            "from-violet-50/90 via-white to-indigo-50/70 border-violet-200/80 dark:from-violet-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-violet-900/50",
                          badgeClass: "bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300",
                        },
                        {
                          label: "Countries Connected",
                          value: snapshot.stats.countriesCovered.toLocaleString(),
                          sub: `~${snapshot.stats.avgQuotesPerRfq} quotes / RFQ`,
                          badge: "GLOBAL",
                          cardClass:
                            "from-amber-50/90 via-white to-orange-50/70 border-amber-200/80 dark:from-amber-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-amber-900/50",
                          badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
                        },
                      ]
                    : activeTab === "board"
                      ? [
                          {
                            label: "Open RFQs",
                            value: snapshot.stats.openInquiries.toLocaleString(),
                            sub: `${snapshot.stats.totalInquiries.toLocaleString()} total on board`,
                            badge: "LIVE BOARD",
                            cardClass:
                              "from-sky-50/90 via-white to-blue-50/70 border-sky-200/80 dark:from-sky-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-sky-900/50",
                            badgeClass: "bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300",
                          },
                          {
                            label: "New Unread RFQs",
                            value: newInquiriesCount.toLocaleString(),
                            sub: "Awaiting vendor views",
                            badge: "NEW",
                            cardClass:
                              "from-emerald-50/90 via-white to-teal-50/70 border-emerald-200/80 dark:from-emerald-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-emerald-900/50",
                            badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
                          },
                          {
                            label: "Competitive Quotes",
                            value: snapshot.stats.totalQuotes.toLocaleString(),
                            sub: `~${snapshot.stats.avgQuotesPerRfq} quotes / RFQ`,
                            badge: "BIDS",
                            cardClass:
                              "from-violet-50/90 via-white to-indigo-50/70 border-violet-200/80 dark:from-violet-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-violet-900/50",
                            badgeClass: "bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300",
                          },
                          {
                            label: "Awarded Shipments",
                            value: snapshot.stats.activeShipments.toLocaleString(),
                            sub: `${snapshot.stats.completedShipments.toLocaleString()} delivered`,
                            badge: "AWARDS",
                            cardClass:
                              "from-amber-50/90 via-white to-orange-50/70 border-amber-200/80 dark:from-amber-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-amber-900/50",
                            badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
                          },
                        ]
                      : activeTab === "vendors"
                        ? [
                            {
                              label: "Registered Providers",
                              value: snapshot.stats.totalVendors.toLocaleString(),
                              sub: "Global logistics network",
                              badge: "DIRECTORY",
                              cardClass:
                                "from-sky-50/90 via-white to-blue-50/70 border-sky-200/80 dark:from-sky-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-sky-900/50",
                              badgeClass: "bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300",
                            },
                            {
                              label: "Verified Partners",
                              value: snapshot.stats.verifiedVendors.toLocaleString(),
                              sub: `${Math.round((snapshot.stats.verifiedVendors / Math.max(1, snapshot.stats.totalVendors)) * 100)}% verified`,
                              badge: "VERIFIED",
                              cardClass:
                                "from-emerald-50/90 via-white to-teal-50/70 border-emerald-200/80 dark:from-emerald-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-emerald-900/50",
                              badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
                            },
                            {
                              label: "Countries Covered",
                              value: snapshot.stats.countriesCovered.toLocaleString(),
                              sub: "International gateways",
                              badge: "COVERAGE",
                              cardClass:
                                "from-violet-50/90 via-white to-indigo-50/70 border-violet-200/80 dark:from-violet-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-violet-900/50",
                              badgeClass: "bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300",
                            },
                            {
                              label: "Quotes Submitted",
                              value: snapshot.stats.totalQuotes.toLocaleString(),
                              sub: "Active provider bids",
                              badge: "ACTIVITY",
                              cardClass:
                                "from-amber-50/90 via-white to-orange-50/70 border-amber-200/80 dark:from-amber-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-amber-900/50",
                              badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
                            },
                          ]
                        : activeTab === "post"
                          ? [
                              {
                                label: "Selected Mode",
                                value: getServiceModeLabel(rfqMode),
                                sub: `${rfqIncoterm} terms`,
                                badge: "MODE",
                                cardClass:
                                  "from-sky-50/90 via-white to-blue-50/70 border-sky-200/80 dark:from-sky-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-sky-900/50",
                                badgeClass: "bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300",
                              },
                              {
                                label: "Trade Corridor",
                                value: `${rfqOriginCountry} → ${rfqDestCountry}`,
                                sub: `${rfqOriginCity || "Origin"} to ${rfqDestCity || "Dest."}`,
                                badge: "LANE",
                                cardClass:
                                  "from-emerald-50/90 via-white to-teal-50/70 border-emerald-200/80 dark:from-emerald-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-emerald-900/50",
                                badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
                              },
                              {
                                label: "Cargo Load",
                                value: `${rfqWeight || "0"} kg`,
                                sub: `${rfqPieces || "1"} pcs · ${rfqCargoType}`,
                                badge: "CARGO",
                                cardClass:
                                  "from-violet-50/90 via-white to-indigo-50/70 border-violet-200/80 dark:from-violet-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-violet-900/50",
                                badgeClass: "bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300",
                              },
                              {
                                label: "Matched Providers",
                                value: matchedVendorsCount.toLocaleString(),
                                sub: "Ready for this mode",
                                badge: "MATCH",
                                cardClass:
                                  "from-amber-50/90 via-white to-orange-50/70 border-amber-200/80 dark:from-amber-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-amber-900/50",
                                badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
                              },
                            ]
                          : activeTab === "register"
                            ? [
                                {
                                  label: "Company Profile",
                                  value: vCompany.trim() || "New Provider",
                                  sub: getProviderTypeLabel(vType),
                                  badge: "PROFILE",
                                  cardClass:
                                    "from-sky-50/90 via-white to-blue-50/70 border-sky-200/80 dark:from-sky-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-sky-900/50",
                                  badgeClass: "bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300",
                                },
                                {
                                  label: "Primary Hub",
                                  value: vCity || vCountry,
                                  sub: vCountry,
                                  badge: "HUB",
                                  cardClass:
                                    "from-emerald-50/90 via-white to-teal-50/70 border-emerald-200/80 dark:from-emerald-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-emerald-900/50",
                                  badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
                                },
                                {
                                  label: "Service Modes",
                                  value: `${vModes.length} selected`,
                                  sub: `${vRegions.length} corridor regions`,
                                  badge: "MODES",
                                  cardClass:
                                    "from-violet-50/90 via-white to-indigo-50/70 border-violet-200/80 dark:from-violet-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-violet-900/50",
                                  badgeClass: "bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300",
                                },
                                {
                                  label: "Open RFQs Available",
                                  value: snapshot.stats.openInquiries.toLocaleString(),
                                  sub: "Ready to quote today",
                                  badge: "OPPORTUNITY",
                                  cardClass:
                                    "from-amber-50/90 via-white to-orange-50/70 border-amber-200/80 dark:from-amber-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-amber-900/50",
                                  badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
                                },
                              ]
                            : [
                                {
                                  label: "Total Inquiries",
                                  value: snapshot.stats.totalInquiries.toLocaleString(),
                                  sub: `${snapshot.stats.openInquiries.toLocaleString()} open`,
                                  badge: "ADMIN RFQS",
                                  cardClass:
                                    "from-sky-50/90 via-white to-blue-50/70 border-sky-200/80 dark:from-sky-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-sky-900/50",
                                  badgeClass: "bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300",
                                },
                                {
                                  label: "Registered Vendors",
                                  value: snapshot.stats.totalVendors.toLocaleString(),
                                  sub: `${snapshot.stats.verifiedVendors.toLocaleString()} verified`,
                                  badge: "VENDORS",
                                  cardClass:
                                    "from-emerald-50/90 via-white to-teal-50/70 border-emerald-200/80 dark:from-emerald-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-emerald-900/50",
                                  badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300",
                                },
                                {
                                  label: "Active Customers",
                                  value: snapshot.stats.activeCustomers.toLocaleString(),
                                  sub: "Verified shippers",
                                  badge: "SHIPPERS",
                                  cardClass:
                                    "from-violet-50/90 via-white to-indigo-50/70 border-violet-200/80 dark:from-violet-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-violet-900/50",
                                  badgeClass: "bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300",
                                },
                                {
                                  label: "Pending Quotations",
                                  value: snapshot.stats.pendingQuotations.toLocaleString(),
                                  sub: "RFQs with 0 quotes",
                                  badge: "QUEUE",
                                  cardClass:
                                    "from-amber-50/90 via-white to-orange-50/70 border-amber-200/80 dark:from-amber-950/30 dark:via-zinc-900 dark:to-zinc-900 dark:border-amber-900/50",
                                  badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300",
                                },
                              ];

                return tiles.map((tile) => (
                  <div
                    key={tile.label}
                    className={`text-left rounded-xl border bg-gradient-to-br ${tile.cardClass} p-3 shadow-2xs`}
                  >
                    <div className="flex items-center justify-between gap-1.5 mb-1">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                        {tile.label}
                      </span>
                      <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider shrink-0 ${tile.badgeClass}`}>
                        {tile.badge}
                      </span>
                    </div>
                    <p className="text-base sm:text-xl font-extrabold text-[#0B1F3A] dark:text-white tabular-nums leading-tight truncate">
                      {tile.value}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {tile.sub}
                    </p>
                  </div>
                ));
              })()}
            </div>
          </div>

          {/* Marketplace Navigation Tabs */}
          <div
            role="tablist"
            aria-label="Marketplace views"
            className="flex flex-wrap items-center gap-2 pt-1"
          >
            {[
              { id: "dashboard" as const, label: "Overview Dashboard", icon: BarChart3 },
              { id: "board" as const, label: t.tabBoard, count: snapshot.stats.totalInquiries, icon: Package },
              { id: "vendors" as const, label: t.tabDirectory, count: snapshot.stats.totalVendors, icon: Users },
              {
                id: "post" as const,
                label: t.tabInquiry,
                icon: Send,
              },
              {
                id: "register" as const,
                label: t.tabVendor,
                icon: ShieldCheck,
              },
              ...(isSuperAdmin
                ? [{ id: "admin" as const, label: "Admin Dashboard", icon: Lock }]
                : []),
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#0057FF] text-white shadow-sm"
                      : "bg-white dark:bg-zinc-900 border border-blue-200/80 dark:border-zinc-800 text-[#475569] dark:text-slate-300 hover:text-[#0B1F3A] dark:hover:text-white hover:border-blue-300 dark:hover:border-zinc-700"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-blue-50 dark:bg-zinc-800 text-[#0057FF] dark:text-sky-400"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ————————————————──────────────── TAB──────────────── CONTENT ————————————————— */}
      <section className="py-8 sm:py-10 flex-1">
        <div className="mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12">
          {/* ————————————————──────────────── DROPDOWN──────────────── FORM 1:──────────────── POST──────────────── SHIPPING──────────────── INQUIRY (REVIEW-STYLE) ————————————————— */}
          {activeTab === "post" && (
            <div className="rounded-2xl border border-blue-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-6 shadow-[0_14px_40px_-14px_rgba(0,87,255,0.12)] w-full mb-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-blue-100 dark:border-zinc-800 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-[#0B1F3A] dark:text-white">
                      Post Global Shipping Inquiry
                    </h3>
                    <span className="text-xs text-[#475569] dark:text-slate-400 hidden sm:inline">
                      · Select mode, route &amp; cargo details for instant quotes
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        isAuthenticated
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70"
                          : "bg-blue-50 dark:bg-blue-950/40 text-[#0057FF] dark:text-sky-300 border border-blue-200 dark:border-blue-800/70"
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {isAuthenticated ? "SaaS Verified — Instant Post" : "Email Verification Required"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab("board")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0057FF] hover:bg-[#0046D5] text-white px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      Close form
                    </button>
                  </div>
                </div>

                {renderVerificationCard("inquiry")}

                <form onSubmit={handleSubmitInquiry} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                  <div className="xl:col-span-8 space-y-4">
                  {/* Section 1: Customer Segment & Service Mode */}
                  <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] dark:text-slate-300">
                        1. Segment &amp; Service Mode
                      </Label>
                      <div className="flex flex-wrap gap-1.5">
                        {CUSTOMER_SEGMENTS.map((seg) => (
                          <button
                            key={seg.value}
                            type="button"
                            onClick={() => {
                              setRfqCustomerSegment(seg.value);
                              setRfqCustomerType(seg.customerType);
                            }}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer border ${
                              rfqCustomerSegment === seg.value
                                ? "bg-[#0057FF] text-white border-[#0057FF] shadow-2xs"
                                : "bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700 text-[#475569] dark:text-slate-300 hover:text-[#0B1F3A] dark:hover:text-white"
                            }`}
                          >
                            {seg.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                      {SERVICE_MODES.map((m) => (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setRfqMode(m.value)}
                          className={`rounded-lg border px-2.5 py-2.5 text-left transition-all cursor-pointer flex items-center gap-2 ${
                            rfqMode === m.value
                              ? "border-[#0057FF] bg-[#0057FF] text-white shadow-xs"
                              : "border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[#0B1F3A] dark:text-slate-200 hover:border-blue-300 dark:hover:border-zinc-600"
                          }`}
                        >
                          <ServiceModeIcon mode={m.value} className="w-4 h-4 shrink-0" />
                          <span className="text-[11px] font-semibold leading-tight line-clamp-2">{m.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Origin & Destination Countries with Flags + Cities */}

                  {/*──────────────── Origin &──────────────── Destination — 4 equal columns */}
                  {/* Section 2: International Trade Lane (Origin & Destination) */}
                  <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/40 p-4 space-y-3">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] dark:text-slate-300 block">
                      2. International Trade Lane (Origin &rarr; Destination)
                    </Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                      <div className="lg:col-span-2 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Origin Country *</Label>
                        <CountryFlagSelect
                          value={rfqOriginCountry}
                          onValueChange={(val) => {
                            setRfqOriginCountry(val);
                            setRfqOriginCity("");
                          }}
                          placeholder="Select origin country"
                          triggerClassName="rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="lg:col-span-2 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Origin City *</Label>
                        <CitySelect
                          countryCode={rfqOriginCountry}
                          value={rfqOriginCity}
                          onValueChange={setRfqOriginCity}
                          allowCustom
                          placeholder="Select origin city"
                          triggerClassName="rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="lg:col-span-2 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                          Origin {getCountryBusinessProfile(rfqOriginCountry).postalLabel}
                        </Label>
                        <Input
                          value={rfqOriginPostalCode}
                          onChange={(e) => setRfqOriginPostalCode(e.target.value)}
                          placeholder="e.g. 54000"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="lg:col-span-2 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Dest. Country *</Label>
                        <CountryFlagSelect
                          value={rfqDestCountry}
                          onValueChange={(val) => {
                            setRfqDestCountry(val);
                            setRfqDestCity("");
                          }}
                          placeholder="Select destination country"
                          triggerClassName="rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="lg:col-span-2 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Dest. City *</Label>
                        <CitySelect
                          countryCode={rfqDestCountry}
                          value={rfqDestCity}
                          onValueChange={setRfqDestCity}
                          allowCustom
                          placeholder="Select destination city"
                          triggerClassName="rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="lg:col-span-2 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                          Dest. {getCountryBusinessProfile(rfqDestCountry).postalLabel}
                        </Label>
                        <Input
                          value={rfqDestPostalCode}
                          onChange={(e) => setRfqDestPostalCode(e.target.value)}
                          placeholder="e.g. 67655"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Cargo, Dimensions & Commercial Terms */}
                  <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/40 p-4 space-y-3">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] dark:text-slate-300 block">
                      3. Cargo Specifications, Dimensions &amp; Commercial Terms
                    </Label>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                      <div className="col-span-2 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Cargo Category *</Label>
                        <Select value={rfqCargoType} onValueChange={setRfqCargoType}>
                          <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                            {CARGO_TYPES.map((ct) => (
                              <SelectItem key={ct} value={ct}>
                                {ct}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-1 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Pieces *</Label>
                        <Input
                          type="number"
                          min="1"
                          required
                          value={rfqPieces}
                          onChange={(e) => setRfqPieces(e.target.value)}
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="col-span-1 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Weight (kg) *</Label>
                        <Input
                          type="number"
                          step="any"
                          min="0.1"
                          required
                          value={rfqWeight}
                          onChange={(e) => setRfqWeight(e.target.value)}
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="col-span-1 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Volume (CBM)</Label>
                        <Input
                          type="number"
                          step="any"
                          min="0"
                          value={rfqVolumeCbm}
                          onChange={(e) => setRfqVolumeCbm(e.target.value)}
                          placeholder="Auto/Opt."
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="col-span-1 min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Incoterm</Label>
                        <Select value={rfqIncoterm} onValueChange={setRfqIncoterm}>
                          <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                            {INCOTERMS.map((term) => (
                              <SelectItem key={term} value={term}>
                                {term}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Length (cm)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={rfqLengthCm}
                          onChange={(e) => setRfqLengthCm(e.target.value)}
                          placeholder="L"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Width (cm)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={rfqWidthCm}
                          onChange={(e) => setRfqWidthCm(e.target.value)}
                          placeholder="W"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Height (cm)</Label>
                        <Input
                          type="number"
                          min="0"
                          value={rfqHeightCm}
                          onChange={(e) => setRfqHeightCm(e.target.value)}
                          placeholder="H"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Target Budget</Label>
                        <Input
                          type="number"
                          min="1"
                          value={rfqBudget}
                          onChange={(e) => setRfqBudget(e.target.value)}
                          placeholder="Optional"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Currency</Label>
                        <Select value={rfqCurrency} onValueChange={setRfqCurrency}>
                          <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                            {SUPPORTED_CURRENCIES.map((c) => (
                              <SelectItem key={c} value={c}>
                                {c}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Ready / Ship Date</Label>
                        <Input
                          type="date"
                          value={rfqTargetDate}
                          onChange={(e) => setRfqTargetDate(e.target.value)}
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                    </div>

                    {computedDimStats && (
                      <div className="rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 px-3 py-2 text-xs flex flex-wrap gap-5 text-[#0B1F3A] dark:text-sky-200">
                        <span>
                          Volumetric Weight: <strong>{computedDimStats.volWeight} kg</strong>
                        </span>
                        <span>
                          Chargeable Weight: <strong>{computedDimStats.chargeableWeight} kg</strong>
                        </span>
                        <span>
                          Calculated Volume: <strong>{computedDimStats.cbm} CBM</strong>
                        </span>
                      </div>
                    )}

                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Shipment Notes &amp; Cargo Description *</Label>
                      <Textarea
                        required
                        rows={3}
                        value={rfqNotes}
                        onChange={(e) => setRfqNotes(e.target.value)}
                        placeholder="Describe commodity, HS code (if known), packaging type, pickup timing, customs or special handling..."
                        className="rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm resize-y"
                      />
                    </div>
                  </div>
                </div>

                {/* RIGHT 4 COLUMNS: CONTACT, COMPLIANCE & FAST SUBMIT */}
                <div className="xl:col-span-4 space-y-4 xl:sticky xl:top-6">
                  {/* Section 4: Shipper Contact */}
                  <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/40 p-4 space-y-3">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] dark:text-slate-300 block">
                      4. Shipper Contact Details
                    </Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Contact Name *</Label>
                        <Input
                          required
                          value={rfqName}
                          onChange={(e) => setRfqName(e.target.value)}
                          placeholder="Full name"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Company</Label>
                        <Input
                          value={rfqCompany}
                          onChange={(e) => setRfqCompany(e.target.value)}
                          placeholder={rfqCustomerType === "B2B" ? "Company name" : "Optional"}
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Email *</Label>
                        <Input
                          type="email"
                          required
                          value={rfqEmail}
                          onChange={(e) => setRfqEmail(e.target.value)}
                          placeholder="you@company.com"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                          Phone ({getCountryBusinessProfile(rfqOriginCountry).dialCode})
                        </Label>
                        <Input
                          type="tel"
                          value={rfqPhone}
                          onChange={(e) => setRfqPhone(e.target.value)}
                          placeholder={`${getCountryBusinessProfile(rfqOriginCountry).dialCode} 300 0000000`}
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 5: Services, Visibility & Attachments */}
                  <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/40 p-4 space-y-3">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] dark:text-slate-300 block">
                      5. Logistics Options &amp; Compliance
                    </Label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <label className="inline-flex items-center gap-2 rounded-lg border border-blue-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-2 cursor-pointer">
                        <Checkbox
                          checked={rfqPickupRequired}
                          onCheckedChange={(v) => setRfqPickupRequired(Boolean(v))}
                        />
                        <span>Pickup Required</span>
                      </label>
                      <label className="inline-flex items-center gap-2 rounded-lg border border-blue-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-2 cursor-pointer">
                        <Checkbox
                          checked={rfqDeliveryRequired}
                          onCheckedChange={(v) => setRfqDeliveryRequired(Boolean(v))}
                        />
                        <span>Door Delivery</span>
                      </label>
                      <label className="inline-flex items-center gap-2 rounded-lg border border-blue-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-2 cursor-pointer">
                        <Checkbox
                          checked={rfqCustomsRequired}
                          onCheckedChange={(v) => setRfqCustomsRequired(Boolean(v))}
                        />
                        <span>Customs Clearance</span>
                      </label>
                      <label className="inline-flex items-center gap-2 rounded-lg border border-blue-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-2 cursor-pointer">
                        <Checkbox
                          checked={rfqInsuranceRequired}
                          onCheckedChange={(v) => setRfqInsuranceRequired(Boolean(v))}
                        />
                        <span>Cargo Insurance</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">Delivery Window</Label>
                        <Input
                          value={rfqPreferredDelivery}
                          onChange={(e) => setRfqPreferredDelivery(e.target.value)}
                          placeholder="e.g. 5-7 business days"
                          className="h-9 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">RFQ Expiry</Label>
                        <Input
                          type="date"
                          value={rfqExpiresAt}
                          onChange={(e) => setRfqExpiresAt(e.target.value)}
                          className="h-9 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">RFQ Visibility</Label>
                        <Select
                          value={rfqVisibility}
                          onValueChange={(v) =>
                            setRfqVisibility(v as "PUBLIC" | "PRIVATE" | "INVITE_ONLY")
                          }
                        >
                          <SelectTrigger className="h-9 bg-white dark:bg-zinc-900 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {RFQ_VISIBILITIES.map((vis) => (
                              <SelectItem key={vis.value} value={vis.value}>
                                {vis.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">Special Handling</Label>
                        <Input
                          value={rfqSpecialHandling}
                          onChange={(e) => setRfqSpecialHandling(e.target.value)}
                          placeholder="Fragile, DG, Temp..."
                          className="h-9 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold cursor-pointer hover:bg-blue-50 dark:hover:bg-zinc-800">
                        <FileUp className="w-3.5 h-3.5 text-[#0057FF]" />
                        Attach Docs ({rfqAttachments.length}/5)
                        <input
                          type="file"
                          multiple
                          accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx,.doc,.docx"
                          onChange={(e) => void handleAttachmentUpload(e.target.files)}
                          className="hidden"
                        />
                      </label>
                      <span className="text-[11px] text-[#475569] dark:text-slate-400">
                        PDF, XLSX, Images
                      </span>
                    </div>

                    {snapshot.vendors.length > 0 && (
                      <div className="pt-2 border-t border-blue-100 dark:border-zinc-800 space-y-1.5">
                        <Label className="text-[11px] font-semibold">
                          Invite Specific Providers (Optional)
                        </Label>
                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                          {snapshot.vendors.slice(0, 10).map((v) => {
                            const selected = rfqInvitedVendorIds.includes(v.id);
                            return (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() =>
                                  setRfqInvitedVendorIds((prev) =>
                                    prev.includes(v.id)
                                      ? prev.filter((id) => id !== v.id)
                                      : [...prev, v.id]
                                  )
                                }
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border cursor-pointer transition-colors ${
                                  selected
                                    ? "bg-[#0057FF] text-white border-[#0057FF]"
                                    : "bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700 text-[#0B1F3A] dark:text-slate-200"
                                }`}
                              >
                                {v.companyName}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 6: Live Summary & Fast Submit */}
                  <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-gradient-to-br from-[#F8FBFF] to-white dark:from-zinc-950 dark:to-zinc-900 p-4 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0B1F3A] dark:text-white">Ready to Broadcast</span>
                      <span className="text-[11px] font-semibold text-[#0057FF]">{rfqMode}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-[#475569] dark:text-slate-400">
                      <div>
                        Corridor: <strong className="text-[#0B1F3A] dark:text-slate-200">{rfqOriginCountry} &rarr; {rfqDestCountry}</strong>
                      </div>
                      <div>
                        Load: <strong className="text-[#0B1F3A] dark:text-slate-200">{rfqPieces || "1"} pcs &middot; {rfqWeight || "0"} kg</strong>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 pt-1">
                      <Button
                        type="submit"
                        disabled={rfqSubmitting}
                        className="w-full h-10 rounded-xl bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-sm"
                      >
                        {rfqSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                            Publishing Inquiry...
                          </>
                        ) : (
                          "Publish Inquiry Now"
                        )}
                      </Button>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={rfqSubmitting}
                          onClick={() => void submitInquiry(true)}
                          className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5 mr-1.5" />
                          Save Draft
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setActiveTab("board")}
                          className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-slate-200 text-xs cursor-pointer"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
                </form>
            </div>
          )}

          {/* ————————————————──────────────── DROPDOWN──────────────── FORM 2:──────────────── UPDATE /──────────────── REGISTER──────────────── PROVIDER──────────────── PROFILE (REVIEW-STYLE) ————————————————— */}
          {activeTab === "register" && (
            <div className="rounded-2xl border border-blue-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-6 shadow-[0_14px_40px_-14px_rgba(0,87,255,0.12)] w-full mb-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-blue-100 dark:border-zinc-800 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm sm:text-base font-bold text-[#0B1F3A] dark:text-white">
                      {snapshot.currentVendor
                        ? "Update Provider Profile"
                        : "Register Your Logistics Company"}
                    </h3>
                    <span className="text-xs text-[#475569] dark:text-slate-400 hidden sm:inline">
                      · Review global RFQs &amp; submit competitive quotes
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        isAuthenticated
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70"
                          : "bg-blue-50 dark:bg-blue-950/40 text-[#0057FF] dark:text-sky-300 border border-blue-200 dark:border-blue-800/70"
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      {isAuthenticated
                        ? "PSS SaaS Verified — Instant"
                        : "Email 2FA Verification"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab("vendors")}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0057FF] hover:bg-[#0046D5] text-white px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      Close form
                    </button>
                  </div>
                </div>

                {renderVerificationCard("vendor")}

              <form onSubmit={handleRegisterVendor} className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* LEFT 8 COLUMNS: IDENTITY, HUB & GLOBAL CAPABILITIES */}
                <div className="xl:col-span-8 space-y-4">
                  {/* Section 1: Company Identity & Headquarters */}
                  <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/40 p-4 space-y-3">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] dark:text-slate-300 block">
                      1. Company Identity &amp; Headquarters
                    </Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Company Name *</Label>
                        <Input
                          required
                          value={vCompany}
                          onChange={(e) => setVCompany(e.target.value)}
                          placeholder="e.g., Horizon Global Cargo"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Provider Category *</Label>
                        <Select value={vType} onValueChange={setVType}>
                          <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                            {PROVIDER_TYPES.map((pt) => (
                              <SelectItem key={pt.value} value={pt.value}>
                                {pt.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Country *</Label>
                        <CountryFlagSelect
                          value={vCountry}
                          onValueChange={(val) => {
                            setVCountry(val);
                            setVCity("");
                          }}
                          placeholder="Select country"
                          triggerClassName="rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">City / Hub *</Label>
                        <CitySelect
                          countryCode={vCountry}
                          value={vCity}
                          onValueChange={setVCity}
                          allowCustom
                          placeholder="Select city"
                          triggerClassName="rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                          Headquarters Address / Hub
                        </Label>
                        <Input
                          value={vHeadquarters}
                          onChange={(e) => setVHeadquarters(e.target.value)}
                          placeholder="e.g. Dubai Logistics City, UAE"
                          className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                          {getCountryBusinessProfile(vCountry).verificationDocLabel}
                        </Label>
                        <Input
                          value={vRegistrationNumber}
                          onChange={(e) => setVRegistrationNumber(e.target.value)}
                          placeholder={getCountryBusinessProfile(vCountry).verificationPlaceholder}
                          className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                          Company Logo URL
                        </Label>
                        <Input
                          value={vLogoUrl}
                          onChange={(e) => setVLogoUrl(e.target.value)}
                          placeholder="https://.../logo.png"
                          className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Supported Service Modes & Global Corridors */}
                  <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/40 p-4 space-y-4">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] dark:text-slate-300 block">
                      2. Service Capabilities &amp; Global Corridors
                    </Label>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                            Supported Service Modes *
                          </Label>
                          <button
                            type="button"
                            onClick={() =>
                              setVModes(
                                vModes.length === SERVICE_MODES.length
                                  ? [SERVICE_MODES[0].value]
                                  : SERVICE_MODES.map((m) => m.value)
                              )
                            }
                            className="text-[11px] font-semibold text-[#0057FF] hover:underline cursor-pointer"
                          >
                            {vModes.length === SERVICE_MODES.length ? "Reset" : "Select all"}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {SERVICE_MODES.map((m) => {
                            const active = vModes.includes(m.value);
                            return (
                              <button
                                key={m.value}
                                type="button"
                                onClick={() => toggleSelection(vModes, m.value, setVModes)}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all cursor-pointer ${
                                  active
                                    ? "bg-[#0057FF] border-[#0057FF] text-white"
                                    : "bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700 text-[#0B1F3A] dark:text-slate-200"
                                }`}
                              >
                                {m.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                            Regions &amp; Corridors Served *
                          </Label>
                          <button
                            type="button"
                            onClick={() =>
                              setVRegions(
                                vRegions.length === GLOBAL_REGIONS.length
                                  ? ["Global"]
                                  : [...GLOBAL_REGIONS]
                              )
                            }
                            className="text-[11px] font-semibold text-[#0057FF] hover:underline cursor-pointer"
                          >
                            {vRegions.length === GLOBAL_REGIONS.length ? "Reset" : "Select all"}
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {GLOBAL_REGIONS.map((reg) => {
                            const active = vRegions.includes(reg);
                            return (
                              <button
                                key={reg}
                                type="button"
                                onClick={() => toggleSelection(vRegions, reg, setVRegions)}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-all cursor-pointer ${
                                  active
                                    ? "bg-[#0B1F3A] dark:bg-[#0057FF] border-[#0B1F3A] dark:border-[#0057FF] text-white"
                                    : "bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700 text-[#0B1F3A] dark:text-slate-200"
                                }`}
                              >
                                {reg}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-1 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Operating Countries</Label>
                        <Input
                          value={vOperatingCountries}
                          onChange={(e) => setVOperatingCountries(e.target.value)}
                          placeholder="Pakistan, UAE, UK, Germany..."
                          className="h-9 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                          Logistics Capabilities &amp; Fleet Overview *
                        </Label>
                        <Textarea
                          required
                          rows={2}
                          value={vDescription}
                          onChange={(e) => setVDescription(e.target.value)}
                          placeholder="Describe your customs brokerage, ports/airports covered, express lanes, or warehousing strengths..."
                          className="rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm resize-y"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* RIGHT 4 COLUMNS: QUOTES DESK, SLA & FAST SUBMIT */}
                <div className="xl:col-span-4 space-y-4 xl:sticky xl:top-6">
                  {/* Section 3: Quotes Desk & Direct Contact */}
                  <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/40 p-4 space-y-3">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] dark:text-slate-300 block">
                      3. Quotes Desk &amp; Contact
                    </Label>
                    <div className="space-y-2.5">
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Quotes Email *</Label>
                        <Input
                          type="email"
                          required
                          value={vEmail}
                          onChange={(e) => setVEmail(e.target.value)}
                          placeholder="rfq@company.com"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Phone / WhatsApp</Label>
                          <Input
                            type="tel"
                            value={vPhone}
                            onChange={(e) => setVPhone(e.target.value)}
                            placeholder={`${getCountryBusinessProfile(vCountry).dialCode} 4 000 0000`}
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Website (optional)</Label>
                          <Input
                            value={vWebsite}
                            onChange={(e) => setVWebsite(e.target.value)}
                            placeholder="https://yourcompany.com"
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Section 4: SLA & Commercial Profile */}
                  <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/40 p-4 space-y-3">
                    <Label className="text-[11px] font-bold uppercase tracking-wider text-[#0B1F3A] dark:text-slate-300 block">
                      4. Operations &amp; SLA Benchmarks
                    </Label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">Years in Operation</Label>
                        <Input
                          type="number"
                          min="1"
                          value={vYearsInOperation}
                          onChange={(e) => setVYearsInOperation(e.target.value)}
                          className="h-9 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">Availability</Label>
                        <Input
                          value={vServiceAvailability}
                          onChange={(e) => setVServiceAvailability(e.target.value)}
                          placeholder="24/7 Global Desk"
                          className="h-9 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">Price Tier</Label>
                        <Select value={vPriceRangeTier} onValueChange={setVPriceRangeTier}>
                          <SelectTrigger className="h-9 bg-white dark:bg-zinc-900 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PRICE_RANGE_TIERS.map((p) => (
                              <SelectItem key={p.value} value={p.value}>
                                {p.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold">Typical Delivery</Label>
                        <Input
                          value={vTypicalDeliveryDays}
                          onChange={(e) => setVTypicalDeliveryDays(e.target.value)}
                          placeholder="2-5 Days"
                          className="h-9 bg-white dark:bg-zinc-900 text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 5: Profile Summary & Fast Submit */}
                  <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-gradient-to-br from-[#F8FBFF] to-white dark:from-zinc-950 dark:to-zinc-900 p-4 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0B1F3A] dark:text-white truncate">
                        {vCompany.trim() || "Your Logistics Company"}
                      </span>
                      <span className="text-[11px] font-semibold text-[#0057FF] shrink-0">
                        {vModes.length} mode{vModes.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-[#475569] dark:text-slate-400">
                      <div className="truncate">
                        Hub: <strong className="text-[#0B1F3A] dark:text-slate-200">{vCity || vCountry}</strong>
                      </div>
                      <div className="truncate">
                        Regions: <strong className="text-[#0B1F3A] dark:text-slate-200">{vRegions.length} selected</strong>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 pt-1">
                      <Button
                        type="submit"
                        disabled={vSubmitting}
                        className="w-full h-10 rounded-xl bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-sm"
                      >
                        {vSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                            Saving Profile...
                          </>
                        ) : snapshot.currentVendor ? (
                          "Save Provider Profile"
                        ) : (
                          "Activate Provider Profile"
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setActiveTab("vendors")}
                        className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-slate-200 text-xs cursor-pointer"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          )}
          {/* TAB 0: REAL-TIME ENTERPRISE MARKETPLACE DASHBOARD */}
          {activeTab === "dashboard" && (
            <MarketplaceDashboard
              stats={snapshot.stats}
              analytics={snapshot.analytics}
              displayCurrency={displayCurrency}
              isSuperAdmin={isSuperAdmin}
              onSelectInquiry={(id) => setSelectedInquiryId(id)}
              onOpenBoard={() => setActiveTab("board")}
            />
          )}

          {/* TAB 1: LIVE RFQ BOARD & QUOTE COMPARISON */}
          {activeTab === "board" && (
            <div className="space-y-6">
              {/* Filter Controls + Split/Table View Toggle (Single Line Grid) */}
              <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
                  <div className="sm:col-span-2 lg:col-span-2 relative">
                    <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search corridor, cargo, or RFQ ID..."
                      className="w-full pl-9 h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-xs"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <Select value={modeFilter} onValueChange={setModeFilter}>
                      <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-xs">
                        <SelectValue placeholder="All modes" />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                        <SelectItem value="ALL">All Service Modes</SelectItem>
                        {SERVICE_MODES.map((m) => (
                          <SelectItem key={m.value} value={m.value}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="lg:col-span-2">
                    <Select value={customerTypeFilter} onValueChange={setCustomerTypeFilter}>
                      <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-xs">
                        <SelectValue placeholder="B2B / B2C" />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                        <SelectItem value="ALL">B2B &amp; B2C</SelectItem>
                        <SelectItem value="B2B">B2B Commercial</SelectItem>
                        <SelectItem value="B2C">B2C Personal</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="lg:col-span-2">
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-xs">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                        <SelectItem value="ALL">All Statuses</SelectItem>
                        <SelectItem value="OPEN">Open (No Bids)</SelectItem>
                        <SelectItem value="QUOTED">Quoted</SelectItem>
                        <SelectItem value="AWARDED">Awarded</SelectItem>
                        <SelectItem value="DRAFT">Drafts</SelectItem>
                        <SelectItem value="CANCELLED">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="lg:col-span-2">
                    <Select value={listingDayFilter} onValueChange={setListingDayFilter}>
                      <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-xs">
                        <SelectValue placeholder="Listing Day" />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                        <SelectItem value="ALL">All Listing Days</SelectItem>
                        <SelectItem value="today">Today</SelectItem>
                        <SelectItem value="yesterday">Yesterday</SelectItem>
                        <SelectItem value="week">This Week</SelectItem>
                        <SelectItem value="month">This Month</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-2 grid grid-cols-2 rounded-lg border border-blue-200 dark:border-zinc-700 bg-[#F0F6FF] dark:bg-zinc-950 p-0.5 h-9 text-xs">
                    <button
                      type="button"
                      onClick={() => setBoardLayout("split")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md font-semibold cursor-pointer ${
                        boardLayout === "split"
                          ? "bg-[#0057FF] text-white"
                          : "text-[#475569] dark:text-slate-400"
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                      Board
                    </button>
                    <button
                      type="button"
                      onClick={() => setBoardLayout("table")}
                      className={`inline-flex items-center justify-center gap-1 rounded-md font-semibold cursor-pointer ${
                        boardLayout === "table"
                          ? "bg-[#0057FF] text-white"
                          : "text-[#475569] dark:text-slate-400"
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5 shrink-0" />
                      Table
                    </button>
                  </div>
                </div>
              </div>

              {boardLayout === "table" && (
                <MarketplaceRfqTable
                  inquiries={filteredInquiries}
                  onSelectInquiry={(inq) => {
                    setSelectedInquiryId(inq.id);
                    setBoardLayout("split");
                  }}
                  onDuplicateInquiry={handleDuplicateInquiry}
                  onUpdateStatus={(id, status) => void handleUpdateInquiryStatus(id, status)}
                />
              )}

              {/* Split Master-Detail Board */}
              {boardLayout === "split" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Inquiries Feed */}
                <div className="lg:col-span-5 space-y-3">
                  {filteredInquiries.length === 0 ? (
                    <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 text-center space-y-3">
                      <Package className="w-10 h-10 text-blue-300 dark:text-slate-600 mx-auto" />
                      <p className="font-semibold text-[#0B1F3A] dark:text-white">
                        No matching shipping inquiries
                      </p>
                      <p className="text-sm text-[#475569] dark:text-slate-400">
                        Clear filters or post a new B2B/B2C inquiry to receive global quotes.
                      </p>
                    </div>
                  ) : (
                    filteredInquiries.map((inq) => {
                      const active = selectedInquiry?.id === inq.id;
                      const dayInfo = getListingDayInfo(inq.createdAt);
                      const vendorViews = Math.max(inq.viewCount ?? 0, inq.quotes.length);
                      const isNewListing = vendorViews === 0;
                      return (
                        <button
                          key={inq.id}
                          type="button"
                          onClick={() => handleSelectInquiry(inq.id)}
                          className={`w-full text-left rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                            active
                              ? "border-2 border-[#0057FF] bg-white dark:bg-zinc-900 shadow-[0_14px_34px_-14px_rgba(0,87,255,0.2)]"
                              : "border-blue-200/80 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/70 hover:border-blue-300 dark:hover:border-zinc-700 hover:bg-white dark:hover:bg-zinc-900 shadow-2xs"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-[#0057FF] dark:text-sky-400 tabular-nums">
                                {inq.referenceCode}
                              </span>
                              <span className="rounded-md bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-[10px] font-bold text-[#0B1F3A] dark:text-slate-200">
                                {inq.customerType}
                              </span>
                              <span className="rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/60 px-2 py-0.5 text-[10px] font-semibold text-[#0057FF] dark:text-sky-300">
                                {dayInfo.label}
                              </span>
                              {isNewListing ? (
                                <span className="rounded-md bg-emerald-500 text-white px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">
                                  NEW
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                                  <Eye className="w-3 h-3 text-[#0057FF]" />
                                  Read · {vendorViews} {vendorViews === 1 ? "vendor" : "vendors"}
                                </span>
                              )}
                              {inq.canManage && (
                                <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                  Your RFQ
                                </span>
                              )}
                            </div>
                            <StatusBadge status={inq.status} />
                          </div>

                          <div className="flex items-center gap-2 text-base font-bold text-[#0B1F3A] dark:text-white">
                            <span>
                              {inq.originCity}, {inq.originCountry}
                            </span>
                            <ArrowRight className="w-4 h-4 text-[#0057FF] dark:text-sky-400 shrink-0" />
                            <span>
                              {inq.destinationCity}, {inq.destinationCountry}
                            </span>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569] dark:text-slate-400">
                            <span className="inline-flex items-center gap-1 font-medium text-[#0B1F3A] dark:text-slate-200">
                              <ServiceModeIcon mode={inq.serviceMode} className="w-3.5 h-3.5 text-[#0057FF] dark:text-sky-400" />
                              {getServiceModeLabel(inq.serviceMode)}
                            </span>
                            <span className="tabular-nums">{inq.weightKg} kg</span>
                            {inq.volumeCbm ? (
                              <span className="tabular-nums">{inq.volumeCbm} CBM</span>
                            ) : null}
                            <span>{inq.incoterm}</span>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-blue-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                            <span className="text-[#475569] dark:text-slate-400 truncate max-w-[200px]">
                              {inq.cargoType}
                            </span>
                            <span className="font-bold text-[#0057FF] dark:text-sky-400 tabular-nums">
                              {inq.quotes.length}{" "}
                              {inq.quotes.length === 1 ? "Quote" : "Quotes"}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Right Column: Selected Inquiry + Quotes + Vendor Bid Box */}
                <div className="lg:col-span-7">
                  {selectedInquiry ? (
                    <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-7 shadow-sm space-y-6">
                      {/* Inquiry Header */}
                      <div className="border-b border-blue-100 dark:border-zinc-800 pb-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 px-2.5 py-1 text-xs font-bold text-[#0057FF] dark:text-sky-400 tabular-nums">
                              {selectedInquiry.referenceCode}
                            </span>
                            <span className="rounded-lg bg-slate-100 dark:bg-zinc-800 px-2.5 py-1 text-xs font-bold text-[#0B1F3A] dark:text-slate-200">
                              {selectedInquiry.customerType} Inquiry
                            </span>
                            <span
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                selectedInquiry.accountSource === "SAAS"
                                  ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70"
                                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70"
                              }`}
                            >
                              {selectedInquiry.accountSource === "SAAS"
                                ? "SaaS Member"
                                : "Marketplace Guest"}
                            </span>
                            <StatusBadge status={selectedInquiry.status} />
                            <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#0057FF] dark:text-sky-300">
                              Listed: {getListingDayInfo(selectedInquiry.createdAt).label}
                            </span>
                            {Math.max(selectedInquiry.viewCount ?? 0, selectedInquiry.quotes.length) === 0 ? (
                              <span className="rounded-full bg-emerald-500 text-white px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider">
                                NEW
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-zinc-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                                <Eye className="w-3 h-3 text-[#0057FF]" />
                                Read · {Math.max(selectedInquiry.viewCount ?? 0, selectedInquiry.quotes.length)}{" "}
                                {Math.max(selectedInquiry.viewCount ?? 0, selectedInquiry.quotes.length) === 1
                                  ? "vendor"
                                  : "vendors"}
                              </span>
                            )}
                            <span className="rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/70 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                              {getCustomerSegmentLabel(selectedInquiry.customerSegment)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {selectedInquiry.budgetMax && (
                              <span className="text-xs font-semibold text-[#475569] dark:text-slate-400 tabular-nums mr-1">
                                Target Budget: {selectedInquiry.currency}{" "}
                                {selectedInquiry.budgetMax.toLocaleString()}
                              </span>
                            )}
                            {selectedInquiry.canManage && selectedInquiry.status !== "AWARDED" && (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    editingInquiryId === selectedInquiry.id
                                      ? setEditingInquiryId(null)
                                      : startEditingInquiry(selectedInquiry)
                                  }
                                  className="h-8 rounded-lg border-blue-200 dark:border-zinc-700 text-xs cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5 mr-1" />
                                  {editingInquiryId === selectedInquiry.id ? "Cancel Edit" : "Edit"}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleToggleInquiryStatus(selectedInquiry)}
                                  className="h-8 rounded-lg border-blue-200 dark:border-zinc-700 text-xs cursor-pointer"
                                >
                                  {selectedInquiry.status === "CLOSED" ? (
                                    <>
                                      <RotateCcw className="w-3.5 h-3.5 mr-1" />
                                      Reopen
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5 mr-1" />
                                      Close
                                    </>
                                  )}
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={deletingInquiryId === selectedInquiry.id}
                                  onClick={() => handleDeleteInquiry(selectedInquiry)}
                                  className="h-8 rounded-lg border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-xs cursor-pointer"
                                >
                                  {deletingInquiryId === selectedInquiry.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <>
                                      <Trash2 className="w-3.5 h-3.5 mr-1" />
                                      Delete
                                    </>
                                  )}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>

                        {editingInquiryId === selectedInquiry.id && (
                          <form
                            onSubmit={handleSaveInquiryEdit}
                            className="rounded-xl border border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950/80 p-4 space-y-3"
                          >
                            <p className="text-xs font-bold uppercase tracking-wider text-[#0057FF] dark:text-sky-400">
                              Edit Shipping Inquiry ({selectedInquiry.referenceCode})
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold">Origin City *</Label>
                                <Input
                                  required
                                  value={editOriginCity}
                                  onChange={(e) => setEditOriginCity(e.target.value)}
                                  className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold">Destination City *</Label>
                                <Input
                                  required
                                  value={editDestCity}
                                  onChange={(e) => setEditDestCity(e.target.value)}
                                  className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold">Weight (kg) *</Label>
                                <Input
                                  type="number"
                                  step="any"
                                  min="0.1"
                                  required
                                  value={editWeightKg}
                                  onChange={(e) => setEditWeightKg(e.target.value)}
                                  className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold">Pieces *</Label>
                                <Input
                                  type="number"
                                  min="1"
                                  required
                                  value={editPieces}
                                  onChange={(e) => setEditPieces(e.target.value)}
                                  className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold">Target Budget</Label>
                                <Input
                                  type="number"
                                  min="1"
                                  value={editBudgetMax}
                                  onChange={(e) => setEditBudgetMax(e.target.value)}
                                  placeholder="Optional"
                                  className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                                />
                              </div>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold">Shipment Notes *</Label>
                              <Textarea
                                required
                                rows={2}
                                value={editNotes}
                                onChange={(e) => setEditNotes(e.target.value)}
                                className="rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                              />
                            </div>
                            <div className="flex justify-end gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => setEditingInquiryId(null)}
                                className="h-8 rounded-lg text-xs cursor-pointer"
                              >
                                Cancel
                              </Button>
                              <Button
                                type="submit"
                                size="sm"
                                disabled={editSaving}
                                className="h-8 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs cursor-pointer"
                              >
                                {editSaving ? "Saving..." : "Save Changes"}
                              </Button>
                            </div>
                          </form>
                        )}

                        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0B1F3A] dark:text-white flex flex-wrap items-center gap-2">
                          <span>
                            {selectedInquiry.originCity}, {selectedInquiry.originCountry}
                          </span>
                          <ArrowRight className="w-5 h-5 text-[#0057FF] dark:text-sky-400" />
                          <span>
                            {selectedInquiry.destinationCity},{" "}
                            {selectedInquiry.destinationCountry}
                          </span>
                        </h2>

                        <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
                          {selectedInquiry.notes}
                        </p>

                        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                          <div className="rounded-xl bg-[#F5F9FF] dark:bg-zinc-950/70 p-3">
                            <dt className="text-[11px] font-semibold uppercase text-[#475569] dark:text-slate-400">
                              Mode &amp; Term
                            </dt>
                            <dd className="text-xs sm:text-sm font-bold text-[#0B1F3A] dark:text-white mt-0.5">
                              {getServiceModeLabel(selectedInquiry.serviceMode)} ({selectedInquiry.incoterm})
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F5F9FF] dark:bg-zinc-950/70 p-3">
                            <dt className="text-[11px] font-semibold uppercase text-[#475569] dark:text-slate-400">
                              Cargo &amp; Pieces
                            </dt>
                            <dd className="text-xs sm:text-sm font-bold text-[#0B1F3A] dark:text-white mt-0.5">
                              {selectedInquiry.pieces} pcs · {selectedInquiry.cargoType}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F5F9FF] dark:bg-zinc-950/70 p-3">
                            <dt className="text-[11px] font-semibold uppercase text-[#475569] dark:text-slate-400">
                              Weight / Volume
                            </dt>
                            <dd className="text-xs sm:text-sm font-bold text-[#0B1F3A] dark:text-white tabular-nums mt-0.5">
                              {selectedInquiry.weightKg} kg
                              {selectedInquiry.volumeCbm
                                ? ` / ${selectedInquiry.volumeCbm} CBM`
                                : ""}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-[#F5F9FF] dark:bg-zinc-950/70 p-3">
                            <dt className="text-[11px] font-semibold uppercase text-[#475569] dark:text-slate-400">
                              Shipper
                            </dt>
                            <dd className="text-xs sm:text-sm font-bold text-[#0B1F3A] dark:text-white mt-0.5 truncate">
                              {selectedInquiry.companyName || selectedInquiry.customerName}
                            </dd>
                          </div>
                        </dl>

                        {selectedInquiry.status === "AWARDED" &&
                          selectedInquiry.customerContact &&
                          !selectedInquiry.canManage && (
                            <div className="mt-4 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-4">
                              <div className="flex items-center gap-2 mb-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                <p className="text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                                  Direct Contact Unlocked — Shipper Details
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#0B1F3A] dark:text-slate-100">
                                {(selectedInquiry.companyName || selectedInquiry.customerName) && (
                                  <span className="font-semibold">
                                    {selectedInquiry.companyName || selectedInquiry.customerName}
                                  </span>
                                )}
                                <a
                                  href={`mailto:${selectedInquiry.customerContact.email}`}
                                  className="inline-flex items-center gap-1.5 font-medium text-[#0057FF] dark:text-sky-400 hover:underline"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                  {selectedInquiry.customerContact.email}
                                </a>
                                {selectedInquiry.customerContact.phone && (
                                  <>
                                    <a
                                      href={`tel:${selectedInquiry.customerContact.phone}`}
                                      className="inline-flex items-center gap-1.5 font-medium text-[#0B1F3A] dark:text-slate-200 hover:text-[#0057FF] dark:hover:text-sky-400"
                                    >
                                      <Phone className="w-3.5 h-3.5" />
                                      {selectedInquiry.customerContact.phone}
                                    </a>
                                    {selectedInquiry.customerContact.phone.replace(
                                      /[^\d]/g,
                                      ""
                                    ).length >= 7 && (
                                      <a
                                        href={`https://wa.me/${selectedInquiry.customerContact.phone.replace(
                                          /[^\d]/g,
                                          ""
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-0.5 font-semibold transition-colors"
                                      >
                                        WhatsApp Shipper
                                      </a>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          )}
                      </div>

                      {/* Competitive Quotes Comparison */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                            Competitive Vendor Quotations ({sortedQuotes.length})
                          </h3>
                          <div className="flex flex-wrap items-center gap-2">
                            {sortedQuotes.length > 0 && (
                              <div className="inline-flex rounded-full border border-blue-200 dark:border-zinc-700 bg-[#F0F6FF] dark:bg-zinc-950 p-0.5 text-xs">
                                <button
                                  type="button"
                                  onClick={() => setQuoteViewMode("cards")}
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold cursor-pointer ${
                                    quoteViewMode === "cards"
                                      ? "bg-[#0B1F3A] dark:bg-[#0057FF] text-white"
                                      : "text-[#475569] dark:text-slate-400"
                                  }`}
                                >
                                  <LayoutGrid className="w-3 h-3" />
                                  {t.compareCards}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQuoteViewMode("matrix")}
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold cursor-pointer ${
                                    quoteViewMode === "matrix"
                                      ? "bg-[#0B1F3A] dark:bg-[#0057FF] text-white"
                                      : "text-[#475569] dark:text-slate-400"
                                  }`}
                                >
                                  <Table2 className="w-3 h-3" />
                                  {t.compareMatrix}
                                </button>
                              </div>
                            )}
                            {sortedQuotes.length > 1 && (
                              <div className="inline-flex rounded-full border border-blue-200 dark:border-zinc-700 bg-[#F0F6FF] dark:bg-zinc-950 p-0.5 text-xs">
                                <button
                                  type="button"
                                  onClick={() => setQuoteSort("price")}
                                  className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${
                                    quoteSort === "price"
                                      ? "bg-[#0057FF] text-white"
                                      : "text-[#475569] dark:text-slate-400"
                                  }`}
                                >
                                  Lowest Price
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQuoteSort("speed")}
                                  className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${
                                    quoteSort === "speed"
                                      ? "bg-[#0057FF] text-white"
                                      : "text-[#475569] dark:text-slate-400"
                                  }`}
                                >
                                  Fastest Transit
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {sortedQuotes.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950/60 p-6 text-center text-sm text-[#475569] dark:text-slate-400">
                            No vendor quotes submitted yet. Registered logistics providers can
                            submit the first competitive quote below.
                          </div>
                        ) : quoteViewMode === "matrix" ? (
                          <div className="rounded-xl border border-blue-200/80 dark:border-zinc-800 overflow-x-auto bg-white dark:bg-zinc-950">
                            <table className="w-full text-xs text-left">
                              <thead className="bg-[#F0F6FF] dark:bg-zinc-900 text-[#0B1F3A] dark:text-slate-200 border-b border-blue-200/80 dark:border-zinc-800">
                                <tr>
                                  <th className="py-2.5 px-3 font-bold">Provider</th>
                                  <th className="py-2.5 px-3 font-bold">Price ({displayCurrency})</th>
                                  <th className="py-2.5 px-3 font-bold">Transit</th>
                                  <th className="py-2.5 px-3 font-bold">Customs / Ins.</th>
                                  <th className="py-2.5 px-3 font-bold">Status</th>
                                  <th className="py-2.5 px-3 font-bold text-right">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-blue-100 dark:divide-zinc-800">
                                {sortedQuotes.map((quote) => {
                                  const converted = convertCurrency(
                                    quote.price,
                                    quote.currency,
                                    displayCurrency,
                                    liveRates
                                  );
                                  const isAwarded = quote.status === "ACCEPTED";
                                  return (
                                    <tr key={quote.id} className={isAwarded ? "bg-emerald-50/50 dark:bg-emerald-950/20" : ""}>
                                      <td className="py-2.5 px-3">
                                        <p className="font-bold text-[#0B1F3A] dark:text-white">
                                          {quote.vendor.companyName}
                                        </p>
                                        <p className="text-[11px] text-[#475569] dark:text-slate-400">
                                          {getProviderTypeLabel(quote.vendor.providerType)} · ★ {quote.vendor.rating.toFixed(1)}
                                        </p>
                                      </td>
                                      <td className="py-2.5 px-3 tabular-nums">
                                        <p className="font-extrabold text-[#0057FF] dark:text-sky-400">
                                          {formatMoney(quote.price, quote.currency)}
                                        </p>
                                        {quote.currency !== displayCurrency && (
                                          <p className="text-[11px] text-[#475569] dark:text-slate-400">
                                            ≈ {formatMoney(converted, displayCurrency)}
                                          </p>
                                        )}
                                      </td>
                                      <td className="py-2.5 px-3 whitespace-nowrap font-medium">
                                        {quote.transitDaysMin}–{quote.transitDaysMax} days
                                      </td>
                                      <td className="py-2.5 px-3 whitespace-nowrap">
                                        {quote.customsIncluded ? "Customs ✓" : "No Customs"} ·{" "}
                                        {quote.insuranceIncluded ? "Insured ✓" : "Uninsured"}
                                      </td>
                                      <td className="py-2.5 px-3 whitespace-nowrap">
                                        <span className="font-semibold">
                                          {isAwarded
                                            ? "Awarded"
                                            : quote.negotiationStatus === "CUSTOMER_COUNTERED"
                                              ? `Counter: ${quote.currency} ${quote.counterPrice?.toLocaleString()}`
                                              : quote.negotiationStatus === "VENDOR_REVISED"
                                                ? "Revised"
                                                : "Submitted"}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                        {selectedInquiry.canManage &&
                                          selectedInquiry.status !== "AWARDED" && (
                                            <Button
                                              type="button"
                                              size="sm"
                                              disabled={awardingId === quote.id}
                                              onClick={() => handleAwardQuote(selectedInquiry.id, quote.id)}
                                              className="h-7 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                                            >
                                              {t.acceptQuote}
                                            </Button>
                                          )}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {initialAcceptQuoteId &&
                              selectedInquiry.canManage &&
                              selectedInquiry.status !== "AWARDED" &&
                              (() => {
                                const targetQuote = sortedQuotes.find(
                                  (q) => q.id === initialAcceptQuoteId
                                );
                                if (!targetQuote) return null;
                                return (
                                  <div className="rounded-xl border-2 border-emerald-400 bg-emerald-50/90 dark:bg-emerald-950/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="text-xs text-emerald-950 dark:text-emerald-100">
                                      <p className="font-bold text-sm">
                                        Accept quote from {targetQuote.vendor.companyName}?
                                      </p>
                                      <p className="text-emerald-800 dark:text-emerald-300 mt-0.5">
                                        {targetQuote.currency}{" "}
                                        {targetQuote.price.toLocaleString()} ·{" "}
                                        {targetQuote.transitDaysMin}–{targetQuote.transitDaysMax} days
                                        · {targetQuote.serviceIncluded}
                                      </p>
                                    </div>
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={awardingId === targetQuote.id}
                                      onClick={() =>
                                        handleAwardQuote(selectedInquiry.id, targetQuote.id)
                                      }
                                      className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
                                    >
                                      {awardingId === targetQuote.id ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                                      ) : (
                                        <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                                      )}
                                      Confirm &amp; Accept Quote
                                    </Button>
                                  </div>
                                );
                              })()}
                            {sortedQuotes.map((quote) => {
                              const isAwarded = quote.status === "ACCEPTED";
                              const isLowest = quote.id === lowestQuoteId;
                              const isFastest = quote.id === fastestQuoteId;

                              return (
                                <div
                                  key={quote.id}
                                  className={`rounded-xl border p-4 transition-all ${
                                    isAwarded
                                      ? "border-2 border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20"
                                      : "border-blue-200/80 dark:border-zinc-800 bg-[#F8FBFF]/60 dark:bg-zinc-950/60 hover:bg-white dark:hover:bg-zinc-900"
                                  }`}
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-bold text-[#0B1F3A] dark:text-white">
                                          {quote.vendor.companyName}
                                        </span>
                                        {quote.vendor.verified && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 px-2 py-0.5 text-[10px] font-bold text-[#0057FF] dark:text-sky-400">
                                            <ShieldCheck className="w-3 h-3" />
                                            Verified
                                          </span>
                                        )}
                                        {isAwarded && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                                            <Award className="w-3 h-3" />
                                            Winning Quote
                                          </span>
                                        )}
                                        {!isAwarded && quote.isPriority && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 dark:bg-violet-950/50 border border-violet-200 dark:border-violet-800/70 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300">
                                            Priority Quote
                                          </span>
                                        )}
                                        {!isAwarded && isLowest && (
                                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                            <Sparkles className="w-3 h-3" />
                                            Best Price
                                          </span>
                                        )}
                                        {!isAwarded && isFastest && (
                                          <span className="rounded-full bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800/70 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                                            Fastest
                                          </span>
                                        )}
                                      </div>

                                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569] dark:text-slate-400">
                                        <span>
                                          {getProviderTypeLabel(quote.vendor.providerType)} ·{" "}
                                          {quote.vendor.city}, {quote.vendor.country}
                                        </span>
                                        <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                          {quote.vendor.rating.toFixed(1)}
                                        </span>
                                        <span className="inline-flex items-center gap-1 font-medium text-[#0B1F3A] dark:text-slate-200">
                                          <Clock className="w-3 h-3 text-[#0057FF] dark:text-sky-400" />
                                          {quote.transitDaysMin}–{quote.transitDaysMax} days
                                        </span>
                                      </div>
                                    </div>

                                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                                      <div className="text-right">
                                        <p className="font-display text-2xl font-extrabold text-[#0057FF] dark:text-sky-400 tabular-nums">
                                          {quote.currency} {quote.price.toLocaleString()}
                                        </p>
                                        {quote.currency !== displayCurrency && (
                                          <p className="text-[11px] font-medium text-[#475569] dark:text-slate-400 tabular-nums">
                                            ≈ {formatMoney(convertCurrency(quote.price, quote.currency, displayCurrency, liveRates), displayCurrency, locale)}
                                          </p>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5 justify-end">
                                        {selectedInquiry.canManage &&
                                          selectedInquiry.status !== "AWARDED" && (
                                            <>
                                              <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                  setNegotiateQuoteId(
                                                    negotiateQuoteId === quote.id ? null : quote.id
                                                  );
                                                  setCounterPriceInput(String(Math.round(quote.price * 0.9)));
                                                  setCounterNoteInput("");
                                                }}
                                                className="rounded-lg border-blue-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                                              >
                                                <Handshake className="w-3.5 h-3.5 mr-1" />
                                                {t.negotiatePrice}
                                              </Button>
                                              <Button
                                                type="button"
                                                size="sm"
                                                disabled={awardingId === quote.id}
                                                onClick={() =>
                                                  handleAwardQuote(selectedInquiry.id, quote.id)
                                                }
                                                className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                              >
                                                {awardingId === quote.id ? (
                                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                ) : (
                                                  t.acceptQuote
                                                )}
                                              </Button>
                                            </>
                                          )}
                                        {snapshot.currentVendor?.id === quote.vendorId &&
                                          selectedInquiry.status !== "AWARDED" && (
                                            <Button
                                              type="button"
                                              size="sm"
                                              variant="outline"
                                              onClick={() => {
                                                setReviseQuoteId(
                                                  reviseQuoteId === quote.id ? null : quote.id
                                                );
                                                setRevisePriceInput(
                                                  String(quote.counterPrice ?? quote.price)
                                                );
                                                setReviseNoteInput("");
                                              }}
                                              className="rounded-lg border-amber-300 text-amber-800 dark:text-amber-300 text-xs font-semibold cursor-pointer"
                                            >
                                              <Pencil className="w-3.5 h-3.5 mr-1" />
                                              {t.reviseQuote}
                                            </Button>
                                          )}
                                      </div>
                                    </div>
                                  </div>

                                  {quote.negotiationStatus !== "NONE" && (
                                    <div className="mt-2.5 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-semibold text-amber-900 dark:text-amber-200">
                                        {quote.negotiationStatus === "CUSTOMER_COUNTERED"
                                          ? `Customer Counter-Offer: ${quote.currency} ${quote.counterPrice?.toLocaleString()}`
                                          : "Provider Revised Quote"}
                                      </span>
                                      {quote.counterNote && (
                                        <span className="text-amber-800 dark:text-amber-300">
                                          “{quote.counterNote}”
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  {negotiateQuoteId === quote.id && (
                                    <div className="mt-3 rounded-lg border border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3 space-y-2.5">
                                      <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                                        Propose Counter-Offer ({quote.currency})
                                      </p>
                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                        <Input
                                          type="number"
                                          min="1"
                                          step="any"
                                          value={counterPriceInput}
                                          onChange={(e) => setCounterPriceInput(e.target.value)}
                                          placeholder={`Target price (${quote.currency})`}
                                          className="h-8 text-xs"
                                        />
                                        <Input
                                          value={counterNoteInput}
                                          onChange={(e) => setCounterNoteInput(e.target.value)}
                                          placeholder="Reason / target terms..."
                                          className="h-8 text-xs sm:col-span-2"
                                        />
                                      </div>
                                      <div className="flex justify-end gap-2">
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => setNegotiateQuoteId(null)}
                                          className="h-7 text-xs cursor-pointer"
                                        >
                                          Cancel
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          disabled={negotiateSubmitting}
                                          onClick={() => handleCustomerCounter(quote)}
                                          className="h-7 rounded-md bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs cursor-pointer"
                                        >
                                          {negotiateSubmitting ? "Sending..." : t.submitCounterOffer}
                                        </Button>
                                      </div>
                                    </div>
                                  )}

                                  {reviseQuoteId === quote.id && (
                                    <div className="mt-3 rounded-lg border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-zinc-900 p-3 space-y-2.5">
                                      <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                                        Update Your Quoted Price ({quote.currency})
                                      </p>
                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                        <Input
                                          type="number"
                                          min="1"
                                          step="any"
                                          value={revisePriceInput}
                                          onChange={(e) => setRevisePriceInput(e.target.value)}
                                          placeholder={`New price (${quote.currency})`}
                                          className="h-8 text-xs"
                                        />
                                        <Input
                                          value={reviseNoteInput}
                                          onChange={(e) => setReviseNoteInput(e.target.value)}
                                          placeholder="Updated terms or note..."
                                          className="h-8 text-xs sm:col-span-2"
                                        />
                                      </div>
                                      <div className="flex justify-end gap-2">
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="ghost"
                                          onClick={() => setReviseQuoteId(null)}
                                          className="h-7 text-xs cursor-pointer"
                                        >
                                          Cancel
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          disabled={negotiateSubmitting}
                                          onClick={() => handleVendorRevise(quote)}
                                          className="h-7 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs cursor-pointer"
                                        >
                                          {negotiateSubmitting ? "Updating..." : "Publish Revised Quote"}
                                        </Button>
                                      </div>
                                    </div>
                                  )}

                                  <div className="mt-3 pt-2.5 border-t border-blue-100 dark:border-zinc-800 space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                      <span className="font-semibold text-[#0B1F3A] dark:text-slate-200">
                                        {quote.serviceIncluded}
                                      </span>
                                      {quote.customsIncluded && (
                                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                          <CheckCircle2 className="w-3 h-3" />
                                          Customs Included
                                        </span>
                                      )}
                                      {quote.insuranceIncluded && (
                                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                          <CheckCircle2 className="w-3 h-3" />
                                          Insured
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-xs text-[#475569] dark:text-slate-300 leading-relaxed">
                                      {quote.notes}
                                    </p>

                                    {quote.vendorContact && (
                                      <div className="mt-3 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white/90 dark:bg-zinc-900/90 p-3">
                                        <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400 mb-1.5">
                                          Direct Contact Unlocked — Winning Provider
                                        </p>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                                          <a
                                            href={`mailto:${quote.vendorContact.email}`}
                                            className="inline-flex items-center gap-1.5 font-medium text-[#0057FF] dark:text-sky-400 hover:underline"
                                          >
                                            <Mail className="w-3.5 h-3.5" />
                                            {quote.vendorContact.email}
                                          </a>
                                          {quote.vendorContact.phone && (
                                            <>
                                              <a
                                                href={`tel:${quote.vendorContact.phone}`}
                                                className="inline-flex items-center gap-1.5 font-medium text-[#0B1F3A] dark:text-slate-200 hover:text-[#0057FF] dark:hover:text-sky-400"
                                              >
                                                <Phone className="w-3.5 h-3.5" />
                                                {quote.vendorContact.phone}
                                              </a>
                                              {quote.vendorContact.phone.replace(
                                                /[^\d]/g,
                                                ""
                                              ).length >= 7 && (
                                                <a
                                                  href={`https://wa.me/${quote.vendorContact.phone.replace(
                                                    /[^\d]/g,
                                                    ""
                                                  )}`}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="inline-flex items-center gap-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-0.5 font-semibold transition-colors"
                                                >
                                                  WhatsApp
                                                </a>
                                              )}
                                            </>
                                          )}
                                          {quote.vendorContact.website && (
                                            <a
                                              href={quote.vendorContact.website}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="inline-flex items-center gap-1 text-[#475569] dark:text-slate-300 hover:text-[#0057FF] dark:hover:text-sky-400 hover:underline"
                                            >
                                              <Globe2 className="w-3.5 h-3.5" />
                                              Website
                                            </a>
                                          )}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Awarded Shipment Journey Tracker */}
                      {selectedInquiry.status === "AWARDED" && (
                        <div className="border-t border-blue-100 dark:border-zinc-800 pt-5 space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Navigation className="w-4 h-4 text-[#0057FF] dark:text-sky-400" />
                              <h3 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                                {t.shipmentJourney}
                              </h3>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              {selectedInquiry.trackingReference && (
                                <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-3 py-1 font-mono font-bold text-[#0057FF] dark:text-sky-300">
                                  Ref: {selectedInquiry.trackingReference}
                                </span>
                              )}
                              <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-3 py-1 font-bold text-emerald-800 dark:text-emerald-300">
                                {getShipmentStageLabel(selectedInquiry.shipmentStage)}
                              </span>
                            </div>
                          </div>

                          {/* 8-Stage Milestone Progress */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
                            {SHIPMENT_STAGES.map((stage, idx) => {
                              const currentIdx = Math.max(
                                0,
                                SHIPMENT_STAGES.findIndex(
                                  (s) => s.value === selectedInquiry.shipmentStage
                                )
                              );
                              const completed = idx <= currentIdx;
                              return (
                                <div
                                  key={stage.value}
                                  className={`rounded-lg border px-2 py-2 text-center transition-colors ${
                                    completed
                                      ? "border-emerald-300 bg-emerald-50/80 dark:border-emerald-800 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200"
                                      : "border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/40 text-slate-400"
                                  }`}
                                >
                                  <p className="text-[10px] font-bold uppercase tracking-wide">
                                    Step {idx + 1}
                                  </p>
                                  <p className="text-[11px] font-semibold leading-tight mt-0.5">
                                    {stage.label}
                                  </p>
                                </div>
                              );
                            })}
                          </div>

                          {/* Timeline History */}
                          {selectedInquiry.journeyEvents.length > 0 && (
                            <div className="rounded-xl border border-blue-100 dark:border-zinc-800 bg-[#F8FBFF]/70 dark:bg-zinc-950/50 p-3.5 space-y-2.5">
                              {selectedInquiry.journeyEvents.map((ev, i) => (
                                <div key={`${ev.createdAt}-${i}`} className="flex items-start justify-between gap-3 text-xs border-b last:border-b-0 border-blue-100/70 dark:border-zinc-800 pb-2 last:pb-0">
                                  <div>
                                    <p className="font-bold text-[#0B1F3A] dark:text-white">
                                      {getShipmentStageLabel(ev.stage)}
                                      {ev.location ? ` · ${ev.location}` : ""}
                                    </p>
                                    <p className="text-[#475569] dark:text-slate-300 mt-0.5">
                                      {ev.note}
                                    </p>
                                  </div>
                                  <span className="text-[11px] text-[#475569] dark:text-slate-400 whitespace-nowrap">
                                    {formatIntlDateTime(ev.createdAt, locale, timeZone)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Winning Provider / SuperAdmin Milestone Update Form */}
                          {(isSuperAdmin ||
                            (snapshot.currentVendor &&
                              selectedInquiry.quotes.some(
                                (q) =>
                                  q.status === "ACCEPTED" &&
                                  q.vendorId === snapshot.currentVendor?.id
                              ))) && (
                            <form
                              onSubmit={handleUpdateJourney}
                              className="rounded-xl border border-blue-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 space-y-3"
                            >
                              <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                                {t.updateMilestone} (Notifies Shipper via Email)
                              </p>
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <Select
                                  value={journeyStageInput}
                                  onValueChange={setJourneyStageInput}
                                >
                                  <SelectTrigger className="h-9 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {SHIPMENT_STAGES.map((st) => (
                                      <SelectItem key={st.value} value={st.value}>
                                        {st.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Input
                                  value={journeyTrackingInput}
                                  onChange={(e) => setJourneyTrackingInput(e.target.value)}
                                  placeholder="AWB / BL / Container #"
                                  className="h-9 text-xs"
                                />
                                <Input
                                  value={journeyLocationInput}
                                  onChange={(e) => setJourneyLocationInput(e.target.value)}
                                  placeholder="Current Hub / Port / City"
                                  className="h-9 text-xs"
                                />
                              </div>
                              <div className="flex flex-col sm:flex-row gap-2">
                                <Input
                                  required
                                  value={journeyNoteInput}
                                  onChange={(e) => setJourneyNoteInput(e.target.value)}
                                  placeholder="Milestone update note (e.g. Cleared export customs at Lahore)..."
                                  className="h-9 text-xs flex-1"
                                />
                                <Button
                                  type="submit"
                                  size="sm"
                                  disabled={journeySubmitting}
                                  className="h-9 rounded-lg bg-[#0057FF] hover:bg-[#0044CC] text-white text-xs font-semibold cursor-pointer"
                                >
                                  {journeySubmitting ? "Updating..." : t.updateMilestone}
                                </Button>
                              </div>
                            </form>
                          )}
                        </div>
                      )}

                      {/* Intelligent Matched Providers Panel */}
                      {selectedInquiry.status !== "AWARDED" &&
                        selectedInquiry.status !== "CANCELLED" &&
                        matchedProviders.length > 0 && (
                          <div className="border-t border-blue-100 dark:border-zinc-800 pt-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-[#0057FF]" />
                                <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                                  Intelligent Matched Providers ({matchedProviders.length})
                                </h3>
                              </div>
                              <span className="text-[11px] text-[#475569] dark:text-slate-400">
                                Auto-ranked by corridor, mode, cargo, verification &amp; SLA
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {matchedProviders.map(({ vendor, score, matchReasons, isInvited }) => {
                                const waUrl = buildWhatsAppRfqUrl(
                                  vendor.contactPhone,
                                  selectedInquiry.referenceCode,
                                  `${selectedInquiry.originCity} → ${selectedInquiry.destinationCity}`,
                                  typeof window !== "undefined" ? window.location.href : "https://psswwe.com/marketplace"
                                );
                                return (
                                  <div
                                    key={vendor.id}
                                    className="rounded-xl border border-blue-200/80 dark:border-zinc-800 bg-[#F8FBFF]/80 dark:bg-zinc-950/60 p-3 flex flex-col justify-between gap-2"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <p className="text-xs font-bold text-[#0B1F3A] dark:text-white truncate">
                                          {vendor.companyName}
                                        </p>
                                        <p className="text-[11px] text-[#475569] dark:text-slate-400 truncate">
                                          {vendor.city}, {vendor.country} · ★ {vendor.rating.toFixed(1)}
                                        </p>
                                      </div>
                                      <span className="rounded-full bg-[#0057FF] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                                        {score}% Match
                                      </span>
                                    </div>

                                    <div className="flex flex-wrap gap-1">
                                      {matchReasons.map((reason) => (
                                        <span
                                          key={reason}
                                          className="rounded bg-white dark:bg-zinc-900 border border-blue-100 dark:border-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300"
                                        >
                                          {reason}
                                        </span>
                                      ))}
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-1">
                                      {(selectedInquiry.canManage || isSuperAdmin) && (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant={isInvited ? "outline" : "default"}
                                          disabled={isInvited || invitingVendorId === vendor.id}
                                          onClick={() => handleInviteVendor(selectedInquiry.id, vendor.id)}
                                          className={`h-7 text-[11px] font-semibold cursor-pointer ${
                                            isInvited
                                              ? "border-emerald-300 text-emerald-700"
                                              : "bg-[#0B1F3A] hover:bg-slate-800 text-white"
                                          }`}
                                        >
                                          <UserPlus className="w-3 h-3 mr-1" />
                                          {isInvited
                                            ? "Invited ✓"
                                            : invitingVendorId === vendor.id
                                              ? "Inviting..."
                                              : "Invite to Quote"}
                                        </Button>
                                      )}
                                      {waUrl && (
                                        <a
                                          href={waUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 text-[11px] font-semibold"
                                        >
                                          WhatsApp Alert
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                      {/* Vendor Quote Submission Panel */}
                      {selectedInquiry.status !== "AWARDED" &&
                        selectedInquiry.status !== "CLOSED" && (
                          <div className="border-t border-blue-100 dark:border-zinc-800 pt-5">
                            {snapshot.currentVendor ? (
                              <form onSubmit={handleSubmitQuote} className="space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                                      Submit Competitive Quote as{" "}
                                      <span className="text-[#0057FF] dark:text-sky-400">
                                        {snapshot.currentVendor.companyName}
                                      </span>
                                    </h3>
                                    <p className="text-xs text-[#475569] dark:text-slate-400">
                                      Your bid will appear immediately in the comparison table above.
                                    </p>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                  <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Quote Price *</Label>
                                    <Input
                                      type="number"
                                      step="any"
                                      min="1"
                                      required
                                      value={quotePrice}
                                      onChange={(e) => setQuotePrice(e.target.value)}
                                      placeholder="1850"
                                      className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Currency</Label>
                                    <Select value={quoteCurrency} onValueChange={setQuoteCurrency}>
                                      <SelectTrigger className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                                        {SUPPORTED_CURRENCIES.map((c) => (
                                          <SelectItem key={c} value={c}>
                                            {c}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Min Days *</Label>
                                    <Input
                                      type="number"
                                      min="1"
                                      required
                                      value={quoteDaysMin}
                                      onChange={(e) => setQuoteDaysMin(e.target.value)}
                                      className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Max Days *</Label>
                                    <Input
                                      type="number"
                                      min="1"
                                      required
                                      value={quoteDaysMax}
                                      onChange={(e) => setQuoteDaysMax(e.target.value)}
                                      className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm"
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Service Scope *</Label>
                                    <Input
                                      required
                                      value={quoteServiceIncluded}
                                      onChange={(e) => setQuoteServiceIncluded(e.target.value)}
                                      placeholder="Door-to-Door DDP + Customs"
                                      className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Valid Until</Label>
                                    <Input
                                      type="date"
                                      value={quoteValidUntil}
                                      onChange={(e) => setQuoteValidUntil(e.target.value)}
                                      className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm"
                                    />
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-5">
                                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                                    <Checkbox
                                      checked={quoteCustoms}
                                      onCheckedChange={(v) => setQuoteCustoms(!!v)}
                                    />
                                    Customs clearance included
                                  </label>
                                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                                    <Checkbox
                                      checked={quoteInsurance}
                                      onCheckedChange={(v) => setQuoteInsurance(!!v)}
                                    />
                                    Transit insurance included
                                  </label>
                                </div>

                                <div className="space-y-1">
                                  <Label className="text-xs font-semibold">
                                    Routing &amp; Handling Notes *
                                  </Label>
                                  <Textarea
                                    required
                                    rows={2}
                                    value={quoteNotes}
                                    onChange={(e) => setQuoteNotes(e.target.value)}
                                    placeholder="Outline carrier routing, pickup window, and surcharge details..."
                                    className="rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm"
                                  />
                                </div>

                                <Button
                                  type="submit"
                                  disabled={quoteSubmitting}
                                  className="h-10 rounded-xl bg-[#0057FF] hover:bg-[#0046D5] text-white font-semibold px-6 cursor-pointer"
                                >
                                  {quoteSubmitting ? (
                                    <>
                                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                      Submitting Quote...
                                    </>
                                  ) : (
                                    "Submit Competitive Quote"
                                  )}
                                </Button>
                              </form>
                            ) : (
                              <div className="rounded-xl bg-[#F0F6FF] dark:bg-zinc-950/70 border border-blue-200/80 dark:border-zinc-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                  <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                                    Are you a courier company, freight forwarder, or cargo agent?
                                  </p>
                                  <p className="text-xs text-[#475569] dark:text-slate-400">
                                    Register your logistics profile in under a minute to quote on this inquiry.
                                  </p>
                                </div>
                                <Button
                                  type="button"
                                  onClick={() => setActiveTab("register")}
                                  className="rounded-xl bg-[#0B1F3A] dark:bg-[#0057FF] hover:bg-[#0057FF] dark:hover:bg-[#0046D5] text-white text-xs font-semibold shrink-0 cursor-pointer"
                                >
                                  Register &amp; Quote
                                </Button>
                              </div>
                            )}
                          </div>
                        )}

                      {/* Inquiry Q&A / Discussion Thread */}
                      <div className="pt-4 border-t border-blue-100 dark:border-zinc-800 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-display font-bold text-[#0B1F3A] dark:text-white flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-[#0057FF] dark:text-sky-400" />
                            Inquiry Discussion &amp; Q&amp;A ({selectedInquiry.messages.length})
                          </h4>
                          <span className="text-[11px] text-[#64748B] dark:text-slate-400">
                            Clarify HS codes, pickup timing, or customs scope before awarding
                          </span>
                        </div>

                        {selectedInquiry.messages.length === 0 ? (
                          <div className="rounded-xl bg-[#F8FBFF] dark:bg-zinc-950/60 border border-blue-100 dark:border-zinc-800 p-4 text-xs text-[#64748B] dark:text-slate-400">
                            No questions or messages yet. Shippers and registered logistics providers can ask or clarify shipment details here.
                          </div>
                        ) : (
                          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                            {selectedInquiry.messages.map((msg) => {
                              const isCustomer = msg.senderType === "CUSTOMER";
                              return (
                                <div
                                  key={msg.id}
                                  className={`rounded-xl border p-3 ${
                                    isCustomer
                                      ? "border-blue-200 dark:border-blue-800/70 bg-[#F0F6FF] dark:bg-blue-950/30"
                                      : "border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/70"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="text-xs font-bold text-[#0B1F3A] dark:text-white truncate">
                                        {msg.senderName}
                                      </span>
                                      <span
                                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                          isCustomer
                                            ? "bg-blue-100 dark:bg-blue-900/60 text-[#0057FF] dark:text-sky-300"
                                            : "bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-slate-300"
                                        }`}
                                      >
                                        {isCustomer ? "Shipper" : "Provider"}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 shrink-0 inline-flex items-center gap-1.5">
                                      {msg.quoteId && (
                                        <span className="rounded bg-blue-100/80 dark:bg-blue-950/60 px-1.5 py-0.5 font-semibold text-[#0057FF] dark:text-sky-300">
                                          Quote #{msg.quoteId}
                                        </span>
                                      )}
                                      <span>{formatIntlDateTime(msg.createdAt, locale, timeZone)}</span>
                                      <span className={msg.isRead ? "text-emerald-600 font-semibold" : ""}>
                                        {msg.isRead ? "✓✓ Read" : "✓ Sent"}
                                      </span>
                                    </span>
                                  </div>
                                  <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                                    {msg.message}
                                  </p>
                                  {msg.attachments.length > 0 && (
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                      {msg.attachments.map((att, idx) => (
                                        <a
                                          key={`${att.name}-${idx}`}
                                          href={att.dataUrl || "#"}
                                          download={att.name}
                                          className="inline-flex items-center gap-1 rounded-md border border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-[#0057FF] hover:underline"
                                        >
                                          <Paperclip className="w-3 h-3" />
                                          {att.name}
                                        </a>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {selectedInquiry.canManage || snapshot.currentVendor ? (
                          <form onSubmit={handleSendMessage} className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              {selectedInquiry.quotes.length > 0 && (
                                <select
                                  value={msgQuoteId}
                                  onChange={(e) => setMsgQuoteId(e.target.value)}
                                  className="h-8 rounded-lg border border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 px-2 text-xs"
                                >
                                  <option value="NONE">General RFQ Discussion</option>
                                  {selectedInquiry.quotes.map((q) => (
                                    <option key={q.id} value={String(q.id)}>
                                      Quote #{q.id} · {q.vendor.companyName} ({q.currency} {q.price})
                                    </option>
                                  ))}
                                </select>
                              )}
                              <label className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1 text-xs font-semibold cursor-pointer hover:bg-blue-50">
                                <Paperclip className="w-3.5 h-3.5 text-[#0057FF]" />
                                Attach ({msgAttachments.length}/5)
                                <input
                                  type="file"
                                  multiple
                                  accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx,.doc,.docx"
                                  onChange={(e) => void handleMsgAttachmentUpload(e.target.files)}
                                  className="hidden"
                                />
                              </label>
                            </div>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <Input
                                value={messageText}
                                onChange={(e) => setMessageText(e.target.value)}
                                placeholder={
                                  selectedInquiry.canManage
                                    ? "Reply to providers or clarify cargo details..."
                                    : `Ask shipper a question as ${snapshot.currentVendor?.companyName}...`
                                }
                                maxLength={600}
                                required
                                className="h-10 rounded-xl border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm flex-1"
                              />
                              <Button
                                type="submit"
                                disabled={messageSubmitting || !messageText.trim()}
                                className="h-10 rounded-xl bg-[#0B1F3A] dark:bg-[#0057FF] hover:bg-[#0057FF] dark:hover:bg-[#0046D5] text-white text-xs font-semibold px-4 shrink-0 cursor-pointer"
                              >
                              {messageSubmitting ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                                  Sending...
                                </>
                              ) : (
                                <>
                                  <Send className="w-3.5 h-3.5 mr-1.5" />
                                  Send Message
                                </>
                              )}
                            </Button>
                            </div>
                          </form>
                        ) : (
                          <p className="text-xs text-[#64748B] dark:text-slate-400">
                            Register a vendor profile or post from this browser session as the inquiry owner to join the Q&amp;A thread.
                          </p>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
              )}
            </div>
          )}

          {/* TAB 3: GLOBAL PROVIDER DIRECTORY */}
          {activeTab === "vendors" && (
            <MarketplaceProviderDirectory
              vendors={snapshot.vendors}
              externalSearch={vendorSearch}
              onExternalSearchChange={setVendorSearch}
              onDirectInquiry={(vendor) => openDirectMessage(vendor)}
              onSnapshotUpdated={(nextSnapshot) => setSnapshot(nextSnapshot)}
            />
          )}

          {/* TAB 5: SUPER ADMIN MARKETPLACE DASHBOARD (Integrated right inside /marketplace) */}
          {activeTab === "admin" && isSuperAdmin && (
            <MarketplaceAdminPanel
              onMutated={refreshSnapshot}
              onAddInquiry={() => setActiveTab("post")}
              onAddVendor={() => setActiveTab("register")}
            />
          )}
        </div>
      </section>

      {/* ————————————————──────────────── STANDALONE──────────────── COPYRIGHT──────────────── FOOTER ————————————————— */}
      {/* ──────────────── VIEW PROVIDER PROFILE MODAL ──────────────── */}
      <Dialog
        open={Boolean(selectedVendorProfile)}
        onOpenChange={(open) => {
          if (!open) setSelectedVendorProfile(null);
        }}
      >
        <DialogContent
          size="lg"
          className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 shadow-2xl"
        >
          {selectedVendorProfile && (
            <div className="space-y-4">
              <DialogHeader className="pb-3 border-b border-blue-100 dark:border-zinc-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-block rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/70 px-2.5 py-0.5 text-[11px] font-bold text-[#0057FF] dark:text-sky-400">
                      {getProviderTypeLabel(selectedVendorProfile.providerType)}
                    </span>
                    {selectedVendorProfile.verified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified Partner
                      </span>
                    )}
                    <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-zinc-800 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      {selectedVendorProfile.accountSource === "SAAS" ? "PSS SaaS Member" : "Marketplace Partner"}
                    </span>
                  </div>
                </div>
                <DialogTitle className="font-display text-xl font-bold text-[#0B1F3A] dark:text-white">
                  {selectedVendorProfile.companyName}
                </DialogTitle>
                <DialogDescription className="flex flex-wrap items-center gap-3 text-xs text-[#475569] dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0057FF] dark:text-sky-400" />
                    {selectedVendorProfile.city}, {selectedVendorProfile.country}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#0B1F3A] dark:text-white">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {selectedVendorProfile.rating.toFixed(1)} rating
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#0057FF] dark:text-sky-400" />
                    {selectedVendorProfile.completedShipments.toLocaleString()} completed shipments
                  </span>
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400 mb-1">
                    Capabilities &amp; Fleet Overview
                  </p>
                  <p className="text-sm text-[#0B1F3A] dark:text-slate-200 leading-relaxed">
                    {selectedVendorProfile.description}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400 mb-1.5">
                    Supported Service Modes
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedVendorProfile.serviceModes.map((mode) => (
                      <span
                        key={mode}
                        className="rounded-md bg-[#F5F9FF] dark:bg-zinc-950 border border-blue-100 dark:border-zinc-800 px-2.5 py-1 text-xs font-semibold text-[#0B1F3A] dark:text-slate-200"
                      >
                        {getServiceModeLabel(mode)}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400 mb-1.5">
                    Regions &amp; Corridors Served
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedVendorProfile.regionsServed.map((region) => (
                      <span
                        key={region}
                        className="rounded-full bg-slate-100 dark:bg-zinc-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300"
                      >
                        {region}
                      </span>
                    ))}
                  </div>
                </div>

                {selectedVendorProfile.website && (
                  <div className="pt-1">
                    <a
                      href={selectedVendorProfile.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0057FF] dark:text-sky-400 hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {selectedVendorProfile.website}
                    </a>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-blue-100 dark:border-zinc-800 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const vendor = selectedVendorProfile;
                    setSelectedVendorProfile(null);
                    setActiveTab("post");
                    toast.info(`Post an RFQ to receive a quote from ${vendor.companyName}.`);
                  }}
                  className="h-9 rounded-xl border-blue-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
                >
                  Request Quote
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const vendor = selectedVendorProfile;
                    setSelectedVendorProfile(null);
                    openDirectMessage(vendor);
                  }}
                  className="h-9 rounded-xl bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs font-semibold px-4 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                  Send Direct Message
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ──────────────── SEND DIRECT MESSAGE MODAL ──────────────── */}
      <Dialog
        open={Boolean(directMsgVendor)}
        onOpenChange={(open) => {
          if (!open) setDirectMsgVendor(null);
        }}
      >
        <DialogContent
          size="md"
          className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 shadow-2xl"
        >
          {directMsgVendor && (
            <div className="space-y-4">
              <DialogHeader className="pb-2.5 border-b border-blue-100 dark:border-zinc-800 space-y-1">
                <DialogTitle className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white pr-6">
                  Direct Message — {directMsgVendor.companyName}
                </DialogTitle>
                <DialogDescription className="text-xs text-[#475569] dark:text-slate-400">
                  Send a private inquiry directly to {directMsgVendor.companyName} ({directMsgVendor.city}, {directMsgVendor.country}).
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSendDirectMessage} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Your Name *</Label>
                    <Input
                      required
                      value={dmSenderName}
                      onChange={(e) => setDmSenderName(e.target.value)}
                      placeholder="Full name"
                      className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Your Email *</Label>
                    <Input
                      type="email"
                      required
                      value={dmSenderEmail}
                      onChange={(e) => setDmSenderEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Company (optional)</Label>
                    <Input
                      value={dmSenderCompany}
                      onChange={(e) => setDmSenderCompany(e.target.value)}
                      placeholder="Your company"
                      className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] font-semibold">Subject *</Label>
                    <Input
                      required
                      value={dmSubject}
                      onChange={(e) => setDmSubject(e.target.value)}
                      placeholder="Lane or quote inquiry"
                      className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-[11px] font-semibold">Message *</Label>
                  <Textarea
                    required
                    rows={3}
                    value={dmMessage}
                    onChange={(e) => setDmMessage(e.target.value)}
                    placeholder="Share shipment route, cargo type, weight, or questions..."
                    className="rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDirectMsgVendor(null)}
                    className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 text-xs cursor-pointer"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={dmSending}
                    className="h-9 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs font-semibold px-4 cursor-pointer"
                  >
                    {dmSending ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5 mr-1.5" />
                        Send Direct Message
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <footer className="mt-auto border-t border-blue-200/70 dark:border-zinc-800 bg-white/70 dark:bg-zinc-950/90 py-6 transition-colors">
        <div className="mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
          <p>
            © {new Date().getFullYear()} Proxima Smart Solutions (PSS). All rights reserved.
          </p>
          <p>Global Courier, Cargo &amp; Freight Quotation Marketplace</p>
        </div>
      </footer>
    </div>
  );
}
