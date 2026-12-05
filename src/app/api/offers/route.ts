import { z } from "zod";
import { connectDb } from "@/lib/db";
import { Offer } from "@/lib/models";
import { requireAdminPermission } from "@/lib/auth";
import { apiError, cloudinaryUrl, readJson, safeLink, translated } from "@/lib/http";

const localized = z.object({
  en: z.string().trim().max(500).optional().default(""),
  bn: z.string().trim().max(500).optional().default(""),
});
const offerLink = z.preprocess((value) => typeof value === "string" && !value.trim() ? "/products" : value, safeLink()).default("/products");
const schema = z.object({
  title: localized.default({ en: "", bn: "" }),
  subtitle: localized.default({ en: "", bn: "" }),
  image: z.union([cloudinaryUrl(), z.literal("")]).default(""),
  link: offerLink,
  active: z.boolean().default(true),
  order: z.number().int().default(0),
  startDate: z.string().datetime().optional().transform((val) => (val ? new Date(val) : undefined)),
  endDate: z.string().datetime().optional().transform((val) => (val ? new Date(val) : undefined)),
});

export async function GET(request: Request) {
  try {
    await connectDb();
    const showAll = new URL(request.url).searchParams.get("all") === "true";
    if (showAll) {
      const access = await requireAdminPermission("offers.view");
      if ("error" in access) return access.error;
    }
    const now = new Date();
    const filter = showAll ? {} : {
      active: true,
      $and: [
        { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: now } }] },
      ],
    };
    const items = await Offer.find(filter).sort({ order: 1, createdAt: -1 }).lean();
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
    const translateIfPresent = (value: { en: string; bn: string }) =>
      value.en || value.bn ? translated(value) : Promise.resolve(value);
    const item = await Offer.create({
      ...parsed.data,
      title: await translateIfPresent(parsed.data.title),
      subtitle: await translateIfPresent(parsed.data.subtitle),
    });
    return Response.json({ item }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
