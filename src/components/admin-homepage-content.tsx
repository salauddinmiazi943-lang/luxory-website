"use client";

import { useEffect, useState } from "react";
import {
  EMPTY_HOMEPAGE_CONTENT,
  type HomepageContentDraft,
  type HomepagePromotion,
  type LocalizedHomepageText,
} from "@/lib/homepage-content";

function toLocalDateTime(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIsoDateTime(value: string) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Enter a valid campaign date and time.");
  return date.toISOString();
}

function localizedText(value: unknown): value is LocalizedHomepageText {
  return typeof value === "object" && value !== null
    && "en" in value && typeof value.en === "string"
    && "bn" in value && typeof value.bn === "string";
}

function isPromotion(value: unknown): value is HomepagePromotion {
  return typeof value === "object" && value !== null
    && "eyebrow" in value && localizedText(value.eyebrow)
    && "title" in value && localizedText(value.title)
    && "description" in value && localizedText(value.description)
    && "link" in value && typeof value.link === "string"
    && "active" in value && typeof value.active === "boolean";
}

function isContent(value: unknown): value is HomepageContentDraft {
  if (typeof value !== "object" || value === null || !("promotions" in value) || !Array.isArray(value.promotions)
    || !value.promotions.every(isPromotion) || !("campaign" in value)) return false;
  const campaign = value.campaign;
  return typeof campaign === "object" && campaign !== null
    && "enabled" in campaign && typeof campaign.enabled === "boolean"
    && "eyebrow" in campaign && localizedText(campaign.eyebrow)
    && "title" in campaign && localizedText(campaign.title)
    && "description" in campaign && localizedText(campaign.description)
    && "buttonText" in campaign && localizedText(campaign.buttonText)
    && "link" in campaign && typeof campaign.link === "string"
    && (!("startDate" in campaign) || campaign.startDate === undefined || typeof campaign.startDate === "string")
    && (!("endDate" in campaign) || campaign.endDate === undefined || typeof campaign.endDate === "string");
}

