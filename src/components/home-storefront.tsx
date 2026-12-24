"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Truck, Sparkles, Gift, Crown } from "lucide-react";
import { useStore } from "@/components/store-context";
import { ProductSection } from "@/components/product-section";
import { HomeCategorySections } from "@/components/home-category-sections";
import { HeroSlider } from "@/components/hero-slider";
import { OfferCategoriesSection } from "@/components/offer-categories-section";
import { HERO_AUTOPLAY_MS, HERO_TRANSITION_MS, type HeroSlide } from "@/config/banners";
import { normalizeHomepageLink, type HomepageContent } from "@/lib/homepage-content";
import type { HomepageData } from "@/lib/homepage-data";
import { isVideoMediaUrl } from "@/lib/media";
import { containsOfferClaims, containsUnsupportedCatalogClaims, localizedValue } from "@/lib/localization";

const promotionIcons = [Truck, Sparkles, Gift];

function localizedText(value: { en?: string; bn?: string } | undefined, locale: "en" | "bn") {
  return localizedValue(value, locale);
}

export function HomeStorefront({ data }: { data: HomepageData | null }) {
  const { t, locale } = useStore();
  const [banners, setBanners] = useState(data?.banners ?? []);
  const [categories, setCategories] = useState(data?.categories ?? []);
  const [homepageContent, setHomepageContent] = useState<HomepageContent>(data?.homepageContent ?? { promotions: [], campaign: null });
  const [hasOfferProducts, setHasOfferProducts] = useState(data?.hasOfferProducts ?? false);
  const [now, setNow] = useState<number | null>(null);
  const [storeError, setStoreError] = useState(false);
  const [contentError, setContentError] = useState(false);
  useEffect(() => {
    if (data) return;
    Promise.all([
      fetch("/api/banners").then((response) => response.ok ? response.json() as Promise<{ items: typeof banners }> : Promise.reject(new Error("Could not load banners"))),
      fetch("/api/categories").then((response) => response.ok ? response.json() as Promise<{ items: typeof categories }> : Promise.reject(new Error("Could not load categories"))),
    ]).then(([bannerData, categoryData]) => {
      setBanners(bannerData.items ?? []);
      setCategories(categoryData.items ?? []);
    }).catch(() => setStoreError(true));
  }, [data]);
  useEffect(() => {
    if (data) return;
    fetch("/api/homepage-content")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load homepage content");
        const result = await response.json() as { content: HomepageContent };
        setHomepageContent(result.content);
      })
      .catch(() => setContentError(true));
  }, [data]);
  useEffect(() => {
    if (data) return;
    let active = true;
    fetch("/api/products?sort=offer&limit=1")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not check current offers");
        return response.json() as Promise<{ total?: number }>;
      })
      .then((result) => {
        if (active) setHasOfferProducts((result.total ?? 0) > 0);
      })
      .catch((reason: unknown) => console.error("Could not check current offers.", reason));
    return () => { active = false; };
  }, [data]);
  const campaignEndDate = homepageContent.campaign?.endDate;
  useEffect(() => {
    if (!campaignEndDate) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [campaignEndDate]);
  const endTime = campaignEndDate ? Date.parse(campaignEndDate) : Number.NaN;
  const remaining = now !== null && Number.isFinite(endTime) ? Math.max(0, endTime - now) : 0;
  const campaignVisible = Boolean(homepageContent.campaign)
    && !(campaignEndDate && now !== null && Number.isFinite(endTime) && endTime <= now);
  const managed: HeroSlide[] = banners.filter((banner) => {
    const text = [banner.title?.en, banner.title?.bn, banner.subtitle?.en, banner.subtitle?.bn];
    return !containsUnsupportedCatalogClaims(...text) && (hasOfferProducts || !containsOfferClaims(...text));
  }).flatMap((banner) => {
    const title = banner.title?.[locale] || "";
    const media = banner.media?.length ? banner.media : [banner.image];
    return media.map((src, index) => ({
      id: `${banner._id}-${index}`,
      desktopImage: src,
      mobileImage: src,
      mediaType: isVideoMediaUrl(src) ? "video" : "image",
      alt: title || (locale === "bn" ? "স্টোর ব্যানার" : "Store banner"),
      categoryUrl: banner.link?.trim() ? normalizeHomepageLink(banner.link) : "/products",
      title: banner.title,
      subtitle: banner.subtitle,
      buttonText: banner.buttonText,
    }));
  });
  const slides = managed;
  const promotions = homepageContent.promotions.filter((promotion) => !containsUnsupportedCatalogClaims(
    promotion.eyebrow?.en, promotion.eyebrow?.bn, promotion.title?.en, promotion.title?.bn,
    promotion.description?.en, promotion.description?.bn,
  ));
  return <>
    <HeroSlider
      slides={slides}
      locale={locale}
      autoplayMs={HERO_AUTOPLAY_MS}
      transitionMs={HERO_TRANSITION_MS}
      labels={{
        featured: t("featuredOffers"),
        previous: t("previousSlide"),
        next: t("nextSlide"),
        pause: t("pauseSlideshow"),
        play: t("playSlideshow"),
        goTo: (index) => `${t("goToSlide")} ${index}`,
      }}
    />
    <OfferCategoriesSection />
    {storeError && <p className="wrap catalog-notice" role="status">{t("catalogUnavailable")}</p>}
    {contentError && <p className="wrap catalog-notice" role="status">{t("homepageContentUnavailable")}</p>}
    {(categories.length > 0) && <section className="hero-category-strip" aria-label={t("categories")}>
      <div className="wrap hero-category-strip-inner">
        <div className="hero-category-row">
          {categories.slice(0, 8).map((category) => {
            const name = localizedValue(category.name, locale);
            return <Link className="hero-category-card" key={`hero-cat-${category._id}`} href={`/category/${category.slug}`}>
              <span className="hero-category-image">
                {category.image?.startsWith("https://res.cloudinary.com/") ? <Image src={category.image} alt={name} width={140} height={140} unoptimized style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span className="hero-category-fallback" aria-hidden="true">{(name || "C").slice(0, 1)}</span>}
              </span>
              <strong>{name}</strong>
            </Link>;
          })}
        </div>
        <div className="hero-category-badge" aria-label={t("categoryCount")}><Crown size={18} aria-hidden="true" /><span>{categories.length.toLocaleString(locale === "bn" ? "bn-BD" : "en-US")} {t("categoryCount")}</span></div>
      </div>
    </section>}
    {promotions.length > 0 && <div className="wrap promo-grid">
      {promotions.map((promotion, index) => {
        const Icon = promotionIcons[index % promotionIcons.length];
        const card = <>
          {promotion.eyebrow[locale] && <p>{localizedText(promotion.eyebrow, locale)}</p>}
          <h3>{localizedText(promotion.title, locale)}</h3>
          <span className="promo-icon"><Icon size={44} strokeWidth={1.2} /></span>
          <small>{localizedText(promotion.description, locale)}</small>
        </>;
        return promotion.link
          ? <Link className="promo-card" href={promotion.link} key={`promotion-${index}`}>{card}</Link>
          : <div className="promo-card" key={`promotion-${index}`}>{card}</div>;
      })}
    </div>}
    <ProductSection title={t("newProducts")} initialProducts={data?.products.newest} />
    <ProductSection title={t("featured")} featured initialProducts={data?.products.featured} />
    <ProductSection title={t("bestSeller")} bestSeller hideWhenEmpty initialProducts={data?.products.bestSeller} />
      <HomeCategorySections categories={categories} productsByCategory={data?.products.byCategory} />
    {campaignVisible && homepageContent.campaign && campaignEndDate && remaining > 0 && <section className="sale-banner"><div className="wrap sale-inner"><div>
      <div className="countdown-timer" aria-label={t("campaignCountdown")}>
        <CountdownUnit label={t("countdownDays")} value={Math.floor(remaining / 86_400_000)} />
        <CountdownUnit label={t("countdownHours")} value={Math.floor((remaining / 3_600_000) % 24)} />
        <CountdownUnit label={t("countdownMinutes")} value={Math.floor((remaining / 60_000) % 60)} />
        <CountdownUnit label={t("countdownSeconds")} value={Math.floor((remaining / 1000) % 60)} />
      </div>
    </div></div></section>}
    <section className="wrap faq"><h2>{t("faqTitle")}</h2><div><details><summary>{t("deliveryQuestion")}</summary><p>{t("deliveryAnswer")}</p></details><details><summary>{t("codQuestion")}</summary><p>{t("codAnswer")}</p></details><details><summary>{t("vendorQuestion")}</summary><p>{t("vendorAnswer")}</p></details></div></section>
  </>;
}

function CountdownUnit({ label, value }: { label: string; value: number }) {
  return <div className="countdown-unit"><strong>{String(value).padStart(2, "0")}</strong><span>{label}</span></div>;
}
