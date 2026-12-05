import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDb } from "@/lib/db";
import { Order, User } from "@/lib/models";
import { requireAdminPermission } from "@/lib/auth";
import { apiError, readJson } from "@/lib/http";
import { createDeliveryAuditEntry } from "@/lib/delivery-audit";

const schema = z.object({ deliveryStaffId: z.string().regex(/^[a-f\d]{24}$/i) });
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    const access = await requireAdminPermission("customer_orders.manage");
    if ("error" in access) return access.error;  
  
    const parsed = await readJson(request, schema);
    if ("error" in parsed) return parsed.error;
    const { id } = await params;
    if (!/^[a-f\d]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    await connectDb();
    const staff = await User.findOne({ _id: parsed.data.deliveryStaffId, role: "delivery_staff", status: "active" }).select("_id");
    if (!staff) return NextResponse.json({ error: "Delivery staff account is not active or does not exist" }, { status: 400 });

    const order = await Order.findOne({ _id: id, deletedAt: { $exists: false } });
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    const assignableStatuses = ["shipped", "failed"];
    if (!assignableStatuses.includes(order.status) || !order.items.length || order.items.some((item) => !assignableStatuses.includes(item.status))) {
      return NextResponse.json({ error: "Only shipped orders or failed orders eligible for retry can be assigned" }, { status: 409 });
    }
    if (order.delivery.handovers.length) {
      return NextResponse.json({ error: "This order uses the existing item handover workflow and cannot also receive an order-level assignment" }, { status: 409 });
    }
    const previous = order.delivery.assignment;
    if (previous?.assignedTo === parsed.data.deliveryStaffId) {
      return NextResponse.json({ error: "This order is already assigned to that delivery staff member" }, { status: 409 });
    }

    const assignedAt = new Date();
    order.delivery.assignment = {
      assignedTo: parsed.data.deliveryStaffId,
      assignedBy: access.user.id,
      assignedAt,
    };
    order.delivery.progress = "assigned";
    if (order.paymentMethod === "COD" && !order.delivery.cod) {
      order.delivery.cod = { due: order.total, collected: 0, settled: 0, discrepancy: 0 };
    }
    order.delivery.assignmentHistory.push({
      assignedTo: parsed.data.deliveryStaffId,
      assignedBy: access.user.id,
      assignedAt,
      action: previous ? "reassigned" : "assigned",
      ...(previous ? { previousStaffId: previous.assignedTo } : {}),
    });
    order.deliveryAudit.push(createDeliveryAuditEntry(
      id,
      order.deliveryAudit.at(-1)?.hash ?? "",
      access.user,
      previous ? "delivery_order_reassigned" : "delivery_order_assigned",
      `${previous ? `${previous.assignedTo} -> ` : ""}${parsed.data.deliveryStaffId}`,
    ));
    await order.save();
    return NextResponse.json({ item: { _id: String(order._id), assignment: order.delivery.assignment } });
  } catch (error) {
    if (error instanceof Error && error.name === "VersionError") {
      return NextResponse.json({ error: "This order assignment changed at the same time. Refresh and try again." }, { status: 409 });
    }
    return apiError(error);
  }
}
