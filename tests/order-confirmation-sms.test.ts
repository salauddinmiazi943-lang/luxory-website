import assert from "node:assert/strict";
import test from "node:test";
import { renderOrderConfirmationMessage } from "../src/lib/order-confirmation-sms";

test("order confirmation template fills order number and total placeholders", () => {
  const message = renderOrderConfirmationMessage(
    "ধন্যবাদ, অর্ডার #{orderNumber} নিশ্চিত। মোট টাকা ৳{total}. পুনরায় #{orderNumber}",
    "A1B2C3D4",
    "1,250",
  );

  assert.equal(message, "ধন্যবাদ, অর্ডার #A1B2C3D4 নিশ্চিত। মোট টাকা ৳1,250. পুনরায় #A1B2C3D4");
});
