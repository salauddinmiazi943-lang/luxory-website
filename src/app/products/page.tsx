import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductListing } from "@/components/product-listing";
import { canonicalSiteUrl } from "@/config/server";

const canonical = canonicalSiteUrl("/products");
export const metadata: Metadata = canonical ? { alternates: { canonical } } : {};

export default function ProductsPage() {
  return <Suspense fallback={<div className="page-shell">Loading products…</div>}><ProductListing /></Suspense>;
}
