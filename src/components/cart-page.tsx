"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cartLineKey, useStore } from "@/components/store-context";
import { quantityStep, unitLabel } from "@/lib/product-units";
import { localizedValue, normalizeStoreCopy } from "@/lib/localization";

export function CartPage() {
  const { cart, updateQuantity, removeFromCart, locale, t } = useStore();
  const [tradeRole, setTradeRole] = useState<"reseller" | "wholesaler" | null>(null);
  const total = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json() as Promise<{ user?: { role?: string } | null }>).then((d) => {
      if (d.user?.role === "reseller") setTradeRole("reseller");
      else if (d.user?.role === "wholesaler") setTradeRole("wholesaler");
    }).catch(() => {});
  }, []);
  return <div className="page-shell"><p className="breadcrumb"><Link href="/">{t("home")}</Link>　/　{t("cart")}</p><h1 className="page-title">{t("cart")}</h1>
    {!cart.length ? <div className="form-card"><p>{t("emptyCart")}</p><Link className="button-primary" href="/products">{t("continueShopping")}</Link></div> : <>
      <div style={{ overflowX: "auto" }}><table className="cart-table"><thead><tr><th>{locale === "bn" ? "পণ্য" : "Product"}</th><th>{locale === "bn" ? "একক মূল্য" : "Unit price"}</th><th>{t("quantity")}</th><th>{t("subtotal")}</th><th /></tr></thead><tbody>{cart.map((line) => {
        const key = cartLineKey(line);
        const unit = unitLabel(line.unit, locale);
        const step = quantityStep(line.unit);
        return <tr key={key}><td><div className="cart-item-name"><span className="mini-image">{line.image ? "✦" : "◉"}</span><span><Link href={`/products/${line.slug}`}>{localizedValue(line.title, locale) || normalizeStoreCopy(line.name)}</Link>{line.variantLabel && <small className="cart-variant-label">{normalizeStoreCopy(line.variantLabel)}</small>}</span></div></td><td>{line.originalPrice && line.originalPrice > line.price ? <><del className="subtle">৳{line.originalPrice.toLocaleString("en-BD")}</del>{" "}</> : null}৳{line.price.toLocaleString("en-BD")} / {normalizeStoreCopy(line.variantLabel ?? unit)}</td><td><span className="quantity-control"><button aria-label={locale === "bn" ? "পরিমাণ কমান" : "Decrease quantity"} onClick={() => updateQuantity(key, line.quantity - step)}>−</button>{line.quantity.toLocaleString(locale === "bn" ? "bn-BD" : "en-BD")} {unit}<button aria-label={locale === "bn" ? "পরিমাণ বাড়ান" : "Increase quantity"} onClick={() => updateQuantity(key, line.quantity + step)}>+</button></span></td><td>৳{(line.price * line.quantity).toLocaleString(locale === "bn" ? "bn-BD" : "en-BD")}</td><td><button className="inline-button" onClick={() => removeFromCart(key)}>{t("remove")}</button></td></tr>;
      })}</tbody></table></div>
      <p className="cart-total">{t("total")}: ৳{total.toLocaleString(locale === "bn" ? "bn-BD" : "en-BD")}</p><p className="subtle">{locale === "bn" ? "সারা বাংলাদেশে বিনামূল্যে ডেলিভারি · ক্যাশ অন ডেলিভারি উপলভ্য" : "Free delivery nationwide · Cash on Delivery available"}</p>{tradeRole ? <div className="form-card" style={{ marginTop: 12 }}><p className="form-error">রিসেলার/হোলসেল ক্রেতা হিসেবে সাধারণ চেকআউট (Checkout) করা যাবে না। অনুগ্রহ করে অর্ডার অনুরোধ (Order Request) পাঠান।</p><Link className="button-primary" href={tradeRole === "reseller" ? "/reseller-center" : "/wholesale-center"}>{tradeRole === "reseller" ? "Reseller Center" : "Wholesale Center"}</Link></div> : <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}><Link className="button-secondary" href="/products">{t("continueShopping")}</Link><Link className="button-primary" href="/checkout">{t("checkout")}</Link></div>}
    </>}
  </div>;
}
