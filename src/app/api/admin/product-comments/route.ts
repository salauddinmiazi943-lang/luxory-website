import { NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { ProductComment } from "@/lib/models";
import { requireAdminPermission } from "@/lib/auth";
import { apiError } from "@/lib/http";

export async function GET() {
  try {
    const access = await requireAdminPermission("product_reviews.view");
    if ("error" in access) return access.error;

    await connectDb();
    const items = await ProductComment.find()
      .populate("product", "title slug")
      .select("product customerName message rating images createdAt adminReply repliedAt")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return NextResponse.json({ items });
  } catch (error) {
    return apiError(error);
  }
}
