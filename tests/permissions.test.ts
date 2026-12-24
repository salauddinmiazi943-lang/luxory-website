import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMIN_DASHBOARD_REGISTRY,
  ADMIN_PERMISSION_OPTIONS,
  hasRegisteredAdminFeature,
  hasRegisteredAdminPermission,
  type AdminSection,
} from "../src/lib/permissions";

type TestUser = {
  role: string;
  adminPermissions?: string[];
  adminSections?: AdminSection[];
  permissions?: string[];
};

const user = (adminPermissions: string[]): TestUser => ({ role: "admin", adminPermissions });
const allowed = (admin: TestUser, key: string) => hasRegisteredAdminPermission(admin, key);

test("registered permissions remain independent and control menu visibility", () => {
  const admin = user(["products.add", "messages.view"]);

  assert.equal(allowed(admin, "products.add"), true);
  assert.equal(allowed(admin, "products.view"), false);
  assert.equal(allowed(admin, "products.edit"), false);
  assert.equal(allowed(admin, "products.delete"), false);
  assert.equal(hasRegisteredAdminFeature(admin, "products"), true);
  assert.equal(hasRegisteredAdminFeature(admin, "categories"), false);
  assert.equal(hasRegisteredAdminFeature(admin, "sms_settings"), false);
  assert.equal(allowed(admin, "messages.view"), true);
  assert.equal(allowed(admin, "messages.delete"), false);
  assert.equal(allowed(admin, "sms_settings.edit"), false);
});

test("at least ten independently selected grants are authorized only when explicitly stored", () => {
  const grants = [
    "overview.view",
    "categories.view",
    "categories.add",
    "categories.edit",
    "categories.delete",
    "banners.view",
    "banners.add",
    "products.view",
    "products.add",
    "products.edit",
    "products.delete",
    "customer_orders.view",
    "customer_orders.manage",
  ];
  const admin = user(grants);
  for (const grant of grants) assert.equal(allowed(admin, grant), true, grant);
  assert.equal(allowed(admin, "banners.edit"), false);
  assert.equal(allowed(admin, "customer_orders.delete"), false);
  assert.equal(allowed(user([]), "products.add"), false);
});

test("legacy grouped and section permissions keep their former broad access", () => {
  assert.equal(allowed({ role: "admin", permissions: ["manage_products"] }, "products.add"), true);
  assert.equal(allowed({ role: "admin", permissions: ["manage_products"] }, "products.edit"), true);
  assert.equal(allowed({ role: "admin", adminSections: ["products"] }, "products.delete"), true);
  assert.equal(allowed({ role: "admin", adminSections: ["view_customer_orders"] }, "customer_orders.view"), true);
  assert.equal(allowed({ role: "admin", adminSections: ["view_customer_orders"] }, "customer_orders.manage"), false);
  assert.equal(allowed({ role: "admin", adminSections: ["manage_customer_orders"] }, "customer_orders.manage"), true);
  assert.equal(allowed({ role: "admin", adminSections: ["sms_settings"] }, "sms_settings.edit"), true);
  assert.equal(allowed({ role: "admin", permissions: ["manage_bookings"] }, "sms_settings.view"), true);
});

test("super-admin bypasses delegated grants but account roles cannot access them", () => {
  assert.equal(allowed({ role: "super_admin" }, "products.delete"), true);
  assert.equal(allowed({ role: "vendor", adminPermissions: ["products.add"] }, "products.add"), false);
  assert.equal(allowed({ role: "customer", adminPermissions: ["products.add"] }, "products.add"), false);
  assert.equal(allowed(user([]), "admin_users.view"), false);
});

test("registry drives selectable grants and excludes protected/account-only tabs", () => {
  assert.ok(ADMIN_PERMISSION_OPTIONS.length >= 10);
  assert.equal(new Set(ADMIN_PERMISSION_OPTIONS.map(({ id }) => id)).size, ADMIN_PERMISSION_OPTIONS.length);
  assert.ok(ADMIN_PERMISSION_OPTIONS.some(({ id }) => id === "products.add"));
  assert.ok(ADMIN_PERMISSION_OPTIONS.some(({ id }) => id === "products.edit"));
  assert.equal(ADMIN_PERMISSION_OPTIONS.some(({ id }) => id.startsWith("admin_users.")), false);
  assert.equal(ADMIN_DASHBOARD_REGISTRY.find(({ key }) => key === "admin_users")?.superAdminOnly, true);
  assert.equal(ADMIN_DASHBOARD_REGISTRY.find(({ key }) => key === "password")?.accountOnly, true);
});
