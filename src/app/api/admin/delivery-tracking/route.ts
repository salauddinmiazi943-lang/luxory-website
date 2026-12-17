import { connectDb } from "@/lib/db";
import { Order, User } from "@/lib/models";
import { requireAdminPermission } from "@/lib/auth";
import { apiError } from "@/lib/http";
import { geocodeDeliveryAddress } from "@/lib/delivery-geocoding";

export async function GET() {
  const access = await requireAdminPermission("customer_orders.manage");
  if ("error" in access) return access.error;
  try {
    await connectDb();
    const cutoff = new Date(Date.now() - 45_000);
    await User.updateMany(
      { role: "delivery_staff", "liveLocation.updatedAt": { $lt: cutoff } },
      { $unset: { liveLocation: 1 } },
    );
    const [staff, orders] = await Promise.all([
      User.find({ role: "delivery_staff", status: "active", "liveLocation.updatedAt": { $gte: cutoff } })
        .select("name employeeId liveLocation")
        .lean(),
      Order.find({
        status: { $in: ["shipped", "failed"] },
        "delivery.assignment.assignedTo": { $exists: true },
        deletedAt: { $exists: false },
      })
        .select("_id status customerInfo.name customerInfo.address customerInfo.area customerInfo.union customerInfo.upazila customerInfo.district customerInfo.division customerInfo.location delivery.assignment delivery.progress")
        .sort({ createdAt: -1 })
        .lean(),
    ]);
    const items = await Promise.all(orders.map(async (order) => {
      let location = order.customerInfo.location;
      if (!location) {
        location = await geocodeDeliveryAddress({
          address: order.customerInfo.address ?? "",
          area: order.customerInfo.area,
          union: order.customerInfo.union,
          upazila: order.customerInfo.upazila,
          district: order.customerInfo.district,
          division: order.customerInfo.division,
        }) ?? undefined;
      }
      return {
        id: String(order._id),
        status: order.status,
        name: order.customerInfo.name,
        address: order.customerInfo.address,
        location,
        assignedTo: order.delivery.assignment?.assignedTo,
        progress: order.delivery.progress ?? "assigned",
      };
    }));
    return Response.json({
      staff: staff.map((member) => ({
        id: String(member._id),
        name: member.name,
        employeeId: member.employeeId ?? "",
        location: member.liveLocation,
      })),
      orders: items,
      ordersWithLocation: items.filter((order) => Boolean(order.location)).length,
      ordersWithoutLocation: items.filter((order) => !order.location).length,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
