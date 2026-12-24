"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ProductCard, ProductView } from "@/components/product-card";
import { useStore } from "@/components/store-context";

export function ProductSection({ title, featured = false, bestSeller = false, categoryId, discounted = false, link = "/products", eyebrow, limit = 4, hideWhenEmpty = false, initialProducts }: { title: string; featured?: boolean; bestSeller?: boolean; categoryId?: string; discounted?: boolean; link?: string; eyebrow?: string; limit?: number; hideWhenEmpty?: boolean; initialProducts?: ProductView[] }) {
  const [products, setProducts] = useState<ProductView[]>(initialProducts ?? []);
  const [loaded, setLoaded] = useState(initialProducts !== undefined);
  const [loadError, setLoadError] = useState(false);
  const [shouldLoad, setShouldLoad] = useState(initialProducts !== undefined);
  const sectionRef = useRef<HTMLElement | null>(null);
  const { t } = useStore();
  useEffect(() => {
    if (initialProducts !== undefined) return;
    const section = sectionRef.current;
    if (!section) return;
    const supportsIntersectionObserver = "IntersectionObserver" in window;
    if (!supportsIntersectionObserver) {
      const timer = window.setTimeout(() => setShouldLoad(true), 0);
      return () => window.clearTimeout(timer);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShouldLoad(true);
        observer.disconnect();
      }
    }, { rootMargin: "400px 0px" });
    observer.observe(section);
    return () => observer.disconnect();
  }, [initialProducts]);
  useEffect(() => {
    if (!shouldLoad || initialProducts !== undefined) return;
    const params = new URLSearchParams({ limit: String(limit) });
    if (categoryId) params.set("category", categoryId);
    if (discounted) params.set("discounted", "true");
    if (featured) params.set("featured", "true");
    else if (bestSeller) params.set("bestSeller", "true");
    else if (!discounted) params.set("sort", "new");
    fetch(`/api/products?${params}`).then(async (response) => {
      if (!response.ok) throw new Error("Unable to load products");
      const payload = await response.json() as { items?: ProductView[] };
      setProducts(payload.items ?? []);
    }).catch(() => setLoadError(true)).finally(() => setLoaded(true));
  }, [bestSeller, categoryId, discounted, featured, initialProducts, limit, shouldLoad]);
  if (hideWhenEmpty && loaded && !loadError && products.length === 0) return null;
  return <section ref={sectionRef} className="section wrap"><div className="section-heading"><div><p className="eyebrow">{eyebrow ?? (discounted ? t("eyebrowOfferProducts") : featured ? t("eyebrowHandpicked") : t("eyebrowFreshFinds"))}</p><h2>{title}</h2></div><Link className="text-link" href={link}>{discounted ? t("viewAllOffers") : t("viewAll")} <ArrowRight size={16} /></Link></div>
    {products.length ? <div className="product-grid">{products.map((product, index) => <ProductCard key={product._id ?? product.slug} product={product} index={index} />)}</div> : loaded && <p className="subtle">{t("noProducts")}</p>}
    {loadError && <p className="subtle">{t("catalogUnavailable")}</p>}
    {shouldLoad && !loaded && <p className="subtle center">{t("updatingCollection")}</p>}
  </section>;
}
