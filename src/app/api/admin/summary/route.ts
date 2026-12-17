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
    const [orders, products, vendors, pendingApplications, revenueResult, recentOrders, lowStockProducts] = await Promise.all([
      canSeeOrders ? Order.countDocuments({ deletedAt: { $exists: false } }) : 0,
      canSeeProducts ? Product.countDocuments({ deletedAt: { $exists: false } }) : 0,
      canSeeVendors ? User.countDocuments({ role: "vendor", status: "active" }) : 0,
      canSeeVendors ? VendorApplication.countDocuments({ status: "pending", applicationType: "vendor" }) : 0,
      canSeeOrders ? Order.aggregate([
        { $match: { deletedAt: { $exists: false }, status: "delivered" } },
        { $group: { _id: null, revenue: { $sum: { $ifNull: ["$total", "$subtotal"] } }, sales: { $sum: 1 } } },
      ]) : [],
      canSeeOrders ? Order.find({ deletedAt: { $exists: false } }).select("_id customerInfo.name total status createdAt").sort({ createdAt: -1 }).limit(5).lean() : [],
      canSeeProducts ? Product.find({
        deletedAt: { $exists: false },
        $or: [{ stock: { $lte: 5 } }, { "variants.stock": { $lte: 5 } }],
      }).select("_id title stock variants").sort({ stock: 1 }).limit(8).lean() : [],
    ]);
    const revenue = revenueResult[0]?.revenue ? Number(revenueResult[0].revenue) : 0;
    const sales = revenueResult[0]?.sales ? Number(revenueResult[0].sales) : 0;
    return NextResponse.json({
      ...(canSeeOrders ? { orders, revenue, sales, recentOrders: recentOrders.map((order) => {
        const createdAt = (order as unknown as { createdAt?: Date }).createdAt;
        return { id: String(order._id), customer: order.customerInfo?.name || "Guest", total: Number(order.total ?? 0), status: order.status, createdAt };
      }) } : {}),
      ...(canSeeProducts ? { products, lowStockProducts: lowStockProducts.map((product) => ({ id: String(product._id), title: product.title, stock: Number(product.stock ?? 0), variants: product.variants ?? [] })) } : {}),
      ...(canSeeVendors ? { vendors, pendingApplications } : {}),
    });
  } catch (error) {
    return apiError(error);
  }
}
