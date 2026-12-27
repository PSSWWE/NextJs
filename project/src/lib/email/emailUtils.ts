export type SmtpEncryption = "TLS" | "SSL" | "NONE";
export type WhatsAppProvider = "Meta Cloud API" | "Twilio" | "Custom Webhook";

export interface SmtpChannelConfig {
  enabled: boolean;
  host: string;
  port: number;
  encryption: SmtpEncryption;
  username: string;
  password: string;
  senderName: string;
  senderEmail: string;
  replyTo: string;
}

export interface WhatsAppChannelConfig {
  enabled: boolean;
  provider: WhatsAppProvider;
  phoneNumberId: string;
  apiToken: string;
  defaultCountryCode: string;
  testRecipient: string;
}

export interface WebhookChannelConfig {
  enabled: boolean;
  url: string;
  secret: string;
}

export interface NotificationChannelsConfig {
  email: SmtpChannelConfig;
  whatsapp: WhatsAppChannelConfig;
  webhook: WebhookChannelConfig;
}

export interface EventNotificationRule {
  event: string;
  email: boolean;
  whatsapp: boolean;
  webhook: boolean;
}

export interface EmailRecipient {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  company?: string;
}

export const TEMPLATE_PLACEHOLDERS = [
  "{{name}}",
  "{{email}}",
  "{{role}}",
  "{{status}}",
  "{{company}}",
  "{{date}}",
  "{{time}}",
];

export const EMAIL_CATEGORIES = [
  "Welcome",
  "Shipment",
  "Payment",
  "Notification",
  "Marketing",
  "Follow-up",
  "Reminder",
  "Thank You",
  "Announcement",
  "Other",
];

export const DEFAULT_CHANNELS_CONFIG: NotificationChannelsConfig = {
  email: {
    enabled: true,
    host: "",
    port: 587,
    encryption: "TLS",
    username: "",
    password: "",
    senderName: "Logistics Notifications",
    senderEmail: "",
    replyTo: "",
  },
  whatsapp: {
    enabled: false,
    provider: "Meta Cloud API",
    phoneNumberId: "",
    apiToken: "",
    defaultCountryCode: "+92",
    testRecipient: "",
  },
  webhook: {
    enabled: false,
    url: "",
    secret: "",
  },
};

export const DEFAULT_NOTIFICATION_RULES: EventNotificationRule[] = [
  { event: "Shipment Created", email: true, whatsapp: false, webhook: false },
  { event: "Out for Delivery", email: true, whatsapp: false, webhook: false },
  { event: "Delivered", email: true, whatsapp: false, webhook: false },
  { event: "Exception", email: true, whatsapp: false, webhook: false },
];

export function mergeChannelsConfig(raw?: Partial<NotificationChannelsConfig> | null): NotificationChannelsConfig {
  return {
    email: {
      ...DEFAULT_CHANNELS_CONFIG.email,
      ...(raw?.email ?? {}),
      port: Number(raw?.email?.port) > 0 ? Number(raw?.email?.port) : DEFAULT_CHANNELS_CONFIG.email.port,
      encryption:
        raw?.email?.encryption === "SSL" || raw?.email?.encryption === "NONE"
          ? raw.email.encryption
          : "TLS",
    },
    whatsapp: {
      ...DEFAULT_CHANNELS_CONFIG.whatsapp,
      ...(raw?.whatsapp ?? {}),
      provider:
        raw?.whatsapp?.provider === "Twilio" || raw?.whatsapp?.provider === "Custom Webhook"
          ? raw.whatsapp.provider
          : "Meta Cloud API",
    },
    webhook: {
      ...DEFAULT_CHANNELS_CONFIG.webhook,
      ...(raw?.webhook ?? {}),
    },
  };
}

export function isValidEmailAddress(email: string): boolean {
  const v = email.trim();
  if (!v) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export function isSafeHttpUrl(url: string): boolean {
  const v = url.trim();
  if (!v) return false;
  try {
    const parsed = new URL(v);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function validateSmtpConfig(cfg: SmtpChannelConfig): { ok: true } | { ok: false; error: string } {
  if (!cfg.enabled) return { ok: true };
  if (cfg.senderEmail.trim() && !isValidEmailAddress(cfg.senderEmail)) {
    return { ok: false, error: "SMTP sender email address is invalid." };
  }
  if (cfg.replyTo.trim() && !isValidEmailAddress(cfg.replyTo)) {
    return { ok: false, error: "SMTP reply-to email address is invalid." };
  }
  if (cfg.host.trim()) {
    if (!Number.isInteger(cfg.port) || cfg.port < 1 || cfg.port > 65535) {
      return { ok: false, error: "SMTP port must be between 1 and 65535." };
    }
  }
  return { ok: true };
}

export function validateWhatsappConfig(cfg: WhatsAppChannelConfig): { ok: true } | { ok: false; error: string } {
  if (!cfg.enabled) return { ok: true };
  if (!cfg.phoneNumberId.trim()) {
    return { ok: false, error: "WhatsApp Phone Number ID or sender number is required when enabled." };
  }
  if (!cfg.apiToken.trim()) {
    return { ok: false, error: "WhatsApp API token / credential is required when enabled." };
  }
  return { ok: true };
}

export function validateWebhookConfig(cfg: WebhookChannelConfig): { ok: true } | { ok: false; error: string } {
  if (!cfg.enabled) return { ok: true };
  if (!isSafeHttpUrl(cfg.url)) {
    return { ok: false, error: "Webhook URL must start with http:// or https://." };
  }
  return { ok: true };
}

export function interpolateTemplate(
  text: string,
  user?: Partial<EmailRecipient>,
  now: Date = new Date()
): string {
  if (!text) return "";
  const map: Record<string, string> = {
    "{{name}}": user?.name || "{{name}}",
    "{{email}}": user?.email || "{{email}}",
    "{{role}}": user?.role || "{{role}}",
    "{{status}}": user?.status || "{{status}}",
    "{{company}}": user?.company || "{{company}}",
    "{{date}}": now.toLocaleDateString(),
    "{{time}}": now.toLocaleTimeString(),
  };
  return Object.entries(map).reduce((acc, [k, v]) => acc.replaceAll(k, v), text);
}

function csvCell(val: unknown): string {
  let s = String(val ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

export function buildRecipientsCsv(users: EmailRecipient[]): string {
  const header = ["ID", "Name", "Email", "Role", "Status", "Company"].join(",");
  const rows = users.map((u) =>
    [u.id, u.name, u.email, u.role, u.status, u.company ?? ""].map(csvCell).join(",")
  );
  return [header, ...rows].join("\n");
}
