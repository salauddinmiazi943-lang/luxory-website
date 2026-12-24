export const ADMIN_PERMISSIONS = [
  "manage_categories",
  "manage_banners",
  "manage_products",
  "manage_featured",
  "manage_offers",
  "manage_announcements",
  "view_bookings",
  "manage_bookings",
  "manage_delivery_staff",
  "manage_vendors",
  "view_messages",
] as const;

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

export const ADMIN_SECTIONS = [
  "overview",
  "categories",
  "banners",
  "homepage_content",
  "whatsapp_settings",
  "products",
  "product_recycle_bin",
  "product_reviews",
  "featured_products",
  "offers",
  "announcements",
  "stock_movements",
  "shipping_payment",
  "sms_settings",
  "bkash_payments",
  "view_customer_orders",
  "manage_customer_orders",
  "reseller_orders",
  "wholesaler_orders",
  "delivery_staff",
  "vendor_applications",
  "reseller_applications",
  "wholesaler_applications",
  "messages",
] as const;

export type AdminSection = (typeof ADMIN_SECTIONS)[number];

export const ADMIN_SECTION_OPTIONS: [AdminSection, string, string][] = [
  ["overview", "Overview", "View dashboard summary cards."],
  ["categories", "Categories", "Add and manage product categories and colours."],
  ["banners", "Banners", "Create and manage homepage banners."],
  ["homepage_content", "Homepage Content", "Edit homepage promotions and campaign content."],
  ["whatsapp_settings", "WhatsApp Settings", "Manage product contact and WhatsApp details."],
  ["products", "Products", "Add, edit and manage products."],
  ["product_recycle_bin", "Product Recycle Bin", "View and restore deleted products; permanent deletion stays super-admin only."],
  ["product_reviews", "Product reviews", "Review customer product comments and replies."],
  ["featured_products", "Featured products", "Choose which products are featured."],
  ["offers", "Offers", "Create and manage offers and offer categories."],
  ["announcements", "Announcements", "Create and manage announcement messages."],
  ["stock_movements", "Stock movements", "View product stock movement history."],
  ["shipping_payment", "Shipping & Payment", "Change shipping charges and checkout payment methods."],
  ["sms_settings", "SMS Settings", "Manage SMS OTP verification and BulkSMSBD configuration."],
  ["bkash_payments", "bKash payments", "Review, verify or reject manual payment submissions."],
  ["view_customer_orders", "Customer Orders (view only)", "View customer orders without changing them."],
  ["manage_customer_orders", "Customer Orders (manage)", "Update orders, assign delivery and manage delivery reviews."],
  ["reseller_orders", "Reseller Orders", "View and manage reseller trade-order requests."],
  ["wholesaler_orders", "Wholesaler Orders", "View and manage wholesaler trade-order requests."],
  ["delivery_staff", "Delivery staff", "Create and manage delivery staff accounts."],
  ["vendor_applications", "Vendor applications", "Review and decide vendor applications."],
  ["reseller_applications", "Reseller Applications", "Review and decide reseller applications."],
  ["wholesaler_applications", "Wholesaler Applications", "Review and decide wholesaler applications."],
  ["messages", "Messages", "Read, mark and delete customer contact messages."],
];

const action = (id: string, label: string, details: string) => ({ id, label, details });

type AdminDashboardFeature = {
  key: string;
  label: string;
  section?: AdminSection;
  group: "workspace" | "settings" | "account";
  details: string;
  superAdminOnly?: boolean;
  accountOnly?: boolean;
  actions: readonly ReturnType<typeof action>[];
};

