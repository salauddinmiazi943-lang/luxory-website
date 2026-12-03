import { getPublicSiteBaseUrl, PUBLIC_SITE_CONFIG } from "@/config/site";

export const BUSINESS_MESSENGER_URL = PUBLIC_SITE_CONFIG.messengerUrl;

export function normalizeWhatsAppNumber(number: string) {
  let digits = number.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("8800")) digits = `880${digits.slice(4)}`;
  else if (digits.startsWith("0")) digits = `880${digits.replace(/^0+/, "")}`;
  return digits;
}

export function productWhatsAppLinks(number: string, locale: "en" | "bn", productName: string, price: string, slug: string, variant?: string) {
  const digits = normalizeWhatsAppNumber(number);
  const currentOrigin = typeof window === "undefined" ? undefined : window.location.origin;
  const baseUrl = getPublicSiteBaseUrl(currentOrigin);
  if (!digits) return null;
  const productUrl = baseUrl ? new URL(`/products/${encodeURIComponent(slug)}`, `${baseUrl}/`).toString() : "";
  const variantText = variant ? ` (${variant})` : "";
  const message = locale === "bn"
    ? `আসসালামু আলাইকুম, আমি এই পণ্যটি অর্ডার করতে আগ্রহী।\nপণ্যের নাম: ${productName}${variantText}\nমূল্য: ${price}${productUrl ? `\nপণ্যের লিংক: ${productUrl}` : ""}`
    : `Hello, I'm interested in ordering this product.\nProduct: ${productName}${variantText}\nPrice: ${price}${productUrl ? `\nProduct link: ${productUrl}` : ""}`;
  const text = encodeURIComponent(message);
  return {
    chatUrl: `https://wa.me/${digits}?text=${text}`,
    webFallbackUrl: `https://web.whatsapp.com/send?phone=${digits}&text=${text}`,
  };
}
