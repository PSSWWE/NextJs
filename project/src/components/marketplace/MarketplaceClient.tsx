"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Anchor,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  ExternalLink,
  Eye,
  Globe2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  Plane,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  TrainFront,
  Trash2,
  Truck,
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
  GLOBAL_REGIONS,
  INCOTERMS,
  PROVIDER_TYPES,
  SERVICE_MODES,
  getProviderTypeLabel,
  getServiceModeLabel,
  type MarketplaceSnapshot,
  type PublicInquiry,
  type PublicQuote,
  type PublicVendor,
} from "@/lib/marketplace/types";
import MarketplaceAdminPanel from "@/components/marketplace/MarketplaceAdminPanel";
import {
  CountryFlagSelect,
  findCountryByName,
} from "@/components/marketplace/CountryFlagSelect";

type MarketplaceTab = "board" | "vendors" | "admin";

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
}: {
  initialSnapshot: MarketplaceSnapshot;
  isAuthenticated?: boolean;
  isSuperAdmin?: boolean;
  defaultCompanyName?: string;
  defaultEmail?: string;
  defaultName?: string;
}) {
  const [snapshot, setSnapshot] = useState<MarketplaceSnapshot>(initialSnapshot);
  const [activeTab, setActiveTab] = useState<MarketplaceTab>("board");
  const [postDialogOpen, setPostDialogOpen] = useState(false);
  const [vendorFormOpen, setVendorFormOpen] = useState(false);
  const [rfqStep, setRfqStep] = useState<1 | 2 | 3 | 4>(1);
  const [vendorStep, setVendorStep] = useState<1 | 2 | 3 | 4>(1);
  const shouldReduceMotion = useReducedMotion();
  const dropdownContainerRef = useRef<HTMLDivElement | null>(null);
  const [selectedInquiryId, setSelectedInquiryId] = useState<number | null>(
    initialSnapshot.inquiries[0]?.id ?? null
  );

  // Board Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<string>("ALL");
  const [customerTypeFilter, setCustomerTypeFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [quoteSort, setQuoteSort] = useState<"price" | "speed">("price");

  // Directory Filters & Pagination
  const [vendorSearch, setVendorSearch] = useState("");
  const [vendorTypeFilter, setVendorTypeFilter] = useState<string>("ALL");
  const [vendorRegionFilter, setVendorRegionFilter] = useState<string>("ALL");
  const [vendorPage, setVendorPage] = useState(1);
  const [vendorPageSize, setVendorPageSize] = useState(10);

  // Inquiry Form State
  const [rfqCustomerType, setRfqCustomerType] = useState<"B2B" | "B2C">("B2B");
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
  const [rfqSubmitting, setRfqSubmitting] = useState(false);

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
  const [messageSubmitting, setMessageSubmitting] = useState(false);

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

  const togglePostForm = (forceOpen?: boolean) => {
    setPostDialogOpen((prev) => {
      const next = typeof forceOpen === "boolean" ? forceOpen : !prev;
      if (next) {
        setVendorFormOpen(false);
        setRfqStep(1);
        requestAnimationFrame(() => {
          dropdownContainerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      }
      return next;
    });
  };

  const toggleVendorForm = (forceOpen?: boolean) => {
    setVendorFormOpen((prev) => {
      const next = typeof forceOpen === "boolean" ? forceOpen : !prev;
      if (next) {
        setPostDialogOpen(false);
        setVendorStep(1);
        requestAnimationFrame(() => {
          dropdownContainerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      }
      return next;
    });
  };

  const handleNextRfqStep = () => {
    if (rfqStep === 2) {
      if (!rfqOriginCountry.trim() || !rfqOriginCity.trim() || !rfqDestCountry.trim() || !rfqDestCity.trim()) {
        toast.error("Please select origin & destination countries and enter both cities.");
        return;
      }
    }
    if (rfqStep === 3) {
      if (!rfqPieces || Number(rfqPieces) < 1 || !rfqWeight || Number(rfqWeight) <= 0) {
        toast.error("Please enter valid pieces and weight (kg).");
        return;
      }
    }
    setRfqStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s));
  };

  const handleNextVendorStep = () => {
    if (vendorStep === 1) {
      if (!vCompany.trim() || !vCountry.trim() || !vCity.trim()) {
        toast.error("Please enter company name, country, and city / hub.");
        return;
      }
    }
    if (vendorStep === 2) {
      if (vModes.length === 0 || vRegions.length === 0) {
        toast.error("Please select at least one service mode and region.");
        return;
      }
    }
    if (vendorStep === 3) {
      if (!vEmail.trim() || !vEmail.includes("@")) {
        toast.error("Please enter a valid quotes email address.");
        return;
      }
    }
    setVendorStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s));
  };

  const analytics = useMemo(() => {
    const verifiedVendors = snapshot.vendors.filter((v) => v.verified).length;
    const awardedRfqs = snapshot.inquiries.filter((i) => i.status === "AWARDED").length;
    const verifiedPct =
      snapshot.vendors.length > 0
        ? Math.round((verifiedVendors / snapshot.vendors.length) * 100)
        : 0;
    const avgBidsPerRfq =
      snapshot.inquiries.length > 0
        ? (snapshot.stats.totalQuotes / snapshot.inquiries.length).toFixed(1)
        : "0.0";
    return {
      verifiedVendors,
      awardedRfqs,
      verifiedPct,
      avgBidsPerRfq,
    };
  }, [snapshot]);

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
  }, [snapshot.inquiries, modeFilter, customerTypeFilter, statusFilter, searchQuery]);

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

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    return snapshot.vendors.filter((v) => {
      if (vendorTypeFilter !== "ALL" && v.providerType !== vendorTypeFilter) return false;
      if (
        vendorRegionFilter !== "ALL" &&
        !v.regionsServed.includes(vendorRegionFilter) &&
        !v.regionsServed.includes("Global")
      ) {
        return false;
      }
      if (!q) return true;
      return (
        v.companyName.toLowerCase().includes(q) ||
        v.country.toLowerCase().includes(q) ||
        v.city.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q)
      );
    });
  }, [snapshot.vendors, vendorSearch, vendorTypeFilter, vendorRegionFilter]);

  const vendorTotalPages = Math.max(1, Math.ceil(filteredVendors.length / vendorPageSize));
  const safeVendorPage = Math.min(vendorPage, vendorTotalPages);
  const paginatedVendors = useMemo(() => {
    const start = (safeVendorPage - 1) * vendorPageSize;
    return filteredVendors.slice(start, start + vendorPageSize);
  }, [filteredVendors, safeVendorPage, vendorPageSize]);

  useEffect(() => {
    setVendorPage(1);
  }, [vendorSearch, vendorTypeFilter, vendorRegionFilter, vendorPageSize]);

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setRfqSubmitting(true);
    try {
      const res = await fetch("/api/marketplace/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerType: rfqCustomerType,
          customerName: rfqName,
          companyName: rfqCompany,
          customerEmail: rfqEmail,
          customerPhone: rfqPhone,
          serviceMode: rfqMode,
          cargoType: rfqCargoType,
          originCountry: rfqOriginCountry,
          originCity: rfqOriginCity,
          destinationCountry: rfqDestCountry,
          destinationCity: rfqDestCity,
          weightKg: Number(rfqWeight),
          volumeCbm: rfqVolumeCbm ? Number(rfqVolumeCbm) : undefined,
          pieces: Number(rfqPieces) || 1,
          incoterm: rfqIncoterm,
          targetDate: rfqTargetDate,
          budgetMax: rfqBudget ? Number(rfqBudget) : undefined,
          currency: rfqCurrency,
          notes: rfqNotes,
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
      setPostDialogOpen(false);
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

  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry) return;
    if (!snapshot.currentVendor) {
      toast.error("Register your logistics company first to submit competitive quotes.");
      toggleVendorForm(true);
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
        body: JSON.stringify({ quoteId }),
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
          body: JSON.stringify({ message: messageText.trim() }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not post message.");
        return;
      }
      if (data.snapshot) setSnapshot(data.snapshot);
      setMessageText("");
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
      setVendorFormOpen(false);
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
        setPostDialogOpen(false);
        setActiveTab("board");
        toast.success(
          `Email verified! Inquiry ${data.referenceCode ?? ""} is now published live on the site.`
        );
      } else {
        setVendorFormOpen(false);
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
    <div className="min-h-screen flex flex-col bg-[#F5F9FF] dark:bg-zinc-950 text-[#0B1F3A] dark:text-slate-100 transition-colors duration-500">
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
              className="h-12 sm:h-14 w-auto object-contain rounded-lg dark:bg-white/95 dark:px-2 dark:py-1"
            />
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <BackCloseButton fallbackHref="/" />
          </div>
        </div>
      </header>

      {/* ————————————————──────────────── HERO──────────────── COMMAND──────────────── HEADER ————————————————— */}
      <section className="bg-gradient-to-br from-[#FFFFFF] via-[#F0F6FF] to-[#DFECFF] dark:from-zinc-950 dark:via-zinc-900 dark:to-slate-900/90 border-b border-blue-200/70 dark:border-zinc-800 pt-6 pb-7 sm:pt-7 sm:pb-8 transition-colors">
        <div className="mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12 space-y-5">
          <div className="space-y-3 max-w-4xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 dark:border-sky-800/70 bg-white/95 dark:bg-zinc-900/90 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#0057FF] dark:text-sky-400 shadow-xs">
              <Globe2 className="w-3.5 h-3.5" />
              <span>Global B2B &amp; B2C Freight Quotation Marketplace</span>
            </div>
            <h1 className="font-display font-extrabold text-[#0B1F3A] dark:text-white text-[clamp(2rem,4.2vw,3.5rem)] leading-[1.03] tracking-[-0.03em]">
              Compare global courier, cargo &amp;{" "}
              <span className="text-[#0057FF] dark:text-sky-400">freight quotes</span> in one place.
            </h1>
            <p className="text-sm sm:text-base text-[#475569] dark:text-slate-300 leading-[1.6] max-w-[66ch]">
              Submit international courier, air, sea FCL/LCL, road, or rail freight
              inquiries and receive competitive bids directly from registered
              couriers, freight forwarders, cargo agents, and shipping lines worldwide.
            </p>
          </div>

          {/* Live Marketplace Soft-Gradient Analytics Strip (Top Header Integration) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
            <div className="rounded-xl bg-gradient-to-br from-emerald-50/90 via-white to-white dark:from-emerald-950/35 dark:via-zinc-900 dark:to-zinc-900 p-3.5 border border-emerald-200/80 dark:border-emerald-800/60 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                  Open Shipping RFQs
                </p>
                <span className="rounded-md bg-emerald-100/90 dark:bg-emerald-900/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  LIVE
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold text-[#0B1F3A] dark:text-white tabular-nums mt-1.5">
                {snapshot.stats.openInquiries}
              </p>
              <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-1">
                ↗ B2B &amp; B2C active lanes
              </p>
            </div>

            <div className="rounded-xl bg-gradient-to-br from-indigo-50/90 via-white to-white dark:from-indigo-950/35 dark:via-zinc-900 dark:to-zinc-900 p-3.5 border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                  Registered Providers
                </p>
                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                  {snapshot.stats.totalVendors} Active
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold text-[#0B1F3A] dark:text-white tabular-nums mt-1.5">
                {snapshot.stats.totalVendors}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Couriers, forwarders &amp; lines
              </p>
            </div>

            <div className="rounded-xl bg-gradient-to-br from-rose-50/90 via-white to-white dark:from-rose-950/35 dark:via-zinc-900 dark:to-zinc-900 p-3.5 border border-rose-200/80 dark:border-rose-800/60 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                  Verified Partners
                </p>
                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 shrink-0">
                  {analytics.verifiedPct}%
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold text-rose-700 dark:text-rose-400 tabular-nums mt-1.5">
                {analytics.verifiedVendors}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Email &amp; SaaS verified badge
              </p>
            </div>

            <div className="rounded-xl bg-gradient-to-br from-amber-50/90 via-white to-white dark:from-amber-950/35 dark:via-zinc-900 dark:to-zinc-900 p-3.5 border border-amber-200/80 dark:border-amber-800/60 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                  Competitive Bids
                </p>
                <span className="rounded-md bg-amber-100/90 dark:bg-amber-900/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 shrink-0">
                  {analytics.avgBidsPerRfq} / RFQ
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold text-amber-700 dark:text-amber-400 tabular-nums mt-1.5">
                {snapshot.stats.totalQuotes}
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                Live transparent quotes
              </p>
            </div>

            <div className="rounded-xl bg-gradient-to-br from-cyan-50/90 via-white to-white dark:from-cyan-950/35 dark:via-zinc-900 dark:to-zinc-900 p-3.5 border border-cyan-200/80 dark:border-cyan-800/60 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                  Awarded Shipments
                </p>
                <span className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 shrink-0">
                  Matched
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1.5">
                +{analytics.awardedRfqs}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Confirmed RFQ awards
              </p>
            </div>

            <div className="rounded-xl bg-gradient-to-br from-violet-50/90 via-white to-white dark:from-violet-950/35 dark:via-zinc-900 dark:to-zinc-900 p-3.5 border border-violet-200/80 dark:border-violet-800/60 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">
                  Countries Connected
                </p>
                <span className="rounded-md bg-emerald-100/90 dark:bg-emerald-900/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                  GLOBAL: ON
                </span>
              </div>
              <p className="font-display text-2xl font-extrabold text-[#0B1F3A] dark:text-white tabular-nums mt-1.5">
                {snapshot.stats.countriesCovered}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Cross-border trade hubs
              </p>
            </div>
          </div>

          {/* Marketplace Navigation Tabs */}
          <div
            role="tablist"
            aria-label="Marketplace views"
            className="flex flex-wrap items-center gap-2 pt-1"
          >
            {[
              { id: "board" as const, label: "Live RFQ Board & Quotes", count: snapshot.inquiries.length },
              { id: "vendors" as const, label: "Global Provider Directory", count: snapshot.vendors.length },
              {
                id: "post" as const,
                label: postDialogOpen ? "× Close form" : "+ Shipping Inquiry",
              },
              {
                id: "register" as const,
                label: vendorFormOpen ? "× Close form" : "+ Provider Profile",
              },
              ...(isSuperAdmin
                ? [{ id: "admin" as const, label: "Admin Dashboard" }]
                : []),
            ].map((tab) => {
              const active =
                tab.id === "post"
                  ? postDialogOpen
                  : tab.id === "register"
                    ? vendorFormOpen
                    : activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (tab.id === "post") {
                      togglePostForm();
                    } else if (tab.id === "register") {
                      toggleVendorForm();
                    } else {
                      setActiveTab(tab.id);
                    }
                  }}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-[#0B1F3A] dark:bg-[#0057FF] text-white shadow-sm"
                      : "bg-white dark:bg-zinc-900 border border-blue-200/80 dark:border-zinc-800 text-[#475569] dark:text-slate-300 hover:text-[#0B1F3A] dark:hover:text-white hover:border-blue-300 dark:hover:border-zinc-700"
                  }`}
                >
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
        <div ref={dropdownContainerRef} className="mx-auto max-w-screen-2xl px-5 sm:px-8 lg:px-12">
          {/* ————————————————──────────────── DROPDOWN──────────────── FORM 1:──────────────── POST──────────────── SHIPPING──────────────── INQUIRY (REVIEW-STYLE) ————————————————— */}
          <AnimatePresence initial={false}>
            {postDialogOpen && (
              <motion.div
                key="post-inquiry-dropdown"
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="rounded-2xl border border-blue-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 shadow-[0_14px_40px_-14px_rgba(0,87,255,0.14)] max-w-5xl mx-auto mb-6"
              >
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
                      onClick={() => setPostDialogOpen(false)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0057FF] hover:bg-[#0046D5] text-white px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      Close form
                    </button>
                  </div>
                </div>

                {renderVerificationCard("inquiry")}

                {/* 4-Stage Progress Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-4">
                  {[
                    { step: 1 as const, label: "1. Service Mode" },
                    { step: 2 as const, label: "2. Route & Flags" },
                    { step: 3 as const, label: "3. Cargo & Terms" },
                    { step: 4 as const, label: "4. Contact & Post" },
                  ].map((item) => {
                    const active = rfqStep === item.step;
                    const completed = rfqStep > item.step;
                    return (
                      <button
                        key={item.step}
                        type="button"
                        onClick={() => {
                          if (item.step <= rfqStep) setRfqStep(item.step);
                        }}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-left border transition-all flex items-center justify-between gap-1 ${
                          active
                            ? "bg-[#0057FF] border-[#0057FF] text-white shadow-xs"
                            : completed
                              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 cursor-pointer"
                              : "bg-[#F8FBFF] dark:bg-zinc-950 border-blue-100 dark:border-zinc-800 text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        {completed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleSubmitInquiry} className="space-y-3">
                  {/* STAGE 1: Segment & Service Mode */}
                  {rfqStep === 1 && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] dark:text-slate-400">
                          Select Segment &amp; Service Mode
                        </Label>
                        <div className="inline-flex rounded-lg border border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 p-0.5">
                          {(["B2B", "B2C"] as const).map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => setRfqCustomerType(type)}
                              className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold transition-all cursor-pointer ${
                                rfqCustomerType === type
                                  ? "bg-[#0057FF] text-white shadow-2xs"
                                  : "text-[#475569] dark:text-slate-300 hover:text-[#0B1F3A] dark:hover:text-white"
                              }`}
                            >
                              {type === "B2B" ? "B2B Business" : "B2C Personal"}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                        {SERVICE_MODES.map((m) => (
                          <button
                            key={m.value}
                            type="button"
                            onClick={() => setRfqMode(m.value)}
                            className={`rounded-lg border px-2.5 py-2.5 text-left transition-all cursor-pointer flex items-center gap-1.5 ${
                              rfqMode === m.value
                                ? "border-[#0057FF] bg-[#0057FF] text-white shadow-xs"
                                : "border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-[#0B1F3A] dark:text-slate-200 hover:border-blue-300 dark:hover:border-zinc-600"
                            }`}
                          >
                            <ServiceModeIcon mode={m.value} className="w-3.5 h-3.5 shrink-0" />
                            <span className="text-[11px] font-semibold leading-tight line-clamp-2">{m.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/*──────────────── Origin &──────────────── Destination — 4 equal columns */}
                  {/* STAGE 2: Origin & Destination Countries with Flags + Cities */}
                  {rfqStep === 2 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Origin Country *</Label>
                        <CountryFlagSelect
                          value={rfqOriginCountry}
                          onValueChange={setRfqOriginCountry}
                          placeholder="Select origin country"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Origin City *</Label>
                        <Input
                          required
                          value={rfqOriginCity}
                          onChange={(e) => setRfqOriginCity(e.target.value)}
                          placeholder="Lahore"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Dest. Country *</Label>
                        <CountryFlagSelect
                          value={rfqDestCountry}
                          onValueChange={setRfqDestCountry}
                          placeholder="Select destination country"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Dest. City *</Label>
                        <Input
                          required
                          value={rfqDestCity}
                          onChange={(e) => setRfqDestCity(e.target.value)}
                          placeholder="London"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {/* STAGE 3: Cargo Specs & Budget */}
                  {rfqStep === 3 && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                        <div className="col-span-2 sm:col-span-2 min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Cargo Category *</Label>
                          <Select value={rfqCargoType} onValueChange={setRfqCargoType}>
                            <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm">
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
                        <div className="col-span-1 sm:col-span-1 min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Pieces *</Label>
                          <Input
                            type="number"
                            min="1"
                            required
                            value={rfqPieces}
                            onChange={(e) => setRfqPieces(e.target.value)}
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                          />
                        </div>
                        <div className="col-span-1 sm:col-span-1 min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Weight (kg) *</Label>
                          <Input
                            type="number"
                            step="any"
                            min="0.1"
                            required
                            value={rfqWeight}
                            onChange={(e) => setRfqWeight(e.target.value)}
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                          />
                        </div>
                        <div className="col-span-1 sm:col-span-1 min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Volume (CBM)</Label>
                          <Input
                            type="number"
                            step="any"
                            min="0"
                            value={rfqVolumeCbm}
                            onChange={(e) => setRfqVolumeCbm(e.target.value)}
                            placeholder="Opt."
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                          />
                        </div>
                        <div className="col-span-1 sm:col-span-1 min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Incoterm</Label>
                          <Select value={rfqIncoterm} onValueChange={setRfqIncoterm}>
                            <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm">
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

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        <div className="min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Target Budget</Label>
                          <Input
                            type="number"
                            min="1"
                            value={rfqBudget}
                            onChange={(e) => setRfqBudget(e.target.value)}
                            placeholder="Optional"
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Currency</Label>
                          <Select value={rfqCurrency} onValueChange={setRfqCurrency}>
                            <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                              {["USD", "PKR", "EUR", "GBP", "AED"].map((c) => (
                                <SelectItem key={c} value={c}>
                                  {c}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-2 sm:col-span-1 min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Ready / Ship Date</Label>
                          <Input
                            type="date"
                            value={rfqTargetDate}
                            onChange={(e) => setRfqTargetDate(e.target.value)}
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* STAGE 4: Shipper Contact & Notes */}
                  {rfqStep === 4 && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Contact Name *</Label>
                          <Input
                            required
                            value={rfqName}
                            onChange={(e) => setRfqName(e.target.value)}
                            placeholder="Full name"
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Company</Label>
                          <Input
                            value={rfqCompany}
                            onChange={(e) => setRfqCompany(e.target.value)}
                            placeholder={rfqCustomerType === "B2B" ? "Company name" : "Optional"}
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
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
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Phone / WhatsApp</Label>
                          <Input
                            type="tel"
                            value={rfqPhone}
                            onChange={(e) => setRfqPhone(e.target.value)}
                            placeholder="+92 300 0000000"
                            className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Shipment Notes *</Label>
                        <Textarea
                          required
                          rows={2}
                          value={rfqNotes}
                          onChange={(e) => setRfqNotes(e.target.value)}
                          placeholder="Packaging, pickup timing, customs or special handling..."
                          className="rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm resize-y"
                        />
                      </div>
                    </div>
                  )}

                  {/* Wizard Navigation Footer */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-blue-100 dark:border-zinc-800">
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                      Step {rfqStep} of 4
                    </span>
                    <div className="flex items-center gap-2">
                      {rfqStep > 1 ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setRfqStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                          className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-slate-200 text-xs cursor-pointer"
                        >
                          ← Back
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setPostDialogOpen(false)}
                          className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-slate-200 text-xs cursor-pointer"
                        >
                          Cancel
                        </Button>
                      )}

                      {rfqStep < 4 ? (
                        <Button
                          type="button"
                          onClick={handleNextRfqStep}
                          className="h-9 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs font-semibold px-4 cursor-pointer"
                        >
                          Next →
                        </Button>
                      ) : (
                        <Button
                          type="submit"
                          disabled={rfqSubmitting}
                          className="h-9 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs font-semibold px-4 cursor-pointer"
                        >
                          {rfqSubmitting ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                              Publishing...
                            </>
                          ) : (
                            "Publish"
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ————————————————──────────────── DROPDOWN──────────────── FORM 2:──────────────── UPDATE /──────────────── REGISTER──────────────── PROVIDER──────────────── PROFILE (REVIEW-STYLE) ————————————————— */}
          <AnimatePresence initial={false}>
            {vendorFormOpen && (
              <motion.div
                key="vendor-profile-dropdown"
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="rounded-2xl border border-blue-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 shadow-[0_14px_40px_-14px_rgba(0,87,255,0.14)] max-w-5xl mx-auto mb-6"
              >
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
                      onClick={() => setVendorFormOpen(false)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#0057FF] hover:bg-[#0046D5] text-white px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                      Close form
                    </button>
                  </div>
                </div>

                {renderVerificationCard("vendor")}

                {/* 4-Stage Progress Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-4">
                  {[
                    { step: 1 as const, label: "1. Company & Flag" },
                    { step: 2 as const, label: "2. Modes & Regions" },
                    { step: 3 as const, label: "3. Contact & Web" },
                    { step: 4 as const, label: "4. Overview & Save" },
                  ].map((item) => {
                    const active = vendorStep === item.step;
                    const completed = vendorStep > item.step;
                    return (
                      <button
                        key={item.step}
                        type="button"
                        onClick={() => {
                          if (item.step <= vendorStep) setVendorStep(item.step);
                        }}
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-left border transition-all flex items-center justify-between gap-1 ${
                          active
                            ? "bg-[#0057FF] border-[#0057FF] text-white shadow-xs"
                            : completed
                              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-300 cursor-pointer"
                              : "bg-[#F8FBFF] dark:bg-zinc-950 border-blue-100 dark:border-zinc-800 text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        {completed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <form onSubmit={handleRegisterVendor} className="space-y-3">
                  {/* STAGE 1: Company & Country with Flag */}
                  {vendorStep === 1 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Company Name *</Label>
                        <Input
                          required
                          value={vCompany}
                          onChange={(e) => setVCompany(e.target.value)}
                          placeholder="e.g., Horizon Global Cargo"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Provider Category *</Label>
                        <Select value={vType} onValueChange={setVType}>
                          <SelectTrigger className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm">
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
                          onValueChange={setVCountry}
                          placeholder="Select country"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">City / Hub *</Label>
                        <Input
                          required
                          value={vCity}
                          onChange={(e) => setVCity(e.target.value)}
                          placeholder="e.g., Dubai"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {/* STAGE 2: Supported Service Modes & Regions */}
                  {vendorStep === 2 && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Supported Service Modes *</Label>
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
                                    : "bg-[#F8FBFF] dark:bg-zinc-950 border-blue-200 dark:border-zinc-700 text-[#0B1F3A] dark:text-slate-200"
                                }`}
                              >
                                {m.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Regions &amp; Corridors Served *</Label>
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
                                    : "bg-[#F8FBFF] dark:bg-zinc-950 border-blue-200 dark:border-zinc-700 text-[#0B1F3A] dark:text-slate-200"
                                }`}
                              >
                                {reg}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* STAGE 3: Contact & Website */}
                  {vendorStep === 3 && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Quotes Email *</Label>
                        <Input
                          type="email"
                          required
                          value={vEmail}
                          onChange={(e) => setVEmail(e.target.value)}
                          placeholder="rfq@company.com"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Phone / WhatsApp</Label>
                        <Input
                          type="tel"
                          value={vPhone}
                          onChange={(e) => setVPhone(e.target.value)}
                          placeholder="+971 4 000 0000"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">Website (optional)</Label>
                        <Input
                          value={vWebsite}
                          onChange={(e) => setVWebsite(e.target.value)}
                          placeholder="https://yourcompany.com"
                          className="w-full h-9 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm"
                        />
                      </div>
                    </div>
                  )}

                  {/* STAGE 4: Capabilities Overview */}
                  {vendorStep === 4 && (
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200">
                        Logistics Capabilities &amp; Fleet Overview *
                      </Label>
                      <Textarea
                        required
                        rows={2}
                        value={vDescription}
                        onChange={(e) => setVDescription(e.target.value)}
                        placeholder="Describe your customs brokerage, ports/airports covered, express lanes, or warehousing strengths..."
                        className="rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-xs sm:text-sm resize-y"
                      />
                    </div>
                  )}

                  {/* Wizard Navigation Footer */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-blue-100 dark:border-zinc-800">
                    <span className="text-[11px] font-semibold text-[#475569] dark:text-slate-400">
                      Step {vendorStep} of 4
                    </span>
                    <div className="flex items-center gap-2">
                      {vendorStep > 1 ? (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setVendorStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                          className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-slate-200 text-xs cursor-pointer"
                        >
                          ← Back
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setVendorFormOpen(false)}
                          className="h-9 rounded-lg border-blue-200 dark:border-zinc-700 dark:bg-zinc-950 dark:text-slate-200 text-xs cursor-pointer"
                        >
                          Cancel
                        </Button>
                      )}

                      {vendorStep < 4 ? (
                        <Button
                          type="button"
                          onClick={handleNextVendorStep}
                          className="h-9 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs font-semibold px-4 cursor-pointer"
                        >
                          Next →
                        </Button>
                      ) : (
                        <Button
                          type="submit"
                          disabled={vSubmitting}
                          className="h-9 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-white text-xs font-semibold px-4 cursor-pointer"
                        >
                          {vSubmitting ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                              Saving...
                            </>
                          ) : snapshot.currentVendor ? (
                            "Save Profile"
                          ) : (
                            "Activate"
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>
          {/* TAB 1: LIVE RFQ BOARD & QUOTE COMPARISON */}
          {activeTab === "board" && (
            <div className="space-y-6">
              {/* Filter Controls */}
              <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-5 relative">
                  <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search corridor, city, country, cargo, or RFQ ID..."
                    className="pl-9 h-10 rounded-xl border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm"
                  />
                </div>

                <div className="md:col-span-3">
                  <Select value={modeFilter} onValueChange={setModeFilter}>
                    <SelectTrigger className="w-full h-10 rounded-xl border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm">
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

                <div className="md:col-span-2">
                  <Select value={customerTypeFilter} onValueChange={setCustomerTypeFilter}>
                    <SelectTrigger className="w-full h-10 rounded-xl border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm">
                      <SelectValue placeholder="B2B / B2C" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                      <SelectItem value="ALL">B2B &amp; B2C</SelectItem>
                      <SelectItem value="B2B">B2B Commercial</SelectItem>
                      <SelectItem value="B2C">B2C Personal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="md:col-span-2">
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full h-10 rounded-xl border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100 text-sm">
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                      <SelectItem value="ALL">All Statuses</SelectItem>
                      <SelectItem value="OPEN">Open (No Bids)</SelectItem>
                      <SelectItem value="QUOTED">Quoted</SelectItem>
                      <SelectItem value="AWARDED">Awarded</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Split Master-Detail Board */}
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
                      return (
                        <button
                          key={inq.id}
                          type="button"
                          onClick={() => setSelectedInquiryId(inq.id)}
                          className={`w-full text-left rounded-2xl border p-4 sm:p-5 transition-all cursor-pointer ${
                            active
                              ? "border-2 border-[#0057FF] bg-white dark:bg-zinc-900 shadow-[0_14px_34px_-14px_rgba(0,87,255,0.2)]"
                              : "border-blue-200/80 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/70 hover:border-blue-300 dark:hover:border-zinc-700 hover:bg-white dark:hover:bg-zinc-900 shadow-2xs"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#0057FF] dark:text-sky-400 tabular-nums">
                                {inq.referenceCode}
                              </span>
                              <span className="rounded-md bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 text-[10px] font-bold text-[#0B1F3A] dark:text-slate-200">
                                {inq.customerType}
                              </span>
                              {inq.canManage && (
                                <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                  Your RFQ
                                </span>
                              )}
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                                  inq.accountSource === "SAAS"
                                    ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300"
                                    : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                                }`}
                              >
                                {inq.accountSource === "SAAS" ? "SaaS Member" : "Marketplace Guest"}
                              </span>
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

                        {sortedQuotes.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950/60 p-6 text-center text-sm text-[#475569] dark:text-slate-400">
                            No vendor quotes submitted yet. Registered logistics providers can
                            submit the first competitive quote below.
                          </div>
                        ) : (
                          <div className="space-y-3">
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
                                      <p className="font-display text-2xl font-extrabold text-[#0057FF] dark:text-sky-400 tabular-nums">
                                        {quote.currency} {quote.price.toLocaleString()}
                                      </p>
                                      {selectedInquiry.canManage &&
                                        selectedInquiry.status !== "AWARDED" && (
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
                                              "Accept Quote"
                                            )}
                                          </Button>
                                        )}
                                    </div>
                                  </div>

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
                                        {["USD", "PKR", "EUR", "GBP", "AED"].map((c) => (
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
                                  onClick={() => toggleVendorForm(true)}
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
                                    <span className="text-[10px] text-[#64748B] dark:text-slate-400 shrink-0">
                                      {new Date(msg.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                  <p className="text-xs text-[#334155] dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                                    {msg.message}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {selectedInquiry.canManage || snapshot.currentVendor ? (
                          <form onSubmit={handleSendMessage} className="flex flex-col sm:flex-row gap-2">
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
            </div>
          )}

          {/* TAB 3: GLOBAL PROVIDER DIRECTORY */}
          {activeTab === "vendors" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-6 relative">
                  <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    value={vendorSearch}
                    onChange={(e) => setVendorSearch(e.target.value)}
                    placeholder="Search providers by company, city, country, or capabilities..."
                    className="pl-9 h-10 rounded-xl border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100"
                  />
                </div>

                <div className="md:col-span-3">
                  <Select value={vendorTypeFilter} onValueChange={setVendorTypeFilter}>
                    <SelectTrigger className="w-full h-10 rounded-xl border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100">
                      <SelectValue placeholder="Provider type" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                      <SelectItem value="ALL">All Provider Types</SelectItem>
                      {PROVIDER_TYPES.map((pt) => (
                        <SelectItem key={pt.value} value={pt.value}>
                          {pt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="md:col-span-3">
                  <Select value={vendorRegionFilter} onValueChange={setVendorRegionFilter}>
                    <SelectTrigger className="w-full h-10 rounded-xl border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 dark:text-slate-100">
                      <SelectValue placeholder="Region" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                      <SelectItem value="ALL">All Regions</SelectItem>
                      {GLOBAL_REGIONS.map((reg) => (
                        <SelectItem key={reg} value={reg}>
                          {reg}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5">
                {paginatedVendors.map((vendor) => (
                  <div
                    key={vendor.id}
                    className="rounded-xl border border-blue-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 flex flex-col justify-between gap-2.5 shadow-2xs hover:-translate-y-0.5 hover:border-[#0057FF]/45 hover:shadow-md transition-all"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="inline-block rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/70 px-2 py-0.5 text-[10px] font-bold text-[#0057FF] dark:text-sky-400 truncate">
                          {getProviderTypeLabel(vendor.providerType)}
                        </span>
                        {vendor.verified && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            Verified
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white truncate">
                        {vendor.companyName}
                      </h3>

                      <div className="flex items-center justify-between gap-1.5 text-[11px] font-medium text-[#475569] dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-[#0057FF] dark:text-sky-400 shrink-0" />
                          <span className="truncate">{vendor.city}, {vendor.country}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-[#475569] dark:text-slate-400">
                        <span className="inline-flex items-center gap-0.5 font-bold text-[#0B1F3A] dark:text-white">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          {vendor.rating.toFixed(1)}
                        </span>
                        <span className="tabular-nums">
                          · {vendor.completedShipments.toLocaleString()} jobs
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-blue-100 dark:border-zinc-800 flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedVendorProfile(vendor)}
                        className="h-7 px-2 rounded-lg border-blue-200 dark:border-zinc-700 bg-[#F8FBFF] dark:bg-zinc-950 text-[11px] font-semibold text-[#0B1F3A] dark:text-slate-200 hover:border-[#0057FF] cursor-pointer flex-1"
                      >
                        <Eye className="w-3 h-3 mr-1 text-[#0057FF] dark:text-sky-400" />
                        View Profile
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => openDirectMessage(vendor)}
                        className="h-7 px-2 rounded-lg bg-[#0057FF] hover:bg-[#0046D5] text-[11px] font-semibold text-white cursor-pointer flex-1"
                      >
                        <MessageSquare className="w-3 h-3 mr-1" />
                        Direct Msg
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Provider Directory Pagination Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 text-xs text-slate-600 dark:text-slate-400">
                <div>
                  Showing{" "}
                  <span className="font-semibold text-[#0B1F3A] dark:text-white tabular-nums">
                    {filteredVendors.length === 0 ? 0 : (safeVendorPage - 1) * vendorPageSize + 1}
                  </span>{" "}
                  to{" "}
                  <span className="font-semibold text-[#0B1F3A] dark:text-white tabular-nums">
                    {Math.min(safeVendorPage * vendorPageSize, filteredVendors.length)}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-[#0B1F3A] dark:text-white tabular-nums">
                    {filteredVendors.length}
                  </span>{" "}
                  providers
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span>Rows per page</span>
                    <Select
                      value={String(vendorPageSize)}
                      onValueChange={(val) => setVendorPageSize(Number(val))}
                    >
                      <SelectTrigger className="h-8 w-[70px] rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-white dark:bg-zinc-900 border-blue-200 dark:border-zinc-700">
                        {[10, 20, 50, 100].map((size) => (
                          <SelectItem key={size} value={String(size)}>
                            {size}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <span className="tabular-nums font-medium text-[#0B1F3A] dark:text-slate-200">
                    Page {safeVendorPage} of {vendorTotalPages}
                  </span>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setVendorPage(1)}
                      disabled={safeVendorPage <= 1}
                      aria-label="First page"
                      className="h-8 w-8 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 cursor-pointer"
                    >
                      <ChevronsLeft className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setVendorPage((p) => Math.max(1, p - 1))}
                      disabled={safeVendorPage <= 1}
                      aria-label="Previous page"
                      className="h-8 w-8 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setVendorPage((p) => Math.min(vendorTotalPages, p + 1))}
                      disabled={safeVendorPage >= vendorTotalPages}
                      aria-label="Next page"
                      className="h-8 w-8 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={() => setVendorPage(vendorTotalPages)}
                      disabled={safeVendorPage >= vendorTotalPages}
                      aria-label="Last page"
                      className="h-8 w-8 rounded-lg border-blue-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 cursor-pointer"
                    >
                      <ChevronsRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: SUPER ADMIN MARKETPLACE DASHBOARD (Integrated right inside /marketplace) */}
          {activeTab === "admin" && isSuperAdmin && (
            <MarketplaceAdminPanel onMutated={refreshSnapshot} />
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
                    togglePostForm(true);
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
