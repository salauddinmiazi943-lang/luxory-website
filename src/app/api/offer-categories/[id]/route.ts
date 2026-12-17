import { z } from "zod";
import { connectDb } from "@/lib/db";
import { OfferCategory } from "@/lib/models";
import { hasAdminPermission, requireAdminPermission, requireUser } from "@/lib/auth";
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
  name: localized.optional(),
  campaignType: z.enum(["weekly", "monthly", "yearly", "occasion", "custom"]).optional(),
  coverImage: z.union([cloudinaryUrl(), z.literal("")]).optional(),
  startDate: z.string().datetime().nullable().optional().transform((value) => value ? new Date(value) : value),
  endDate: z.string().datetime().nullable().optional().transform((value) => value ? new Date(value) : value),
  products: z.array(productSchema).max(100).optional(),
  active: z.boolean().optional(),
  order: z.number().int().optional(),
}).superRefine((category, context) => {
  if (category.name && !category.name.en && !category.name.bn) {
    context.addIssue({ code: "custom", path: ["name"], message: "Add a category name in English or Bangla" });
  }
  if (category.startDate && category.endDate && category.startDate > category.endDate) {
    context.addIssue({ code: "custom", path: ["endDate"], message: "End date must be on or after start date" });
  }
});
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const access = await requireUser(["super_admin", "admin"]);
  if ("error" in access) return access.error;
  try {
    const parsed = await readJson(request, schema);
    if ("error" in parsed) return parsed.error;
    const { id } = await params;
    if (!/^[a-f\d]{24}$/i.test(id)) return Response.json({ error: "Invalid offer category id" }, { status: 400 });
    await connectDb();
    const current = await OfferCategory.findById(id);
    if (!current) return Response.json({ error: "Offer category not found" }, { status: 404 });

    let requiredPermission = "offers.edit";
    if (parsed.data.products && Object.keys(parsed.data).length === 1) {
      const currentProducts = current.products ?? [];
      const currentById = new Map(currentProducts.map((product) => [String(product._id), product]));
      const normalized = (product: { productId?: unknown; title: { en: string; bn: string }; media: string[]; link: string; active: boolean; order: number }) => JSON.stringify({
        productId: product.productId ? String(product.productId) : "",
        title: product.title, media: product.media, link: product.link, active: product.active, order: product.order,
      });
      const retainedProducts = parsed.data.products.filter((product) => product._id && currentById.has(product._id));
      const unchangedRetained = retainedProducts.every((product) => {
        const existing = currentById.get(product._id!);
        return existing && normalized(product) === normalized(existing);
      });
      const addsOnly = unchangedRetained && retainedProducts.length === currentProducts.length
        && parsed.data.products.length > currentProducts.length
        && parsed.data.products.every((product) => !product._id || currentById.has(product._id));
      const deletesOnly = unchangedRetained && parsed.data.products.length < currentProducts.length
        && parsed.data.products.every((product) => Boolean(product._id && currentById.has(product._id)));
      if (addsOnly) requiredPermission = "offers.add";
      else if (deletesOnly) requiredPermission = "offers.delete";
    }
    if (!hasAdminPermission(access.user, requiredPermission)) return Response.json({ error: "Forbidden" }, { status: 403 });

    const changes = {
      ...parsed.data,
      ...(parsed.data.name ? { name: await translated(parsed.data.name) } : {}),
      ...(parsed.data.products ? {
        products: await Promise.all(parsed.data.products.map(async (product) => ({
          ...product,
          title: await translated(product.title),
        }))),
      } : {}),
    };
    const item = await OfferCategory.findByIdAndUpdate(id, changes, { new: true, runValidators: true });
    if (!item) return Response.json({ error: "Offer category not found" }, { status: 404 });
    return Response.json({ item });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const access = await requireAdminPermission("offers.delete");
  if ("error" in access) return access.error;
  try {
    const { id } = await params;
    if (!/^[a-f\d]{24}$/i.test(id)) return Response.json({ error: "Invalid offer category id" }, { status: 400 });
    await connectDb();
    const item = await OfferCategory.findByIdAndDelete(id);
    if (!item) return Response.json({ error: "Offer category not found" }, { status: 404 });
    return Response.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
