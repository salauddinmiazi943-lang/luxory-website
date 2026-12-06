import { z } from "zod";
import { connectDb } from "@/lib/db";
import { Announcement } from "@/lib/models";
import { requireAdminPermission } from "@/lib/auth";
import { apiError, readJson, safeLink } from "@/lib/http";

const localized = z.object({
  en: z.string().trim().max(500).optional(),
  bn: z.string().trim().max(500).optional(),
}).refine((title) => Boolean(title.en || title.bn), "Enter an announcement in English or Bangla");
const schema = z.object({
  title: localized.optional(),
  link: safeLink().optional(),
  active: z.boolean().optional(),
  order: z.number().int().optional(),
  startDate: z.string().datetime().optional().transform((val) => (val ? new Date(val) : undefined)),
  endDate: z.string().datetime().optional().transform((val) => (val ? new Date(val) : undefined)),
});
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  const access = await requireAdminPermission("announcements.edit");
  if ("error" in access) return access.error;
  try {
    const parsed = await readJson(request, schema);
    if ("error" in parsed) return parsed.error;
    const { id } = await params;
    if (!/^[a-f\d]{24}$/i.test(id)) return Response.json({ error: "Invalid announcement id" }, { status: 400 });
    await connectDb();
    const changes: Record<string, unknown> = { ...parsed.data };
    const item = await Announcement.findByIdAndUpdate(id, changes, { new: true, runValidators: true });
    if (!item) return Response.json({ error: "Announcement not found" }, { status: 404 });
    return Response.json({ item });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const access = await requireAdminPermission("announcements.delete");
  if ("error" in access) return access.error;
  try {
    const { id } = await params;
    if (!/^[a-f\d]{24}$/i.test(id)) return Response.json({ error: "Invalid announcement id" }, { status: 400 });
    await connectDb();
    const item = await Announcement.findByIdAndDelete(id);
    if (!item) return Response.json({ error: "Announcement not found" }, { status: 404 });
    return Response.json({ success: true });
  } catch (error) {
    return apiError(error);
  }
}
