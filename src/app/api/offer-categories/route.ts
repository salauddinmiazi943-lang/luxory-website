import { z } from "zod";
import { connectDb } from "@/lib/db";
import { OfferCategory } from "@/lib/models";
import { requireAdminPermission } from "@/lib/auth";
import { apiError, cloudinaryUrl, readJson, safeLink, translated } from "@/lib/http";

const localized = z.object({
  en: z.string().trim().max(160).default(""),
  bn: z.string().trim().max(160).default(""),
});
const offerLink = safeLink();
const productSchema = z.object({
  _id: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  productId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  title: localized,
  media: z.array(cloudinaryUrl()).min(1).max(12),
  link: offerLink,
  active: z.boolean().default(true),
  order: z.number().int().default(0),
}).superRefine((product, context) => {
  if (!product.title.en && !product.title.bn) {
    context.addIssue({ code: "custom", path: ["title"], message: "Add a product name in English or Bangla" });
  }
});
const schema = z.object({
  name: localized,
  campaignType: z.enum(["weekly", "monthly", "yearly", "occasion", "custom"]).default("custom"),
  coverImage: z.union([cloudinaryUrl(), z.literal("")]).default(""),
  startDate: z.string().datetime().optional().transform((value) => value ? new Date(value) : undefined),
  endDate: z.string().datetime().optional().transform((value) => value ? new Date(value) : undefined),
  products: z.array(productSchema).max(100).default([]),
  active: z.boolean().default(true),
  order: z.number().int().default(0),
}).superRefine((category, context) => {
  if (!category.name.en && !category.name.bn) {
    context.addIssue({ code: "custom", path: ["name"], message: "Add a category name in English or Bangla" });
  }
  if (category.startDate && category.endDate && category.startDate > category.endDate) {
    context.addIssue({ code: "custom", path: ["endDate"], message: "End date must be on or after start date" });
  }
});

export async function GET(request: Request) {
  try {
    const showAll = new URL(request.url).searchParams.get("all") === "true";
    if (showAll) {
      const access = await requireAdminPermission("offers.view");
      if ("error" in access) return access.error;
    }

    await connectDb();
    const now = new Date();
    const filter = showAll ? {} : {
      active: true,
      $and: [
        { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: now } }] },
      ],
    };
    const categories = await OfferCategory.find(filter)
      .sort({ order: 1, createdAt: 1 })
      .lean();
    const items = categories.map((category) => ({
      ...category,
      products: category.products
        .filter((product) => showAll || product.active)
        .sort((a, b) => a.order - b.order),
    })).filter((category) => showAll || category.products.length > 0);
    return Response.json({ items });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  const access = await requireAdminPermission("offers.add");
  if ("error" in access) return access.error;
  try {
    const parsed = await readJson(request, schema);
    if ("error" in parsed) return parsed.error;
    await connectDb();
    const item = await OfferCategory.create({
      ...parsed.data,
      name: await translated(parsed.data.name),
      products: await Promise.all(parsed.data.products.map(async (product) => ({
        ...product,
        title: await translated(product.title),
      }))),
    });
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
