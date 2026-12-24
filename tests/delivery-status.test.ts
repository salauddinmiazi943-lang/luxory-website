import assert from "node:assert/strict";
import test from "node:test";
import {
  canAdminAdvanceDeliveryProgress,
  customerDeliveryStep,
  shouldShowAdminOutForDelivery,
} from "../src/lib/delivery-status";

test("admin can move shipped orders to out for delivery and delivered", () => {
  assert.equal(canAdminAdvanceDeliveryProgress("assigned", "out_for_delivery"), true);
  assert.equal(canAdminAdvanceDeliveryProgress("picked_up", "out_for_delivery"), true);
  assert.equal(canAdminAdvanceDeliveryProgress("out_for_delivery", "out_for_delivery"), false);
  assert.equal(canAdminAdvanceDeliveryProgress("delivered", "out_for_delivery"), false);
});

test("customer tracking reaches the out-for-delivery step before delivered", () => {
  assert.equal(customerDeliveryStep("shipped", "assigned"), 2);
  assert.equal(customerDeliveryStep("shipped", "picked_up"), 2);
  assert.equal(customerDeliveryStep("shipped", "out_for_delivery"), 3);
  assert.equal(customerDeliveryStep("shipped", "delivered"), 4);
});

test("admin out-for-delivery button renders without assignment or progress", () => {
  assert.equal(shouldShowAdminOutForDelivery("shipped", undefined), true);
  assert.equal(shouldShowAdminOutForDelivery("shipped", "assigned"), true);
  assert.equal(shouldShowAdminOutForDelivery("shipped", "picked_up"), true);
  assert.equal(shouldShowAdminOutForDelivery("shipped", "out_for_delivery"), false);
  assert.equal(shouldShowAdminOutForDelivery("pending", undefined), false);
});