export const ADMIN_DASHBOARD_REGISTRY: readonly AdminDashboardFeature[] = [
  { key: "overview", label: "Overview", section: "overview", group: "workspace", details: "Dashboard summary cards.", actions: [action("view", "View", "View summary cards.")] },
  { key: "categories", label: "Categories", section: "categories", group: "workspace", details: "Product categories and colours.", actions: [action("view", "View", "View categories."), action("add", "Add", "Create categories."), action("edit", "Edit", "Edit or reorder categories."), action("delete", "Delete", "Archive or delete categories.")] },
  { key: "banners", label: "Banners", section: "banners", group: "workspace", details: "Homepage banners.", actions: [action("view", "View", "View banners."), action("add", "Add", "Create banners."), action("edit", "Edit", "Edit banners."), action("delete", "Delete", "Delete banners.")] },
  { key: "homepage_content", label: "Homepage Content", section: "homepage_content", group: "settings", details: "Homepage promotions and campaign content.", actions: [action("view", "View", "View homepage content."), action("edit", "Edit", "Edit homepage content.")] },
  { key: "whatsapp_settings", label: "WhatsApp Settings", section: "whatsapp_settings", group: "settings", details: "Product contact and WhatsApp details.", actions: [action("view", "View", "View contact settings."), action("edit", "Edit", "Change contact settings.")] },
  { key: "products", label: "Products", section: "products", group: "workspace", details: "Product catalogue.", actions: [action("view", "View", "View products."), action("add", "Add", "Add products."), action("edit", "Edit", "Edit products."), action("delete", "Delete", "Move products to the recycle bin."), action("approve", "Approve", "Approve or unapprove products.")] },
  { key: "product_recycle_bin", label: "Product Recycle Bin", section: "product_recycle_bin", group: "settings", details: "Deleted products.", actions: [action("view", "View", "View deleted products."), action("restore", "Restore", "Restore deleted products.")] },
  { key: "product_reviews", label: "Product reviews", section: "product_reviews", group: "workspace", details: "Customer product comments and replies.", actions: [action("view", "View", "View reviews."), action("reply", "Reply", "Reply to reviews."), action("delete", "Delete", "Delete reviews.")] },
  { key: "featured_products", label: "Featured products", section: "featured_products", group: "workspace", details: "Featured product selection.", actions: [action("view", "View", "View featured-product controls."), action("edit", "Edit", "Change featured status.")] },
  { key: "offers", label: "Offers", section: "offers", group: "settings", details: "Offers and offer categories.", actions: [action("view", "View", "View offers."), action("add", "Add", "Create offers."), action("edit", "Edit", "Edit offers."), action("delete", "Delete", "Delete offers.")] },
  { key: "announcements", label: "Announcements", section: "announcements", group: "workspace", details: "Announcement messages.", actions: [action("view", "View", "View announcements."), action("add", "Add", "Create announcements."), action("edit", "Edit", "Edit announcements."), action("delete", "Delete", "Delete announcements.")] },
  { key: "stock_movements", label: "Stock movements", section: "stock_movements", group: "settings", details: "Product stock movement history.", actions: [action("view", "View", "View stock movement history.")] },
  { key: "shipping_payment", label: "Shipping & Payment", section: "shipping_payment", group: "settings", details: "Shipping charges and checkout payment methods.", actions: [action("view", "View", "View shipping and payment settings."), action("edit", "Edit", "Change shipping and payment settings.")] },
  { key: "sms_settings", label: "SMS Settings", section: "sms_settings", group: "settings", details: "SMS OTP and BulkSMSBD configuration.", actions: [action("view", "View", "View SMS verification settings."), action("edit", "Edit", "Change SMS verification settings.")] },
  { key: "bkash_payments", label: "bKash payments", section: "bkash_payments", group: "settings", details: "Manual payment submissions.", actions: [action("view", "View", "View payment submissions."), action("verify", "Verify", "Verify or reject payment submissions.")] },
  { key: "customer_orders", label: "Customer Orders", section: "view_customer_orders", group: "workspace", details: "Customer orders.", actions: [action("view", "View", "View customer orders."), action("manage", "Manage", "Update orders and manage delivery."), action("delete", "Delete", "Archive customer orders.")] },
  { key: "reseller_orders", label: "Reseller Orders", section: "reseller_orders", group: "workspace", details: "Reseller trade-order requests.", actions: [action("view", "View", "View reseller orders."), action("manage", "Manage", "Update reseller orders.")] },
  { key: "wholesaler_orders", label: "Wholesaler Orders", section: "wholesaler_orders", group: "workspace", details: "Wholesaler trade-order requests.", actions: [action("view", "View", "View wholesaler orders."), action("manage", "Manage", "Update wholesaler orders.")] },
  { key: "delivery_staff", label: "Delivery staff", section: "delivery_staff", group: "settings", details: "Delivery staff accounts.", actions: [action("view", "View", "View delivery staff."), action("add", "Add", "Create delivery staff accounts."), action("edit", "Edit", "Update delivery staff accounts.")] },
  { key: "vendor_applications", label: "Vendor applications", section: "vendor_applications", group: "workspace", details: "Vendor applications.", actions: [action("view", "View", "View vendor applications."), action("manage", "Manage", "Approve, reject, or remove vendor applications.")] },
  { key: "reseller_applications", label: "Reseller Applications", section: "reseller_applications", group: "workspace", details: "Reseller applications.", actions: [action("view", "View", "View reseller applications."), action("manage", "Manage", "Approve, reject, or remove reseller applications.")] },
  { key: "wholesaler_applications", label: "Wholesaler Applications", section: "wholesaler_applications", group: "workspace", details: "Wholesaler applications.", actions: [action("view", "View", "View wholesaler applications."), action("manage", "Manage", "Approve, reject, or remove wholesaler applications.")] },
  { key: "messages", label: "Messages", section: "messages", group: "settings", details: "Customer contact messages.", actions: [action("view", "View", "View messages."), action("edit", "Edit", "Mark messages read or unread."), action("delete", "Delete", "Delete messages.")] },
  { key: "approved_vendors", label: "Approved Vendors", group: "workspace", superAdminOnly: true, details: "Super-admin-only vendor controls.", actions: [] },
  { key: "admin_users", label: "Admin users", group: "settings", superAdminOnly: true, details: "Super-admin-only sub-admin management.", actions: [] },
  { key: "coin_reward_settings", label: "Coin & Reward Settings", group: "settings", superAdminOnly: true, details: "Super-admin-only platform settings.", actions: [] },
  { key: "rewards_monitor", label: "Rewards & Vouchers Monitor", group: "workspace", superAdminOnly: true, details: "Super-admin-only rewards monitoring.", actions: [] },
  { key: "password", label: "Password", group: "account", accountOnly: true, details: "Change the current account password.", actions: [] },
  { key: "profile", label: "Profile", group: "account", accountOnly: true, details: "Manage the current account profile.", actions: [] },
] as const;

