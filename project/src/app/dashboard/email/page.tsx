"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Activity,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  History,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings2,
  Trash2,
  Upload,
  Users,
  Webhook,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Field, SelectField } from "@/components/dashboard/settings";
import { useApiMutation, useApiQuery } from "@/hooks";
import {
  buildRecipientsCsv,
  DEFAULT_CHANNELS_CONFIG,
  DEFAULT_NOTIFICATION_RULES,
  EMAIL_CATEGORIES,
  interpolateTemplate,
  mergeChannelsConfig,
  TEMPLATE_PLACEHOLDERS,
  validateSmtpConfig,
  validateWebhookConfig,
  validateWhatsappConfig,
  type EmailRecipient,
  type EventNotificationRule,
  type NotificationChannelsConfig,
  type SmtpEncryption,
  type WhatsAppProvider,
} from "@/lib/email/emailUtils";

interface EmailTemplate {
  id: number;
  name: string;
  subject: string;
  body: string;
  category: string;
  createdAt?: string;
}

interface DispatchLogItem {
  id: string;
  timestamp: string;
  channel: "Email (SMTP)" | "WhatsApp";
  subject: string;
  total: number;
  successful: number;
  failed: number;
}

type PageTab = "compose" | "templates" | "channels" | "logs";

const ROLE_OPTS = [
  { value: "all", label: "All Roles" },
  { value: "OWNER", label: "Owner" },
  { value: "ADMIN", label: "Admin" },
  { value: "Customer", label: "Customer" },
  { value: "Vendor", label: "Vendor" },
  { value: "Employee", label: "Employee" },
  { value: "User", label: "User" },
];

const STATUS_OPTS = [
  { value: "all", label: "All Status" },
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
];

const ENCRYPTION_OPTS: Array<{ value: SmtpEncryption; label: string }> = [
  { value: "TLS", label: "TLS / STARTTLS (587)" },
  { value: "SSL", label: "SSL (465)" },
  { value: "NONE", label: "None (25)" },
];

const WA_PROVIDER_OPTS: Array<{ value: WhatsAppProvider; label: string }> = [
  { value: "Meta Cloud API", label: "Meta Cloud API" },
  { value: "Twilio", label: "Twilio WhatsApp" },
  { value: "Custom Webhook", label: "Custom Webhook" },
];

