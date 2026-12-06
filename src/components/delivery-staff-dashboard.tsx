"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DeliveryMap, type DeliveryMapPoint } from "@/components/delivery-map";

type DeliveryOrder = {
  _id: string;
  status: string;
  progress?: string;
  total: number;
  paymentMethod: string;
  cod?: { due: number; collected: number; settled: number; discrepancy: number; collectedAt?: string; settledAt?: string };
  customerInfo: { name: string; phone: string; address: string; division?: string; district?: string; upazila?: string; union?: string; area?: string; location?: { latitude: number; longitude: number } };
  items: { title: string; variantLabel?: string; unit: string; quantity: number; unitPrice: number; status: string }[];
};
type Counts = { assigned: number; pending: number; completed: number; failed: number };
type Profile = { employeeId: string; name: string; email: string; phone: string; address: string };

const emptyCounts: Counts = { assigned: 0, pending: 0, completed: 0, failed: 0 };

function paymentMethodLabel(method: string) {
  const labels: Record<string, string> = {
    COD: "COD",
    BKASH: "bKash",
    NAGAD: "Nagad",
    ROCKET: "Rocket",
    BANK: "Bank",
  };
  return labels[method] ?? method;
}

function deliveryProgressLabel(progress: string) {
  const labels: Record<string, string> = {
    assigned: "Assigned",
    picked_up: "Picked up",
    out_for_delivery: "Out for delivery",
    delivered: "Delivered",
    failed: "Failed",
  };
  return labels[progress] ?? progress;
}

