export type LocalizedHomepageText = { en: string; bn: string };

export type HomepagePromotion = {
  eyebrow: LocalizedHomepageText;
  title: LocalizedHomepageText;
  description: LocalizedHomepageText;
  link: string;
  active: boolean;
};

export type HomepageCampaign = {
  enabled: boolean;
  eyebrow: LocalizedHomepageText;
  title: LocalizedHomepageText;
  description: LocalizedHomepageText;
  buttonText: LocalizedHomepageText;
  link: string;
  startDate?: string;
  endDate?: string;
};

export type HomepageContentDraft = {
  promotions: HomepagePromotion[];
  campaign: HomepageCampaign;
};

export type HomepageContent = {
  promotions: HomepagePromotion[];
  campaign: HomepageCampaign | null;
};

export function normalizeHomepageLink(link: string) {
  return link.replace(/^\/products(?=\/|[?#]|$)/i, "/products");
}

export const EMPTY_HOMEPAGE_CONTENT: HomepageContentDraft = {
  promotions: [],
  campaign: {
    enabled: false,
    eyebrow: { en: "", bn: "" },
    title: { en: "", bn: "" },
    description: { en: "", bn: "" },
    buttonText: { en: "", bn: "" },
    link: "/products",
  },
};
