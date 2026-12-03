import type { Metadata } from "next";
import { ProductDetail } from "@/components/product-detail";
import { canonicalSiteUrl } from "@/config/server";

type ProductPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const canonical = canonicalSiteUrl(`/products/${encodeURIComponent(slug)}`);
  return canonical ? { alternates: { canonical } } : {};
}

export default async function ProductPage({ params }: ProductPageProps) {
  return <ProductDetail slug={(await params).slug} />;
}
