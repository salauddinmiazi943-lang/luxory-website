import type { MetadataRoute } from "next";
import { SERVER_SITE_CONFIG } from "@/config/server";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = SERVER_SITE_CONFIG.baseUrl;
  if (!baseUrl) {
    console.error("Robots indexation is disabled because no production site URL is configured.");
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin/"] },
    sitemap: new URL("/sitemap.xml", `${baseUrl}/`).toString(),
  };
}
