import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  buildRecipientsCsv,
  DEFAULT_CHANNELS_CONFIG,
  interpolateTemplate,
  isSafeHttpUrl,
  isValidEmailAddress,
  mergeChannelsConfig,
  validateSmtpConfig,
  validateWebhookConfig,
  validateWhatsappConfig,
} from "../src/lib/email/emailUtils";

describe("emailUtils", () => {
  it("merges partial notification channel configs with defaults", () => {
    const merged = mergeChannelsConfig({
      email: {
        ...DEFAULT_CHANNELS_CONFIG.email,
        host: "smtp.example.com",
        port: 465,
        encryption: "SSL",
      },
    });
    assert.equal(merged.email.host, "smtp.example.com");
    assert.equal(merged.email.port, 465);
    assert.equal(merged.email.encryption, "SSL");
    assert.equal(merged.whatsapp.provider, "Meta Cloud API");
    assert.equal(merged.whatsapp.enabled, false);
  });

  it("validates email addresses, webhook URLs, SMTP, WhatsApp, and Webhook configs", () => {
    assert.equal(isValidEmailAddress("ops@psswwe.com"), true);
    assert.equal(isValidEmailAddress("not-an-email"), false);
    assert.equal(isSafeHttpUrl("https://hooks.example.com/notify"), true);
    assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);

    assert.equal(
      validateSmtpConfig({
        ...DEFAULT_CHANNELS_CONFIG.email,
        enabled: true,
        host: "smtp.test",
        port: 587,
        senderEmail: "a@b.com",
      }).ok,
      true
    );
    assert.equal(
      validateSmtpConfig({
        ...DEFAULT_CHANNELS_CONFIG.email,
        enabled: true,
        host: "smtp.test",
        port: 99999,
      }).ok,
      false
    );
    assert.equal(
      validateSmtpConfig({
        ...DEFAULT_CHANNELS_CONFIG.email,
        enabled: true,
        senderEmail: "bad",
      }).ok,
      false
    );

    assert.equal(
      validateWhatsappConfig({ ...DEFAULT_CHANNELS_CONFIG.whatsapp, enabled: false }).ok,
      true
    );
    assert.equal(
      validateWhatsappConfig({
        ...DEFAULT_CHANNELS_CONFIG.whatsapp,
        enabled: true,
        phoneNumberId: "",
        apiToken: "tok",
      }).ok,
      false
    );
    assert.equal(
      validateWhatsappConfig({
        ...DEFAULT_CHANNELS_CONFIG.whatsapp,
        enabled: true,
        phoneNumberId: "123",
        apiToken: "",
      }).ok,
      false
    );
    assert.equal(
      validateWhatsappConfig({
        ...DEFAULT_CHANNELS_CONFIG.whatsapp,
        enabled: true,
        phoneNumberId: "123",
        apiToken: "tok",
      }).ok,
      true
    );

    assert.equal(
      validateWebhookConfig({ enabled: true, url: "ftp://bad", secret: "" }).ok,
      false
    );
    assert.equal(
      validateWebhookConfig({ enabled: true, url: "https://ok.test/hook", secret: "s" }).ok,
      true
    );
  });

  it("interpolates template placeholders", () => {
    const fixedDate = new Date("2026-12-27T10:00:00Z");
    const out = interpolateTemplate(
      "Hi {{name}} ({{email}}) - {{role}} / {{status}} @ {{company}}",
      {
        name: "Ali",
        email: "ali@test.com",
        role: "Customer",
        status: "Active",
        company: "Acme",
      },
      fixedDate
    );
    assert.equal(out, "Hi Ali (ali@test.com) - Customer / Active @ Acme");
  });

  it("builds formula-safe RFC-4180 recipients CSV", () => {
    const csv = buildRecipientsCsv([
      {
        id: 1,
        name: "=SUM(A1)",
        email: "a@b.com",
        role: "Admin",
        status: "Active",
        company: 'Co, "Inc"',
      },
    ]);
    assert.ok(csv.includes("'=SUM(A1)"));
    assert.ok(csv.includes('"Co, ""Inc"""'));
  });
});
