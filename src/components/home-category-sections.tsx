"use client";

import { useMemo } from "react";
import { ProductSection } from "@/components/product-section";
import { useStore } from "@/components/store-context";

type Category = { _id: string; slug: string; name?: { en?: string; bn?: string }; isActive?: boolean; order?: number };

export function HomeCategorySections({ categories }: { categories: Category[] }) {
  const { t, locale } = useStore();
  const active = useMemo(() => categories.filter((category) => category.isActive !== false).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [categories]);
  if (!active.length) return null;
  return <>
    {active.map((category) => {
      const title = locale === "bn" ? (category.name?.bn || category.name?.en || category.slug) : (category.name?.en || category.name?.bn || category.slug);
      const base = `/category/${category.slug}`;
      return <div key={category._id}>
        <ProductSection title={title} eyebrow={t("eyebrowCategory")} categoryId={category._id} link={base} limit={4} />
        <ProductSection title={`${title} ${t("offersSuffix")}`} eyebrow={t("eyebrowOfferProducts")} categoryId={category._id} discounted link={`${base}?discounted=true`} limit={4} />
      </div>;
    })}
  </>;
}
