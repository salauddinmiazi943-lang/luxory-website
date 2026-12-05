import { z } from "zod";
import { connectDb } from "@/lib/db";
import { Banner } from "@/lib/models";
import { requireAdminPermission } from "@/lib/auth";
import { apiError, cloudinaryUrl, readJson, safeLink } from "@/lib/http";

const localized = z.object({ en: z.string().trim().min(1).max(500), bn: z.string().trim().max(500).optional() });
const optionalLocalized = z.object({ en: z.string().trim().max(120).optional(), bn: z.string().trim().max(120).optional() }).optional();
const optionalBannerLink = z.preprocess((value) => (typeof value === "string" ? value.trim() : value), z.union([z.literal(""), safeLink()]));
const optionalScheduleDate = z.preprocess((value) => {
  if (value === "" || value == null) return undefined;
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date;
  }
  return value;
}, z.date().optional());
const optionalBgColor = z.preprocess((value) => {
  if (value === "" || value == null) return undefined;
  return typeof value === "string" ? value.trim() : value;
}, z.string().max(120).optional());
const schema = z.object({
  image: cloudinaryUrl().optional(),
  media: z.array(cloudinaryUrl()).min(1).max(12).optional(),
  title: localized.optional(),
  subtitle: localized.optional(),
  buttonText: optionalLocalized,
  bgColor: optionalBgColor,
  link: optionalBannerLink.optional(),
  order: z.number().int().optional(),
  active: z.boolean().optional(),
  startDate: optionalScheduleDate,
  endDate: optionalScheduleDate,
});
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const access = await requireAdminPermission("banners.edit");
  if ("error" in access) return access.error;
  try {
    const parsed = await readJson(request, schema);
    if ("error" in parsed) return parsed.error;
    const { startDate, endDate } = parsed.data;
    if (startDate && endDate && startDate > endDate) {
      return Response.json({ error: "End date must be on or after start date" }, { status: 400 });
    }
    const { id } = await params;
    if (!/^[a-f\d]{24}$/i.test(id)) return Response.json({ error: "Invalid banner id" }, { status: 400 });
    await connectDb();
    const buttonText = parsed.data.buttonText !== undefined
      ? (parsed.data.buttonText?.en?.trim() || parsed.data.buttonText?.bn?.trim()
        ? { en: parsed.data.buttonText.en?.trim() ?? "", bn: parsed.data.buttonText.bn?.trim() ?? "" }
        : { en: "", bn: "" })
      : undefined;
    const media = parsed.data.media ?? (parsed.data.image ? [parsed.data.image] : undefined);
    const changes = {
      ...parsed.data,
      ...(media ? { image: media[0], media } : {}),
      ...(buttonText !== undefined ? { buttonText } : {}),
      ...(parsed.data.title ? { title: { en: parsed.data.title.en, bn: parsed.data.title.bn ?? "" } } : {}),
      ...(parsed.data.subtitle ? { subtitle: { en: parsed.data.subtitle.en, bn: parsed.data.subtitle.bn ?? "" } } : {}),
    };
    const item = await Banner.findByIdAndUpdate(id, changes, { new: true, runValidators: true });
    if (!item) return Response.json({ error: "Banner not found" }, { status: 404 });
    return Response.json({ item });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const access = await requireAdminPermission("banners.delete");
  if ("error" in access) return access.error;
  try {
    const { id } = await params;
    if (!/^[a-f\d]{24}$/i.test(id)) return Response.json({ error: "Invalid banner id" }, { status: 400 });
    await connectDb();
    const item = await Banner.findByIdAndDelete(id);
    if (!item) return Response.json({ error: "Banner not found" }, { status: 404 });
    return Response.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
