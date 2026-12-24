export type DeliveryProgress = "assigned" | "picked_up" | "out_for_delivery" | "delivered" | "failed";

export function shouldShowAdminOutForDelivery(orderStatus?: string, progress?: DeliveryProgress | string) {
  return (orderStatus === "shipped" || orderStatus === "failed")
    && (!progress || progress === "assigned" || progress === "picked_up");
}

export function canAdminAdvanceDeliveryProgress(current: DeliveryProgress | undefined, next: DeliveryProgress) {
  const from = current ?? "assigned";
  const transitions: Record<DeliveryProgress, DeliveryProgress[]> = {
    assigned: ["picked_up", "out_for_delivery"],
    picked_up: ["out_for_delivery"],
    out_for_delivery: [],
    delivered: [],
    failed: ["picked_up"],
  };
  return transitions[from]?.includes(next) ?? false;
}

export function customerDeliveryStep(status: string, progress?: DeliveryProgress | string) {
  if (status === "delivered" || progress === "delivered") return 4;
  if (status === "failed" || progress === "failed" || progress === "out_for_delivery") return 3;
  if (status === "shipped" || status === "partially_delivered"
    || progress === "assigned" || progress === "picked_up") return 2;
  if (status === "confirmed") return 1;
  return 0;
}
