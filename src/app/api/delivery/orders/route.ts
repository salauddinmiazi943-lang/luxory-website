import { connectDb } from "@/lib/db";
import { Order, User } from "@/lib/models";
import { requireUser } from "@/lib/auth";
import { apiError } from "@/lib/http";

export async function GET() {
  const access = await requireUser(["delivery_staff"]);
  if ("error" in access) return access.error;
  try {
    await connectDb();
    const staff = await User.findOne({ _id: access.user.id, role: "delivery_staff", status: "active" }).select("_id");
    if (!staff) return Response.json({ error: "Delivery staff account is not active" }, { status: 403 });
    const orders = await Order.find({ "delivery.assignment.assignedTo": access.user.id, deletedAt: { $exists: false } })
      .sort({ createdAt: -1 })
      .lean();
    const items = orders.map((order) => ({
      _id: String(order._id),
      status: order.status,
      progress: order.delivery?.progress ?? (
        order.status === "delivered" || order.status === "failed"
          ? order.status
          : order.delivery?.assignment ? "assigned" : undefined
      ),
      cod: order.delivery?.cod ?? (
        order.paymentMethod === "COD" && order.delivery?.assignment
          ? { due: order.total, collected: 0, settled: 0, discrepancy: 0 }
          : undefined
      ),
      total: order.total,
      paymentMethod: order.paymentMethod,
      customerInfo: {
        name: order.customerInfo.name,
        phone: order.customerInfo.phone,
        address: order.customerInfo.address,
        division: order.customerInfo.division,
        district: order.customerInfo.district,
        upazila: order.customerInfo.upazila,
        union: order.customerInfo.union,
        area: order.customerInfo.area,
        location: order.customerInfo.location,
      },
      items: order.items.map((item) => ({
        title: item.title,
        variantLabel: item.variantLabel,
        unit: item.unit,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        status: item.status,
      })),
    }));
    return Response.json({
      counts: {
        assigned: items.length,
        pending: items.filter((item) => !["delivered", "failed", "cancelled"].includes(item.status)).length,
        completed: items.filter((item) => item.status === "delivered").length,
        failed: items.filter((item) => item.status === "failed").length,
      },
      items,
    });
  } catch (error) {
    return apiError(error);
  }
}