function PillSwitch({
  checked,
  onChange,
  color = "blue",
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  color?: "blue" | "emerald" | "indigo";
  label?: string;
}) {
  const onCls =
    color === "emerald"
      ? "bg-emerald-600"
      : color === "indigo"
        ? "bg-indigo-600"
        : "bg-[#0057FF]";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#0057FF]/40 ${
        checked ? onCls : "bg-slate-200 dark:bg-zinc-700"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 mt-0.5 ${
          checked ? "translate-x-[18px]" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

export default function EmailManagementPage() {
  const [activeTab, setActiveTab] = useState<PageTab>("compose");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [composeChannel, setComposeChannel] = useState<"email" | "whatsapp">("email");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // Templates tab CRUD state
  const [tplSearch, setTplSearch] = useState("");
  const [tplCategory, setTplCategory] = useState("all");
  const [tplDialog, setTplDialog] = useState(false);
  const [editingTpl, setEditingTpl] = useState<EmailTemplate | null>(null);
  const [tplDraft, setTplDraft] = useState({ name: "", subject: "", body: "", category: "Notification" });

  // Channels & Event Rules state (persisted via /api/settings/custom)
  const [channels, setChannels] = useState<NotificationChannelsConfig>(DEFAULT_CHANNELS_CONFIG);
  const [rules, setRules] = useState<EventNotificationRule[]>(DEFAULT_NOTIFICATION_RULES);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [savingChannels, setSavingChannels] = useState(false);
  const [showSmtpPass, setShowSmtpPass] = useState(false);
  const [showWaToken, setShowWaToken] = useState(false);

  // Dispatch log
  const [logs, setLogs] = useState<DispatchLogItem[]>([]);

  const {
    data: users = [],
    loading: loadingUsers,
    refetch: refetchUsers,
  } = useApiQuery<EmailRecipient[], { data?: { users?: EmailRecipient[] } }>("/api/email/users", undefined, {
    select: (r) => r.data?.users ?? [],
    toastError: "Failed to load recipients",
  });

  const {
    data: templates = [],
    setData: setTemplates,
    loading: loadingTemplates,
    refetch: refetchTemplates,
  } = useApiQuery<EmailTemplate[], { data?: EmailTemplate[] }>("/api/email/templates", undefined, {
    select: (r) => r.data ?? [],
  });

  const { mutate: sendEmail, loading: sending } = useApiMutation<
    { recipients: Array<{ id: number; email: string }>; subject: string; body: string; emailType: "single" | "bulk" },
    { message?: string; results?: { total: number; successful: number; failed: number } }
  >("/api/email/send", { method: "POST", errorMessage: "Failed to send email" });

  const { mutate: requestTemplate, loading: savingTpl } = useApiMutation<
    Record<string, unknown>,
    { data?: EmailTemplate }
  >("/api/email/templates", { toastError: true });

  useEffect(() => {
    let cancelled = false;
    setLoadingChannels(true);
    void Promise.all([
      fetch("/api/settings/custom?key=settings_notification_channels")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("/api/settings/custom?key=settings_notifications")
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([chRes, rulesRes]) => {
        if (cancelled) return;
        if (chRes?.value) {
          try {
            setChannels(mergeChannelsConfig(JSON.parse(chRes.value)));
          } catch {
            // keep defaults
          }
        }
        if (rulesRes?.value) {
          try {
            const parsed = JSON.parse(rulesRes.value);
            if (Array.isArray(parsed) && parsed.length > 0) setRules(parsed);
          } catch {
            // keep defaults
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingChannels(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return users.filter(
      (u) =>
        ((u.name || "").toLowerCase().includes(q) || (u.email || "").toLowerCase().includes(q)) &&
        (filterRole === "all" || u.role === filterRole) &&
        (filterStatus === "all" || u.status === filterStatus)
    );
  }, [users, searchTerm, filterRole, filterStatus]);

  const selectedUsers = useMemo(
    () => users.filter((u) => selectedIds.has(u.id)),
    [users, selectedIds]
  );

  const filteredTemplates = useMemo(() => {
    const q = tplSearch.toLowerCase();
    return templates.filter(
      (t) =>
        ((t.name || "").toLowerCase().includes(q) ||
          (t.subject || "").toLowerCase().includes(q) ||
          (t.body || "").toLowerCase().includes(q)) &&
        (tplCategory === "all" || t.category === tplCategory)
    );
  }, [templates, tplSearch, tplCategory]);

  const toggleUser = (id: number) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleSelectAllFiltered = () => {
    if (selectedIds.size === filteredUsers.length && filteredUsers.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredUsers.map((u) => u.id)));
    }
  };

  const insertPlaceholder = (token: string) => {
    setBody((prev) => (prev ? `${prev} ${token}` : token));
    void navigator.clipboard.writeText(token).catch(() => undefined);
    toast.success(`Inserted ${token}`);
  };

  const handleExportCsv = () => {
    if (filteredUsers.length === 0) return void toast.error("No recipients to export");
    const csv = buildRecipientsCsv(filteredUsers);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `email-recipients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredUsers.length} recipients`);
  };

  const handleSend = async () => {
    if (selectedIds.size === 0) return void toast.error("Select at least one recipient");
    if (composeChannel === "email" && !channels.email.enabled) {
      return void toast.error("SMTP Email channel is disabled. Enable it in SMTP & WhatsApp tab.");
    }
    if (composeChannel === "whatsapp" && !channels.whatsapp.enabled) {
      return void toast.error("WhatsApp channel is disabled. Enable it in SMTP & WhatsApp tab.");
    }
    if (composeChannel === "email" && !subject.trim()) return void toast.error("Enter an email subject");
    if (!body.trim()) return void toast.error("Enter a message body");

    if (composeChannel === "whatsapp") {
      // WhatsApp gateway delivery requires server webhook / Meta credentials configured
      setLogs((prev) => [
        {
          id: `wa-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          channel: "WhatsApp",
          subject: body.slice(0, 48),
          total: selectedUsers.length,
          successful: 0,
          failed: selectedUsers.length,
        },
        ...prev,
      ]);
      toast.info(
        `WhatsApp preview prepared for ${selectedUsers.length} recipient(s) via ${channels.whatsapp.provider}. Connect live Meta/Twilio dispatch endpoint to transmit.`
      );
      return;
    }

    const res = await sendEmail({
      recipients: selectedUsers.map((u) => ({ id: u.id, email: u.email })),
      subject: subject.trim(),
      body,
      emailType: selectedUsers.length > 1 ? "bulk" : "single",
    });

    if (res) {
      const total = res.results?.total ?? selectedUsers.length;
      const successful = res.results?.successful ?? selectedUsers.length;
      const failed = res.results?.failed ?? 0;
      setLogs((prev) => [
        {
          id: `em-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          channel: "Email (SMTP)",
          subject: subject.trim(),
          total,
          successful,
          failed,
        },
        ...prev,
      ]);
      toast.success(res.message || `Sent to ${successful} recipient(s)`);
      setSelectedIds(new Set());
      setSubject("");
      setBody("");
      setSelectedTemplate(null);
    }
  };

  const handleSaveChannels = async () => {
    const smtpCheck = validateSmtpConfig(channels.email);
    if (!smtpCheck.ok) return void toast.error(smtpCheck.error);
    const waCheck = validateWhatsappConfig(channels.whatsapp);
    if (!waCheck.ok) return void toast.error(waCheck.error);
    const hookCheck = validateWebhookConfig(channels.webhook);
    if (!hookCheck.ok) return void toast.error(hookCheck.error);

    setSavingChannels(true);
    try {
      const [r1, r2] = await Promise.all([
        fetch("/api/settings/custom", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            key: "settings_notification_channels",
            value: JSON.stringify(channels),
          }),
        }),
        fetch("/api/settings/custom", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            key: "settings_notifications",
            value: JSON.stringify(rules),
          }),
        }),
      ]);
      if (!r1.ok || !r2.ok) throw new Error("Failed to save channel settings");
      toast.success("SMTP, WhatsApp, Webhook & event rules saved!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingChannels(false);
    }
  };

  const openCreateTpl = () => {
    setEditingTpl(null);
    setTplDraft({ name: "", subject: "", body: "", category: "Notification" });
    setTplDialog(true);
  };

  const openEditTpl = (t: EmailTemplate) => {
    setEditingTpl(t);
    setTplDraft({ name: t.name, subject: t.subject, body: t.body, category: t.category });
    setTplDialog(true);
  };

  const handleSaveTpl = async () => {
    if (!tplDraft.name.trim() || !tplDraft.subject.trim() || !tplDraft.body.trim()) {
      return void toast.error("Name, subject, and body are required");
    }
    if (editingTpl) {
      const ok = await requestTemplate({ id: editingTpl.id, ...tplDraft }, { method: "PUT" });
      if (ok) {
        setTemplates((prev) =>
          (prev ?? []).map((t) => (t.id === editingTpl.id ? { ...t, ...tplDraft } : t))
        );
        toast.success("Template updated");
        setTplDialog(false);
      }
    } else {
      const res = await requestTemplate(tplDraft, { method: "POST" });
      if (res?.data) {
        setTemplates((prev) => [...(prev ?? []), res.data!]);
        toast.success("Template created");
        setTplDialog(false);
      }
    }
  };

  const handleDeleteTpl = async (id: number) => {
    if (!window.confirm("Delete this email template?")) return;
    if (await requestTemplate(undefined, { url: `/api/email/templates?id=${id}`, method: "DELETE" })) {
      setTemplates((prev) => (prev ?? []).filter((t) => t.id !== id));
      toast.success("Template deleted");
    }
  };

  const totalSent = logs.reduce((s, l) => s + l.successful, 0);
  const totalFailed = logs.reduce((s, l) => s + l.failed, 0);
  const previewUser = selectedUsers[0] ?? filteredUsers[0];

  return (
    <div className="p-3 sm:p-5 w-full min-w-0 max-w-full bg-slate-50/70 dark:bg-zinc-950 min-h-[calc(100vh-64px)] space-y-3.5">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2 truncate">
            <Mail className="w-5 h-5 text-[#0057FF] shrink-0" />
            Email &amp; Messaging Hub
          </h1>
          <p className="text-[11px] text-muted-foreground truncate">
            Broadcast announcements, manage reusable templates, and configure SMTP email, WhatsApp Business &amp; webhook alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void refetchUsers();
              void refetchTemplates();
            }}
            className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingUsers || loadingTemplates ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1"
          >
            <Upload className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setActiveTab("channels")}
            className="h-8 px-3 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046CC] text-white gap-1.5"
          >
            <Settings2 className="w-3.5 h-3.5" />
            SMTP / WhatsApp
          </Button>
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 sm:px-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Recipients</p>
            <p className="text-sm sm:text-base font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {users.length}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {selectedIds.size} selected for dispatch
            </p>
          </CardContent>
        </Card>
        <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 sm:px-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Templates</p>
            <p className="text-sm sm:text-base font-black text-[#0057FF] tabular-nums mt-0.5">
              {templates.length}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">Dynamic variable presets</p>
          </CardContent>
        </Card>
        <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 sm:px-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
              <span>SMTP Email</span>
              <span
                className={`inline-block w-2 h-2 rounded-full ${
                  channels.email.enabled ? "bg-emerald-500" : "bg-slate-300"
                }`}
              />
            </p>
            <p className={`text-sm sm:text-base font-black mt-0.5 ${channels.email.enabled ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}`}>
              {channels.email.enabled ? "Enabled" : "Disabled"}
            </p>
            <p className="text-[11px] text-muted-foreground truncate font-mono">
              {channels.email.host || "Default platform relay"}
            </p>
          </CardContent>
        </Card>
        <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
          <CardContent className="p-2.5 sm:px-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
              <span>WhatsApp Business</span>
              <span
                className={`inline-block w-2 h-2 rounded-full ${
                  channels.whatsapp.enabled ? "bg-emerald-500" : "bg-slate-300"
                }`}
              />
            </p>
            <p className={`text-sm sm:text-base font-black mt-0.5 ${channels.whatsapp.enabled ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}`}>
              {channels.whatsapp.enabled ? "Enabled" : "Disabled"}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {channels.whatsapp.provider}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Equal Full-Width 4-Tab Bar */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as PageTab)} className="space-y-3">
        <TabsList className="grid w-full h-10 grid-cols-2 sm:grid-cols-4 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-1 shadow-xs">
          {[
            { id: "compose" as const, label: "Compose & Send", Icon: Send },
            { id: "templates" as const, label: "Templates", Icon: FileText, count: templates.length },
            { id: "channels" as const, label: "SMTP & WhatsApp", Icon: Settings2 },
            { id: "logs" as const, label: "Activity Logs", Icon: Activity, count: logs.length },
          ].map(({ id, label, Icon, count }) => (
            <TabsTrigger
              key={id}
              value={id}
              className="group rounded-lg text-xs font-semibold gap-1.5 data-[state=active]:bg-[#0057FF] data-[state=active]:text-white cursor-pointer"
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{label}</span>
              {typeof count === "number" && (
                <span className="hidden sm:inline-flex text-[10px] px-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-slate-200 group-data-[state=active]:bg-white/20 group-data-[state=active]:text-white">
                  {count}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* TAB 1: COMPOSE & SEND */}
        <TabsContent value="compose" className="mt-0">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
            {/* Composer */}
            <Card className="xl:col-span-7 py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
              <CardHeader className="px-4 pt-3.5 pb-2.5 border-b border-border/60 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold">Broadcast Composer</CardTitle>
                  <p className="text-[11px] text-muted-foreground">
                    Craft personalized email or WhatsApp updates with dynamic variables.
                  </p>
                </div>
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-800 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setComposeChannel("email")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                      composeChannel === "email"
                        ? "bg-white dark:bg-zinc-900 text-[#0057FF] shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    <Mail className="w-3 h-3" /> Email
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposeChannel("whatsapp")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                      composeChannel === "whatsapp"
                        ? "bg-white dark:bg-zinc-900 text-emerald-600 shadow-xs"
                        : "text-slate-500"
                    }`}
                  >
                    <MessageCircle className="w-3 h-3" /> WhatsApp
                  </button>
                </div>
              </CardHeader>

              <CardContent className="p-4 space-y-3.5">
                {selectedUsers.length > 0 && (
                  <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 px-3 py-2 text-xs text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2">
                    <span className="font-semibold flex items-center gap-1.5 truncate">
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      {selectedUsers.length} recipient(s) selected:{" "}
                      <span className="font-normal truncate">
                        {selectedUsers.slice(0, 3).map((u) => u.email).join(", ")}
                        {selectedUsers.length > 3 ? ` +${selectedUsers.length - 3} more` : ""}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedIds(new Set())}
                      className="text-[11px] font-bold underline shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <Field label={composeChannel === "email" ? "Subject *" : "Campaign Title (Optional)"}>
                      <Input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder={
                          composeChannel === "email"
                            ? "e.g., Shipment delay notice or holiday schedule"
                            : "e.g., Delivery reminder"
                        }
                        className="h-9 text-xs"
                      />
                    </Field>
                  </div>
                  <Field label="Apply Template">
                    <SelectField
                      value={selectedTemplate ? String(selectedTemplate.id) : "__none__"}
                      onValueChange={(val) => {
                        if (val === "__none__") {
                          setSelectedTemplate(null);
                          return;
                        }
                        const t = templates.find((item) => String(item.id) === val);
                        if (t) {
                          setSelectedTemplate(t);
                          setSubject(t.subject);
                          setBody(t.body);
                        }
                      }}
                      options={[
                        { value: "__none__", label: templates.length ? "Choose template…" : "No templates yet" },
                        ...templates.map((t) => ({ value: String(t.id), label: t.name })),
                      ]}
                      triggerClassName="h-9 text-xs"
                    />
                  </Field>
                </div>

                {/* Clickable Variable Chips */}
                <div className="space-y-1">
                  <Label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Insert Variable
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {TEMPLATE_PLACEHOLDERS.map((token) => (
                      <button
                        key={token}
                        type="button"
                        onClick={() => insertPlaceholder(token)}
                        className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 hover:border-[#0057FF] hover:text-[#0057FF] font-mono text-[10px] font-semibold cursor-pointer transition-colors"
                      >
                        {token}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">Message Body *</Label>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          void navigator.clipboard.writeText(body);
                          toast.success("Copied message body");
                        }}
                        className="h-6 px-2 text-[11px] gap-1"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setShowPreview(true)}
                        className="h-6 px-2 text-[11px] gap-1"
                      >
                        <Eye className="w-3 h-3" /> Preview
                      </Button>
                    </div>
                  </div>
                  <Textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={7}
                    placeholder="Hello {{name}}, write your message here…"
                    className="text-xs leading-relaxed"
                  />
                </div>

                {/* Live Mini Preview Strip */}
                {(body.trim() || subject.trim()) && (
                  <div
                    className={`rounded-xl border p-3 text-xs space-y-1 ${
                      composeChannel === "whatsapp"
                        ? "border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/20"
                        : "border-slate-200 bg-slate-50/80 dark:bg-zinc-900/50"
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Live Preview ({previewUser ? previewUser.name : "Sample User"})
                    </p>
                    {composeChannel === "email" && subject && (
                      <p className="font-bold text-slate-900 dark:text-white">{subject}</p>
                    )}
                    <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-300 leading-snug line-clamp-4">
                      {interpolateTemplate(body, previewUser)}
                    </p>
                  </div>
                )}

                <Button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={sending || selectedIds.size === 0}
                  className={`w-full h-9 text-xs font-bold text-white gap-1.5 rounded-lg ${
                    composeChannel === "whatsapp"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-[#0057FF] hover:bg-[#0046CC]"
                  }`}
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : composeChannel === "whatsapp" ? (
                    <MessageCircle className="w-4 h-4" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  {sending
                    ? "Dispatching…"
                    : composeChannel === "whatsapp"
                      ? `Prepare WhatsApp Broadcast${selectedIds.size ? ` (${selectedIds.size})` : ""}`
                      : `Send Email${selectedIds.size ? ` (${selectedIds.size})` : ""}`}
                </Button>
              </CardContent>
            </Card>

            {/* Recipient Directory */}
            <Card className="xl:col-span-5 py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs flex flex-col">
              <CardHeader className="px-4 pt-3.5 pb-2.5 border-b border-border/60 flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold">
                    Recipients ({filteredUsers.length})
                  </CardTitle>
                  <p className="text-[11px] text-muted-foreground">Filter by role, status, or name</p>
                </div>
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="text-[11px] font-bold text-[#0057FF] hover:underline cursor-pointer"
                >
                  {selectedIds.size === filteredUsers.length && filteredUsers.length > 0
                    ? "Deselect All"
                    : "Select All"}
                </button>
              </CardHeader>
              <CardContent className="p-3 space-y-2.5 flex-1 flex flex-col">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search name or email…"
                    className="pl-8 h-8 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <SelectField value={filterRole} onValueChange={setFilterRole} options={ROLE_OPTS} triggerClassName="h-8 text-xs" />
                  <SelectField value={filterStatus} onValueChange={setFilterStatus} options={STATUS_OPTS} triggerClassName="h-8 text-xs" />
                </div>

                <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1 flex-1">
                  {filteredUsers.map((u) => {
                    const checked = selectedIds.has(u.id);
                    return (
                      <div
                        key={u.id}
                        onClick={() => toggleUser(u.id)}
                        className={`p-2.5 rounded-lg border cursor-pointer flex items-center gap-2.5 transition-colors ${
                          checked
                            ? "border-[#0057FF] bg-blue-50/70 dark:bg-blue-950/30"
                            : "border-border hover:border-slate-300 bg-white dark:bg-zinc-900"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleUser(u.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-3.5 h-3.5 accent-[#0057FF]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {u.name}
                            </p>
                            <Badge
                              variant={u.status === "Active" ? "default" : "secondary"}
                              className="text-[9px] px-1.5 py-0 h-4"
                            >
                              {u.status}
                            </Badge>
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate">{u.email}</p>
                          <span className="text-[9.5px] font-semibold text-slate-500">{u.role}</span>
                        </div>
                      </div>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <div className="text-center py-10 text-muted-foreground text-xs">
                      <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
                      No matching recipients found.
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* TAB 2: TEMPLATES */}
        <TabsContent value="templates" className="mt-0">
          <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
            <CardHeader className="px-4 pt-3.5 pb-2.5 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold">Reusable Message Templates</CardTitle>
                <p className="text-[11px] text-muted-foreground">
                  Create templates once and load them directly into the broadcaster.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button asChild size="sm" variant="outline" className="h-8 text-xs font-semibold rounded-lg">
                  <Link href="/dashboard/email/templates">Import / Full Library</Link>
                </Button>
                <Button
                  size="sm"
                  onClick={openCreateTpl}
                  className="h-8 px-3 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046CC] text-white gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> New Template
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2 relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input
                    value={tplSearch}
                    onChange={(e) => setTplSearch(e.target.value)}
                    placeholder="Search template name, subject, or content…"
                    className="pl-8 h-8 text-xs"
                  />
                </div>
                <SelectField
                  value={tplCategory}
                  onValueChange={setTplCategory}
                  options={[
                    { value: "all", label: "All Categories" },
                    ...EMAIL_CATEGORIES.map((c) => ({ value: c, label: c })),
                  ]}
                  triggerClassName="h-8 text-xs"
                />
              </div>

              {filteredTemplates.length === 0 ? (
                <div className="text-center py-10 border border-dashed rounded-xl text-xs text-muted-foreground">
                  <FileText className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No templates yet. Click <strong>New Template</strong> to create your first preset.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {filteredTemplates.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="secondary" className="text-[10px]">
                            {t.category}
                          </Badge>
                          <div className="flex items-center gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditTpl(t)}
                              className="h-6 w-6"
                              aria-label="Edit template"
                            >
                              <Edit3 className="w-3 h-3" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => void handleDeleteTpl(t.id)}
                              className="h-6 w-6 text-rose-600 hover:bg-rose-50"
                              aria-label="Delete template"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{t.name}</p>
                        <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate">{t.subject}</p>
                        <p className="text-[11px] text-muted-foreground line-clamp-2">{t.body}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedTemplate(t);
                          setSubject(t.subject);
                          setBody(t.body);
                          setActiveTab("compose");
                          toast.success(`Loaded "${t.name}" into composer`);
                        }}
                        className="h-7 text-[11px] font-semibold rounded-lg"
                      >
                        Use in Composer
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: SMTP, WHATSAPP, WEBHOOK & EVENT MATRIX */}
        <TabsContent value="channels" className="mt-0 space-y-3.5">
          {loadingChannels ? (
            <div className="p-10 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" /> Loading channel configuration…
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {/* SMTP Email Gateway Card */}
                <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                  <CardHeader className="px-4 pt-3.5 pb-2.5 border-b border-border/60 flex flex-row items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0057FF] flex items-center justify-center">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">SMTP Email Gateway</CardTitle>
                        <p className="text-[11px] text-muted-foreground">Custom outgoing mail server</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase text-slate-500">
                        {channels.email.enabled ? "ON" : "OFF"}
                      </span>
                      <PillSwitch
                        checked={channels.email.enabled}
                        onChange={(enabled) =>
                          setChannels((p) => ({ ...p, email: { ...p.email, enabled } }))
                        }
                        label="Enable SMTP Email"
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="sm:col-span-2">
                        <Field label="SMTP Host">
                          <Input
                            value={channels.email.host}
                            onChange={(e) =>
                              setChannels((p) => ({ ...p, email: { ...p.email, host: e.target.value } }))
                            }
                            placeholder="smtp.gmail.com"
                            className="h-8 text-xs font-mono"
                          />
                        </Field>
                      </div>
                      <Field label="Port">
                        <Input
                          type="number"
                          value={channels.email.port}
                          onChange={(e) =>
                            setChannels((p) => ({
                              ...p,
                              email: { ...p.email, port: parseInt(e.target.value, 10) || 587 },
                            }))
                          }
                          className="h-8 text-xs font-mono"
                        />
                      </Field>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Field label="Encryption">
                        <SelectField
                          value={channels.email.encryption}
                          onValueChange={(v) =>
                            setChannels((p) => ({
                              ...p,
                              email: { ...p.email, encryption: v as SmtpEncryption },
                            }))
                          }
                          options={ENCRYPTION_OPTS}
                          triggerClassName="h-8 text-xs"
                        />
                      </Field>
                      <Field label="Username / API User">
                        <Input
                          value={channels.email.username}
                          onChange={(e) =>
                            setChannels((p) => ({ ...p, email: { ...p.email, username: e.target.value } }))
                          }
                          placeholder="user@domain.com"
                          className="h-8 text-xs"
                        />
                      </Field>
                    </div>
                    <Field label="Password / App Secret">
                      <div className="relative">
                        <Input
                          type={showSmtpPass ? "text" : "password"}
                          value={channels.email.password}
                          onChange={(e) =>
                            setChannels((p) => ({ ...p, email: { ...p.email, password: e.target.value } }))
                          }
                          placeholder="••••••••••••"
                          className="h-8 text-xs pr-9 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSmtpPass((s) => !s)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          aria-label="Toggle SMTP password visibility"
                        >
                          {showSmtpPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </Field>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <Field label="Sender Name">
                        <Input
                          value={channels.email.senderName}
                          onChange={(e) =>
                            setChannels((p) => ({ ...p, email: { ...p.email, senderName: e.target.value } }))
                          }
                          className="h-8 text-xs"
                        />
                      </Field>
                      <Field label="From Email">
                        <Input
                          value={channels.email.senderEmail}
                          onChange={(e) =>
                            setChannels((p) => ({ ...p, email: { ...p.email, senderEmail: e.target.value } }))
                          }
                          placeholder="noreply@domain.com"
                          className="h-8 text-xs"
                        />
                      </Field>
                      <Field label="Reply-To">
                        <Input
                          value={channels.email.replyTo}
                          onChange={(e) =>
                            setChannels((p) => ({ ...p, email: { ...p.email, replyTo: e.target.value } }))
                          }
                          placeholder="support@domain.com"
                          className="h-8 text-xs"
                        />
                      </Field>
                    </div>
                  </CardContent>
                </Card>

                {/* WhatsApp Business Card */}
                <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                  <CardHeader className="px-4 pt-3.5 pb-2.5 border-b border-border/60 flex flex-row items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                        <MessageCircle className="w-4 h-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">WhatsApp Business API</CardTitle>
                        <p className="text-[11px] text-muted-foreground">Instant shipment &amp; billing alerts</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase text-slate-500">
                        {channels.whatsapp.enabled ? "ON" : "OFF"}
                      </span>
                      <PillSwitch
                        checked={channels.whatsapp.enabled}
                        color="emerald"
                        onChange={(enabled) =>
                          setChannels((p) => ({ ...p, whatsapp: { ...p.whatsapp, enabled } }))
                        }
                        label="Enable WhatsApp"
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Field label="Provider">
                        <SelectField
                          value={channels.whatsapp.provider}
                          onValueChange={(v) =>
                            setChannels((p) => ({
                              ...p,
                              whatsapp: { ...p.whatsapp, provider: v as WhatsAppProvider },
                            }))
                          }
                          options={WA_PROVIDER_OPTS}
                          triggerClassName="h-8 text-xs"
                        />
                      </Field>
                      <Field label="Default Country Code">
                        <Input
                          value={channels.whatsapp.defaultCountryCode}
                          onChange={(e) =>
                            setChannels((p) => ({
                              ...p,
                              whatsapp: { ...p.whatsapp, defaultCountryCode: e.target.value },
                            }))
                          }
                          placeholder="+92"
                          className="h-8 text-xs font-mono"
                        />
                      </Field>
                    </div>
                    <Field label="Phone Number ID / Sender Number">
                      <Input
                        value={channels.whatsapp.phoneNumberId}
                        onChange={(e) =>
                          setChannels((p) => ({
                            ...p,
                            whatsapp: { ...p.whatsapp, phoneNumberId: e.target.value },
                          }))
                        }
                        placeholder="e.g., 104928374650192"
                        className="h-8 text-xs font-mono"
                      />
                    </Field>
                    <Field label="Access Token / API Key">
                      <div className="relative">
                        <Input
                          type={showWaToken ? "text" : "password"}
                          value={channels.whatsapp.apiToken}
                          onChange={(e) =>
                            setChannels((p) => ({
                              ...p,
                              whatsapp: { ...p.whatsapp, apiToken: e.target.value },
                            }))
                          }
                          placeholder="EAAxxxx…"
                          className="h-8 text-xs pr-9 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => setShowWaToken((s) => !s)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          aria-label="Toggle WhatsApp token visibility"
                        >
                          {showWaToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </Field>
                    <Field label="Test Recipient (Optional)">
                      <Input
                        value={channels.whatsapp.testRecipient}
                        onChange={(e) =>
                          setChannels((p) => ({
                            ...p,
                            whatsapp: { ...p.whatsapp, testRecipient: e.target.value },
                          }))
                        }
                        placeholder="+92 300 1234567"
                        className="h-8 text-xs font-mono"
                      />
                    </Field>
                  </CardContent>
                </Card>
              </div>

              {/* Webhook + Event Matrix */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                <Card className="lg:col-span-5 py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                  <CardHeader className="px-4 pt-3.5 pb-2.5 border-b border-border/60 flex flex-row items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center">
                        <Webhook className="w-4 h-4" />
                      </div>
                      <div>
                        <CardTitle className="text-sm font-bold">Webhook Callback</CardTitle>
                        <p className="text-[11px] text-muted-foreground">Optional HTTP event push</p>
                      </div>
                    </div>
                    <PillSwitch
                      checked={channels.webhook.enabled}
                      color="indigo"
                      onChange={(enabled) =>
                        setChannels((p) => ({ ...p, webhook: { ...p.webhook, enabled } }))
                      }
                      label="Enable Webhook"
                    />
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    <Field label="Endpoint URL">
                      <Input
                        value={channels.webhook.url}
                        onChange={(e) =>
                          setChannels((p) => ({ ...p, webhook: { ...p.webhook, url: e.target.value } }))
                        }
                        placeholder="https://example.com/webhooks/notifications"
                        className="h-8 text-xs font-mono"
                      />
                    </Field>
                    <Field label="Signing Secret">
                      <Input
                        type="password"
                        value={channels.webhook.secret}
                        onChange={(e) =>
                          setChannels((p) => ({ ...p, webhook: { ...p.webhook, secret: e.target.value } }))
                        }
                        placeholder="whsec_…"
                        className="h-8 text-xs font-mono"
                      />
                    </Field>
                  </CardContent>
                </Card>

                <Card className="lg:col-span-7 py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
                  <CardHeader className="px-4 pt-3.5 pb-2.5 border-b border-border/60 flex flex-row items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-sm font-bold">Automated Event Triggers</CardTitle>
                      <p className="text-[11px] text-muted-foreground">
                        Control which channels fire on shipment milestones.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      disabled={savingChannels}
                      onClick={() => void handleSaveChannels()}
                      className="h-8 px-3.5 text-xs font-semibold rounded-lg bg-[#0057FF] hover:bg-[#0046CC] text-white gap-1.5"
                    >
                      {savingChannels ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      {savingChannels ? "Saving…" : "Save All Channels"}
                    </Button>
                  </CardHeader>
                  <CardContent className="p-0 overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-50/80 dark:bg-zinc-900 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-border/60">
                          <th className="px-4 py-2 text-left">Event</th>
                          <th className="px-3 py-2 text-center">Email (SMTP)</th>
                          <th className="px-3 py-2 text-center">WhatsApp</th>
                          <th className="px-3 py-2 text-center">Webhook</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {rules.map((r, idx) => (
                          <tr key={r.event}>
                            <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-slate-100">
                              {r.event}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <PillSwitch
                                checked={r.email}
                                onChange={(email) =>
                                  setRules((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, email } : item))
                                  )
                                }
                                label={`${r.event} email`}
                              />
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <PillSwitch
                                checked={r.whatsapp}
                                color="emerald"
                                onChange={(whatsapp) =>
                                  setRules((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, whatsapp } : item))
                                  )
                                }
                                label={`${r.event} WhatsApp`}
                              />
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <PillSwitch
                                checked={r.webhook}
                                color="indigo"
                                onChange={(webhook) =>
                                  setRules((prev) =>
                                    prev.map((item, i) => (i === idx ? { ...item, webhook } : item))
                                  )
                                }
                                label={`${r.event} webhook`}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </TabsContent>

        {/* TAB 4: ACTIVITY LOGS */}
        <TabsContent value="logs" className="mt-0">
          <Card className="py-0 gap-0 rounded-xl border border-slate-200/80 dark:border-zinc-800 shadow-xs">
            <CardHeader className="px-4 pt-3.5 pb-2.5 border-b border-border/60 flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle className="text-sm font-bold">Session Dispatch Activity</CardTitle>
                <p className="text-[11px] text-muted-foreground">
                  Delivered: {totalSent} · Failed/Queued: {totalFailed}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportCsv}
                className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1"
              >
                <Upload className="w-3.5 h-3.5" /> Export Recipients CSV
              </Button>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              {logs.length === 0 ? (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  No dispatches recorded in this session yet.
                </div>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50/80 dark:bg-zinc-900 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-border/60">
                      <th className="px-4 py-2 text-left">Time</th>
                      <th className="px-3 py-2 text-left">Channel</th>
                      <th className="px-3 py-2 text-left">Subject / Snippet</th>
                      <th className="px-3 py-2 text-center">Total</th>
                      <th className="px-3 py-2 text-center">Sent</th>
                      <th className="px-3 py-2 text-center">Failed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {logs.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{l.timestamp}</td>
                        <td className="px-3 py-2.5">
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              l.channel === "WhatsApp"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-blue-50 text-blue-700 border-blue-200"
                            }`}
                          >
                            {l.channel}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 font-medium truncate max-w-[260px]">{l.subject}</td>
                        <td className="px-3 py-2.5 text-center tabular-nums">{l.total}</td>
                        <td className="px-3 py-2.5 text-center tabular-nums text-emerald-600 font-bold">
                          <span className="inline-flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" /> {l.successful}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-center tabular-nums text-rose-600 font-bold">
                          <span className="inline-flex items-center gap-0.5">
                            <XCircle className="w-3 h-3" /> {l.failed}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Full Message Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {composeChannel === "whatsapp" ? "WhatsApp Message Preview" : "Email Message Preview"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Interpolated using {previewUser ? `${previewUser.name} (${previewUser.email})` : "sample data"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5 text-xs">
            {composeChannel === "email" && (
              <div className="rounded-lg border bg-slate-50 dark:bg-zinc-900 p-2.5">
                <span className="text-[10px] font-bold uppercase text-slate-500">Subject: </span>
                <span className="font-semibold">{subject || "(no subject)"}</span>
              </div>
            )}
            <div
              className={`rounded-xl border p-3.5 whitespace-pre-wrap leading-relaxed ${
                composeChannel === "whatsapp"
                  ? "bg-emerald-50 border-emerald-200 text-slate-900"
                  : "bg-white dark:bg-zinc-900 border-slate-200"
              }`}
            >
              {interpolateTemplate(body || "(empty message)", previewUser)}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setShowPreview(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Template Dialog */}
      <Dialog open={tplDialog} onOpenChange={setTplDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {editingTpl ? "Edit Template" : "Create Email Template"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Use placeholders like {`{{name}}, {{email}}, {{role}}, {{status}}`} for personalization.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Field label="Template Name *">
                <Input
                  value={tplDraft.name}
                  onChange={(e) => setTplDraft((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g., Welcome Email"
                  className="h-8 text-xs"
                />
              </Field>
              <Field label="Category *">
                <SelectField
                  value={tplDraft.category}
                  onValueChange={(category) => setTplDraft((p) => ({ ...p, category }))}
                  options={EMAIL_CATEGORIES.map((c) => ({ value: c, label: c }))}
                  triggerClassName="h-8 text-xs"
                />
              </Field>
            </div>
            <Field label="Subject *">
              <Input
                value={tplDraft.subject}
                onChange={(e) => setTplDraft((p) => ({ ...p, subject: e.target.value }))}
                placeholder="Subject line…"
                className="h-8 text-xs"
              />
            </Field>
            <Field label="Body *">
              <Textarea
                rows={6}
                value={tplDraft.body}
                onChange={(e) => setTplDraft((p) => ({ ...p, body: e.target.value }))}
                placeholder="Hello {{name}}, …"
                className="text-xs"
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setTplDialog(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={savingTpl}
              onClick={() => void handleSaveTpl()}
              className="bg-[#0057FF] hover:bg-[#0046CC] text-white"
            >
              {savingTpl ? "Saving…" : editingTpl ? "Update Template" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
