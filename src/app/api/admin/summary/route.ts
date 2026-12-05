import { NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { Order, Product, User, VendorApplication } from "@/lib/models";
import { hasAdminPermission, requireAdminPermission } from "@/lib/auth";
import { apiError } from "@/lib/http";

export async function GET() {
  try {
    const access = await requireAdminPermission("overview.view");
    if ("error" in access) return access.error;  
  
    await connectDb();
    const canSeeOrders = hasAdminPermission(access.user, "customer_orders.view");
    const canSeeProducts = hasAdminPermission(access.user, "products.view");
    const canSeeVendors = hasAdminPermission(access.user, "vendor_applications.view");
    const [orders, products, vendors, pendingApplications] = await Promise.all([
      canSeeOrders ? Order.countDocuments({ deletedAt: { $exists: false } }) : 0,
      canSeeProducts ? Product.countDocuments({ deletedAt: { $exists: false } }) : 0,
      canSeeVendors ? User.countDocuments({ role: "vendor", status: "active" }) : 0,
      canSeeVendors ? VendorApplication.countDocuments({ status: "pending", applicationType: "vendor" }) : 0,
    ]);
    return NextResponse.json({ ...(canSeeOrders ? { orders } : {}), ...(canSeeProducts ? { products } : {}), ...(canSeeVendors ? { vendors, pendingApplications } : {}) });
  } catch (error) {
    return apiError(error);
  }
}
