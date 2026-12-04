"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/components/store-context";
import { isVideoMediaUrl } from "@/lib/media";

type OfferProduct = {
  _id: string;
  title: { en?: string; bn?: string };
  media: string[];
  link: string;
  active: boolean;
  order: number;
};
type OfferCategory = {
  _id: string;
  name: { en?: string; bn?: string };
  products: OfferProduct[];
};

function localizedText(value: { en?: string; bn?: string } | undefined, locale: "en" | "bn") {
  return (locale === "bn" ? value?.bn : value?.en) || value?.en || value?.bn || "";
}

export function OfferCategoriesSection() {
  const { locale } = useStore();
  const [categories, setCategories] = useState<OfferCategory[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/offer-categories", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load offer categories.");
        return await response.json() as { items?: OfferCategory[] };
      })
      .then((result) => {
        if (!active) return;
        const loaded = result.items ?? [];
        setCategories(loaded);
        setSelectedId(loaded[0]?._id ?? "");
      })
      .catch((reason: unknown) => {
        if (!active) return;
        console.error("Could not load offer categories.", reason);
        setError(true);
      });
    return () => { active = false; };
  }, []);

  if (error) return <p className="wrap catalog-notice" role="status">{locale === "bn" ? "অফার লোড করা যায়নি।" : "Offers could not be loaded."}</p>;
  if (!categories.length) return null;

  const selected = categories.find((category) => category._id === selectedId) ?? categories[0];
  const products = [...(selected.products ?? [])].sort((a, b) => a.order - b.order);

  return <section className="section wrap offer-categories" aria-labelledby="offer-categories-title">
    <div className="section-heading">
      <div><p className="eyebrow">{locale === "bn" ? "বিশেষ অফার" : "SPECIAL OFFERS"}</p><h2 id="offer-categories-title">{locale === "bn" ? "অফার মেনু" : "Offer menus"}</h2></div>
    </div>
    <div className="offer-category-tabs" role="tablist" aria-label={locale === "bn" ? "অফার ক্যাটাগরি" : "Offer categories"}>
      {categories.map((category) => <button
        key={category._id}
        type="button"
        role="tab"
        id={`offer-tab-${category._id}`}
        aria-selected={selected._id === category._id}
        aria-controls={`offer-panel-${category._id}`}
        className={selected._id === category._id ? "active" : ""}
        onClick={() => setSelectedId(category._id)}
      >{localizedText(category.name, locale)}</button>)}
    </div>
    <div id={`offer-panel-${selected._id}`} role="tabpanel" aria-labelledby={`offer-tab-${selected._id}`}>
      {products.length > 0
        ? <div className="offer-product-grid">{products.map((product) => <OfferProductCard key={product._id} product={product} locale={locale} />)}</div>
        : <p className="subtle">{locale === "bn" ? "এই মেনুতে এখনো কোনো পণ্য যোগ করা হয়নি।" : "No products have been added to this menu yet."}</p>}
    </div>
  </section>;
}

function OfferProductCard({ product, locale }: { product: OfferProduct; locale: "en" | "bn" }) {
  const [mediaIndex, setMediaIndex] = useState(0);
  const title = localizedText(product.title, locale);
  const media = product.media?.[mediaIndex] ?? product.media?.[0];
  const orderLabel = locale === "bn" ? "অর্ডার করুন" : "Order now";

  return <article className="offer-product-card">
    <div className="offer-product-media">
      {media && (isVideoMediaUrl(media)
        ? <video key={media} src={media} aria-label={`${title} ${locale === "bn" ? "ভিডিও" : "video"}`} controls muted playsInline preload="metadata" />
        : <Link href={product.link || "/products?discounted=true"} aria-label={title}>
          <Image key={media} src={media} alt={title} fill sizes="(max-width: 650px) 100vw, (max-width: 900px) 50vw, 33vw" unoptimized />
        </Link>)}
    </div>
    {product.media.length > 1 && <div className="offer-product-media-controls">
      <button type="button" aria-label={locale === "bn" ? "আগের ছবি বা ভিডিও" : "Previous picture or video"} onClick={() => setMediaIndex((current) => (current - 1 + product.media.length) % product.media.length)}>‹</button>
      <span>{mediaIndex + 1} / {product.media.length}</span>
      <button type="button" aria-label={locale === "bn" ? "পরের ছবি বা ভিডিও" : "Next picture or video"} onClick={() => setMediaIndex((current) => (current + 1) % product.media.length)}>›</button>
    </div>}
    <div className="offer-product-copy">
      <h3><Link href={product.link || "/products?discounted=true"}>{title}</Link></h3>
      <Link className="button-primary offer-product-order" href={product.link || "/products?discounted=true"}>{orderLabel}</Link>
    </div>
  </article>;
}