export function AdminHomepageContent({ canEdit = true }: { canEdit?: boolean }) {
  const [content, setContent] = useState<HomepageContentDraft>(EMPTY_HOMEPAGE_CONTENT);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function loadContent() {
      try {
        const response = await fetch("/api/homepage-content?all=true");
        const result = await response.json() as { content?: unknown; error?: string };
        if (!response.ok) throw new Error(result.error || "Could not load homepage content.");
        if (!isContent(result.content)) throw new Error("Homepage content response is invalid.");
        if (active) {
          setContent({
            ...result.content,
            campaign: {
              ...result.content.campaign,
              startDate: toLocalDateTime(result.content.campaign.startDate),
              endDate: toLocalDateTime(result.content.campaign.endDate),
            },
          });
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load homepage content.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadContent();
    return () => { active = false; };
  }, []);

  function updatePromotion(index: number, patch: Partial<HomepagePromotion>) {
    setContent((current) => ({
      ...current,
      promotions: current.promotions.map((promotion, position) => position === index ? { ...promotion, ...patch } : promotion),
    }));
  }

  function updatePromotionText(index: number, field: "eyebrow" | "title" | "description", locale: "en" | "bn", value: string) {
    const promotion = content.promotions[index];
    if (!promotion) return;
    updatePromotion(index, { [field]: { ...promotion[field], [locale]: value } });
  }

  function updateCampaignText(field: "eyebrow" | "title" | "description" | "buttonText", locale: "en" | "bn", value: string) {
    setContent((current) => ({
      ...current,
      campaign: { ...current.campaign, [field]: { ...current.campaign[field], [locale]: value } },
    }));
  }

  async function saveContent(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        ...content,
        campaign: {
          ...content.campaign,
          startDate: toIsoDateTime(content.campaign.startDate ?? ""),
          endDate: toIsoDateTime(content.campaign.endDate ?? ""),
        },
      };
      const response = await fetch("/api/homepage-content", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not save homepage content.");
      setNotice("Homepage content saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save homepage content.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="subtle">Loading homepage content…</p>;

  return <form className="admin-form" onSubmit={saveContent}>
    <fieldset disabled={!canEdit} style={{ display: "contents" }}>
    {error && <p className="form-error wide" role="alert">{error}</p>}
    {notice && <p className="form-success wide" role="status">{notice}</p>}
    <h3 className="wide">Homepage promotion cards</h3>
    <p className="subtle wide">Only active cards with English title and description appear on the storefront.</p>
    {content.promotions.map((promotion, index) => <section className="admin-form wide" key={index}>
      <h4 className="wide">Promotion {index + 1}</h4>
      {(["eyebrow", "title", "description"] as const).map((field) => <div className="field" key={field}>
        <label>{field === "eyebrow" ? "Small heading" : field === "title" ? "Title" : "Description"} (English)</label>
        {field === "description"
          ? <textarea value={promotion[field].en} maxLength={500} onChange={(event) => updatePromotionText(index, field, "en", event.target.value)} />
          : <input value={promotion[field].en} maxLength={field === "eyebrow" ? 120 : 160} onChange={(event) => updatePromotionText(index, field, "en", event.target.value)} />}
      </div>)}
      {(["eyebrow", "title", "description"] as const).map((field) => <div className="field" key={`${field}-bn`}>
        <label>{field === "eyebrow" ? "ছোট শিরোনাম" : field === "title" ? "শিরোনাম" : "বিবরণ"} (বাংলা)</label>
        {field === "description"
          ? <textarea value={promotion[field].bn} maxLength={500} onChange={(event) => updatePromotionText(index, field, "bn", event.target.value)} />
          : <input value={promotion[field].bn} maxLength={field === "eyebrow" ? 120 : 160} onChange={(event) => updatePromotionText(index, field, "bn", event.target.value)} />}
      </div>)}
      <div className="field wide"><label>Link (optional)</label><input value={promotion.link} maxLength={500} placeholder="/products" onChange={(event) => updatePromotion(index, { link: event.target.value })} /></div>
      <label className="admin-check"><input type="checkbox" checked={promotion.active} onChange={(event) => updatePromotion(index, { active: event.target.checked })} /> Active</label>
      <button type="button" className="button-secondary" onClick={() => setContent((current) => ({ ...current, promotions: current.promotions.filter((_, position) => position !== index) }))}>Remove promotion</button>
    </section>)}
    <button type="button" className="button-secondary wide" disabled={content.promotions.length >= 3} onClick={() => setContent((current) => ({
      ...current,
      promotions: [...current.promotions, {
        eyebrow: { en: "", bn: "" }, title: { en: "", bn: "" }, description: { en: "", bn: "" }, link: "", active: true,
      }],
    }))}>Add promotion</button>

    <h3 className="wide">Seasonal campaign</h3>
    <label className="admin-check wide"><input type="checkbox" checked={content.campaign.enabled} onChange={(event) => setContent((current) => ({ ...current, campaign: { ...current.campaign, enabled: event.target.checked } }))} /> Show campaign on the homepage</label>
    {(["eyebrow", "title", "description", "buttonText"] as const).map((field) => <div className="field" key={`campaign-${field}`}>
      <label>{field === "eyebrow" ? "Small heading" : field === "title" ? "Title" : field === "description" ? "Description" : "Button text"} (English)</label>
      {field === "description"
        ? <textarea value={content.campaign[field].en} maxLength={500} onChange={(event) => updateCampaignText(field, "en", event.target.value)} />
        : <input value={content.campaign[field].en} maxLength={field === "eyebrow" ? 120 : field === "buttonText" ? 120 : 160} onChange={(event) => updateCampaignText(field, "en", event.target.value)} />}
    </div>)}
    {(["eyebrow", "title", "description", "buttonText"] as const).map((field) => <div className="field" key={`campaign-${field}-bn`}>
      <label>{field === "eyebrow" ? "ছোট শিরোনাম" : field === "title" ? "শিরোনাম" : field === "description" ? "বিবরণ" : "বাটনের লেখা"} (বাংলা)</label>
      {field === "description"
        ? <textarea value={content.campaign[field].bn} maxLength={500} onChange={(event) => updateCampaignText(field, "bn", event.target.value)} />
        : <input value={content.campaign[field].bn} maxLength={field === "eyebrow" ? 120 : field === "buttonText" ? 120 : 160} onChange={(event) => updateCampaignText(field, "bn", event.target.value)} />}
    </div>)}
    <div className="field wide"><label>Campaign link</label><input value={content.campaign.link} maxLength={500} placeholder="/products" onChange={(event) => setContent((current) => ({ ...current, campaign: { ...current.campaign, link: event.target.value } }))} /></div>
    <div className="field"><label>Start date (optional)</label><input type="datetime-local" value={content.campaign.startDate ?? ""} onChange={(event) => setContent((current) => ({ ...current, campaign: { ...current.campaign, startDate: event.target.value } }))} /></div>
    <div className="field"><label>End date (optional)</label><input type="datetime-local" value={content.campaign.endDate ?? ""} onChange={(event) => setContent((current) => ({ ...current, campaign: { ...current.campaign, endDate: event.target.value } }))} /></div>
    {canEdit && <button type="submit" className="button-primary wide" disabled={busy}>{busy ? "Saving…" : "Save homepage content"}</button>}
    </fieldset>
  </form>;
}
