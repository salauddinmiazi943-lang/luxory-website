"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowRight, Truck, Sparkles, Gift, Crown } from "lucide-react";
import { useStore } from "@/components/store-context";
import { ProductSection } from "@/components/product-section";
import { HomeCategorySections } from "@/components/home-category-sections";
import { HeroSlider } from "@/components/hero-slider";
import { OfferCategoriesSection } from "@/components/offer-categories-section";
import { HERO_AUTOPLAY_MS, HERO_TRANSITION_MS, type HeroSlide } from "@/config/banners";
import type { HomepageContent } from "@/lib/homepage-content";
import { isVideoMediaUrl } from "@/lib/media";

type Banner = { _id: string; image: string; media?: string[]; title: { en: string; bn?: string }; subtitle: { en: string; bn?: string }; buttonText?: { en?: string; bn?: string }; link?: string; bgColor?: string };
type Category = { _id: string; slug: string; name: { en: string; bn?: string }; image?: string; isActive?: boolean; order?: number };
type Offer = { _id: string; title?: { en?: string; bn?: string }; subtitle?: { en?: string; bn?: string }; image?: string; link?: string };
const promotionIcons = [Truck, Sparkles, Gift];

function localizedText(value: { en?: string; bn?: string } | undefined, locale: "en" | "bn") {
  return (locale === "bn" ? value?.bn : value?.en) || value?.en || value?.bn || "";
}

export function HomeStorefront() {
  const { t, locale } = useStore();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [homepageContent, setHomepageContent] = useState<HomepageContent>({ promotions: [], campaign: null });
  const [now, setNow] = useState<number | null>(null);
  const [storeError, setStoreError] = useState(false);
  const [contentError, setContentError] = useState(false);
  const [offersError, setOffersError] = useState(false);
  useEffect(() => {
    Promise.all([
      fetch("/api/banners").then((response) => response.ok ? response.json() as Promise<{ items: Banner[] }> : Promise.reject(new Error("Could not load banners"))),
      fetch("/api/categories").then((response) => response.ok ? response.json() as Promise<{ items: Category[] }> : Promise.reject(new Error("Could not load categories"))),
    ]).then(([bannerData, categoryData]) => {
      setBanners(bannerData.items ?? []);
      setCategories(categoryData.items ?? []);
    }).catch(() => setStoreError(true));
  }, []);
  useEffect(() => {
    fetch("/api/homepage-content")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load homepage content");
        const result = await response.json() as { content: HomepageContent };
        setHomepageContent(result.content);
      })
      .catch(() => setContentError(true));
  }, []);
  useEffect(() => {
    let active = true;
    fetch("/api/offers", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load active offers");
        return await response.json() as { items?: Offer[] };
      })
      .then((result) => {
        if (active) setOffers(result.items ?? []);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Could not load active offers.", error);
        setOffersError(true);
      });
    return () => { active = false; };
  }, []);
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
  const managed: HeroSlide[] = banners.flatMap((banner) => {
    const title = banner.title?.[locale] || "";
    const media = banner.media?.length ? banner.media : [banner.image];
    return media.map((src, index) => ({
      id: `${banner._id}-${index}`,
      desktopImage: src,
      mobileImage: src,
      mediaType: isVideoMediaUrl(src) ? "video" : "image",
      alt: title || (locale === "bn" ? "স্টোর ব্যানার" : "Store banner"),
      categoryUrl: banner.link?.trim() ? banner.link : "/products",
      title: banner.title,
      subtitle: banner.subtitle,
      buttonText: banner.buttonText,
    }));
  });
  const slides = managed;
  const visibleOffers = offers.filter((offer) =>
    localizedText(offer.title, locale).trim()
    || localizedText(offer.subtitle, locale).trim()
    || offer.image?.trim(),
  );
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
    {offersError && <p className="wrap catalog-notice" role="status">{locale === "bn" ? "অফার লোড করা যায়নি।" : "Offers could not be loaded."}</p>}
    {visibleOffers.length > 0 && <section className="section wrap store-offers" aria-labelledby="store-offers-title">
      <div className="section-heading">
        <div><p className="eyebrow">{t("featuredOffers")}</p><h2 id="store-offers-title">{t("todayOffer")}</h2></div>
        <Link className="text-link" href="/products?discounted=true">{t("viewAllOffers")} <ArrowRight size={16} /></Link>
      </div>
      <div className="store-offer-grid">
        {visibleOffers.map((offer) => {
          const title = localizedText(offer.title, locale);
          const subtitle = localizedText(offer.subtitle, locale);
          const image = offer.image?.trim();
          return <Link className="store-offer-card" href={offer.link?.trim() || "/products?discounted=true"} key={offer._id}>
            {image && <span className="store-offer-image">
              <Image src={image} alt={title || t("todayOffer")} fill sizes="(max-width: 650px) 100vw, (max-width: 900px) 50vw, 33vw" unoptimized />
            </span>}
            <span className="store-offer-copy">
              <strong>{title || subtitle || t("todayOffer")}</strong>
              {title && subtitle && <span>{subtitle}</span>}
            </span>
          </Link>;
        })}
      </div>
    </section>}
    {(categories.length > 0) && <section className="hero-category-strip" aria-label={t("categories")}>
      <div className="wrap hero-category-strip-inner">
        <div className="hero-category-row">
          {categories.slice(0, 8).map((category) => {
            const name = category.name[locale] || category.name.en;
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
    {homepageContent.promotions.length > 0 && <div className="wrap promo-grid">
      {homepageContent.promotions.map((promotion, index) => {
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
    <ProductSection title={t("newProducts")} />
    <ProductSection title={t("featured")} featured />
    <ProductSection title={t("bestSeller")} bestSeller hideWhenEmpty />
      <HomeCategorySections categories={categories} />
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
