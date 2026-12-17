import type { Metadata } from "next";
import { ProductListing } from "@/components/product-listing";
import { canonicalSiteUrl } from "@/config/server";
import { normalizeStoreCopy } from "@/lib/localization";

type CategoryPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const canonical = canonicalSiteUrl(`/category/${encodeURIComponent(slug)}`);
  const name = normalizeStoreCopy(slug
    .replace(/-m[a-z\d]{7,8}$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase()));
  const title = /saree/i.test(name) ? name : `${name} Sarees`;
  const description = `Browse our ${name} collection of India-sourced sarees, with free nationwide delivery and Cash on Delivery in Bangladesh.`;
  return {
    title,
    description,
    openGraph: { title: `${title} | Luxora Global Trade`, description, type: "website", ...(canonical ? { url: canonical } : {}) },
    ...(canonical ? { alternates: { canonical } } : {}),
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  return <ProductListing categorySlug={(await params).slug} />;
}
