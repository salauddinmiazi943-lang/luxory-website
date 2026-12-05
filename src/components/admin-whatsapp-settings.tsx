"use client";

import { useEffect, useState } from "react";

type Settings = { enabled: boolean; whatsappNumber: string; businessEmail: string; mobileNumbers: string[] };
type SettingsResponse = {
  enabled?: boolean;
  whatsappNumber?: string;
  businessEmail?: string;
  mobileNumbers?: string[];
  mobileNumber?: string;
  error?: string;
};

function formattedNumber(value: string) {
  return value ? `+${value}` : "";
}

function responseMobileNumbers(result: SettingsResponse) {
  if (Array.isArray(result.mobileNumbers) && result.mobileNumbers.every((number) => typeof number === "string")) {
    return result.mobileNumbers.map(formattedNumber);
  }
  if (typeof result.mobileNumber === "string") {
    return result.mobileNumber ? [formattedNumber(result.mobileNumber)] : [];
  }
  return null;
}

export function AdminWhatsAppSettings({ canEdit = true }: { canEdit?: boolean }) {
  const [settings, setSettings] = useState<Settings>({ enabled: true, whatsappNumber: "", businessEmail: "", mobileNumbers: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadSettings() {
      try {
        const response = await fetch("/api/product-contact-settings?all=true");
        const result = await response.json() as SettingsResponse;
        if (!response.ok) throw new Error(result.error || "Could not load WhatsApp settings.");
        const mobileNumbers = responseMobileNumbers(result);
        if (typeof result.enabled !== "boolean" || typeof result.whatsappNumber !== "string" || typeof result.businessEmail !== "string" || !mobileNumbers) {
          throw new Error("WhatsApp settings response is invalid.");
        }
        if (active) setSettings({ enabled: result.enabled, whatsappNumber: formattedNumber(result.whatsappNumber), businessEmail: result.businessEmail, mobileNumbers });
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load WhatsApp settings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadSettings();
    return () => { active = false; };
  }, []);

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/product-contact-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const result = await response.json() as SettingsResponse;
      if (!response.ok) throw new Error(result.error || "Could not save WhatsApp settings.");
      const mobileNumbers = responseMobileNumbers(result);
      if (typeof result.enabled !== "boolean" || typeof result.whatsappNumber !== "string" || typeof result.businessEmail !== "string" || !mobileNumbers) {
        throw new Error("WhatsApp settings response is invalid.");
      }
      setSettings({ enabled: result.enabled, whatsappNumber: formattedNumber(result.whatsappNumber), businessEmail: result.businessEmail, mobileNumbers });
      setNotice("Contact settings saved.");
      window.dispatchEvent(new Event("eshop:product-contact-settings-changed"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save WhatsApp settings.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleWhatsApp() {
    const enabled = !settings.enabled;
    if (enabled && !settings.whatsappNumber.trim()) {
      setError("Add and save a WhatsApp number before enabling the contact button.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/product-contact-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settings, enabled }),
      });
      const result = await response.json() as SettingsResponse;
      if (!response.ok) throw new Error(result.error || "Could not update WhatsApp status.");
      const mobileNumbers = responseMobileNumbers(result);
      if (typeof result.enabled !== "boolean" || typeof result.whatsappNumber !== "string" || typeof result.businessEmail !== "string" || !mobileNumbers) {
        throw new Error("WhatsApp settings response is invalid.");
      }
      setSettings({
        enabled: result.enabled,
        whatsappNumber: formattedNumber(result.whatsappNumber),
        businessEmail: result.businessEmail,
        mobileNumbers,
      });
      setNotice(result.enabled ? "WhatsApp contact enabled." : "WhatsApp contact disabled. The number was kept.");
      window.dispatchEvent(new Event("eshop:product-contact-settings-changed"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update WhatsApp status.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteSettings() {
    if (!window.confirm("Delete the WhatsApp number? This will also disable the WhatsApp contact button.")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/product-contact-settings", { method: "DELETE" });
      const result = await response.json() as SettingsResponse;
      if (!response.ok) throw new Error(result.error || "Could not delete WhatsApp number.");
      const mobileNumbers = responseMobileNumbers(result);
      if (result.enabled !== false || result.whatsappNumber !== "" || typeof result.businessEmail !== "string" || !mobileNumbers) {
        throw new Error("WhatsApp delete response is invalid.");
      }
      setSettings({ enabled: false, whatsappNumber: "", businessEmail: result.businessEmail, mobileNumbers });
      setNotice("WhatsApp number deleted and contact button disabled.");
      window.dispatchEvent(new Event("eshop:product-contact-settings-changed"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete WhatsApp number.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="subtle">Loading WhatsApp settings…</p>;

  return <form className="admin-form" onSubmit={saveSettings}>
    <fieldset disabled={!canEdit} style={{ display: "contents" }}>
    {error && <p className="form-error wide" role="alert">{error}</p>}
    {notice && <p className="form-success wide" role="status">{notice}</p>}
    <div className="field wide">
      <label htmlFor="business-contact-email">Business email shown in the footer</label>
      <input
        id="business-contact-email"
        type="email"
        autoComplete="email"
        value={settings.businessEmail}
        onChange={(event) => setSettings((current) => ({ ...current, businessEmail: event.target.value }))}
        placeholder="name@example.com"
        maxLength={254}
      />
      <button type="button" className="button-secondary" disabled={busy || !settings.businessEmail} onClick={() => setSettings((current) => ({ ...current, businessEmail: "" }))}>Remove email</button>
      <small className="subtle">Leave blank and save to remove the email from the footer. This field is optional.</small>
    </div>
    <div className="field wide">
      <label htmlFor="business-whatsapp-number">Business WhatsApp number</label>
      <input
        id="business-whatsapp-number"
        type="tel"
        autoComplete="tel"
        value={settings.whatsappNumber}
        onChange={(event) => setSettings((current) => ({ ...current, whatsappNumber: event.target.value }))}
        placeholder="+8801XXXXXXXXX"
        maxLength={20}
      />
      <small className="subtle">Include the country code. For Bangladesh, use +880 followed by the number without its first 0.</small>
    </div>
    <div className="field wide">
      <span>Mobile contact numbers (for phone calls)</span>
      {settings.mobileNumbers.map((number, index) => <div key={`mobile-${index}`} style={{ display: "flex", alignItems: "end", gap: 8, marginTop: 8 }}>
        <div style={{ flex: 1 }}>
          <label htmlFor={`business-mobile-number-${index}`}>Mobile contact {index + 1}</label>
          <input
            id={`business-mobile-number-${index}`}
            type="tel"
            autoComplete="tel"
            value={number}
            onChange={(event) => setSettings((current) => ({
              ...current,
              mobileNumbers: current.mobileNumbers.map((currentNumber, currentIndex) => currentIndex === index ? event.target.value : currentNumber),
            }))}
            placeholder="+8801XXXXXXXXX"
            maxLength={20}
          />
        </div>
        <button type="button" className="button-secondary" disabled={busy} onClick={() => setSettings((current) => ({
          ...current,
          mobileNumbers: current.mobileNumbers.filter((_, currentIndex) => currentIndex !== index),
        }))}>Remove</button>
      </div>)}
      <button type="button" className="button-secondary" style={{ marginTop: 8 }} disabled={busy || settings.mobileNumbers.length >= 5} onClick={() => setSettings((current) => ({
        ...current,
        mobileNumbers: [...current.mobileNumbers, ""],
      }))}>Add mobile number ({settings.mobileNumbers.length}/5)</button>
      <small className="subtle">Customers can call these numbers. Use +880 followed by the Bangladesh number without its first 0. Up to 5 numbers; leave the list empty to hide mobile contact.</small>
    </div>
    <p className="subtle wide" role="status">WhatsApp contact is currently {settings.enabled ? "enabled" : "disabled"}.</p>
    {canEdit && <div className="wide" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <button type="submit" className="button-primary" disabled={busy}>{busy ? "Saving…" : "Save contact settings"}</button>
      <button type="button" className="button-secondary" disabled={busy || (!settings.enabled && !settings.whatsappNumber.trim())} onClick={() => void toggleWhatsApp()}>{settings.enabled ? "Disable WhatsApp" : "Enable WhatsApp"}</button>
      <button type="button" className="button-secondary" disabled={busy || !settings.whatsappNumber.trim()} onClick={() => void deleteSettings()}>{busy ? "Working…" : "Delete WhatsApp number"}</button>
    </div>}
    </fieldset>
  </form>;
}
