import { z } from "zod";
import { connectDb } from "@/lib/db";
import { VendorApplication } from "@/lib/models";
import { hasAdminPermission, requireUser } from "@/lib/auth";
import { apiError, clientKey, cloudinaryUrl, rateLimit, readJson } from "@/lib/http";

const schema = z.object({
  applicationType: z.enum(["vendor", "reseller", "wholesaler"]).default("vendor"),
  name: z.string().trim().min(2).max(120), shopName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254), phone: z.string().trim().min(6).max(30),
  address: z.string().trim().min(5).max(1000), description: z.string().trim().min(10).max(3000),
  tradeLicense: z.string().trim().max(200).optional().default(""),
  documents: z.array(cloudinaryUrl()).max(8).default([]),
});

export async function POST(request: Request) {
  if (!rateLimit(clientKey(request, "vendor-application"), 4)) return Response.json({ error: "Too many applications. Try again shortly." }, { status: 429 });
  try {
    const parsed = await readJson(request, schema);
    if ("error" in parsed) return parsed.error;
    await connectDb();
    const pending = await VendorApplication.exists({ email: parsed.data.email.toLowerCase(), status: "pending" });
    if (pending) return Response.json({ error: "An application for this email is already pending" }, { status: 409 });
    const item = await VendorApplication.create({ ...parsed.data, applicationType: parsed.data.applicationType ?? "vendor", tradeLicense: parsed.data.tradeLicense ?? "", email: parsed.data.email.toLowerCase() });
    return Response.json({ success: true, id: String(item._id) }, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}

export async function GET() {
  const access = await requireUser(["super_admin", "admin"]);
  if ("error" in access) return access.error;
  try {
    const applicationSections = {
      vendor: hasAdminPermission(access.user, "vendor_applications.view"),
      reseller: hasAdminPermission(access.user, "reseller_applications.view"),
      wholesaler: hasAdminPermission(access.user, "wholesaler_applications.view"),
    };
    const allowedTypes = Object.entries(applicationSections)
      .filter(([, allowed]) => allowed)
      .map(([type]) => type);
    if (access.user.role !== "super_admin" && allowedTypes.length === 0) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    await connectDb();
    const filter = access.user.role === "super_admin" ? {} : {
      $or: [
        { applicationType: { $in: allowedTypes } },
        ...(applicationSections.vendor ? [{ applicationType: { $exists: false } }] : []),
      ],
    };
    const items = await VendorApplication.find(filter).sort({ createdAt: -1 }).lean();
    return Response.json({ items });
  } catch (error) {
    return apiError(error);
  }
}
