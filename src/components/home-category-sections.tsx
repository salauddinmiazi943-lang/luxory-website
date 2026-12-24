"use client";

import { useMemo } from "react";
import { ProductSection } from "@/components/product-section";
import type { ProductView } from "@/components/product-card";
import { useStore } from "@/components/store-context";
import { localizedValue } from "@/lib/localization";

type Category = { _id: string; slug: string; name?: { en?: string; bn?: string }; parentCategory?: string | null; isActive?: boolean; order?: number };

export function HomeCategorySections({ categories, productsByCategory }: { categories: Category[]; productsByCategory?: Record<string, ProductView[]> }) {
  const { t, locale } = useStore();
  const active = useMemo(() => categories.filter((category) => category.isActive !== false && !category.parentCategory).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [categories]);
  if (!active.length) return null;
  return <>
    {active.map((category) => {
      const title = localizedValue(category.name, locale) || category.slug;
      const base = `/category/${category.slug}`;
      return <div key={category._id}>
        <ProductSection title={title} eyebrow={t("eyebrowCategory")} categoryId={category._id} link={base} limit={4} hideWhenEmpty initialProducts={productsByCategory?.[category._id]} />
      </div>;
    })}
  </>;
}
