"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, ShoppingBag, UserRound, Menu, X, ChevronDown } from "lucide-react";
import { useStore } from "@/components/store-context";
import { PUBLIC_SITE_CONFIG } from "@/config/site";
import { localizedValue } from "@/lib/localization";

type ProductSuggestion = { slug: string; title: { en: string; bn?: string } };
type DeliveryPromotion = {
  deliveryChargeEnabled: boolean;
  freeDeliveryEnabled: boolean;
  freeDeliveryThreshold: number;
};

export function SiteHeader() {
  const { t, locale, setLocale, cart } = useStore();
  const [deliveryPromotion, setDeliveryPromotion] = useState<DeliveryPromotion>({ deliveryChargeEnabled: false, freeDeliveryEnabled: false, freeDeliveryThreshold: 0 });
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<ProductSuggestion[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const [hasOfferProducts, setHasOfferProducts] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const menuOpen = openMenuPath === pathname;
  const closeMenu = () => setOpenMenuPath(null);

  useEffect(() => {
    const handleClearSearch = () => {
      setQuery("");
      setSuggestions([]);
      setSuggestionsError(false);
      setSuggestionsLoading(false);
    };
    window.addEventListener("luxora:clear-search", handleClearSearch);
    return () => window.removeEventListener("luxora:clear-search", handleClearSearch);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/products?sort=offer&limit=1")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not check current offers");
        return response.json() as Promise<{ total?: number }>;
      })
      .then((result) => {
        if (active) setHasOfferProducts((result.total ?? 0) > 0);
      })
      .catch((reason: unknown) => console.error("Could not check current offers.", reason));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const loadDeliveryPromotion = async () => {
      try {
        const response = await fetch("/api/checkout/config", { cache: "no-store" });
        if (!response.ok) throw new Error("Could not load delivery promotion settings");
        const result = await response.json() as { delivery?: Partial<DeliveryPromotion> };
        const delivery = result.delivery;
        if (
          typeof delivery?.deliveryChargeEnabled !== "boolean"
          || typeof delivery.freeDeliveryEnabled !== "boolean"
          || typeof delivery.freeDeliveryThreshold !== "number"
          || !Number.isFinite(delivery.freeDeliveryThreshold)
        ) {
          throw new Error("Delivery promotion settings are invalid");
        }
        if (active) {
          setDeliveryPromotion({
            deliveryChargeEnabled: delivery.deliveryChargeEnabled,
            freeDeliveryEnabled: delivery.freeDeliveryEnabled,
            freeDeliveryThreshold: delivery.freeDeliveryThreshold,
          });
        }
      } catch (reason) {
        if (active) {
          console.error("Could not load delivery promotion settings.", reason);
        }
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void loadDeliveryPromotion();
    };

    void loadDeliveryPromotion();
    window.addEventListener("eshop:delivery-settings-changed", loadDeliveryPromotion);
    window.addEventListener("focus", loadDeliveryPromotion);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      window.removeEventListener("eshop:delivery-settings-changed", loadDeliveryPromotion);
      window.removeEventListener("focus", loadDeliveryPromotion);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    const search = query.trim();
    if (!search) return;

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: search, suggestions: "true" });
        const response = await fetch(`/api/products?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load product suggestions");
        const result = await response.json() as { items: ProductSuggestion[] };
        setSuggestions(result.items ?? []);
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
          setSuggestionsError(true);
        }
      } finally {
        if (!controller.signal.aborted) setSuggestionsLoading(false);
      }
    }, 200);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setSearchOpen(false);
    router.push(`/products${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`);
  };
  const clearHeaderSearch = () => {
    setQuery("");
    setSuggestions([]);
    setSuggestionsError(false);
    setSuggestionsLoading(false);
    const params = new URLSearchParams(window.location.search);
    if (params.has("q")) {
      params.delete("q");
      params.delete("page");
      const suffix = params.toString();
      router.push(`${pathname}${suffix ? `?${suffix}` : ""}`);
    }
  };
  const deliveryPromotionText = !deliveryPromotion.freeDeliveryEnabled
    ? null
    : deliveryPromotion.freeDeliveryThreshold === 0
      ? t("freeShippingAllOrders")
      : t("freeShippingAboveThreshold").replace(
          "{amount}",
          new Intl.NumberFormat(locale === "bn" ? "bn-BD" : "en-BD").format(deliveryPromotion.freeDeliveryThreshold),
        );
  return (
    <header className="site-header">
      <div className="topline"><div className="wrap top-line-inner">{deliveryPromotionText ? <span>{deliveryPromotionText}</span> : null}<div className="top-links"><Link href={PUBLIC_SITE_CONFIG.customerSupportUrl} onClick={closeMenu}>{t("contact")}</Link><button onClick={() => setLocale(locale === "en" ? "bn" : "en")}>{locale === "en" ? "বাংলা" : "English"}</button></div></div></div>
      <div className="wrap main-header">
        <button aria-label={locale === "bn" ? "নেভিগেশন মেনু" : "Toggle navigation"} aria-expanded={menuOpen} aria-controls="site-navigation" className="mobile-menu" onClick={() => setOpenMenuPath(menuOpen ? null : pathname)}>{menuOpen ? <X size={21} /> : <Menu size={21} />}</button>
        <Link className="brand" href="/" aria-label="Luxora Global Trade" onClick={closeMenu}>
          <Image src="/images/logo/luxora-logo.png" alt="Luxora Global Trade" className="brand-logo-img" width={420} height={140} sizes="(max-width: 650px) 160px, (max-width: 900px) 200px, 260px" priority />
        </Link>
        <form
          className="search-box"
          role="search"
          onSubmit={submitSearch}
          onBlur={(event) => {
            const nextTarget = event.relatedTarget;
            if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) setSearchOpen(false);
          }}
        >
          <input
            value={query}
            onChange={(event) => {
              const value = event.target.value;
              setQuery(value);
              setSuggestions([]);
              setSuggestionsLoading(Boolean(value.trim()));
              setSuggestionsError(false);
            }}
            onFocus={() => setSearchOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setSearchOpen(false);
                event.currentTarget.blur();
              }
            }}
            placeholder={t("search")}
            aria-label={t("search")}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={searchOpen && Boolean(query.trim())}
            aria-controls="product-search-suggestions"
          />
          {query && <button type="button" aria-label={locale === "bn" ? "অনুসন্ধান মুছুন" : "Clear search"} onClick={clearHeaderSearch}>&times;</button>}
          <button type="submit" aria-label="Search"><Search size={20} /></button>
          {searchOpen && query.trim() && <div className="search-suggestions" id="product-search-suggestions">
            {suggestionsLoading ? <p role="status">{t("searchingProducts")}</p>
              : suggestionsError ? <p role="alert">{t("searchSuggestionsError")}</p>
                : suggestions.length > 0 ? suggestions.map((product) => (
                  <Link key={product.slug} href={`/products/${encodeURIComponent(product.slug)}`} onClick={() => setSearchOpen(false)}>
                    {localizedValue(product.title, locale)}
                  </Link>
                ))
                  : <p role="status">{t("noMatchingProducts")}</p>}
          </div>}
        </form>
        <div className="header-actions"><Link href="/account" className="header-action"><UserRound size={20} /><span>{t("account")}</span></Link><Link href="/cart" className="header-action cart-action"><span className="cart-icon"><ShoppingBag size={21} /><b>{cart.reduce((sum, item) => sum + item.quantity, 0)}</b></span><span>{t("cart")}</span></Link></div>
      </div>
      <nav id="site-navigation" className={`nav-bar ${menuOpen ? "nav-open" : ""}`}><div className="wrap nav-inner">
        <Link className="nav-category" href="/products#categories" onClick={closeMenu}><Menu size={16} />{t("allCategories")}<ChevronDown size={14} /></Link>
        <Link href="/products" onClick={closeMenu}>{t("products")}</Link><Link href="/products?sort=bestSeller" onClick={closeMenu}>{t("bestSeller")}</Link><Link href="/products?sort=new" onClick={closeMenu}>{t("newArrival")}</Link>{hasOfferProducts && <Link href="/products?sort=offer" onClick={closeMenu}>{t("todayOffer")}</Link>}<Link href="/about" onClick={closeMenu}>{locale === "bn" ? "আমাদের সম্পর্কে" : "About"}</Link><Link href={PUBLIC_SITE_CONFIG.customerSupportUrl} onClick={closeMenu}>{t("contact")}</Link>
      </div></nav>
    </header>
  );
}
