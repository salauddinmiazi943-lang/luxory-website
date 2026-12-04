const DEFAULT_MESSENGER_URL = "https://m.me/LuxoraGlobalTrade";
const DEFAULT_FACEBOOK_PAGE_URL = "https://www.facebook.com/share/1K3zxrNgm8/";
const DEFAULT_CUSTOMER_SUPPORT_URL = "/contact";

export function normalizePublicSiteUrl(value?: string | null) {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (url.protocol !== "https:" || url.username || url.password) return null;
    if (hostname === "localhost" || hostname === "::1" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || /^127(?:\.\d{1,3}){3}$/.test(hostname)) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function normalizePublicLink(value: string | undefined, fallback: string) {
  if (!value?.trim()) return fallback;
  const candidate = value.trim();
  if (candidate.startsWith("/") && !candidate.startsWith("//")) return candidate;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" || url.username || url.password) return fallback;
    return url.toString();
  } catch {
    return fallback;
  }
}

function normalizeVercelUrl(value?: string | null) {
  if (!value?.trim()) return null;
  const hostOrUrl = value.trim();
  return normalizePublicSiteUrl(hostOrUrl.includes("://") ? hostOrUrl : `https://${hostOrUrl}`);
}

export function resolveSiteBaseUrl(
  configuredUrl?: string | null,
  vercelProductionUrl?: string | null,
  vercelUrl?: string | null,
  vercelEnvironment?: string | null,
) {
  return normalizePublicSiteUrl(configuredUrl)
    ?? normalizeVercelUrl(vercelProductionUrl)
    ?? (vercelEnvironment === "production" ? normalizeVercelUrl(vercelUrl) : null);
}

export const BASE_URL = normalizePublicSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

export const PUBLIC_SITE_CONFIG = Object.freeze({
  baseUrl: BASE_URL,
  messengerUrl: normalizePublicLink(process.env.NEXT_PUBLIC_MESSENGER_URL, DEFAULT_MESSENGER_URL),
  facebookPageUrl: normalizePublicLink(process.env.NEXT_PUBLIC_FACEBOOK_PAGE_URL, DEFAULT_FACEBOOK_PAGE_URL),
  customerSupportUrl: normalizePublicLink(process.env.NEXT_PUBLIC_CUSTOMER_SUPPORT_URL, DEFAULT_CUSTOMER_SUPPORT_URL),
});

export function getPublicSiteBaseUrl(currentOrigin?: string) {
  return PUBLIC_SITE_CONFIG.baseUrl ?? normalizePublicSiteUrl(currentOrigin);
}
