import type { MetadataRoute } from "next";
import { SERVER_SITE_CONFIG } from "@/config/server";
import { connectDb } from "@/lib/db";
import { Category, Product } from "@/lib/models";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SERVER_SITE_CONFIG.baseUrl;
  if (!baseUrl) {
    console.error("Sitemap generation is unavailable because no production site URL is configured.");
    return [];
  }

  await connectDb();
  const [products, categories] = await Promise.all([
    Product.find({ active: true, approved: true, deletedAt: { $exists: false } })
      .select("slug images updatedAt")
      .lean<Array<{ slug: string; images: string[]; updatedAt?: Date }>>(),
    Category.find({ active: true, archived: { $ne: true } })
      .select("slug updatedAt")
      .lean<Array<{ slug: string; updatedAt?: Date }>>(),
  ]);
  const staticPaths = ["/", "/products", "/about", "/contact", "/services", "/privacy-policy", "/terms", "/shipping-returns"];

  return [
    ...staticPaths.map((path) => ({
      url: new URL(path, `${baseUrl}/`).toString(),
      changeFrequency: path === "/" ? "daily" as const : "weekly" as const,
      priority: path === "/" ? 1 : 0.6,
    })),
    ...categories.map((category) => ({
      url: new URL(`/category/${encodeURIComponent(category.slug)}`, `${baseUrl}/`).toString(),
      lastModified: category.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...products.map((product) => {
      const images = product.images.filter((image) => image.startsWith("https://"));
      return {
        url: new URL(`/products/${encodeURIComponent(product.slug)}`, `${baseUrl}/`).toString(),
        lastModified: product.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
        ...(images.length ? { images } : {}),
      };
    }),
  ];
}
