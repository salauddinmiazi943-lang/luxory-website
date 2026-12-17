import { z } from "zod";
import { connectDb } from "@/lib/db";
import { HomepageContent } from "@/lib/models";
import { requireAdminPermission } from "@/lib/auth";
import { apiError, readJson, safeLink } from "@/lib/http";
import { EMPTY_HOMEPAGE_CONTENT, normalizeHomepageLink } from "@/lib/homepage-content";
import { containsUnsupportedCatalogClaims } from "@/lib/localization";

const localizedText = (max: number) => z.object({
  en: z.string().trim().max(max),
  bn: z.string().trim().max(max),
});

const optionalLink = z.union([z.literal(""), safeLink()]).default("");
const optionalDate = z.preprocess(
  (value) => value === "" || value == null ? undefined : value,
  z.string().datetime().transform((value) => new Date(value)).optional(),
);

const promotionSchema = z.object({
  eyebrow: localizedText(120),
  title: localizedText(160),
  description: localizedText(500),
  link: optionalLink,
  active: z.boolean(),
});

const campaignSchema = z.object({
  enabled: z.boolean(),
  eyebrow: localizedText(120),
  title: localizedText(160),
  description: localizedText(500),
  buttonText: localizedText(120),
  link: z.union([safeLink(), z.literal("")]).default("/products"),
  startDate: optionalDate,
  endDate: optionalDate,
});

const contentSchema = z.object({
  promotions: z.array(promotionSchema).max(3),
  campaign: campaignSchema,
}).superRefine((content, context) => {
  content.promotions.forEach((promotion, index) => {
    if (!promotion.active) return;
    if (!promotion.title.en) context.addIssue({ code: "custom", path: ["promotions", index, "title", "en"], message: "Active promotions require an English title" });
    if (!promotion.description.en) context.addIssue({ code: "custom", path: ["promotions", index, "description", "en"], message: "Active promotions require an English description" });
    if (containsUnsupportedCatalogClaims(
      promotion.eyebrow.en, promotion.eyebrow.bn, promotion.title.en, promotion.title.bn,
      promotion.description.en, promotion.description.bn,
    )) context.addIssue({ code: "custom", path: ["promotions", index], message: "Promotions may only describe currently available sarees." });
  });
  if (content.campaign.enabled) {
    if (!content.campaign.title.en) context.addIssue({ code: "custom", path: ["campaign", "title", "en"], message: "Enabled campaigns require an English title" });
    if (!content.campaign.description.en) context.addIssue({ code: "custom", path: ["campaign", "description", "en"], message: "Enabled campaigns require an English description" });
    if (!content.campaign.buttonText.en) context.addIssue({ code: "custom", path: ["campaign", "buttonText", "en"], message: "Enabled campaigns require English button text" });
    if (containsUnsupportedCatalogClaims(
      content.campaign.eyebrow.en, content.campaign.eyebrow.bn, content.campaign.title.en, content.campaign.title.bn,
      content.campaign.description.en, content.campaign.description.bn,
    )) context.addIssue({ code: "custom", path: ["campaign"], message: "Campaigns may only describe currently available sarees." });
  }
  if (content.campaign.startDate && content.campaign.endDate && content.campaign.startDate > content.campaign.endDate) {
    context.addIssue({ code: "custom", path: ["campaign", "endDate"], message: "Campaign end date must be on or after its start date" });
  }
});

export async function GET(request: Request) {
  try {
    const showAll = new URL(request.url).searchParams.get("all") === "true";
    if (showAll) {
      const access = await requireAdminPermission("homepage_content.view");
      if ("error" in access) return access.error;
    }

    await connectDb();
    const saved = await HomepageContent.findById("homepage").lean();
    if (!saved) return Response.json({ content: showAll ? EMPTY_HOMEPAGE_CONTENT : { promotions: [], campaign: null } });
    if (showAll) return Response.json({ content: {
      promotions: saved.promotions.map((promotion) => ({ ...promotion, link: normalizeHomepageLink(promotion.link) })),
      campaign: saved.campaign ? { ...saved.campaign, link: normalizeHomepageLink(saved.campaign.link) } : saved.campaign,
    } });

    const now = Date.now();
    const campaign = saved.campaign?.enabled
      && (!saved.campaign.startDate || saved.campaign.startDate.getTime() <= now)
      && (!saved.campaign.endDate || saved.campaign.endDate.getTime() >= now)
      ? saved.campaign
      : null;
    return Response.json({
      content: {
        promotions: saved.promotions.filter((promotion) => promotion.active && !containsUnsupportedCatalogClaims(
          promotion.eyebrow?.en, promotion.eyebrow?.bn, promotion.title?.en, promotion.title?.bn,
          promotion.description?.en, promotion.description?.bn,
        )).map((promotion) => ({ ...promotion, link: normalizeHomepageLink(promotion.link) })),
        campaign: campaign && !containsUnsupportedCatalogClaims(
          campaign.eyebrow?.en, campaign.eyebrow?.bn, campaign.title?.en, campaign.title?.bn,
          campaign.description?.en, campaign.description?.bn,
        ) ? { ...campaign, link: normalizeHomepageLink(campaign.link) } : null,
      },
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  const access = await requireAdminPermission("homepage_content.edit");
  if ("error" in access) return access.error;
  try {
    const parsed = await readJson(request, contentSchema);
    if ("error" in parsed) return parsed.error;
    const content = {
      ...parsed.data,
      promotions: parsed.data.promotions.map((promotion) => ({ ...promotion, link: normalizeHomepageLink(promotion.link) })),
      campaign: { ...parsed.data.campaign, link: normalizeHomepageLink(parsed.data.campaign.link) },
    };
    await connectDb();
    const saved = await HomepageContent.findByIdAndUpdate(
      "homepage",
      { $set: { ...content, updatedBy: access.user.id } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    if (!saved) return Response.json({ error: "Could not save homepage content" }, { status: 500 });
    return Response.json({ content: { promotions: saved.promotions, campaign: saved.campaign } });
  } catch (error) {
    return apiError(error);
  }
}
