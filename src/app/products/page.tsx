import { Suspense } from "react";
import type { Metadata } from "next";
import { ProductListing } from "@/components/product-listing";
import { canonicalSiteUrl } from "@/config/server";

const canonical = canonicalSiteUrl("/products");
export const metadata: Metadata = {
  title: "Shop India-Sourced Sarees",
  description: "Shop Katan, silk, and cotton sarees sourced from India. Free delivery throughout Bangladesh with Cash on Delivery.",
  ...(canonical ? { alternates: { canonical } } : {}),
  openGraph: {
    title: "India-Sourced Sarees | Luxora Global Trade",
    description: "Katan, silk, and cotton sarees with free nationwide delivery in Bangladesh.",
    type: "website",
    ...(canonical ? { url: canonical } : {}),
  },
};

export default function ProductsPage() {
  return <Suspense fallback={<div className="page-shell"><h1 className="page-title">Sarees</h1><div className="product-grid" aria-label="Loading products" aria-busy="true">{Array.from({ length: 8 }, (_, index) => <div className="product-skeleton" key={index}><span /><i /><i /></div>)}</div></div>}><ProductListing /></Suspense>;
}
