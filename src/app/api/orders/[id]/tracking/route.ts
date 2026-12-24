import mongoose from "mongoose";
import { connectDb } from "@/lib/db";
import { Order, User } from "@/lib/models";
import { requireUser } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { verifyDeliveryAccessKey } from "@/lib/delivery-security";
import { orderIdFilter } from "@/lib/order-id";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  const orderFilter = orderIdFilter(id);
  if (!orderFilter) return Response.json({ error: "Invalid order id" }, { status: 400 });
  try {
    const access = await requireUser(["customer", "super_admin", "admin", "vendor", "delivery_staff"]);
    const customer = "error" in access ? null : access.user;
    const accessKey = new URL(request.url).searchParams.get("accessKey") ?? "";
    await connectDb();
    const order = await Order.findOne({ ...orderFilter, deletedAt: { $exists: false } })
      .select("status customer customerInfo.email customerInfo.location delivery.progress delivery.assignment.assignedTo +delivery.accessKeyHash")
      .lean();
    if (!order) return Response.json({ error: "Order not found" }, { status: 404 });

    const customerOwnsOrder = customer?.role === "customer" && (
      String(order.customer ?? "") === customer.id
      || Boolean(order.customerInfo?.email && order.customerInfo.email.toLowerCase() === customer.email.toLowerCase())
    );
    const guestOwnsOrder = !order.customer && Boolean(accessKey)
      && verifyDeliveryAccessKey(accessKey, order.delivery?.accessKeyHash);
    if (!customerOwnsOrder && !guestOwnsOrder) return Response.json({ error: "Order not found" }, { status: 404 });

    let courierLocation: { latitude: number; longitude: number; updatedAt: Date } | null = null;
    const assignedTo = order.delivery?.assignment?.assignedTo;
    const terminalProgress = order.delivery?.progress === "delivered" || order.delivery?.progress === "failed";
    if (["shipped", "partially_delivered"].includes(order.status) && !terminalProgress && assignedTo && mongoose.isValidObjectId(assignedTo)) {
      const cutoff = new Date(Date.now() - 45_000);
      const staff = await User.findOne({
        _id: assignedTo,
        role: "delivery_staff",
        status: "active",
        "liveLocation.updatedAt": { $gte: cutoff },
      }).select("liveLocation").lean();
      courierLocation = staff?.liveLocation ?? null;
    }

    return Response.json({
      status: order.status,
      progress: order.delivery?.progress,
      courierLocation,
      destination: courierLocation ? order.customerInfo?.location ?? null : null,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
