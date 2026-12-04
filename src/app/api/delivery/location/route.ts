import { z } from "zod";
import { connectDb } from "@/lib/db";
import { User } from "@/lib/models";
import { requireUser } from "@/lib/auth";
import { apiError, clientKey, rateLimit, readJson } from "@/lib/http";

const locationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export async function POST(request: Request) {
  const access = await requireUser(["delivery_staff"]);
  if ("error" in access) return access.error;
  if (!rateLimit(clientKey(request, `delivery-location:${access.user.id}`), 1, 8_000)) {
    return Response.json({ error: "Location updates are limited to one every eight seconds." }, { status: 429 });
  }
  try {
    const parsed = await readJson(request, locationSchema);
    if ("error" in parsed) return parsed.error;
    await connectDb();
    const result = await User.updateOne(
      { _id: access.user.id, role: "delivery_staff", status: "active" },
      { $set: { liveLocation: { ...parsed.data, updatedAt: new Date() } } },
    );
    if (!result.matchedCount) return Response.json({ error: "Delivery staff account is not active" }, { status: 403 });
    return Response.json({ success: true, updatedAt: new Date().toISOString() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE() {
  const access = await requireUser(["delivery_staff"]);
  if ("error" in access) return access.error;
  try {
    await connectDb();
    await User.updateOne(
      { _id: access.user.id, role: "delivery_staff" },
      { $unset: { liveLocation: 1 } },
    );
    return Response.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
