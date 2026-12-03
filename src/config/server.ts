import "server-only";
import { resolveSiteBaseUrl } from "@/config/site";
import { normalizeWhatsAppNumber } from "@/lib/product-contact";

export const SERVER_SITE_CONFIG = Object.freeze({
  baseUrl: resolveSiteBaseUrl(
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_URL,
    process.env.VERCEL_ENV,
  ),
  whatsappBusinessNumber: normalizeWhatsAppNumber(process.env.WHATSAPP_BUSINESS_NUMBER ?? "") || "8801756522453",
});

export function canonicalSiteUrl(path: string) {
  return SERVER_SITE_CONFIG.baseUrl ? new URL(path, `${SERVER_SITE_CONFIG.baseUrl}/`).toString() : null;
}
