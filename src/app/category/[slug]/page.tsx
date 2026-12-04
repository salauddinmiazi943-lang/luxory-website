import type { Metadata } from "next";
import { ProductListing } from "@/components/product-listing";
import { canonicalSiteUrl } from "@/config/server";

type CategoryPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const canonical = canonicalSiteUrl(`/category/${encodeURIComponent(slug)}`);
  return canonical ? { alternates: { canonical } } : {};
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  return <ProductListing categorySlug={(await params).slug} />;
}
