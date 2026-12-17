"use client";

import { useEffect, useMemo, useState } from "react";
import { DeliveryMap, type DeliveryMapPoint } from "@/components/delivery-map";

type Location = { latitude: number; longitude: number; updatedAt: string };
type TrackingSnapshot = {
  staff: { id: string; name: string; employeeId: string; location: Location }[];
  orders: { id: string; status: string; name: string; address: string; location?: { latitude: number; longitude: number }; assignedTo?: string; progress: string }[];
  ordersWithLocation: number;
  ordersWithoutLocation: number;
};

export function AdminDeliveryTracking() {
  const [snapshot, setSnapshot] = useState<TrackingSnapshot | null>(null);
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState("");

  useEffect(() => {
    let active = true;
    let pending = false;
    const load = async () => {
      if (pending) return;
      pending = true;
      try {
        const response = await fetch("/api/admin/delivery-tracking", { cache: "no-store" });
        const result = await response.json() as TrackingSnapshot & { error?: string };
        if (!response.ok) throw new Error(result.error || "Could not load live delivery locations");
        if (active) {
          setSnapshot(result);
          setUpdatedAt(new Date().toISOString());
          setError("");
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load live delivery locations");
      } finally {
        pending = false;
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 10_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const points = useMemo(() => {
    if (!snapshot) return [];
    const staffById = new Map(snapshot.staff.map((staff) => [staff.id, staff.name]));
    const staffPoints: DeliveryMapPoint[] = snapshot.staff.map((staff) => ({
      id: `staff-${staff.id}`,
      kind: "staff",
      latitude: staff.location.latitude,
      longitude: staff.location.longitude,
      title: `${staff.name}${staff.employeeId ? ` (${staff.employeeId})` : ""}`,
      details: `Location updated ${new Date(staff.location.updatedAt).toLocaleTimeString()}`,
    }));
    const orderPoints: DeliveryMapPoint[] = snapshot.orders.flatMap((order) => order.location ? [{
      id: `order-${order.id}`,
      kind: "order" as const,
      latitude: order.location.latitude,
      longitude: order.location.longitude,
      title: `Order #${order.id.slice(-8).toUpperCase()}`,
      details: `${order.name} · ${order.status} · ${order.progress.replaceAll("_", " ")}${order.assignedTo ? ` · assigned to ${staffById.get(order.assignedTo) ?? "delivery staff"}` : ""}`,
    }] : []);
    return [...staffPoints, ...orderPoints];
  }, [snapshot]);

  return <section className="delivery-tracking-panel" aria-label="Live delivery tracking">
    <div className="delivery-tracking-heading">
      <div>
        <h2>Live delivery map</h2>
        <p className="subtle">
          {snapshot ? `${snapshot.staff.length} staff live · ${snapshot.orders.length} active orders · ${snapshot.ordersWithLocation ?? snapshot.orders.filter((order) => order.location).length} on map` : "Loading locations…"}
          {updatedAt && ` · Refreshed ${new Date(updatedAt).toLocaleTimeString()}`}
        </p>
        {snapshot?.ordersWithoutLocation ? <p className="delivery-tracking-warning">{snapshot.ordersWithoutLocation} active order(s) have no map coordinates.</p> : null}
      </div>
      <span className="delivery-map-legend"><i className="delivery-map-dot is-staff" /> Staff <i className="delivery-map-dot is-order" /> Order</span>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <DeliveryMap points={points} label="Map of active delivery staff and assigned orders" />
    {snapshot && points.length === 0 && <p className="subtle">No recent staff locations or geocoded active orders are available yet.</p>}
  </section>;
}