export const ADMIN_PERMISSION_OPTIONS = ADMIN_DASHBOARD_REGISTRY.flatMap((feature) =>
  feature.actions.map((grant) => ({
    id: `${feature.key}.${grant.id}`,
    featureKey: feature.key,
    label: `${feature.label} — ${grant.label}`,
    details: grant.details,
  })),
);

const ADMIN_PERMISSION_KEY_SET = new Set(ADMIN_PERMISSION_OPTIONS.map(({ id }) => id));

export function isAdminPermissionKey(value: string): boolean {
  return ADMIN_PERMISSION_KEY_SET.has(value);
}

export function adminPermissionKey(featureKey: string, actionId: string): string {
  return `${featureKey}.${actionId}`;
}

export function adminFeatureForSection(section: AdminSection) {
  return ADMIN_DASHBOARD_REGISTRY.find((feature) => feature.section === section);
}

export function hasRegisteredAdminPermission(
  user: { role: string; adminPermissions?: string[]; adminSections?: AdminSection[]; permissions?: string[] },
  permissionKey: string,
): boolean {
  if (user.role === "super_admin") return true;
  if (user.role !== "admin") return false;
  if (user.adminPermissions !== undefined) return user.adminPermissions.includes(permissionKey);

  const option = ADMIN_PERMISSION_OPTIONS.find(({ id }) => id === permissionKey);
  if (!option) return false;
  const feature = ADMIN_DASHBOARD_REGISTRY.find((entry) => entry.key === option.featureKey);
  if (!feature?.section) return false;
  if (user.adminSections !== undefined) {
    if (feature.section === "view_customer_orders") {
      const needsManage = option.id === "customer_orders.manage" || option.id === "customer_orders.delete";
      return needsManage
        ? user.adminSections.includes("manage_customer_orders")
        : user.adminSections.includes("view_customer_orders") || user.adminSections.includes("manage_customer_orders");
    }
    return user.adminSections.includes(feature.section);
  }
  if (feature.section === "view_customer_orders" && (option.id === "customer_orders.manage" || option.id === "customer_orders.delete")) {
    return (user.permissions ?? []).includes("manage_bookings");
  }
  return legacyPermissionsForSection(feature.section).some((permission) => (user.permissions ?? []).includes(permission));
}

