import { z } from "zod";
import { connectDb } from "@/lib/db";
import { ProductContactSettings } from "@/lib/models";
import { requireAdminPermission } from "@/lib/auth";
import { apiError, readJson } from "@/lib/http";
import { SERVER_SITE_CONFIG } from "@/config/server";
import { normalizeWhatsAppNumber } from "@/lib/product-contact";

const settingsSchema = z.object({
  enabled: z.boolean(),
  whatsappNumber: z.string().trim().max(20).transform(normalizeWhatsAppNumber),
  businessEmail: z.union([z.string().trim().email().max(254), z.literal("")]).optional(),
  mobileNumbers: z.array(z.string().trim().max(20).transform(normalizeWhatsAppNumber)).max(5).optional(),
  mobileNumber: z.string().trim().max(20).transform(normalizeWhatsAppNumber).optional(),
}).superRefine((settings, context) => {
  if (settings.enabled && !settings.whatsappNumber) {
    context.addIssue({ code: "custom", path: ["whatsappNumber"], message: "Enter the WhatsApp number before enabling the contact button" });
  }
  if (settings.whatsappNumber && !/^[1-9]\d{7,14}$/.test(settings.whatsappNumber)) {
    context.addIssue({ code: "custom", path: ["whatsappNumber"], message: "Use an international number with country code, such as +8801XXXXXXXXX" });
  }
  const mobileNumbers = settings.mobileNumbers ?? (settings.mobileNumber ? [settings.mobileNumber] : []);
  mobileNumbers.forEach((mobileNumber, index) => {
    if (mobileNumber && !/^[1-9]\d{7,14}$/.test(mobileNumber)) {
      context.addIssue({ code: "custom", path: ["mobileNumbers", index], message: "Use a valid mobile number with country code, such as +8801XXXXXXXXX" });
    }
  });
});

function normalize(settings: { enabled?: boolean; whatsappNumber?: string; businessEmail?: string; mobileNumber?: string; mobileNumbers?: string[] } | null) {
  const storedMobileNumbers = Array.isArray(settings?.mobileNumbers)
    ? settings.mobileNumbers
    : settings?.mobileNumber ? [settings.mobileNumber] : [];
  const mobileNumbers = [...new Set(storedMobileNumbers
    .map(normalizeWhatsAppNumber)
    .filter((number) => /^[1-9]\d{7,14}$/.test(number)))];
  return {
    enabled: settings?.enabled ?? true,
    whatsappNumber: normalizeWhatsAppNumber(settings?.whatsappNumber ?? SERVER_SITE_CONFIG.whatsappBusinessNumber),
    businessEmail: settings?.businessEmail ?? "luxoraglobaltrade@gmail.com",
    mobileNumbers,
    mobileNumber: mobileNumbers[0] ?? "",
  };
}

export async function GET(request: Request) {
  try {
    const showAll = new URL(request.url).searchParams.get("all") === "true";
    if (showAll) {
      const access = await requireAdminPermission("whatsapp_settings.view");
      if ("error" in access) return access.error;
    }
    await connectDb();
    const saved = await ProductContactSettings.findById("product-contact").lean();
    return Response.json(normalize(saved));
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  const access = await requireAdminPermission("whatsapp_settings.edit");
  if ("error" in access) return access.error;
  try {
    const parsed = await readJson(request, settingsSchema);
    if ("error" in parsed) return parsed.error;
    await connectDb();
    const mobileNumbers = [...new Set((parsed.data.mobileNumbers ?? (parsed.data.mobileNumber ? [parsed.data.mobileNumber] : []))
      .filter(Boolean))];
    const saved = await ProductContactSettings.findByIdAndUpdate(
      "product-contact",
      { $set: {
        enabled: parsed.data.enabled,
        whatsappNumber: parsed.data.whatsappNumber,
        mobileNumbers,
        updatedBy: access.user.id,
        ...(parsed.data.businessEmail !== undefined ? { businessEmail: parsed.data.businessEmail } : {}),
      } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    if (!saved) return Response.json({ error: "Could not save WhatsApp settings" }, { status: 500 });
    return Response.json(normalize(saved));
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE() {
  const access = await requireAdminPermission("whatsapp_settings.edit");
  if ("error" in access) return access.error;
  try {
    await connectDb();
    const saved = await ProductContactSettings.findByIdAndUpdate(
      "product-contact",
      { $set: { enabled: false, whatsappNumber: "", updatedBy: access.user.id } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    if (!saved) return Response.json({ error: "Could not delete WhatsApp number" }, { status: 500 });
    return Response.json(normalize(saved));
  } catch (error) {
    return apiError(error);
  }
}
