import { createHash } from "node:crypto";
import { getSession, hasAdminPermission, requireUser } from "@/lib/auth";
import { clientKey, rateLimit } from "@/lib/http";

export async function POST(request: Request) {
  const session = await getSession();
  const form = await request.formData().catch(() => null);
  const purpose = form?.get("purpose");
  if (!session && purpose !== "vendor-document") {
    return Response.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session) {
    const access = await requireUser(["super_admin", "admin", "vendor", "customer", "reseller", "wholesaler"]);
    if ("error" in access) return access.error;
    if (purpose === "banner-media" && access.user.role !== "super_admin"
      && (access.user.role !== "admin" || (!hasAdminPermission(access.user, "banners.add") && !hasAdminPermission(access.user, "banners.edit")))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    if (purpose === "offer-media" && access.user.role !== "super_admin"
      && (access.user.role !== "admin" || (!hasAdminPermission(access.user, "offers.add") && !hasAdminPermission(access.user, "offers.edit")))) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    if (["customer", "reseller", "wholesaler"].includes(access.user.role) && purpose !== "vendor-document" && purpose !== "product-review") {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
    if (access.user.role === "admin"
      && !["banner-media", "offer-media"].includes(String(purpose))
      && !hasAdminPermission(access.user, "categories.add")
      && !hasAdminPermission(access.user, "categories.edit")
      && !hasAdminPermission(access.user, "products.add")
      && !hasAdminPermission(access.user, "products.edit")) {
      return Response.json({ error: "Forbidden" }, { status: 403 });
    }
  }
  if (!rateLimit(clientKey(request, "upload"), session ? 40 : 6, 60_000)) {
    return Response.json({ error: "Too many uploads. Try again shortly." }, { status: 429 });
  }
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return Response.json({ error: "Media uploads are not configured" }, { status: 503 });
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = purpose === "vendor-document" ? "eshop/vendor-documents" : purpose === "product-review" ? "eshop/product-reviews" : purpose === "product-image" ? "eshop/product-images" : purpose === "banner-media" ? "eshop/banners" : purpose === "offer-media" ? "eshop/offers" : "eshop";
  const allowedFormats = purpose === "vendor-document" ? "pdf,jpg,jpeg,png,webp" : purpose === "banner-media" || purpose === "offer-media" ? "jpg,jpeg,png,webp,mp4,webm" : "jpg,jpeg,png,webp";
  const signature = createHash("sha1").update(`allowed_formats=${allowedFormats}&folder=${folder}&timestamp=${timestamp}${apiSecret}`).digest("hex");
  return Response.json({ cloudName, apiKey, timestamp, folder, signature, allowedFormats });
}