export function hasRegisteredAdminFeature(
  user: { role: string; adminPermissions?: string[]; adminSections?: AdminSection[]; permissions?: string[] },
  featureKey: string,
): boolean {
  if (user.role === "super_admin") return true;
  const feature = ADMIN_DASHBOARD_REGISTRY.find((entry) => entry.key === featureKey);
  return Boolean(feature?.actions.some((grant) =>
    hasRegisteredAdminPermission(user, adminPermissionKey(featureKey, grant.id)),
  ));
}

const LEGACY_PERMISSIONS_BY_SECTION: Partial<Record<AdminSection, AdminPermission[]>> = {
  categories: ["manage_categories"],
  banners: ["manage_banners"],
  homepage_content: ["manage_banners"],
  whatsapp_settings: ["manage_products"],
  products: ["manage_products"],
  product_recycle_bin: ["manage_products"],
  product_reviews: ["manage_products"],
  featured_products: ["manage_featured"],
  offers: ["manage_offers"],
  announcements: ["manage_announcements"],
  stock_movements: ["manage_products"],
  shipping_payment: ["manage_bookings"],
  sms_settings: ["manage_bookings"],
  bkash_payments: ["manage_bookings"],
  view_customer_orders: ["view_bookings", "manage_bookings"],
  manage_customer_orders: ["manage_bookings"],
  reseller_orders: ["manage_vendors"],
  wholesaler_orders: ["manage_vendors"],
  delivery_staff: ["manage_delivery_staff"],
  vendor_applications: ["manage_vendors"],
  reseller_applications: ["manage_vendors"],
  wholesaler_applications: ["manage_vendors"],
  messages: ["view_messages"],
};

const LEGACY_DEFAULT_SECTION: Partial<Record<AdminPermission, AdminSection>> = {
  manage_categories: "categories",
  manage_banners: "banners",
  manage_products: "products",
  manage_featured: "featured_products",
  manage_offers: "offers",
  manage_announcements: "announcements",
  view_bookings: "view_customer_orders",
  manage_bookings: "manage_customer_orders",
  manage_delivery_staff: "delivery_staff",
  manage_vendors: "vendor_applications",
  view_messages: "messages",
};

export function legacyPermissionsForSection(section: AdminSection) {
  return LEGACY_PERMISSIONS_BY_SECTION[section] ?? [];
}

export function legacySectionsForPermissions(permissions: string[]) {
  return ADMIN_SECTION_OPTIONS
    .map(([section]) => section)
    .filter((section) => section === "overview" || legacyPermissionsForSection(section).some((permission) => permissions.includes(permission)));
}

export function sectionForLegacyPermission(permission: string) {
  return LEGACY_DEFAULT_SECTION[permission as AdminPermission];
}
