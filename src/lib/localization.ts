type TranslatedValue = { en?: string; bn?: string };

export function normalizeStoreCopy(value: string) {
  return value
    .replace(/\bKarga\s+Katan\b/gi, "Katan")
    .replace(/\bKarga\b/gi, "Katan")
    .replace(/\b12\s+Hat\b/gi, "12 Haath")
    .replace(/কার্গা\s+কাতান/g, "কাতান")
    .replace(/কার্গা/g, "কাতান");
}

export function sanitizeProductDescription(value: string, hasDiscount: boolean) {
  const normalized = normalizeStoreCopy(value);
  if (hasDiscount) return normalized;
  return normalized
    .split(/\r?\n/)
    .filter((line) => !/\b(?:regular\s+price|special\s+offer(?:\s+price)?|special\s+discount(?:\s+offer)?|limited\s+time\s+offer|offer\s+price|discount\s+offer)\b|(?:রেগুলার\s*মূল্য|নিয়মিত\s*মূল্য|নিয়মিত\s*মূল্য|বিশেষ\s*মূল্যছাড়|অফার\s*মূল্য|সীমিত\s*সময়ের?\s*অফার)/i.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function containsUnsupportedCatalogClaims(...values: (string | undefined)[]) {
  return /\b(?:fashion|beauty|lifestyle|cosmetics?|perfumes?|skincare|skin\s+care|makeup|technology|tech\s+gadgets?|headphones?|smartwatches?|electronics?|essentials|UK\s+sourcing|United\s+Kingdom)\b/i.test(values.filter(Boolean).join(" "));
}

export function containsOfferClaims(...values: (string | undefined)[]) {
  return /\b(?:special\s+offers?|today(?:'s)?\s+offers?|offers?|sale|discount(?:ed)?)\b/i.test(values.filter(Boolean).join(" "));
}

export function isRomanizedBengali(value: string) {
  return /\b(?:asce|aschi|notun|jara|akhon|kic(?:u|h)u|kinen|sigroi|bisses|bishes|nin|apnar|apni|korun|paben|hobe|ache|bhalo|dhonnobad)\b/i.test(value);
}

export function localizedValue(value: TranslatedValue | undefined, locale: "en" | "bn") {
  const english = value?.en?.trim() ?? "";
  const bengali = value?.bn?.trim() ?? "";
  if (locale === "bn" && bengali && !bengali.includes("?") && /[\u0980-\u09ff]/.test(bengali)) {
    return normalizeStoreCopy(bengali);
  }
  return normalizeStoreCopy(english || bengali);
}
