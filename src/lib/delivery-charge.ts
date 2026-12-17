export const DEFAULT_INSIDE_DHAKA_CHARGE = 0;
export const DEFAULT_OUTSIDE_DHAKA_CHARGE = 0;
export const DEFAULT_FREE_DELIVERY_THRESHOLD = 0;

export type DeliveryRuleConfig = {
  deliveryChargeEnabled: boolean;
  insideDhakaCharge: number;
  outsideDhakaCharge: number;
  freeDeliveryEnabled: boolean;
  freeDeliveryThreshold: number;
};

export async function resolveDeliveryRuleConfig(): Promise<DeliveryRuleConfig> {
  return {
    deliveryChargeEnabled: false,
    insideDhakaCharge: 0,
    outsideDhakaCharge: 0,
    freeDeliveryEnabled: false,
    freeDeliveryThreshold: 0,
  };
}

export function calculateDeliveryCharge(_config: DeliveryRuleConfig, _subtotal: number, _area: "inside_dhaka" | "outside_dhaka") {
  void _config;
  void _subtotal;
  void _area;
  return 0;
}

export async function resolveDefaultDeliveryCharge() {
  const config = await resolveDeliveryRuleConfig();
  return config.insideDhakaCharge;
}
