"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, AtSign, Mail, MessageCircle, Phone, Send } from "lucide-react";
import { useStore } from "@/components/store-context";
import { useProductContact } from "@/components/product-contact-context";
import { MessengerIcon } from "@/components/messenger-icon";
import { WhatsAppIcon } from "@/components/whatsapp-icon";
import { BUSINESS_MESSENGER_URL, normalizeWhatsAppNumber } from "@/lib/product-contact";
import { PUBLIC_SITE_CONFIG } from "@/config/site";

export function SiteFooter() {
  const pathname = usePathname();
  const { t, locale } = useStore();
  const { settings } = useProductContact();
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  async function subscribe(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNote(""); setNoteError(false); setSubscribing(true);
    try {
      const response = await fetch("/api/newsletter", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
        signal: AbortSignal.timeout(20_000),
      });
      const result = await response.json() as { ok?: boolean; alreadySubscribed?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || t("subscribeError"));
      setNote(result.alreadySubscribed ? t("alreadySubscribed") : t("subscribeSuccess"));
      setEmail("");
    } catch (reason) {
      setNoteError(true);
      setNote(reason instanceof Error && reason.name === "TimeoutError" ? t("subscribeError") : reason instanceof Error && reason.message ? reason.message : t("subscribeError"));
    } finally { setSubscribing(false); }
  }
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return <footer className="site-footer">
    <div className="newsletter"><div className="wrap newsletter-inner"><div aria-hidden="true" /><div className="newsletter-field"><form className="newsletter-form" onSubmit={subscribe}><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t("emailAddress")} required maxLength={254} disabled={subscribing} /><button type="submit" disabled={subscribing}>{subscribing ? "…" : t("subscribe")} <ArrowUpRight size={17} /></button></form>{note && <p className={noteError ? "newsletter-note error" : "newsletter-note"} role="status">{note}</p>}</div></div></div>
    <div className="footer-main-wrap">    <div className="wrap footer-main">      <div className="footer-about"><Link className="brand footer-brand" href="/" aria-label="Luxora Global Trade"><Image src="/images/logo/luxora-logo.png" alt="Luxora Global Trade" className="brand-logo-img" width={420} height={140} sizes="(max-width: 650px) 170px, 220px" /></Link><div className="socials"><a href={PUBLIC_SITE_CONFIG.facebookPageUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg></a><a href="mailto:luxoraglobaltrade@gmail.com" aria-label="Email"><AtSign size={17} /></a><a href={PUBLIC_SITE_CONFIG.customerSupportUrl} aria-label="Contact us"><MessageCircle size={17} /></a><a href={BUSINESS_MESSENGER_URL} target="_blank" rel="noopener noreferrer" aria-label="Messenger"><MessengerIcon size={17} /></a><a href="/vendor-application" aria-label="Become a vendor"><Send size={17} /></a></div></div>
      <div><h3>{t("footerExplore")}</h3><Link href="/products">{t("allProducts")}</Link><Link href="/products?sort=new">{t("newArrival")}</Link><Link href="/products?sort=bestSeller">{t("bestSeller")}</Link><Link href="/vendor-application">{t("applyVendor")}</Link><Link href="/business-application">{t("resellerWholesaler")}</Link></div>
      <div><h3>{t("footerCustomerCare")}</h3><Link href={PUBLIC_SITE_CONFIG.customerSupportUrl}>{t("contactUs")}</Link><Link href="/account">{t("account")}</Link><Link href="/orders">{t("myOrders")}</Link><Link href="/cart">{t("cart")}</Link></div>
      <div className="footer-contact-list"><h3>{t("footerGetInTouch")}</h3>{settings?.businessEmail && <a className="footer-contact-number" href={`mailto:${settings.businessEmail}`}><Mail size={16} /> {settings.businessEmail}</a>}<p>{t("footerLocation")}</p>{settings?.enabled && normalizeWhatsAppNumber(settings.whatsappNumber) && <a className="footer-contact-number" href={`https://wa.me/${normalizeWhatsAppNumber(settings.whatsappNumber)}`} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={16} /> WhatsApp +{normalizeWhatsAppNumber(settings.whatsappNumber)}</a>}{settings?.mobileNumbers.map((number, index) => <a className="footer-contact-number" href={`tel:+${number}`} key={`footer-mobile-${index}`}><Phone size={16} /> {locale === "bn" ? `মোবাইল যোগাযোগ ${index + 1}:` : `Mobile contact ${index + 1}:`} +{number}</a>)}<a className="footer-contact-number" href={BUSINESS_MESSENGER_URL} target="_blank" rel="noopener noreferrer"><MessengerIcon size={16} /> Messenger</a></div>
    </div></div><div className="copyright-wrap"><div className="wrap copyright"><span>{t("footerRights").replace(/(?: Made for the everyday\.| প্রতিদিনের জন্য তৈরি।)$/, "")}</span><span>{t("footerSecure")}</span></div></div>
  </footer>;
}
