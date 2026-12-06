"use client";

import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/components/store-context";
import { DeliveryMap, type DeliveryMapPoint } from "@/components/delivery-map";

type Location = { latitude: number; longitude: number; updatedAt?: string };
type TrackingSnapshot = {
  status?: string;
  progress?: string;
  courierLocation?: Location | null;
  destination?: { latitude: number; longitude: number } | null;
  error?: string;
};

const steps = [
  { en: "Order placed", bn: "অর্ডার করা হয়েছে" },
  { en: "Confirmed", bn: "নিশ্চিত হয়েছে" },
  { en: "Shipped", bn: "পাঠানো হয়েছে" },
  { en: "Out for delivery", bn: "ডেলিভারির পথে" },
  { en: "Delivered", bn: "ডেলিভারি সম্পন্ন" },
];

const isTrackingActive = (status?: string) => status === "shipped" || status === "partially_delivered";

function activeStep(status: string, progress?: string) {
  if (status === "delivered" || progress === "delivered") return 4;
  if (status === "failed" || progress === "failed" || progress === "out_for_delivery") return 3;
  if (status === "shipped" || status === "partially_delivered" || progress === "assigned" || progress === "picked_up") return 2;
  if (status === "confirmed") return 1;
  return 0;
}

export function CustomerOrderTracking({
  orderId,
  status,
  progress,
  accessKey,
}: {
  orderId: string;
  status: string;
  progress?: string;
  accessKey?: string;
}) {
  const { locale } = useStore();
  const [snapshot, setSnapshot] = useState<TrackingSnapshot | null>(null);
  const [trackingError, setTrackingError] = useState("");
  const canUseSnapshot = isTrackingActive(status) && progress !== "delivered" && progress !== "failed";
  const currentStatus = canUseSnapshot ? snapshot?.status ?? status : status;
  const currentProgress = canUseSnapshot ? snapshot?.progress ?? progress : progress;
  const isCancelled = currentStatus === "cancelled";
  const isFailed = currentStatus === "failed" || currentProgress === "failed";
  const isInTransit = isTrackingActive(currentStatus) && currentProgress !== "delivered" && currentProgress !== "failed";
  const currentStep = activeStep(currentStatus, currentProgress);
  const localeKey = locale === "bn" ? "bn" : "en";

  useEffect(() => {
    if (!isTrackingActive(status) || progress === "delivered" || progress === "failed") {
      return;
    }

    let active = true;
    let pending = false;
    let timer = 0;
    const query = accessKey ? `?accessKey=${encodeURIComponent(accessKey)}` : "";
    const refresh = async () => {
      if (!active || pending) return;
      pending = true;
      try {
        const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}/tracking${query}`, { cache: "no-store" });
        const result = await response.json() as TrackingSnapshot;
        if (!response.ok) throw new Error(result.error || "Could not load courier location");
        if (!active) return;
        setSnapshot(result);
        setTrackingError("");
        if (!isTrackingActive(result.status) || result.progress === "delivered" || result.progress === "failed") {
          window.clearInterval(timer);
        }
      } catch (reason) {
        if (active) setTrackingError(reason instanceof Error ? reason.message : "Could not load courier location");
      } finally {
        pending = false;
      }
    };
    void refresh();
    timer = window.setInterval(() => { void refresh(); }, 10_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [accessKey, orderId, progress, status]);

  const points = useMemo(() => {
    const result: DeliveryMapPoint[] = [];
    if (snapshot?.courierLocation) {
      result.push({
        id: `courier-${orderId}`,
        kind: "staff",
        latitude: snapshot.courierLocation.latitude,
        longitude: snapshot.courierLocation.longitude,
        title: locale === "bn" ? "আপনার ডেলিভারি কর্মী" : "Your delivery courier",
        ...(snapshot.courierLocation.updatedAt ? {
          details: `${locale === "bn" ? "সর্বশেষ আপডেট" : "Updated"} ${new Date(snapshot.courierLocation.updatedAt).toLocaleTimeString(locale === "bn" ? "bn-BD" : "en-US")}`,
        } : {}),
      });
    }
    if (snapshot?.destination) {
      result.push({
        id: `destination-${orderId}`,
        kind: "order",
        latitude: snapshot.destination.latitude,
        longitude: snapshot.destination.longitude,
        title: locale === "bn" ? "আপনার ডেলিভারি ঠিকানা" : "Your delivery address",
      });
    }
    return result;
  }, [locale, orderId, snapshot]);

  return <section className="customer-order-tracking" aria-label={locale === "bn" ? "অর্ডার ট্র্যাকিং" : "Order tracking"}>
    <h3>{locale === "bn" ? "অর্ডারের অগ্রগতি" : "Order progress"}</h3>
    {isCancelled && <p className="customer-order-tracking-notice">{locale === "bn" ? "এই অর্ডারটি বাতিল করা হয়েছে।" : "This order was cancelled."}</p>}
    {isFailed && <p className="customer-order-tracking-notice">{locale === "bn" ? "ডেলিভারি সম্পন্ন হয়নি। আমাদের সাথে যোগাযোগ করুন।" : "Delivery was unsuccessful. Please contact us."}</p>}
    <ol className="customer-order-steps">
      {steps.map((step, index) => {
        const complete = isCancelled ? index === 0 : index < currentStep;
        const current = !isCancelled && index === currentStep;
        const failedStepLabel = isFailed && index === currentStep
          ? (localeKey === "bn" ? "ডেলিভারি ব্যর্থ" : "Delivery failed")
          : step[localeKey];
        return <li className={`customer-order-step${complete ? " is-complete" : ""}${current ? " is-current" : ""}${isFailed && current ? " is-failed" : ""}`} key={step.en} aria-current={current ? "step" : undefined}>
          <span className="customer-order-step-marker">{complete ? "✓" : index + 1}</span>
          <span>{failedStepLabel}</span>
        </li>;
      })}
    </ol>
    {isInTransit && currentProgress && <p className="delivery-meta">
      {locale === "bn" ? "ডেলিভারি অবস্থা:" : "Delivery update:"}{" "}
      {currentProgress === "assigned" ? (locale === "bn" ? "কুরিয়ারকে বরাদ্দ করা হয়েছে" : "Courier assigned")
        : currentProgress === "picked_up" ? (locale === "bn" ? "কুরিয়ার পণ্যটি নিয়েছেন" : "Courier picked up the parcel")
          : currentProgress === "out_for_delivery" ? (locale === "bn" ? "ডেলিভারির পথে" : "Out for delivery")
            : currentProgress.replaceAll("_", " ")}
    </p>}
    {isInTransit && <>
      {trackingError && <p className="form-error" role="alert">{trackingError}</p>}
      {snapshot?.courierLocation
        ? <section className="customer-order-live-map" aria-label={locale === "bn" ? "লাইভ ডেলিভারি ম্যাপ" : "Live delivery map"}>
          <p className="subtle">{locale === "bn" ? "কুরিয়ারের অবস্থান প্রায় প্রতি ১০ সেকেন্ডে আপডেট হয়।" : "Courier location refreshes about every 10 seconds."}</p>
          <span className="delivery-map-legend">
            <i className="delivery-map-dot is-staff" /> {locale === "bn" ? "কুরিয়ার" : "Courier"}
            <i className="delivery-map-dot is-order" /> {locale === "bn" ? "ডেলিভারি ঠিকানা" : "Delivery address"}
          </span>
          <DeliveryMap points={points} label={locale === "bn" ? "কুরিয়ার ও ডেলিভারি ঠিকানার মানচিত্র" : "Map of courier and delivery address"} />
        </section>
        : !trackingError && <p className="delivery-meta">{locale === "bn" ? "কুরিয়ার বরাদ্দ ও location sharing চালু হলে live map দেখা যাবে।" : "The live map will appear when a courier is assigned and sharing location."}</p>}
    </>}
  </section>;
}
