"use client";

import { useEffect, useState } from "react";

type Settings = {
  enabled: boolean;
  senderId: string;
  messageTemplate: string;
  orderConfirmationSmsEnabled: boolean;
  orderConfirmationMessageTemplate: string;
  apiKeyConfigured: boolean;
};

type SettingsResponse = Partial<Settings> & { error?: string };

const initialSettings: Settings = {
  enabled: false,
  senderId: "",
  messageTemplate: "Your Luxora verification code is {otp}. It expires in 5 minutes.",
  orderConfirmationSmsEnabled: false,
  orderConfirmationMessageTemplate: "ধন্যবাদ, আপনার অর্ডার নিশ্চিত হয়েছে। অর্ডার নম্বর: {orderNumber}, মোট টাকা: ৳{total}।",
  apiKeyConfigured: false,
};

export function AdminSmsSettings({ canEdit = true }: { canEdit?: boolean }) {
  const [settings, setSettings] = useState(initialSettings);
  const [apiKey, setApiKey] = useState("");
  const [clearApiKey, setClearApiKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/admin/sms-settings", { cache: "no-store" });
        const result = await response.json() as SettingsResponse;
        if (!response.ok) throw new Error(result.error || "Could not load SMS settings.");
        if (typeof result.enabled !== "boolean" || typeof result.senderId !== "string"
          || typeof result.messageTemplate !== "string" || typeof result.orderConfirmationSmsEnabled !== "boolean"
          || typeof result.orderConfirmationMessageTemplate !== "string" || typeof result.apiKeyConfigured !== "boolean") {
          throw new Error("SMS settings response is invalid.");
        }
        if (active) setSettings({
          enabled: result.enabled,
          senderId: result.senderId,
          messageTemplate: result.messageTemplate,
          orderConfirmationSmsEnabled: result.orderConfirmationSmsEnabled,
          orderConfirmationMessageTemplate: result.orderConfirmationMessageTemplate,
          apiKeyConfigured: result.apiKeyConfigured,
        });
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load SMS settings.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/sms-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: settings.enabled,
          senderId: settings.senderId,
          messageTemplate: settings.messageTemplate,
          orderConfirmationSmsEnabled: settings.orderConfirmationSmsEnabled,
          orderConfirmationMessageTemplate: settings.orderConfirmationMessageTemplate,
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
          clearApiKey,
        }),
      });
      const result = await response.json() as SettingsResponse;
      if (!response.ok) throw new Error(result.error || "Could not save SMS settings.");
      if (typeof result.enabled !== "boolean" || typeof result.senderId !== "string"
        || typeof result.messageTemplate !== "string" || typeof result.orderConfirmationSmsEnabled !== "boolean"
        || typeof result.orderConfirmationMessageTemplate !== "string" || typeof result.apiKeyConfigured !== "boolean") {
        throw new Error("SMS settings response is invalid.");
      }
      setSettings({
        enabled: result.enabled,
        senderId: result.senderId,
        messageTemplate: result.messageTemplate,
        orderConfirmationSmsEnabled: result.orderConfirmationSmsEnabled,
        orderConfirmationMessageTemplate: result.orderConfirmationMessageTemplate,
        apiKeyConfigured: result.apiKeyConfigured,
      });
      setApiKey("");
      setClearApiKey(false);
      setNotice("SMS settings saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save SMS settings.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="subtle">Loading SMS settings…</p>;

  return <form className="admin-form" onSubmit={save} aria-label="SMS OTP Settings">
    <fieldset disabled={!canEdit || busy} style={{ display: "contents" }}>
      {error && <p className="form-error wide" role="alert">{error}</p>}
      {notice && <p className="form-success wide" role="status">{notice}</p>}
      <p className="subtle wide">When enabled, customers must verify their Bangladesh mobile number before an order is created. Codes expire in 5 minutes; each number can receive one every 60 seconds, up to 5 per Bangladesh calendar day.</p>
      <label className="field wide" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <input type="checkbox" checked={settings.enabled} onChange={(event) => setSettings((current) => ({ ...current, enabled: event.target.checked }))} />
        Enable SMS OTP at checkout
      </label>
      <div className="field wide">
        <span>BulkSMSBD API key</span>
        <input
          type="password"
          autoComplete="new-password"
          value={apiKey}
          onChange={(event) => { setApiKey(event.target.value); setClearApiKey(false); }}
          placeholder={settings.apiKeyConfigured ? "Configured; leave blank to keep current key" : "Set BULKSMSBD_API_KEY in .env or enter a key"}
          maxLength={512}
        />
        <small className="subtle">The key is never shown after saving. Admin-entered keys are encrypted in MongoDB using JWT_SECRET; the .env value is used when no admin override exists.</small>
        {settings.apiKeyConfigured && <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input type="checkbox" checked={clearApiKey} onChange={(event) => { setClearApiKey(event.target.checked); setApiKey(""); }} />
          Remove admin key and use the .env key, if set
        </label>}
      </div>
      <label className="field">
        <span>BulkSMSBD sender ID</span>
        <input value={settings.senderId} onChange={(event) => setSettings((current) => ({ ...current, senderId: event.target.value }))} maxLength={20} required={settings.enabled} />
      </label>
      <label className="field wide">
        <span>OTP message template</span>
        <textarea value={settings.messageTemplate} onChange={(event) => setSettings((current) => ({ ...current, messageTemplate: event.target.value }))} maxLength={500} required />
        <small className="subtle">Include {"{otp}"} where the six-digit code should appear. The message expires in five minutes.</small>
      </label>
      <p className="subtle wide" role="status">SMS OTP is currently {settings.enabled ? "enabled" : "disabled"}; API key {settings.apiKeyConfigured ? "is configured" : "is not configured"}.</p>
      <hr className="wide" />
      <h3 className="wide" style={{ margin: 0 }}>Order confirmation SMS</h3>
      <p className="subtle wide">Send a text to the customer when an admin changes an order from pending to confirmed. This is separate from checkout OTP.</p>
      <label className="field wide" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <input type="checkbox" checked={settings.orderConfirmationSmsEnabled} onChange={(event) => setSettings((current) => ({ ...current, orderConfirmationSmsEnabled: event.target.checked }))} />
        Enable order confirmation SMS
      </label>
      <label className="field wide">
        <span>Order confirmation message template</span>
        <textarea value={settings.orderConfirmationMessageTemplate} onChange={(event) => setSettings((current) => ({ ...current, orderConfirmationMessageTemplate: event.target.value }))} maxLength={500} required={settings.orderConfirmationSmsEnabled} />
        <small className="subtle">Include {"{orderNumber}"} and {"{total}"} to insert the order number and total amount.</small>
      </label>
      {canEdit && <div className="wide"><button type="submit" className="button-primary" disabled={busy}>{busy ? "Saving…" : "Save SMS Settings"}</button></div>}
    </fieldset>
  </form>;
}