export function DeliveryStaffDashboard() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [counts, setCounts] = useState(emptyCounts);
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [trackingEnabled, setTrackingEnabled] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [liveLocation, setLiveLocation] = useState<{ latitude: number; longitude: number; updatedAt: string } | null>(null);
  const locationUpdateRef = useRef<Promise<void> | null>(null);
  const router = useRouter();

  const clearReportedLocation = useCallback(async () => {
    await locationUpdateRef.current;
    const response = await fetch("/api/delivery/location", { method: "DELETE", keepalive: true, signal: AbortSignal.timeout(5_000) });
    const result = await response.json() as { error?: string };
    if (!response.ok) throw new Error(result.error || "Could not clear your shared location");
  }, []);

  const loadOrders = useCallback(async () => {
    const response = await fetch("/api/delivery/orders");
    const data = await response.json() as { counts?: Counts; items?: DeliveryOrder[]; error?: string };
    if (!response.ok) throw new Error(data.error || "Could not load assigned orders");
    setCounts(data.counts ?? emptyCounts);
    setOrders(data.items ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [sessionResponse, profileResponse] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/delivery/profile"),
        ]);
        if (sessionResponse.status === 401 || profileResponse.status === 401) {
          router.replace("/account");
          return;
        }
        const [session, profileResult] = await Promise.all([
          sessionResponse.json() as Promise<{ user?: { role: string }; error?: string }>,
          profileResponse.json() as Promise<{ profile?: Profile; error?: string }>,
        ]);
        if (!sessionResponse.ok) throw new Error(session.error || "Could not verify access");
        if (session.user?.role !== "delivery_staff") {
          router.replace("/account");
          return;
        }
        if (!profileResponse.ok || !profileResult.profile) throw new Error(profileResult.error || "Could not load your profile");
        if (!active) return;
        setProfile(profileResult.profile);
        setTrackingEnabled(true);
        await loadOrders();
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load delivery dashboard");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [loadOrders, router]);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    const refresh = () => {
      void loadOrders().catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not refresh assigned orders");
      });
    };
    const timer = window.setInterval(refresh, 10_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [loadOrders, profile]);

  useEffect(() => {
    if (!trackingEnabled || !profile?.employeeId) return;
    let active = true;
    let requestPending = false;
    const reportLocation = () => {
      if (!active || requestPending) return;
      if (!navigator.geolocation) {
        setTrackingError("This browser does not support location sharing.");
        setTrackingEnabled(false);
        return;
      }
      requestPending = true;
      navigator.geolocation.getCurrentPosition(async ({ coords }) => {
        if (!active) {
          requestPending = false;
          return;
        }
        const update = (async () => {
          try {
            const response = await fetch("/api/delivery/location", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude }),
              signal: AbortSignal.timeout(8_000),
            });
            const result = await response.json() as { error?: string; updatedAt?: string };
            if (!response.ok) throw new Error(result.error || "Could not update your location");
            if (active) {
              setLiveLocation({ latitude: coords.latitude, longitude: coords.longitude, updatedAt: result.updatedAt ?? new Date().toISOString() });
              setTrackingError("");
            }
          } catch (reason) {
            if (active) setTrackingError(reason instanceof Error ? reason.message : "Could not update your location");
          } finally {
            requestPending = false;
          }
        })();
        locationUpdateRef.current = update;
        void update.then(() => {
          if (locationUpdateRef.current === update) locationUpdateRef.current = null;
        });
      }, (reason) => {
        requestPending = false;
        if (active) {
          setTrackingError(reason.code === reason.PERMISSION_DENIED
            ? "Location permission was denied. Allow location access in your browser to start sharing."
            : "Could not read your current location. Keep this dashboard open and try again.");
          if (reason.code === reason.PERMISSION_DENIED) setTrackingEnabled(false);
        }
      }, { enableHighAccuracy: true, maximumAge: 5_000, timeout: 10_000 });
    };
    reportLocation();
    const timer = window.setInterval(reportLocation, 10_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      void clearReportedLocation().catch((reason: unknown) => {
        console.warn("Could not clear the delivery staff location when tracking stopped.", reason);
      });
    };
  }, [clearReportedLocation, profile?.employeeId, trackingEnabled]);

  useEffect(() => {
    if (!trackingEnabled) return;
    const clearLocationOnExit = () => {
      void clearReportedLocation().catch((reason: unknown) => {
        console.warn("Could not clear the delivery staff location when leaving the dashboard.", reason);
      });
    };
    window.addEventListener("pagehide", clearLocationOnExit);
    return () => window.removeEventListener("pagehide", clearLocationOnExit);
  }, [clearReportedLocation, trackingEnabled]);

  async function updateDelivery(order: DeliveryOrder, action: "picked_up" | "out_for_delivery" | "delivered" | "failed") {
    setError("");
    setNotice("");
    const reason = action === "failed" ? window.prompt("Required reason for failed delivery") : null;
    if (action === "failed" && !reason?.trim()) return;
    const response = await fetch(`/api/orders/${order._id}/delivery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action === "failed"
        ? { action, reason: reason?.trim() }
        : action === "picked_up" || action === "out_for_delivery"
          ? { action: "progress", status: action }
          : { action, notes: "", notifyCustomer: false }),
    });
    const result = await response.json() as { error?: string };
    if (!response.ok) {
      setError(result.error || "Could not update delivery status");
      return;
    }
    setNotice(`Order #${order._id.slice(-8).toUpperCase()} updated.`);
    try {
      await loadOrders();
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not refresh assigned orders");
    }
  }

  async function recordCODCollection(order: DeliveryOrder) {
    const rawAmount = window.prompt(
      `Total COD collected (due ৳${order.cod?.due.toLocaleString("en-BD") ?? order.total.toLocaleString("en-BD")})`,
      String(order.cod?.collected ?? 0),
    );
    if (rawAmount === null) return;
    const amount = Number(rawAmount);
    if (!rawAmount.trim() || !Number.isFinite(amount) || amount < 0) {
      setError("Enter a valid collected amount.");
      return;
    }
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/orders/${order._id}/delivery`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "record_order_cod", amount }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not record COD collection");
      setNotice(`COD collection recorded for order #${order._id.slice(-8).toUpperCase()}.`);
      await loadOrders();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not record COD collection");
    }
  }

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setError("");
    setNotice("");
    setSavingProfile(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/delivery/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.get("name"), phone: form.get("phone"), address: form.get("address") }),
      });
      const result = await response.json() as { profile?: Profile; error?: string };
      if (!response.ok || !result.profile) throw new Error(result.error || "Could not update profile");
      setProfile(result.profile);
      setNotice("Profile updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function signOut() {
    if (trackingEnabled) {
      try {
        await clearReportedLocation();
      } catch (reason) {
        setTrackingError(reason instanceof Error ? reason.message : "Location could not be cleared immediately; it will stop appearing after it becomes stale.");
      }
      setTrackingEnabled(false);
    }
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) {
        setError("Could not sign out. Please try again.");
        return;
      }
      window.dispatchEvent(new Event("eshop:auth-changed"));
      router.replace("/account");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign out. Please try again.");
    }
  }

  async function stopLocationTracking() {
    setTrackingEnabled(false);
    setLiveLocation(null);
    setTrackingError("");
    try {
      await clearReportedLocation();
    } catch (reason) {
      setTrackingError(reason instanceof Error ? reason.message : "Could not stop location sharing");
    }
  }

  if (loading) return <div className="page-shell"><p className="subtle">Loading delivery dashboard…</p></div>;

  const mapPoints: DeliveryMapPoint[] = [
    ...(liveLocation ? [{
      id: "delivery-staff-current",
      kind: "staff" as const,
      latitude: liveLocation.latitude,
      longitude: liveLocation.longitude,
      title: "Your current location",
      details: `Updated ${new Date(liveLocation.updatedAt).toLocaleTimeString()}`,
    }] : []),
    ...orders.flatMap((order) => order.customerInfo.location ? [{
      id: `order-${order._id}`,
      kind: "order" as const,
      latitude: order.customerInfo.location.latitude,
      longitude: order.customerInfo.location.longitude,
      title: `Order #${order._id.slice(-8).toUpperCase()}`,
      details: `${order.customerInfo.name} · ${order.status} · ${order.progress ?? "assigned"}`,
    }] : []),
  ];

  return <div className="page-shell delivery-dashboard">
    <header className="delivery-dashboard-heading">
      <div><p className="eyebrow">LUXORA DELIVERY</p><h1>My delivery dashboard</h1><p>{profile?.name} · Employee ID {profile?.employeeId}</p></div>
      <button className="button-secondary" onClick={signOut}>Sign out</button>
    </header>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    <section className="delivery-stat-grid" aria-label="Delivery summary">
      {[
        ["Total assigned orders", counts.assigned],
        ["Pending orders", counts.pending],
        ["Completed orders", counts.completed],
        ["Failed orders", counts.failed],
      ].map(([label, count]) => <article className="delivery-stat-card" key={label}>
        <span>{label}</span><strong>{count}</strong>
      </article>)}
    </section>
    <section className="delivery-tracking-panel" aria-label="Your live location and delivery destinations">
      <div className="delivery-tracking-heading">
        <div>
          <h2>Live location & delivery map</h2>
          <p className="subtle">After you sign in, your browser asks for location permission. If allowed, authorized admins and customers whose orders are assigned to you can see your current location while this dashboard is open; updates are sent about every 10 seconds. Sharing stops when you stop it, navigate away, or sign out.</p>
        </div>
        {trackingEnabled
          ? <button className="button-secondary" type="button" onClick={() => void stopLocationTracking()}>Stop sharing</button>
          : <button className="button-primary" type="button" onClick={() => { setTrackingError(""); setTrackingEnabled(true); }}>Enable live location</button>}
      </div>
      {trackingError && <p className="form-error" role="alert">{trackingError}</p>}
      {trackingEnabled && liveLocation && <p className="delivery-meta" role="status">Last location update: {new Date(liveLocation.updatedAt).toLocaleTimeString()}</p>}
      <span className="delivery-map-legend"><i className="delivery-map-dot is-staff" /> You <i className="delivery-map-dot is-order" /> Assigned order</span>
      <DeliveryMap points={mapPoints} label="Your current location and assigned delivery destinations" />
      {orders.some((order) => !order.customerInfo.location) && <p className="delivery-tracking-warning">Some assigned orders do not have map coordinates. Use the address details to locate them.</p>}
    </section>
    <section className="delivery-orders-section">
      <h2>Assigned orders</h2>
      {orders.length === 0 ? <p className="subtle">No orders are currently assigned to you.</p> : <div className="delivery-order-list">{orders.map((order) => <article className="delivery-order-card" key={order._id}>
        <header><div><p className="eyebrow">ORDER #{order._id.slice(-8).toUpperCase()}</p><span className="status-pill">{order.status}</span></div><strong>{paymentMethodLabel(order.paymentMethod)} ৳{order.total.toLocaleString("en-BD")}</strong></header>
        <p className="delivery-meta">Delivery progress: <strong>{deliveryProgressLabel(order.progress ?? "assigned")}</strong></p>
        {order.paymentMethod === "COD" && order.cod && <p className="delivery-meta">COD due ৳{order.cod.due.toLocaleString("en-BD")} · collected ৳{order.cod.collected.toLocaleString("en-BD")}{order.cod.settledAt ? ` · settled ৳${order.cod.settled.toLocaleString("en-BD")}` : ""}</p>}
        <div className="delivery-customer-details">
          <strong>{order.customerInfo.name}</strong>
          <a href={`tel:${order.customerInfo.phone}`}>{order.customerInfo.phone}</a>
          <address>{[order.customerInfo.address, order.customerInfo.area, order.customerInfo.union, order.customerInfo.upazila, order.customerInfo.district, order.customerInfo.division].filter(Boolean).join(", ")}</address>
          {order.customerInfo.location && <a href={`https://www.google.com/maps/search/?api=1&query=${order.customerInfo.location.latitude},${order.customerInfo.location.longitude}`} target="_blank" rel="noopener noreferrer">Open customer location in Maps</a>}
        </div>
        <div className="delivery-order-items"><strong>Order details</strong>{order.items.map((item, index) => <p key={`${item.title}-${index}`}>
          {item.title}{item.variantLabel ? ` (${item.variantLabel})` : ""} × {item.quantity} {item.unit} · ৳{item.unitPrice.toLocaleString("en-BD")} each
        </p>)}</div>
        {((order.status === "shipped" || order.status === "failed") || (order.status === "delivered" && order.paymentMethod === "COD" && Boolean(order.cod) && !order.cod?.settledAt)) && <div className="delivery-order-actions">
          {(order.progress ?? "assigned") === "assigned" && <button className="button-primary" onClick={() => void updateDelivery(order, "picked_up")}>Start delivery / picked up</button>}
          {order.progress === "failed" && <button className="button-primary" onClick={() => void updateDelivery(order, "picked_up")}>Start delivery retry</button>}
          {order.progress === "picked_up" && <button className="button-primary" onClick={() => void updateDelivery(order, "out_for_delivery")}>Mark out for delivery</button>}
          {order.progress === "out_for_delivery" && <>
            <button className="button-primary" onClick={() => void updateDelivery(order, "delivered")}>Complete order</button>
            <button className="button-secondary" onClick={() => void updateDelivery(order, "failed")}>Mark failed</button>
          </>}
          {order.status === "delivered" && order.paymentMethod === "COD" && order.cod && !order.cod.settledAt && <button className="button-secondary" onClick={() => void recordCODCollection(order)}>{order.cod.collectedAt ? "Update collected COD" : "Record collected COD"}</button>}
        </div>}
      </article>)}</div>}
    </section>
    {profile && <section className="delivery-profile-section">
      <h2>My profile</h2>
      <form className="delivery-profile-form" onSubmit={saveProfile}>
        <div className="field"><label htmlFor="delivery-profile-employee-id">Employee ID</label><input id="delivery-profile-employee-id" value={profile.employeeId} readOnly /></div>
        <div className="field"><label htmlFor="delivery-profile-email">Login email</label><input id="delivery-profile-email" value={profile.email} readOnly /></div>
        <div className="field"><label htmlFor="delivery-profile-name">Name</label><input id="delivery-profile-name" name="name" defaultValue={profile.name} required minLength={2} maxLength={120} /></div>
        <div className="field"><label htmlFor="delivery-profile-phone">Phone</label><input id="delivery-profile-phone" name="phone" type="tel" defaultValue={profile.phone} required minLength={6} maxLength={30} /></div>
        <div className="field delivery-profile-address"><label htmlFor="delivery-profile-address">Address</label><textarea id="delivery-profile-address" name="address" defaultValue={profile.address} required minLength={5} maxLength={1000} /></div>
        <button className="button-primary" disabled={savingProfile}>{savingProfile ? "Saving…" : "Update profile"}</button>
      </form>
    </section>}
  </div>;
}
