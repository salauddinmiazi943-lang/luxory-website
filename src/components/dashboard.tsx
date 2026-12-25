"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ChevronDown, Home } from "lucide-react";
import { PasswordInput } from "@/components/password-input";
import { uploadToCloudinary } from "@/lib/cloudinary-client";
import { productUnits, quantityStep, unitLabel, type ProductUnit } from "@/lib/product-units";
import { categoryProductPreset } from "@/lib/category-product-options";
import { VARIANT_TEMPLATE_KEYS, variantTemplateForKey, resolveVariantTemplate } from "@/lib/variant-templates";
import { shouldShowAdminOutForDelivery } from "@/lib/delivery-status";
import { ProductEditor } from "@/components/product-editor";
import { ProductImageCropQueue } from "@/components/product-image-crop-dialog";
import { DeliveryStaffManager } from "@/components/delivery-staff-manager";
import { AdminTradeRequests } from "@/components/admin-trade-requests";
import { VendorPermissionsManager } from "@/components/vendor-permissions-manager";
import { AdminHomepageContent } from "@/components/admin-homepage-content";
import { OfferManager } from "@/components/offer-manager";
import { AdminWhatsAppSettings } from "@/components/admin-whatsapp-settings";
import { AdminSmsSettings } from "@/components/admin-sms-settings";
import { AdminDeliveryTracking } from "@/components/admin-delivery-tracking";
import { isVideoMediaUrl } from "@/lib/media";
import { productImageUrl } from "@/lib/cloudinary-image";
import {
  ADMIN_DASHBOARD_REGISTRY,
  ADMIN_PERMISSION_OPTIONS,
  hasRegisteredAdminFeature,
  hasRegisteredAdminPermission,
  legacyPermissionsForSection,
  legacySectionsForPermissions,
  sectionForLegacyPermission,
  type AdminSection,
} from "@/lib/permissions";
import { ImageUploadSettings } from "@/components/image-upload-settings";
import {
  DEFAULT_IMAGE_OPTIMIZATION_SETTINGS,
  DEFAULT_PRODUCT_IMAGE_OPTIMIZATION_SETTINGS,
  formatFileSize,
  optimizeImage,
  type ImageOptimizationSettings,
} from "@/lib/image-optimization";

type UserInfo = {
  id: string; name: string; email: string; role: string; permissions: string[];
  adminSections?: AdminSection[]; adminPermissions?: string[];
};
type Item = Record<string, unknown> & {
  _id: string; status?: string; title?: { en?: string; bn?: string }; name?: { en?: string; bn?: string };
  description?: { en?: string; bn?: string }; productDetails?: string; subtitle?: { en?: string; bn?: string };
  slug?: string; price?: number; discountPrice?: number; stock?: number; availability?: "in_stock" | "out_of_stock" | "preorder"; featured?: boolean; active?: boolean;
  image?: string; media?: string[]; link?: string; order?: number; vendor?: string | { _id: string; name?: string; shopName?: string };
  category?: string | { _id: string; name?: { en?: string; bn?: string } }; parentCategory?: string | null; archived?: boolean; images?: string[]; total?: number;
  approved?: boolean; customerInfo?: { name?: string; phone?: string; address?: string; notes?: string; division?: string; district?: string; upazila?: string; union?: string; area?: string; location?: { latitude: number; longitude: number } };
  createdByName?: string; createdByRole?: string; deletedByName?: string; deletedByRole?: string; deletedAt?: string; deletedActive?: boolean;
  customerName?: string; message?: string; rating?: number; adminReply?: string; createdAt?: string; repliedAt?: string;
  product?: string | { _id?: string; slug?: string; title?: { en?: string; bn?: string } };
  unit?: string; variants?: { _id?: string; label: string; colorHex?: string; price: number; originalPrice?: number; stock: number; sku?: string; availability?: "in_stock" | "out_of_stock" | "preorder"; images?: string[]; attributeValues?: Record<string, string | number | boolean | string[]> }[];
  maxProducts?: number; productsAdded?: number;
  items?: { _id?: string; productId?: string; variantId?: string; vendorId?: string; title: string; variantLabel?: string; unit?: string; unitPrice?: number; quantity: number; status: string }[];
  delivery?: {
    verificationStatus?: string; progress?: string; deliveredAt?: string; deliveredBy?: string; notes?: string;
    failedAt?: string; failedBy?: string; failedReason?: string;
    assignment?: { assignedTo: string; assignedBy: string; assignedAt: string };
    cod?: { due: number; collected: number; settled: number; discrepancy: number; collectedAt?: string; settledAt?: string };
    reports?: { _id: string; reason: string; details?: string; status: string }[];
    returns?: { _id: string; title: string; expectedQuantity: number; countedQuantity: number; status: string; condition?: string; receivedBy: string }[];
    handovers?: {
      _id: string; productId: string; variantId?: string; title: string; assignedTo: string; assignedQuantity: number;
      acceptedQuantity: number; deliveredQuantity: number; verifiedDeliveredQuantity: number; returnedQuantity: number;
      missingQuantity: number; disputedQuantity: number; codDue: number; codCollected: number; codSettled: number;
      codDisputed: number; acceptedAt?: string; settledAt?: string;
    }[];
  };
  deliveryAudit?: { orderId: string; actorId: string; actorRole: string; event: string; occurredAt: string; details?: string; hash: string; signature?: string }[];
  deliveryAuditValid?: boolean;
  deliveryAuditProtection?: "signed" | "hash-only";
};
type CategoryAttributeDefinition = {
  key: string;
  name: { en: string; bn?: string };
  type: "text" | "number" | "select" | "multiselect" | "boolean" | "colour";
  options?: { value: string; name: { en: string; bn?: string }; hex?: string }[];
  required?: boolean;
  displayOrder?: number;
  active?: boolean;
};
type Category = { _id: string; name: { en: string; bn: string }; slug: string; image?: string; variantTemplate?: string; parentCategory?: string | null; active?: boolean; archived?: boolean; order?: number; attributeDefinitions?: CategoryAttributeDefinition[] };
type VendorOption = { id: string; name: string; email: string };
type VendorProductAccess = {
  productAddEnabled: boolean;
  allowedCategoryIds: string[];
  deniedCategoryIds: string[];
  maxProducts: number;
  requireApproval: boolean;
  productCount: number;
};
type DeliveryStaffOption = { id: string; name: string; role: string };
type DeliveryAssigneeOption = { id: string; name: string; employeeId: string };
type ProductVariantDraft = { label: string; colorHex?: string; price: string; originalPrice?: string; stock: string; sku?: string; availability?: "in_stock" | "out_of_stock" | "preorder"; images?: string[]; attributeValues?: Record<string, string | number | boolean | string[]> };
const permissionOptions = ADMIN_PERMISSION_OPTIONS;
function sectionLabels(adminSections: unknown, legacyPermissions: unknown, adminPermissions?: unknown) {
  if (Array.isArray(adminPermissions)) {
    return permissionOptions.filter(({ id }) => adminPermissions.includes(id)).map(({ label }) => label);
  }
  const sections = Array.isArray(adminSections)
    ? adminSections
    : legacySectionsForPermissions(Array.isArray(legacyPermissions) ? legacyPermissions.map(String) : []);
  return ADMIN_DASHBOARD_REGISTRY
    .filter((feature) => feature.section && sections.includes(feature.section))
    .map((feature) => feature.label);
}
const statuses = ["pending", "confirmed", "shipped", "cancelled"];
const SETTINGS_MENU_ITEMS: string[] = ADMIN_DASHBOARD_REGISTRY
  .filter((feature) => feature.group === "settings")
  .map((feature) => feature.label);

const DASHBOARD_CACHE_TTL = 15_000;
const dashboardResponseCache = new Map<string, {
  storedAt: number;
  body: string;
  status: number;
  statusText: string;
  headers: [string, string][];
}>();

async function fetchDashboard(url: string, userId?: string, forceRefresh = false) {
  const cacheKey = userId ? `${userId}:${url}` : undefined;
  if (cacheKey && !forceRefresh) {
    const cached = dashboardResponseCache.get(cacheKey);
    if (cached && Date.now() - cached.storedAt < DASHBOARD_CACHE_TTL) {
      return new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers: cached.headers,
      });
    }
    if (cached) dashboardResponseCache.delete(cacheKey);
  }

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(15_000),
      ...(userId ? { cache: "no-store" as const } : {}),
    });
    if (cacheKey && response.status === 200) {
      const body = await response.clone().text();
      if (body.length <= 512_000) {
        dashboardResponseCache.set(cacheKey, {
          storedAt: Date.now(),
          body,
          status: response.status,
          statusText: response.statusText,
          headers: Array.from(response.headers.entries()),
        });
        if (dashboardResponseCache.size > 32) {
          const oldestKey = dashboardResponseCache.keys().next().value;
          if (oldestKey) dashboardResponseCache.delete(oldestKey);
        }
      }
    }
    return response;
  } catch (reason) {
    if (reason instanceof Error && reason.name === "TimeoutError") {
      throw new Error("The server took too long to respond. Check the database connection and try again.");
    }
    throw reason;
  }
}

type Json = Record<string, unknown>;

async function readJson(response: Response, label: string): Promise<Json> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Json;
  } catch {
    throw new Error(`Server returned an invalid response (${label}).`);
  }
}

function errorText(data: Json) {
  return typeof data.error === "string" ? data.error : "";
}

function toCount(value: unknown) {
  return typeof value === "number" ? value : 0;
}

function toCountRecord(data: Json) {
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(data)) if (typeof value === "number") out[key] = value;
  return out;
}

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function Dashboard({ kind }: { kind: "admin" | "vendor" }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [tab, setTab] = useState("Overview");
  const [workspaceSearch, setWorkspaceSearch] = useState("");
  const [settingsExpanded, setSettingsExpanded] = useState<boolean | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [vendors, setVendors] = useState<VendorOption[]>([]);
  const [vendorProductAccess, setVendorProductAccess] = useState<VendorProductAccess | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [overviewDetails, setOverviewDetails] = useState<Json>({});
  const [productRecyclePage, setProductRecyclePage] = useState(1);
  const [productRecyclePages, setProductRecyclePages] = useState(1);
  const [productRecycleTotal, setProductRecycleTotal] = useState(0);
  const [selectedDeletedProducts, setSelectedDeletedProducts] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [imageUploadInfo, setImageUploadInfo] = useState("");
  const [imageOptimizationSettings, setImageOptimizationSettings] = useState<ImageOptimizationSettings>(DEFAULT_IMAGE_OPTIMIZATION_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [image, setImage] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [pendingProductImages, setPendingProductImages] = useState<File[] | null>(null);
  const [bannerMedia, setBannerMedia] = useState<string[]>([]);
  const [productVariants, setProductVariants] = useState<ProductVariantDraft[]>([]);
  const [productAttributeValues, setProductAttributeValues] = useState<Record<string, string | number | boolean | string[]>>({});
  const [productUnit, setProductUnit] = useState<ProductUnit>("piece");
  const [selectedProductCategory, setSelectedProductCategory] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [categoryAttributes, setCategoryAttributes] = useState<CategoryAttributeDefinition[]>([]);
  const itemsCache = useRef<Map<string, Item[]>>(new Map());
  const router = useRouter();

  const [showAddForm, setShowAddForm] = useState(false);
  const [newOffer, setNewOffer] = useState<{
    title: { en: string; bn: string };
    subtitle: { en: string; bn: string };
    link: string;
    order: number;
    active: boolean;
    image: string;
  }>({
    title: { en: "", bn: "" },
    subtitle: { en: "", bn: "" },
    link: "/products",
    order: 0,
    active: true,
    image: "",
  });

  const hasSection = useCallback((section: AdminSection) => {
    if (user?.role === "super_admin") return true;
    if (user?.role !== "admin") return false;
    if (user.adminPermissions !== undefined) {
      const featureKey = section === "manage_customer_orders"
        ? "customer_orders"
        : ADMIN_DASHBOARD_REGISTRY.find((feature) => feature.section === section)?.key;
      return featureKey ? hasRegisteredAdminFeature(user, featureKey) : false;
    }
    if (user.adminSections !== undefined) return user.adminSections.includes(section);
    if (section === "overview") return true;
    return legacyPermissionsForSection(section).some((permission) => user.permissions.includes(permission));
  }, [user]);
  const can = useCallback((permission: string) => {
    if (user?.role === "super_admin") return true;
    if (user?.role !== "admin") return false;
    if (permission.includes(".")) return hasRegisteredAdminPermission(user, permission);
    if (user.adminPermissions !== undefined) {
      const legacyGrant: Record<string, string> = { manage_bookings: "customer_orders.manage" };
      const registeredGrant = legacyGrant[permission];
      return registeredGrant ? hasRegisteredAdminPermission(user, registeredGrant) : false;
    }
    if (user.adminSections !== undefined) {
      const section = sectionForLegacyPermission(permission);
      return section ? hasSection(section) : false;
    }
    return user.permissions.includes(permission);
  }, [user, hasSection]);
  const menu = useMemo(() => {
    if (!user) return [];
    if (user.role === "vendor") return ["Overview", "My products", "My bookings", "Password", "Profile"];
    return ADMIN_DASHBOARD_REGISTRY
      .filter((feature) => {
        if (feature.accountOnly) return true;
        if (feature.superAdminOnly) return user.role === "super_admin";
        return hasRegisteredAdminFeature(user, feature.key);
      })
      .map((feature) => feature.label);
  }, [user]);
  const filteredMenu = useMemo(() => {
    const query = workspaceSearch.trim().toLocaleLowerCase();
    return query ? menu.filter((item) => item.toLocaleLowerCase().includes(query)) : menu;
  }, [menu, workspaceSearch]);
  const groupedSettingsMenu = kind === "admin"
    ? SETTINGS_MENU_ITEMS.filter((item) => filteredMenu.includes(item))
    : [];
  const workspaceMenu = filteredMenu.filter((item) => kind !== "admin" || !SETTINGS_MENU_ITEMS.includes(item));
  const settingsDefaultOpen = kind === "admin" && user?.role === "admin" && groupedSettingsMenu.length > 0;
  const settingsOpen = (settingsExpanded ?? settingsDefaultOpen) || Boolean(workspaceSearch.trim() && groupedSettingsMenu.length);
  const activeTableFeature = ADMIN_DASHBOARD_REGISTRY.find((feature) => feature.label === tab);
  const canViewTable = (user?.role === "vendor" && tab === "My products")
    || !activeTableFeature?.actions.length
    || can(`${activeTableFeature.key}.view`);

  const load = useCallback(async (target: string, forceRefresh = false) => {
    setError(""); setNotice("");
    if (kind === "admin" && user?.role === "admin") {
      const feature = ADMIN_DASHBOARD_REGISTRY.find((entry) => entry.label === target);
      if (feature?.actions.length && !hasRegisteredAdminPermission(user, `${feature.key}.view`)) {
        setItems([]);
        setLoading(false);
        return;
      }
    }
    const cached = target === "Product Recycle Bin" || target === "Customer Orders" ? undefined : itemsCache.current.get(target);
    if (cached) { setItems(cached); setLoading(false); } else { setLoading(true); }
    try {
      if (target === "Overview") {
        if (kind === "admin") {
          const response = await fetchDashboard("/api/admin/summary", user?.id, forceRefresh);
          const data = await readJson(response, "summary");
          if (!response.ok) throw new Error(errorText(data) || "Could not load dashboard");
          setCounts(toCountRecord(data));
          setOverviewDetails(data);
        } else {
          const [products, orders] = await Promise.all([
            fetchDashboard("/api/products?limit=1", user?.id, forceRefresh),
            fetchDashboard("/api/orders", user?.id, forceRefresh),
          ]);
          const productData = await readJson(products, "products").catch((): Json => ({}));
          const orderData = await readJson(orders, "orders").catch((): Json => ({}));
          setCounts({ products: toCount(productData.total), bookings: Array.isArray(orderData.items) ? orderData.items.length : 0 });
        }
        setItems([]);
        return;
      }
      if (target === "Profile") { setItems([]); return; }
      if (target === "Password") { setItems([]); return; }
      if (target === "Approved Vendors") { setItems([]); return; }
      if (target === "Homepage Content") { setItems([]); return; }
      if (target === "WhatsApp Settings") { setItems([]); return; }
      if (target === "Categories") {
        const response = await fetchDashboard("/api/categories?all=true", user?.id, forceRefresh);
        const data = await readJson(response, "categories");
        if (!response.ok) throw new Error(errorText(data) || "Could not load categories");
        const list = Array.isArray(data.items) ? (data.items as Category[]) : [];
        setCategories(list); itemsCache.current.set(target, list as unknown as Item[]); setItems(list as unknown as Item[]); return;
      }
      const endpoints: Record<string, string> = {
        Banners: "/api/banners?all=true", Products: "/api/products?all=true&limit=100",
        "Product Recycle Bin": `/api/products/recycle-bin?page=${productRecyclePage}&limit=50`,
        "My products": "/api/products?all=true&limit=100", "Featured products": "/api/products?all=true&limit=100",
        Offers: "/api/offers?all=true", Announcements: "/api/announcements?all=true", Bookings: "/api/orders", "Customer Orders": "/api/orders", "My bookings": "/api/orders",
        "Vendor applications": "/api/vendor-applications", "Reseller & Wholesaler applications": "/api/vendor-applications", "Reseller Applications": "/api/vendor-applications", "Wholesaler Applications": "/api/vendor-applications",
        Messages: "/api/contact", "Admin users": "/api/admin/users",
        "Delivery staff": "/api/admin/delivery-staff/accounts",
        "Product reviews": "/api/admin/product-comments",
      };
      const response = await fetchDashboard(endpoints[target] ?? "", user?.id, forceRefresh);
      const _safeText_data = await response.text(); let data: { items?: Item[]; error?: string; total?: number; pages?: number } = {};
      try { data = _safeText_data ? JSON.parse(_safeText_data) : {}; } catch { data = { error: _safeText_data?.startsWith("<") ? "Server returned an invalid response." : "Invalid server response" }; }
      if (!response.ok) throw new Error(data.error || "Could not load this section");
      if (target === "Product Recycle Bin") {
        const pages = Math.max(1, data.pages ?? 1);
        setProductRecycleTotal(data.total ?? 0);
        setProductRecyclePages(pages);
        if (productRecyclePage > pages) {
          setProductRecyclePage(pages);
          return;
        }
      } else {
        itemsCache.current.set(target, data.items ?? []);
      }
      setItems(data.items ?? []);
      if (target === "Products" || target === "My products") {
        if (kind === "vendor") {
          const permissionResponse = await fetchDashboard("/api/vendor/product-permissions", user?.id, forceRefresh);
          const permissionData = await readJson(permissionResponse, "vendor product permissions");
          const permissions = permissionData.permissions;
          if (!permissionResponse.ok) throw new Error(errorText(permissionData) || "Could not load vendor product permissions");
          if (
            !isRecord(permissions)
            || typeof permissions.productAddEnabled !== "boolean"
            || !isStringArray(permissions.allowedCategoryIds)
            || !isStringArray(permissions.deniedCategoryIds)
            || typeof permissions.maxProducts !== "number"
            || typeof permissions.requireApproval !== "boolean"
            || typeof permissionData.productCount !== "number"
            || !Array.isArray(permissionData.categories)
          ) throw new Error("Vendor product permissions response is invalid");
          const allowedCategoryIds = permissions.allowedCategoryIds;
          const deniedCategoryIds = permissions.deniedCategoryIds;
          setCategories(permissionData.categories as Category[]);
          setVendorProductAccess({
            productAddEnabled: permissions.productAddEnabled,
            allowedCategoryIds,
            deniedCategoryIds,
            maxProducts: permissions.maxProducts,
            requireApproval: permissions.requireApproval,
            productCount: permissionData.productCount,
          });
          setSelectedProductCategory((current) => permissions.productAddEnabled
            && allowedCategoryIds.includes(current)
            && !deniedCategoryIds.includes(current) ? current : "");
        } else {
          const [categoriesResponse, vendorsResponse] = await Promise.all([
            fetchDashboard("/api/categories?all=true", user?.id, forceRefresh),
            fetchDashboard("/api/admin/vendors", user?.id, forceRefresh),
          ]);
          try { if (categoriesResponse.ok) { const ct = await categoriesResponse.text(); setCategories((ct ? JSON.parse(ct) : {}).items ?? []); } } catch {}
          try { if (vendorsResponse.ok) { const vt = await vendorsResponse.text(); setVendors((vt ? JSON.parse(vt) : {}).items ?? []); } } catch {}
        }
      }
    } catch (reason) {
      setItems([]);
      setError(reason instanceof Error ? reason.message : "Could not load this section");
    } finally { setLoading(false); }
  }, [kind, productRecyclePage, user]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as unknown as { nav: (path: string) => void }).nav = (path: string) => {
        router.push(path);
      };
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    async function verifyAccess() {
      try {
        const response = await fetchDashboard("/api/auth/me");
        const _safeText_data = await response.text(); let data: { user?: UserInfo; error?: string } = {};
        try { data = _safeText_data ? JSON.parse(_safeText_data) : {}; } catch { data = { error: _safeText_data?.startsWith("<") ? "Server returned an invalid response." : "Invalid server response" }; }
        if (response.status === 401 || !data.user) {
          router.replace(kind === "admin" ? "/admin/login" : "/account");
          return;
        }
        if (!response.ok) throw new Error(data.error || "Could not verify access");
        if (kind === "admin" && data.user.role !== "super_admin" && data.user.role !== "admin") {
          router.replace("/admin/login?error=unauthorized");
          return;
        }
        if (active) {
          if (kind === "admin" && data.user.role === "admin") {
            if (!hasRegisteredAdminFeature(data.user, "overview")) {
              const firstFeature = ADMIN_DASHBOARD_REGISTRY.find((feature) =>
                !feature.superAdminOnly && !feature.accountOnly && feature.key !== "overview"
                && hasRegisteredAdminFeature(data.user!, feature.key),
              );
              setTab(firstFeature?.label ?? "Password");
            }
          }
          setUser(data.user);
        }
      } catch (reason) {
        if (active) { setError(reason instanceof Error ? reason.message : "Could not verify access"); setLoading(false); }
      }
    }
    void verifyAccess();
    return () => { active = false; };
  }, [kind, router]);
  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => { void load(tab); }, 0);
    return () => window.clearTimeout(timer);
  }, [user, tab, load]);
  async function submitForm(event: React.FormEvent<HTMLFormElement>) {
    const formElement = event.currentTarget;
    event.preventDefault();
    if (!formElement.checkValidity()) {
      formElement.classList.add("was-validated");
      setError("Please complete the required fields highlighted below.");
      setNotice("");
      return;
    }
    formElement.classList.remove("was-validated");
    setError(""); setNotice(""); setBusy(true);
    const form = new FormData(formElement);
    const text = (field: string) => ({ en: String(form.get(`${field}En`) ?? "").trim(), bn: String(form.get(`${field}Bn`) ?? "").trim() });
    try {
      let endpoint = "";
      let body: Record<string, unknown> = {};
      if (tab === "Categories") {
        endpoint = "/api/categories";
        const parentCategory = String(form.get("parentCategory") ?? "").trim();
        body = {
          name: text("name"),
          image,
          parentCategory: parentCategory || undefined,
          variantTemplate: String(form.get("variantTemplate") ?? ""),
          isFeatured: form.get("isFeatured") === "on",
          active: form.get("active") === "on",
          order: Number(form.get("order") || 0),
          ...(categoryAttributes.length ? { attributeDefinitions: categoryAttributes } : {}),
        };
      } else if (tab === "Banners") {
        if (!bannerMedia.length) throw new Error("Upload at least one banner image or video before adding the banner.");
        endpoint = "/api/banners";
        const buttonText = text("buttonText");
        const bgColor = String(form.get("bgColor") ?? "").trim();
        const enteredLink = String(form.get("link") ?? "").trim();
        let link = enteredLink;
        if (enteredLink.startsWith("http://")) {
          const parsedLink = new URL(enteredLink);
          if (parsedLink.origin === window.location.origin) {
            link = `${parsedLink.pathname}${parsedLink.search}${parsedLink.hash}`;
          }
        }
        body = {
          title: text("title"),
          subtitle: text("subtitle"),
          buttonText: buttonText.en || buttonText.bn ? buttonText : undefined,
          bgColor: bgColor || undefined,
          image: bannerMedia[0],
          media: bannerMedia,
          link,
          order: Number(form.get("order") || 0),
          active: form.get("active") === "on",
          startDate: String(form.get("startDate") ?? "").trim() || undefined,
          endDate: String(form.get("endDate") ?? "").trim() || undefined,
        };
      } else if (tab === "Products" || tab === "My products") {
        endpoint = "/api/products";
        const unit = productUnit;
        const variants = productVariants.map((variant) => ({
          label: variant.label.trim(),
          ...(variant.colorHex ? { colorHex: variant.colorHex.toUpperCase() } : {}),
          price: Number(variant.price),
          ...(variant.originalPrice?.trim() ? { originalPrice: Number(variant.originalPrice) } : {}),
          stock: Number(variant.stock),
          sku: variant.sku?.trim() || undefined,
          availability: variant.stock === "0" ? "out_of_stock" : variant.availability ?? "in_stock",
          images: variant.images ?? [],
          attributeValues: variant.attributeValues ?? {},
        }));
        const hasVariants = variants.length > 0;
        const prices = variants.map((variant) => variant.price);
        const stocks = variants.map((variant) => variant.stock);
        body = {
          title: text("title"), description: text("description"),
          productDetails: String(form.get("productDetails") ?? "").trim(),
          price: hasVariants ? Math.min(...prices) : Number(form.get("price")),
          ...(!hasVariants && form.get("discountPrice") ? { discountPrice: Number(form.get("discountPrice")) } : {}),
          stock: hasVariants ? stocks.reduce((total, stock) => total + stock, 0) : Number(form.get("stock")),
          availability: hasVariants
            ? (variants.some((variant) => variant.availability === "preorder") ? "preorder" : variants.some((variant) => variant.availability === "in_stock") ? "in_stock" : "out_of_stock")
            : (Number(form.get("stock")) > 0 ? String(form.get("availability") || "in_stock") : "out_of_stock"),
          unit, variants, category: form.get("category"), images,
          attributeValues: productAttributeValues,
          vendor: form.get("vendor") || undefined, active: user?.role === "vendor" || form.get("active") === "on", featured: form.get("featured") === "on",
        };
      } else if (tab === "Admin users") {
        endpoint = "/api/admin/users";
        body = {
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password"),
          adminPermissions: form.getAll("adminPermissions").map(String),
          maxProducts: Number(form.get("maxProducts")),
        };
      } else if (tab === "Delivery staff") {
        endpoint = "/api/admin/delivery-staff/accounts";
        body = {
          employeeId: form.get("employeeId"),
          name: form.get("name"),
          email: form.get("email"),
          phone: form.get("phone"),
          address: form.get("address"),
          password: form.get("password"),
        };
      } else {
        return;
      }
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const _safeText_result = await response.text(); let result: { error?: string; details?: { fieldErrors?: Record<string, string[]>; formErrors?: string[] } } = {};
      try { result = _safeText_result ? JSON.parse(_safeText_result) : {}; } catch { result = { error: _safeText_result?.startsWith("<") ? "Server returned an invalid response." : "Invalid server response" }; }
      if (!response.ok) {
        const details = result.details;
        const validationErrors = [
          ...Object.entries(details?.fieldErrors ?? {}).flatMap(([field, messages]) => messages.map((message) => `${field}: ${message}`)),
          ...(details?.formErrors ?? []),
        ];
        throw new Error(validationErrors.length
          ? `${result.error || "Could not save"} — ${validationErrors.join("; ")}`
          : result.error || "Could not save");
      }
      const savedItem = (result as { item?: Item }).item;
      formElement.reset(); setImage(""); setImages([]); setBannerMedia([]); setProductVariants([]); setProductUnit("piece"); setSelectedProductCategory(""); setSelectedPermissions([]); setCategoryAttributes([]);
      await load(tab, true);
      if (tab === "Banners") {
        if (!savedItem?._id) {
          setNotice("Banner request succeeded, but the saved banner could not be confirmed. Refresh and check the banner list.");
        } else if (savedItem.active === false) {
          setNotice("Banner saved, but it is inactive so it will not appear on the homepage hero section. Activate it to display it.");
        } else if (!(savedItem.media?.length || (typeof savedItem.image === "string" && /^https?:\/\//.test(savedItem.image)))) {
          setNotice("Banner saved, but its media URL is missing or invalid so it cannot be displayed on the homepage.");
        } else {
          setNotice("Banner saved and active. It should now appear in the homepage hero section.");
        }
      } else {
        setNotice("Saved successfully.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save");
    } finally { setBusy(false); }
  }

  async function processUploads(files: File[], multiple = false, purpose?: "banner-media") {
    setBusy(true); setError(""); setImageUploadInfo("");
    try {
      const uploadFiles: File[] = [];
      const sizeSummaries: string[] = [];
      for (const file of files) {
        if (!file.type.startsWith("image/")) {
          uploadFiles.push(file);
          continue;
        }
        try {
          const settings = purpose === "banner-media"
            ? imageOptimizationSettings
            : multiple ? DEFAULT_PRODUCT_IMAGE_OPTIMIZATION_SETTINGS : imageOptimizationSettings;
          const isProductImage = multiple && purpose !== "banner-media";
          const result = await optimizeImage(file, settings, isProductImage ? 0.8 : undefined);
          uploadFiles.push(result.file);
          sizeSummaries.push(`${file.name}: ${formatFileSize(file.size)} → ${formatFileSize(result.file.size)}. ${result.message}`);
        } catch (reason) {
          uploadFiles.push(file);
          sizeSummaries.push(`${file.name}: optimization failed; the original (${formatFileSize(file.size)}) will be uploaded. ${reason instanceof Error ? reason.message : "Image optimization failed."}`);
        }
      }
      setImageUploadInfo(sizeSummaries.join(" "));
      const uploadPurpose = purpose ?? (multiple ? "product-image" : undefined);
      const results = await Promise.allSettled(uploadFiles.map((file) => uploadToCloudinary(file, uploadPurpose)));
      const urls = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      if (multiple && purpose === "banner-media") setBannerMedia((current) => [...current, ...urls]);
      else if (multiple) setImages((current) => [...current, ...urls]);
      else if (urls[0]) setImage(urls[0]);
      const failure = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
      if (failure) {
        setError(failure.reason instanceof Error ? failure.reason.message : purpose
          ? `${urls.length} media file(s) uploaded, but another file failed.`
          : `${urls.length} image(s) uploaded, but another image failed.`);
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : purpose ? "Media upload failed" : "Image upload failed"); }
    finally { setBusy(false); }
  }

  async function uploadFile(event: React.ChangeEvent<HTMLInputElement>, multiple = false, purpose?: "banner-media") {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    if (!files.length) return;
    const existingMediaCount = purpose === "banner-media" ? bannerMedia.length : images.length;
    if (multiple && existingMediaCount + files.length > 12) {
      setError(`You can upload up to 12 ${purpose === "banner-media" ? "banner media files" : "product images"}. ${existingMediaCount} already uploaded.`);
      input.value = "";
      return;
    }
    const supportedBannerTypes = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"];
    if (purpose === "banner-media" && files.some((file) => !supportedBannerTypes.includes(file.type))) {
      setError("Choose a JPG, PNG, WebP, MP4, or WebM file.");
      input.value = "";
      return;
    }
    const oversizedFile = files.find((file) => file.size > (purpose === "banner-media" && file.type.startsWith("video/") ? 50 : 10) * 1024 * 1024);
    if (oversizedFile) {
      setError(oversizedFile.type.startsWith("video/") ? "Banner videos must be smaller than 50 MB." : "Each image must be smaller than 10 MB.");
      input.value = "";
      return;
    }
    if (multiple && !purpose) {
      setError("");
      setImageUploadInfo("");
      setPendingProductImages(files);
      input.value = "";
      return;
    }
    await processUploads(files, multiple, purpose);
    input.value = "";
  }

  async function update(url: string, method: "PATCH" | "DELETE" | "POST", body?: unknown): Promise<string | null> {
    setError(""); setNotice("");
    try {
      const response = await fetch(url, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
      const _safeText_result = await response.text(); let result: { error?: string; temporaryPassword?: string; keptInactive?: string[]; notificationError?: string } = {};
      try { result = _safeText_result ? JSON.parse(_safeText_result) : {}; } catch { result = { error: _safeText_result?.startsWith("<") ? "Server returned an invalid response." : "Invalid server response" }; }
      if (!response.ok) throw new Error(result.error || "Could not update");
      await load(tab, true);
      if (result.notificationError) {
        setError(result.notificationError);
      } else setNotice(result.temporaryPassword
        ? `Vendor approved. Share this temporary password securely: ${result.temporaryPassword}`
        : result.keptInactive?.length
          ? `${result.keptInactive.length} product(s) restored as inactive because the vendor account is not active.`
          : "Updated successfully.");
      return null;
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Could not update";
      setError(message);
      return message;
    }
  }

  async function restoreDeletedProducts(ids: string[]) {
    const failure = await update("/api/products/recycle-bin", "POST", { ids });
    setSelectedDeletedProducts([]);
    if (failure) {
      await load(tab, true);
      setError(failure);
    }
  }

  async function permanentlyDeleteProduct(id: string) {
    if (!window.confirm("Permanently delete this product? A verified database backup will be kept. Order snapshots and uploaded images will not be deleted.")) return;
    await update(`/api/products/recycle-bin/${id}`, "DELETE", { confirmation: "permanently-delete" });
  }

  function selectProductCategory(categoryId: string) {
    setSelectedProductCategory(categoryId);
    setProductAttributeValues({});
    const category = categories.find((item) => item._id === categoryId);
    if (!category) return;
    const unitPreset = categoryProductPreset(category);
    const resolvedTemplate = resolveVariantTemplate({ categoryTemplate: category.variantTemplate, categoryName: category.name.en });
    const template = variantTemplateForKey(category.variantTemplate || resolvedTemplate.template.key);
    const options = template.key === "standard_default" ? unitPreset?.options ?? [] : template.presets;
    if (!unitPreset && options.length === 0) return;
    const msg = `Apply category preset?${unitPreset ? ` Unit: ${unitLabel(unitPreset.unit)}.` : ""}${options.length ? ` ${template.label}: ${options.join(", ")}.` : ""} You can still change the unit/options.`;
    if (typeof window !== "undefined" && !window.confirm(msg)) return;
    if (unitPreset) setProductUnit(unitPreset.unit);
    if (options.length) {
      setProductVariants((current) => options.map((label) => {
        const existing = current.find((variant) => variant.label.trim().toLowerCase() === label.toLowerCase());
        return existing ?? { label, price: "", stock: "" };
      }));
    }
  }

  const vendorProductCategories = useMemo(() => {
    if (kind !== "vendor" || !vendorProductAccess?.productAddEnabled) return kind === "vendor" ? [] : categories;
    const allowed = new Set(vendorProductAccess.allowedCategoryIds);
    const denied = new Set(vendorProductAccess.deniedCategoryIds);
    return categories.filter((category) => allowed.has(category._id) && !denied.has(category._id));
  }, [categories, kind, vendorProductAccess]);
  const vendorProductLimitReached = kind === "vendor"
    && Boolean(vendorProductAccess && vendorProductAccess.productCount >= vendorProductAccess.maxProducts);
  const canAddVendorProduct = kind !== "vendor"
    || Boolean(vendorProductAccess?.productAddEnabled && vendorProductCategories.length > 0 && !vendorProductLimitReached);

  const title = kind === "admin" ? "Store administration" : "Vendor studio";
  const recentOrders = Array.isArray(overviewDetails.recentOrders)
    ? overviewDetails.recentOrders as Array<{ id: string; customer: string; total: number; status: string; createdAt?: string }>
    : [];
  const lowStockProducts = Array.isArray(overviewDetails.lowStockProducts)
    ? overviewDetails.lowStockProducts as Array<{ id: string; title?: { en?: string; bn?: string }; stock?: number; variants?: Array<{ label: string; stock: number }> }>
    : [];
  if (!user) {
    if (loading) return <div className="page-shell">Loading dashboard…</div>;
    return <div className="page-shell"><p className="form-error" role="alert">{error || "Could not verify access."}</p><button className="button-secondary" onClick={() => window.location.reload()}>Try again</button></div>;
  }
  return <div className="page-shell dashboard-page">
    <header className="dashboard-heading">
      <div>
        <p className="eyebrow">LUXORA GLOBAL TRADE</p>
        <h1>{title}</h1>
        <p>{kind === "admin" ? "Manage your store, products, and orders in one place." : "Manage your listings, orders, and vendor profile in one place."}</p>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button
          type="button"
          onClick={() => {
            if (typeof (window as unknown as { nav?: (p: string) => void }).nav === "function") {
              (window as unknown as { nav: (p: string) => void }).nav("/");
            } else {
              router.push("/");
            }
          }}
          className="button-secondary"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 14, cursor: "pointer" }}
        >
          <Home size={15} /> Storefront Home
        </button>
        <span className="dashboard-role">{user?.role.replace("_", " ")}</span>
      </div>
    </header>
    <div className="dashboard-layout">
      <aside className="dashboard-nav">
        <p className="dashboard-nav-label">WORKSPACE</p>
        <form className="dashboard-nav-search" role="search" onSubmit={(event) => {
          event.preventDefault();
          if (filteredMenu.length) {
            setTab(filteredMenu[0]);
            if (kind === "admin" && SETTINGS_MENU_ITEMS.includes(filteredMenu[0])) setSettingsExpanded(true);
            setWorkspaceSearch("");
          }
        }}>
          <input
            type="search"
            aria-label="Search workspace pages"
            placeholder="Search pages..."
            value={workspaceSearch}
            onChange={(event) => setWorkspaceSearch(event.target.value)}
          />
        </form>
        {workspaceMenu.map((item) => <button type="button" key={item} className={tab === item ? "selected" : ""} onClick={() => { setTab(item); setWorkspaceSearch(""); }}>{item}</button>)}
        {kind === "admin" && groupedSettingsMenu.length > 0 && <>
          <button
            type="button"
            className={`dashboard-nav-settings-toggle${groupedSettingsMenu.includes(tab) ? " selected" : ""}`}
            aria-expanded={settingsOpen}
            aria-controls="dashboard-settings-menu"
            onClick={() => setSettingsExpanded(!settingsOpen)}
          >
            <span>Settings</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          <div className="dashboard-nav-submenu" id="dashboard-settings-menu" hidden={!settingsOpen}>
            {groupedSettingsMenu.map((item) => <button type="button" key={item} className={tab === item ? "selected" : ""} onClick={() => { setTab(item); setSettingsExpanded(true); setWorkspaceSearch(""); }}>{item}</button>)}
          </div>
        </>}
        {filteredMenu.length === 0 && <p className="dashboard-nav-empty">No matching pages</p>}
        <button type="button" className="dashboard-signout" onClick={async () => { const response = await fetch("/api/auth/logout", { method: "POST" }); if (!response.ok) { setError("Could not sign out. Please try again."); return; } window.dispatchEvent(new Event("eshop:auth-changed")); router.replace("/account"); }}>Sign out</button>
      </aside>
      <section className="dashboard-card">
        <div className="dashboard-card-heading"><div><p>MANAGE YOUR STORE</p><h2>{tab}</h2></div></div>
        {error && <p className="form-error">{error}</p>}{notice && <p className="form-success">{notice}</p>}
        {loading ? <p className="subtle">Loading…</p> : tab === "Overview" ? <div className="stack">
          <div className="stat-grid">{Object.entries(counts).filter(([key]) => ["orders","sales","revenue","products","vendors","pendingApplications"].includes(key)).map(([key, value]) => <div className="stat-card" key={key}><span>{key === "revenue" ? "Delivered revenue (৳)" : key.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase())}</span><strong>{key === "revenue" ? Number(value).toLocaleString("en-BD") : value}</strong></div>)}</div>
          {kind === "admin" && <div className="dashboard-grid">
            <div className="dashboard-card stack"><h3>Recent orders</h3>{recentOrders.length === 0 ? <p className="subtle">No recent orders.</p> : <div className="data-table-wrap"><table className="data-table"><thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Total</th></tr></thead><tbody>{recentOrders.map((order) => <tr key={order.id}><td>#{order.id.slice(-8).toUpperCase()}</td><td>{order.customer}</td><td><span className="status-pill">{order.status}</span></td><td>৳{Number(order.total || 0).toLocaleString("en-BD")}</td></tr>)}</tbody></table></div>}</div>
            <div className="dashboard-card stack"><h3>Low-stock alerts</h3>{lowStockProducts.length === 0 ? <p className="subtle">No low-stock products.</p> : <div className="data-table-wrap"><table className="data-table"><thead><tr><th>Product</th><th>Stock</th></tr></thead><tbody>{lowStockProducts.map((product) => <tr key={product.id}><td>{product.title?.en || product.title?.bn || "Untitled product"}</td><td>{product.variants?.length ? product.variants.map((variant) => `${variant.label}: ${variant.stock}`).join(" · ") : `${product.stock ?? 0} units`}</td></tr>)}</tbody></table></div>}</div>
          </div>}
        </div>
          : tab === "Profile" ? user?.role === "vendor" ? <VendorProfile /> : <div><p><strong>{user?.name}</strong></p><p>{user?.email}</p><p className="subtle">Role: {user?.role}</p></div>
          : tab === "Password" ? <ChangePasswordPanel />
          : tab === "Homepage Content" ? <AdminHomepageContent canEdit={can("homepage_content.view") && can("homepage_content.edit")} />
          : tab === "WhatsApp Settings" ? <AdminWhatsAppSettings canEdit={can("whatsapp_settings.view") && can("whatsapp_settings.edit")} />
          : tab === "SMS Settings" ? <AdminSmsSettings canEdit={can("sms_settings.view") && can("sms_settings.edit")} />
          : tab === "Approved Vendors" && user.role === "super_admin" ? <VendorPermissionsManager />
          : tab === "Coin & Reward Settings" ? <CoinRewardSettingsPanel />
          : tab === "Rewards & Vouchers Monitor" ? <RewardsVouchersMonitor />
          : tab === "Stock movements" ? <StockMovementsMonitor />
          : tab === "Shipping & Payment" ? <ShippingPaymentSettings canEdit={can("shipping_payment.view") && can("shipping_payment.edit")} />
          : tab === "bKash payments" ? <BkashPaymentsMonitor canVerify={can("bkash_payments.view") && can("bkash_payments.verify")} />
          : tab === "Wholesale & Reseller Orders" ? <AdminTradeRequests canManage={can("reseller_orders.manage") || can("wholesaler_orders.manage")} />
          : tab === "Reseller Orders" ? <AdminTradeRequests roleFilter="reseller" canManage={can("reseller_orders.manage")} />
          : tab === "Wholesaler Orders" ? <AdminTradeRequests roleFilter="wholesaler" canManage={can("wholesaler_orders.manage")} />
          : tab === "Product Recycle Bin" ? <ProductRecoveryBin
            items={items}
            page={productRecyclePage}
            pages={productRecyclePages}
            total={productRecycleTotal}
            selectedIds={selectedDeletedProducts}
            canPermanentlyDelete={user.role === "super_admin"}
            canRestore={can("product_recycle_bin.restore")}
            onSelectionChange={setSelectedDeletedProducts}
            onPageChange={(page) => { setSelectedDeletedProducts([]); setProductRecyclePage(page); }}
            onRestore={(ids) => { void restoreDeletedProducts(ids); }}
            onPermanentlyDelete={(id) => { void permanentlyDeleteProduct(id); }}
          />
          : <>
            {["Categories", "Banners", "Products", "My products", "Admin users"].includes(tab)
              && (tab === "Categories" ? can("categories.add") : tab === "Banners" ? can("banners.add") : tab === "Products" ? can("products.add") : tab === "My products" ? user.role === "vendor" : user.role === "super_admin")
              && <form className="admin-form" noValidate onSubmit={submitForm}>
              {tab === "Categories" && <span className="category-actions">
                <div className="field"><label>Category name (English)</label><input name="nameEn" required maxLength={200} /></div><div className="field"><label>Category name (বাংলা)</label><input name="nameBn" maxLength={200} /></div>
                <div className="field"><label>Parent category (optional, for sub-category)</label><select name="parentCategory" defaultValue=""><option value="">None</option>{categories.map((category) => <option key={category._id} value={category._id}>{category.name?.en || category.name?.bn || category._id}</option>)}</select></div>
                <div className="field"><label>Default product options</label><select name="variantTemplate" defaultValue=""><option value="">Detect from category name</option>{VARIANT_TEMPLATE_KEYS.filter((key) => key !== "standard_default").map((key) => <option key={key} value={key}>{variantTemplateForKey(key).label}</option>)}</select><small className="subtle">These suggested options appear when this category is selected for a new product.</small></div>
                <div className="field"><label>Order / Priority</label><input name="order" type="number" defaultValue={0} /></div>
                <div className="field wide">
                  <label>Dynamic product attributes</label>
                  {categoryAttributes.map((attribute, index) => (
                    <div className="form-grid" key={`${attribute.key}-${index}`} style={{ alignItems: "end", marginBottom: 8 }}>
                      <label className="field">Key<input value={attribute.key} maxLength={80} onChange={(event) => setCategoryAttributes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, key: event.target.value } : item))} /></label>
                      <label className="field">English label<input value={attribute.name.en} maxLength={120} onChange={(event) => setCategoryAttributes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, name: { ...item.name, en: event.target.value } } : item))} /></label>
                      <label className="field">Type<select value={attribute.type} onChange={(event) => setCategoryAttributes((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, type: event.target.value as CategoryAttributeDefinition["type"] } : item))}><option value="text">Text</option><option value="number">Number</option><option value="select">Single choice</option><option value="multiselect">Multiple choice</option><option value="boolean">Yes / No</option><option value="colour">Colour</option></select></label>
                      <button type="button" className="inline-button" onClick={() => setCategoryAttributes((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
                    </div>
                  ))}
                  <button type="button" className="button-secondary" onClick={() => setCategoryAttributes((current) => [...current, { key: "", name: { en: "" }, type: "text", required: false, active: true }])}>+ Add attribute</button>
                  <small className="subtle">Add customer-facing fields for products in this category. No JSON entry is required.</small>
                </div>
                <div className="field wide"><label>Category image / icon</label><ImageUploadSettings idPrefix="dashboard-category-image" value={imageOptimizationSettings} onChange={setImageOptimizationSettings} disabled={busy} /><input type="file" accept="image/*" onChange={(event) => uploadFile(event)} />{imageUploadInfo && <small className="subtle" role="status">{imageUploadInfo}</small>}{image && <><small className="subtle">Image uploaded</small><div className="product-image-previews"><div className="product-image-preview category-image-preview"><Image src={image} alt="Uploaded category image preview" width={224} height={176} unoptimized /><button type="button" disabled={busy} onClick={() => setImage("")}>Remove image</button></div></div></>}</div>
                <label className="admin-check"><input type="checkbox" name="isFeatured" /> Show in homepage category strip (Featured)</label>
                <label className="admin-check"><input type="checkbox" name="active" defaultChecked /> Active</label>
              </span>}
              {tab === "Banners" && <>
                <div className="field"><label>Title (English)</label><input name="titleEn" required maxLength={500} /></div><div className="field"><label>Title (বাংলা)</label><input name="titleBn" maxLength={500} /></div>
                <div className="field"><label>Subtitle (English)</label><input name="subtitleEn" required maxLength={500} /></div><div className="field"><label>Subtitle (বাংলা)</label><input name="subtitleBn" maxLength={500} /></div>
                <div className="field"><label>Shop Now button text (English, optional)</label><input name="buttonTextEn" maxLength={120} placeholder="Shop Now" /></div><div className="field"><label>Shop Now button text (বাংলা, optional)</label><input name="buttonTextBn" maxLength={120} /></div>
                <div className="field"><label>Background color (optional)</label><input name="bgColor" defaultValue="" maxLength={120} placeholder="#020617, CSS color, or gradient" /></div><div className="field"><label>Destination link (optional)</label><input name="link" defaultValue="" placeholder="e.g. /products or https://example.com" maxLength={500} /></div>
                <div className="field"><label>Sort order</label><input name="order" type="number" defaultValue={0} /></div><div className="field"><label>Start date (optional)</label><input name="startDate" type="datetime-local" /></div>
                <div className="field"><label>End date (optional)</label><input name="endDate" type="datetime-local" /></div><div className="field"></div>
                <div className="field wide"><label>Banner gallery (up to 12 images/videos)</label><small className="subtle">JPG, PNG, WebP (up to 10 MB) or MP4, WebM (up to 50 MB). Select multiple files at once; they rotate within this banner slide. For clear text, upload a clean image without words baked into it; the title, subtitle, and button are displayed separately in English or Bangla.</small><ImageUploadSettings idPrefix="dashboard-banner-image" value={imageOptimizationSettings} onChange={setImageOptimizationSettings} disabled={busy} /><input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple disabled={busy || bannerMedia.length >= 12} onChange={(event) => uploadFile(event, true, "banner-media")} />{imageUploadInfo && <small className="subtle" role="status">{imageUploadInfo}</small>}{bannerMedia.length > 0 && <><small className="subtle">{bannerMedia.length} media file(s) uploaded</small><div className="product-image-previews">{bannerMedia.map((url, index) => <div className="product-image-preview" key={`${url}-${index}`}>{isVideoMediaUrl(url) ? <video src={url} aria-label={`Uploaded banner video ${index + 1}`} controls muted playsInline preload="metadata" width={224} height={176} /> : <Image src={url} alt={`Uploaded banner image ${index + 1}`} width={224} height={176} unoptimized />}<button type="button" disabled={busy} onClick={() => setBannerMedia((current) => current.filter((_, mediaIndex) => mediaIndex !== index))}>Remove</button></div>)}</div></>}</div>
                <label className="admin-check"><input type="checkbox" name="active" defaultChecked /> Active</label>
                <div className="wide" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="button-secondary" onClick={(event) => {
                    const form = event.currentTarget.closest("form");
                    if (!form) return;
                    const formData = new FormData(form);
                    const titleEn = String(formData.get("titleEn") ?? "").trim();
                    const subtitleEn = String(formData.get("subtitleEn") ?? "").trim();
                    if (!titleEn || !subtitleEn) { setError("Enter title and subtitle before preview."); return; }
                    if (!bannerMedia.length) { setError("Upload a banner image or video before preview."); return; }
                    const previewWindow = window.open("", "_blank", "noopener,noreferrer,width=1100,height=700");
                    if (!previewWindow) { setError("Allow pop-ups to view the banner preview."); return; }
                    const buttonTextEn = String(formData.get("buttonTextEn") ?? "").trim() || "Shop Now";
                    const bgColor = String(formData.get("bgColor") ?? "").trim() || "#020617";
                    const link = String(formData.get("link") ?? "").trim();
                    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character] ?? character);
                    const safeTitle = escapeHtml(titleEn);
                    const safeSubtitle = escapeHtml(subtitleEn);
                    const safeButton = escapeHtml(buttonTextEn);
                    const previewUrl = bannerMedia[0];
                    const safeImage = previewUrl.replace(/"/g, "&quot;");
                    const safeLink = link.replace(/</g, "&lt;");
                    const safeBg = bgColor.replace(/["<>]/g, "");
                    const previewMedia = isVideoMediaUrl(previewUrl)
                      ? `<video src="${safeImage}" aria-label="${safeTitle}" controls muted playsinline preload="metadata"></video>`
                      : `<img src="${safeImage}" alt="${safeTitle}"/>`;
                    previewWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Banner Preview</title><style>body{margin:0;font-family:system-ui,sans-serif;background:${safeBg}}.wrap{position:relative;max-width:1200px;margin:0 auto}img,video{display:block;width:100%;height:auto;max-height:70vh;object-fit:contain;background:${safeBg}}.overlay{position:absolute;inset:0;display:flex;align-items:flex-end;padding:28px;background:linear-gradient(90deg,rgba(2,6,23,.72),rgba(2,6,23,0) 70%);color:#fff}h2{margin:0;font-size:34px}p{margin:8px 0 0;max-width:520px}.btn{display:inline-block;margin-top:14px;padding:12px 18px;border-radius:4px;background:#c5a059;color:#fff;font-weight:700;text-decoration:none}.meta{padding:12px 16px;color:#d7e3ea;font-size:13px;background:#071b2b}</style></head><body><div class="wrap">${previewMedia}<div class="overlay"><div><h2>${safeTitle}</h2><p>${safeSubtitle}</p>${link ? `<a class="btn" href="#">${safeButton}</a>` : `<span class="btn">${safeButton}</span>`}</div></div></div><div class="meta">Preview only (not published). Background: ${safeBg} · Destination: ${safeLink || "none / non-clickable"}</div></body></html>`);
                    previewWindow.document.close();
                  }}>Preview before publish</button>
                </div>
              </>}
              {(tab === "Products" || tab === "My products") && <>
                {user?.role === "vendor" && <p className="subtle wide">
                  {vendorProductAccess?.productAddEnabled
                    ? `Product permission: ${vendorProductAccess.productCount} / ${vendorProductAccess.maxProducts} products used. ${vendorProductAccess.requireApproval ? "New products require admin approval." : "New products do not require admin approval."}`
                    : "Product adding is disabled until a Super Admin configures your vendor permissions."}
                  {vendorProductLimitReached && " Your product limit has been reached."}
                </p>}
                <div className="field"><label>Product name (English)</label><input name="titleEn" required maxLength={500} /></div><div className="field"><label>Product name (বাংলা)</label><input name="titleBn" maxLength={500} /></div>
                <div className="field wide"><label>Description (English)</label><textarea name="descriptionEn" required maxLength={5000} /></div><div className="field wide"><label>Description (বাংলা)</label><textarea name="descriptionBn" maxLength={5000} /></div>
                <div className="field wide"><label>Product details / specifications (optional)</label><textarea name="productDetails" rows={5} maxLength={3000} placeholder="Add details such as color, size, measurements, material, or brand. These will appear on the product page." /><small className="subtle">Shown to customers on the product page. Use separate lines for clearer formatting.</small></div>
                <div className="field"><label>Category</label><select name="category" required value={selectedProductCategory} onChange={(event) => selectProductCategory(event.target.value)}><option value="" disabled>{user?.role === "vendor" && vendorProductCategories.length === 0 ? "No permitted categories" : "Select a category"}</option>{vendorProductCategories.map((category) => <option key={category._id} value={category._id}>{category.name.en}</option>)}</select><small className="subtle">{user?.role === "vendor" ? "Only categories approved for your account are available here." : "Category suggestions fill in standard sizes or packs. Add a matching category in the Categories tab if it is not listed."}</small></div>
                {(categories.find((category) => category._id === selectedProductCategory)?.attributeDefinitions ?? [])
                  .filter((attribute) => attribute.active !== false)
                  .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
                  .map((attribute) => <div className="field" key={attribute.key}>
                    <label>{attribute.name.en}{attribute.name.bn ? ` / ${attribute.name.bn}` : ""}{attribute.required ? " *" : ""}</label>
                    {attribute.type === "text" && <input value={String(productAttributeValues[attribute.key] ?? "")} required={attribute.required} maxLength={200} onChange={(event) => setProductAttributeValues((current) => ({ ...current, [attribute.key]: event.target.value }))} />}
                    {attribute.type === "number" && <input type="number" step="0.01" value={typeof productAttributeValues[attribute.key] === "number" ? String(productAttributeValues[attribute.key]) : ""} required={attribute.required} onChange={(event) => setProductAttributeValues((current) => ({ ...current, [attribute.key]: event.target.value === "" ? "" : Number(event.target.value) }))} />}
                    {attribute.type === "boolean" && <select value={typeof productAttributeValues[attribute.key] === "boolean" ? String(productAttributeValues[attribute.key]) : ""} required={attribute.required} onChange={(event) => setProductAttributeValues((current) => ({ ...current, [attribute.key]: event.target.value === "true" }))}><option value="" disabled>Select</option><option value="true">Yes</option><option value="false">No</option></select>}
                    {(attribute.type === "select" || attribute.type === "colour") && <select value={typeof productAttributeValues[attribute.key] === "string" ? String(productAttributeValues[attribute.key]) : ""} required={attribute.required} onChange={(event) => setProductAttributeValues((current) => ({ ...current, [attribute.key]: event.target.value }))}><option value="" disabled>Select</option>{(attribute.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.name?.en || option.name?.bn || option.value}{option.hex ? ` · ${option.hex}` : ""}</option>)}</select>}
                    {attribute.type === "multiselect" && <div className="attribute-option-grid">{(attribute.options ?? []).map((option) => {
                      const current = Array.isArray(productAttributeValues[attribute.key]) ? productAttributeValues[attribute.key] as string[] : [];
                      const checked = current.includes(option.value);
                      return <label className="admin-check" key={option.value}><input type="checkbox" checked={checked} onChange={(event) => setProductAttributeValues((state) => {
                        const selected = Array.isArray(state[attribute.key]) ? state[attribute.key] as string[] : [];
                        return { ...state, [attribute.key]: event.target.checked ? [...selected, option.value] : selected.filter((value) => value !== option.value) };
                      })} />{option.name?.en || option.name?.bn || option.value}</label>;
                    })}</div>}
                  </div>)}
                <div className="field"><label>{productVariants.length ? "Stock counted in" : "Selling unit"}</label><select name="unit" value={productUnit} disabled={productVariants.length > 0} onChange={(event) => setProductUnit(event.target.value as ProductUnit)}>{productUnits.map((unit) => <option key={unit} value={unit}>{unitLabel(unit)}</option>)}</select></div>
                {productVariants.length === 0 ? <>
                  <div className="wide unit-options-toggle"><span>Add color variants or size / volume options with separate prices and stock.</span><div className="product-editor-option-actions"><button type="button" className="button-secondary" onClick={() => setProductVariants([{ label: "", price: "", stock: "" }])}>Add size / volume options</button><button type="button" className="button-secondary" onClick={() => setProductVariants([{ label: "", colorHex: "#000000", price: "", stock: "" }])}>Add color variant</button></div></div>
                  <div className="field regular-price-field"><label>Regular price per {unitLabel(productUnit)} (৳)</label><input name="price" type="number" min="0" step="0.01" required /></div><div className="field"><label>Sale price per {unitLabel(productUnit)} (৳, optional)</label><input name="discountPrice" type="number" min="0" step="0.01" /></div>
                  <div className="field"><label>Stock ({unitLabel(productUnit)})</label><input name="stock" type="number" min="0" step={quantityStep(productUnit)} required /></div>
                  <div className="field"><label>Availability</label><select name="availability" defaultValue="in_stock"><option value="in_stock">In stock</option><option value="preorder">Preorder</option><option value="out_of_stock">Out of stock</option></select></div>
                </> : <div className="wide product-variants-field">
                  <div className="product-variants-heading"><div><strong>Product variants</strong><small>Set each color, size or pack as a selectable variant with its own price and stock.</small></div><div className="product-editor-option-actions"><button type="button" className="button-secondary" disabled={productVariants.length >= 30} onClick={() => setProductVariants((current) => [...current, { label: "", price: "", stock: "" }])}>Add option</button><button type="button" className="button-secondary" disabled={productVariants.length >= 30} onClick={() => setProductVariants((current) => [...current, { label: "", colorHex: "#000000", price: "", stock: "" }])}>Add color variant</button></div></div>
                  {productVariants.map((variant, index) => <div className="product-variant-row" key={index}>
                    <div className="field"><label>{variant.colorHex ? "Color name" : "Size / option"}</label><input value={variant.label} required maxLength={60} placeholder={variant.colorHex ? "e.g. Midnight Blue" : "e.g. XL or 50 ml"} onChange={(event) => setProductVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item))} /></div>
                    {variant.colorHex && <div className="field"><label>Color</label><input type="color" value={variant.colorHex} onChange={(event) => setProductVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, colorHex: event.target.value.toUpperCase() } : item))} /></div>}
                    <div className="field"><label>Current price per option (৳)</label><input type="number" min="0" step="0.01" value={variant.price} required onChange={(event) => setProductVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, price: event.target.value } : item))} /></div>
                    <div className="field regular-price-field"><label>Regular/old price per option (৳, optional)</label><input type="number" min="0" step="0.01" value={variant.originalPrice ?? ""} onChange={(event) => setProductVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, originalPrice: event.target.value } : item))} /></div>
                    <div className="field"><label>Available stock ({unitLabel(productUnit)})</label><input type="number" min="0" step={quantityStep(productUnit)} value={variant.stock} required onChange={(event) => setProductVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, stock: event.target.value } : item))} /></div>
                    <div className="field"><label>SKU (optional)</label><input value={variant.sku ?? ""} maxLength={80} placeholder="e.g. SHR-L-RED" onChange={(event) => setProductVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, sku: event.target.value } : item))} /></div>
                    <div className="field"><label>Availability</label><select value={variant.availability ?? "in_stock"} onChange={(event) => setProductVariants((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, availability: event.target.value as "in_stock" | "out_of_stock" | "preorder" } : item))}><option value="in_stock">In stock</option><option value="preorder">Preorder</option><option value="out_of_stock">Out of stock</option></select></div>
                    <button type="button" className="remove-variant-button" aria-label={`Remove option ${index + 1}`} onClick={() => setProductVariants((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
                  </div>)}
                </div>}
                {user?.role !== "vendor" && <div className="field"><label>Vendor (optional)</label><select name="vendor" defaultValue=""><option value="">Store product</option>{vendors.map((vendor) => <option key={vendor.id} value={vendor.id}>{vendor.name} · {vendor.email}</option>)}</select></div>}
                <div className="field wide"><label>Product images (up to 12)</label><small className="subtle">Product images are converted to WebP at quality 80 and resized to a maximum width of 1200 px. Thumbnails load as smaller versions.</small><small className="subtle">Select multiple pictures at once: use Ctrl/Shift on a computer or long-press to select on a phone. You can also add more pictures later, up to 12 total.</small><input type="file" accept="image/*" multiple disabled={busy || Boolean(pendingProductImages)} onChange={(event) => uploadFile(event, true)} />{imageUploadInfo && <small className="subtle" role="status">{imageUploadInfo}</small>}{images.length > 0 && <><small className="subtle">{images.length} image(s) uploaded</small><div className="product-image-previews">{images.map((url, index) => <div className="product-image-preview" key={url}><Image src={productImageUrl(url, 240)} alt={`Uploaded product ${index + 1}`} width={224} height={176} unoptimized /><button type="button" aria-label={`Remove product image ${index + 1}`} onClick={() => setImages((current) => current.filter((_, imageIndex) => imageIndex !== index))}>Remove</button></div>)}</div></>}</div>
                {user?.role !== "vendor" && <><label className="admin-check"><input type="checkbox" name="active" defaultChecked /> Active</label><label className="admin-check"><input type="checkbox" name="featured" /> Featured</label></>}
              </>}
              {tab === "Admin users" && <>
                <div className="field"><label>Name</label><input name="name" required maxLength={120} /></div><div className="field"><label>Email</label><input name="email" type="email" required maxLength={254} /></div>
                <div className="field wide"><label>Initial password (at least 10 characters)</label><PasswordInput name="password" required minLength={10} maxLength={128} /></div>
                <div className="field wide"><label>Maximum products this sub-admin can add</label><input name="maxProducts" type="number" min="0" max="100000" step="1" required placeholder="Enter a product limit" /><small className="subtle">0 means this account cannot add products. The limit counts all products this account has added.</small></div>
                <div className="wide permissions-field"><p>Choose each menu and action this sub-admin can access</p><div className="permission-grid">{permissionOptions.map(({ id, label, details }) => <label className="permission-option" key={id}><input type="checkbox" name="adminPermissions" value={id} checked={selectedPermissions.includes(id)} onChange={(event) => setSelectedPermissions((current) => event.target.checked ? [...current, id] : current.filter((value) => value !== id))} /><span><strong>{label}</strong><small>{details}</small></span></label>)}</div><small className="subtle">Select at least one permission. View, Add, Edit, and Delete are independent where available. Password and Profile remain available to the account owner; Super Admin controls cannot be delegated.</small></div>
              </>}
              {tab === "Delivery staff" && <>
                <p className="subtle" style={{ marginBottom: 12 }}>Professional delivery staff management. Create, view, edit, activate/deactivate/suspend/reactivate accounts and review performance/history from existing order data. Assigned delivery area, invitation tokens, and dedicated COD/complaint reports require DB backup/migration and are pending.</p>
              </>}
              <button className="button-primary wide" disabled={busy || Boolean(pendingProductImages) || (tab === "My products" && user?.role === "vendor" && !canAddVendorProduct)}>{busy ? "Saving…" : tab === "Admin users" ? "Create sub-admin" : tab === "Delivery staff" ? "Create delivery staff account" : `Add ${tab === "My products" ? "product" : tab.slice(0, -1)}`}</button>
            </form>}
            {tab === "Offers" ? <OfferManager canView={can("offers.view")} canAdd={can("offers.add")} canEdit={can("offers.edit")} canDelete={can("offers.delete")} legacyContent={items.length > 0
              ? <details className="legacy-offer-manager"><summary>Existing featured offer cards</summary><p className="subtle">These older single-card offers are kept separate from the new category menus.</p><div className="data-table-wrap"><DataTable tab={tab} items={items} update={update} can={can} categories={categories} vendors={vendors} userRole={user?.role ?? ""} userId={user?.id ?? ""} setError={setError} setNotice={setNotice} showAddForm={showAddForm} setShowAddForm={setShowAddForm} newOffer={newOffer} setNewOffer={setNewOffer} load={(target) => load(target, true)} /></div></details>
              : null} />
              : canViewTable
                ? <div className="data-table-wrap"><DataTable tab={tab} items={items} update={update} can={can} categories={categories} vendors={vendors} userRole={user?.role ?? ""} userId={user?.id ?? ""} setError={setError} setNotice={setNotice} showAddForm={showAddForm} setShowAddForm={setShowAddForm} newOffer={newOffer} setNewOffer={setNewOffer} load={(target) => load(target, true)} /></div>
                : <p className="subtle">View permission is not enabled for this section. Permitted add actions remain available above.</p>}
          </>}
      </section>
    </div>
    {pendingProductImages && <ProductImageCropQueue
      files={pendingProductImages}
      onCancel={() => setPendingProductImages(null)}
      onComplete={(files) => {
        setPendingProductImages(null);
        void processUploads(files, true);
      }}
    />}
  </div>;
}

function ChangePasswordPanel() {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    if (newPassword.length < 10) { setError("New password must be at least 10 characters."); return; }
    if (newPassword !== confirmPassword) { setError("New password and confirmation do not match."); return; }
    if (newPassword === currentPassword) { setError("New password must be different from the current password."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const text = await response.text(); let result: { ok?: boolean; message?: string; error?: string } = {};
      try { result = text ? JSON.parse(text) : {}; } catch { result = { error: "Invalid server response" }; }
      if (!response.ok || !result.ok) throw new Error(result.error || "Could not change the password");
      setNotice(result.message || "Password changed successfully.");
      formElement.reset();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not change the password"); }
    finally { setBusy(false); }
  }
  return <form className="form-card" onSubmit={save} style={{ maxWidth: 560 }}>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
    <p className="subtle" style={{ marginTop: 0 }}>Use this form to change the password of your own account. You will stay signed in after the change.</p>
    <div className="field"><label htmlFor="current-password">Current password</label><PasswordInput id="current-password" name="currentPassword" autoComplete="current-password" required maxLength={128} /></div>
    <div className="field"><label htmlFor="new-password">New password</label><PasswordInput id="new-password" name="newPassword" autoComplete="new-password" required minLength={10} maxLength={128} /><small className="subtle">Minimum 10 characters.</small></div>
    <div className="field"><label htmlFor="confirm-password">Confirm new password</label><PasswordInput id="confirm-password" name="confirmPassword" autoComplete="new-password" required minLength={10} maxLength={128} /></div>
    <button className="button-primary" disabled={busy}>{busy ? "Updating…" : "Change password"}</button>
  </form>;
}

function VendorProfile() {
  const [profile, setProfile] = useState({ name: "", email: "", shopName: "", phone: "", address: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/vendor/profile").then(async (response) => {
      const _safeText_result = await response.text(); let result: { profile?: typeof profile; error?: string } = {};
      try { result = _safeText_result ? JSON.parse(_safeText_result) : {}; } catch { result = { error: _safeText_result?.startsWith("<") ? "Server returned an invalid response." : "Invalid server response" }; }
      if (!response.ok || !result.profile) throw new Error(result.error || "Could not load profile");
      setProfile({ name: result.profile.name, email: result.profile.email, shopName: result.profile.shopName ?? "", phone: result.profile.phone ?? "", address: result.profile.address ?? "" });
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not load profile"));
  }, []);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/vendor/profile", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.get("name"), phone: form.get("phone"), address: form.get("address") }),
      });
      const _safeText_result = await response.text(); let result: { profile?: typeof profile; error?: string } = {};
      try { result = _safeText_result ? JSON.parse(_safeText_result) : {}; } catch { result = { error: _safeText_result?.startsWith("<") ? "Server returned an invalid response." : "Invalid server response" }; }
      if (!response.ok || !result.profile) throw new Error(result.error || "Could not update profile");
      setProfile({ name: result.profile.name, email: result.profile.email, shopName: result.profile.shopName ?? "", phone: result.profile.phone ?? "", address: result.profile.address ?? "" });
      setNotice("Profile saved.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not update profile"); }
    finally { setBusy(false); }
  }
  return <form className="form-card" onSubmit={save}>{error && <p className="form-error">{error}</p>}{notice && <p className="form-success">{notice}</p>}
    <div className="field"><label htmlFor="vendor-name">Name</label><input id="vendor-name" name="name" value={profile.name} onChange={(event) => setProfile((current) => ({ ...current, name: event.target.value }))} required minLength={2} maxLength={120} /></div>
    <div className="field"><label>Shop name</label><input value={profile.shopName} readOnly /></div>
    <div className="field"><label>Email</label><input value={profile.email} readOnly /></div>
    <div className="field"><label htmlFor="vendor-phone">Phone</label><input id="vendor-phone" name="phone" value={profile.phone} onChange={(event) => setProfile((current) => ({ ...current, phone: event.target.value }))} required minLength={6} maxLength={30} /></div>
    <div className="field"><label htmlFor="vendor-address">Address</label><textarea id="vendor-address" name="address" value={profile.address} onChange={(event) => setProfile((current) => ({ ...current, address: event.target.value }))} required minLength={5} maxLength={1000} /></div>
    <button className="button-primary" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
  </form>;
}

type CoinRewardForm = {
  coinEarning: { retailPer1000: number; resellerPer1000: number; wholesalerPer1000: number };
  coinRedemption: { coins: number; bdt: number; minRedeemCoins: number };
  voucher: { purchaseThreshold: number; voucherAmount: number; expiryDays: number; minOrderAmount: number };
  toggles: { rewardSystemEnabled: boolean; coinUsageEnabled: boolean; voucherSystemEnabled: boolean };
};
const coinRewardDefaults: CoinRewardForm = {
  coinEarning: { retailPer1000: 3, resellerPer1000: 3, wholesalerPer1000: 3 },
  coinRedemption: { coins: 100, bdt: 5, minRedeemCoins: 500 },
  voucher: { purchaseThreshold: 50000, voucherAmount: 500, expiryDays: 30, minOrderAmount: 0 },
  toggles: { rewardSystemEnabled: false, coinUsageEnabled: false, voucherSystemEnabled: false },
};

function CoinRewardSettingsPanel() {
  const [form, setForm] = useState<CoinRewardForm>(coinRewardDefaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/coin-reward-settings")
      .then(async (response) => {
        const text = await response.text();
        let data: Json = {};
        try { data = text ? (JSON.parse(text) as Json) : {}; } catch { throw new Error(text?.startsWith("<") ? "Server returned an invalid response. Please refresh or restart the dev server." : "Invalid server response"); }
        if (!response.ok) throw new Error(errorText(data) || "Could not load coin & reward settings");
        if (active) setForm({
          coinEarning: { ...coinRewardDefaults.coinEarning, ...(isRecord(data.coinEarning) ? data.coinEarning : {}) },
          coinRedemption: { ...coinRewardDefaults.coinRedemption, ...(isRecord(data.coinRedemption) ? data.coinRedemption : {}) },
          voucher: { ...coinRewardDefaults.voucher, ...(isRecord(data.voucher) ? data.voucher : {}) },
          toggles: { ...coinRewardDefaults.toggles, ...(isRecord(data.toggles) ? data.toggles : {}) },
        });
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load settings"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function validate(v: CoinRewardForm) {
    const nums = [v.coinEarning.retailPer1000, v.coinEarning.resellerPer1000, v.coinEarning.wholesalerPer1000, v.coinRedemption.bdt, v.voucher.purchaseThreshold, v.voucher.voucherAmount, v.voucher.minOrderAmount];
    if (nums.some((n) => !Number.isFinite(n) || n < 0)) return "Rates and amounts must be 0 or greater.";
    if (!Number.isInteger(v.coinRedemption.coins) || v.coinRedemption.coins < 1) return "Redemption coin value must be an integer of at least 1.";
    if (!Number.isInteger(v.coinRedemption.minRedeemCoins) || v.coinRedemption.minRedeemCoins < 0) return "Minimum redeem coins must be 0 or greater.";
    if (!Number.isInteger(v.voucher.expiryDays) || v.voucher.expiryDays < 0) return "Voucher expiry days must be 0 or greater.";
    return "";
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setNotice("");
    const msg = validate(form);
    if (msg) { setError(msg); return; }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/coin-reward-settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const text = await response.text();
      let data: Json = {};
      try { data = text ? (JSON.parse(text) as Json) : {}; } catch { throw new Error(text?.startsWith("<") ? "Server returned an invalid response. Please refresh or restart the dev server." : "Invalid server response"); }
      if (!response.ok) throw new Error(errorText(data) || "Could not save settings");
      setForm({
        coinEarning: { ...coinRewardDefaults.coinEarning, ...(isRecord(data.coinEarning) ? data.coinEarning : {}) },
        coinRedemption: { ...coinRewardDefaults.coinRedemption, ...(isRecord(data.coinRedemption) ? data.coinRedemption : {}) },
        voucher: { ...coinRewardDefaults.voucher, ...(isRecord(data.voucher) ? data.voucher : {}) },
        toggles: { ...coinRewardDefaults.toggles, ...(isRecord(data.toggles) ? data.toggles : {}) },
      });
      setNotice("Coin & Reward settings saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save settings");
    } finally { setSaving(false); }
  }

  if (loading) return <p className="subtle">Loading settings…</p>;
  return <form className="admin-form" onSubmit={save} aria-label="Coin and Reward Settings">
    {error && <p className="form-error">{error}</p>}{notice && <p className="form-success">{notice}</p>}
    <h3 style={{ gridColumn: "1 / -1", margin: "4px 0" }}>Global Toggles (চালু/বন্ধ)</h3>
    <label className="admin-check"><input type="checkbox" checked={form.toggles.rewardSystemEnabled} onChange={(e) => setForm({ ...form, toggles: { ...form.toggles, rewardSystemEnabled: e.target.checked } })} /> Reward System Enabled</label>
    <label className="admin-check"><input type="checkbox" checked={form.toggles.coinUsageEnabled} onChange={(e) => setForm({ ...form, toggles: { ...form.toggles, coinUsageEnabled: e.target.checked } })} /> Coin Usage Enabled</label>
    <label className="admin-check"><input type="checkbox" checked={form.toggles.voucherSystemEnabled} onChange={(e) => setForm({ ...form, toggles: { ...form.toggles, voucherSystemEnabled: e.target.checked } })} /> Voucher System Enabled</label>

    <h3 style={{ gridColumn: "1 / -1", margin: "12px 0 4px" }}>Coin Earning (প্রতি ৳১,০০০ কেনাকাটায় Coin)</h3>
    <div className="field"><label>Retail (Customer) coins per ৳1,000</label><input type="number" min="0" step="0.01" value={form.coinEarning.retailPer1000} onChange={(e) => setForm({ ...form, coinEarning: { ...form.coinEarning, retailPer1000: Number(e.target.value) } })} required /></div>
    <div className="field"><label>Reseller coins per ৳1,000</label><input type="number" min="0" step="0.01" value={form.coinEarning.resellerPer1000} onChange={(e) => setForm({ ...form, coinEarning: { ...form.coinEarning, resellerPer1000: Number(e.target.value) } })} required /></div>
    <div className="field"><label>Wholesaler coins per ৳1,000</label><input type="number" min="0" step="0.01" value={form.coinEarning.wholesalerPer1000} onChange={(e) => setForm({ ...form, coinEarning: { ...form.coinEarning, wholesalerPer1000: Number(e.target.value) } })} required /></div>

    <h3 style={{ gridColumn: "1 / -1", margin: "12px 0 4px" }}>Coin Redemption (Coin ব্যবহার/মূল্য)</h3>
    <div className="field"><label>Coins (e.g. 100)</label><input type="number" min="1" step="1" value={form.coinRedemption.coins} onChange={(e) => setForm({ ...form, coinRedemption: { ...form.coinRedemption, coins: Number(e.target.value) } })} required /></div>
    <div className="field"><label>Equals BDT (e.g. 5)</label><input type="number" min="0" step="0.01" value={form.coinRedemption.bdt} onChange={(e) => setForm({ ...form, coinRedemption: { ...form.coinRedemption, bdt: Number(e.target.value) } })} required /></div>
    <div className="field"><label>Minimum coins to redeem</label><input type="number" min="0" step="1" value={form.coinRedemption.minRedeemCoins} onChange={(e) => setForm({ ...form, coinRedemption: { ...form.coinRedemption, minRedeemCoins: Number(e.target.value) } })} required /></div>
    <p className="subtle" style={{ gridColumn: "1 / -1", margin: 0 }}>Example: {form.coinRedemption.coins} Coin = ৳{form.coinRedemption.bdt}; minimum redemption {form.coinRedemption.minRedeemCoins} Coin.</p>

    <h3 style={{ gridColumn: "1 / -1", margin: "12px 0 4px" }}>Shopping Reward Voucher Rules</h3>
    <div className="field"><label>Purchase threshold (৳)</label><input type="number" min="0" step="0.01" value={form.voucher.purchaseThreshold} onChange={(e) => setForm({ ...form, voucher: { ...form.voucher, purchaseThreshold: Number(e.target.value) } })} required /></div>
    <div className="field"><label>Voucher amount (৳)</label><input type="number" min="0" step="0.01" value={form.voucher.voucherAmount} onChange={(e) => setForm({ ...form, voucher: { ...form.voucher, voucherAmount: Number(e.target.value) } })} required /></div>
    <div className="field"><label>Voucher expiry (days)</label><input type="number" min="0" step="1" value={form.voucher.expiryDays} onChange={(e) => setForm({ ...form, voucher: { ...form.voucher, expiryDays: Number(e.target.value) } })} required /></div>
    <div className="field"><label>Minimum order amount to use voucher (৳)</label><input type="number" min="0" step="0.01" value={form.voucher.minOrderAmount} onChange={(e) => setForm({ ...form, voucher: { ...form.voucher, minOrderAmount: Number(e.target.value) } })} required /></div>

    <div className="wide" style={{ marginTop: 8 }}><button className="button-primary" disabled={saving}>{saving ? "Saving…" : "Save Coin & Reward Settings"}</button></div>
    <p className="subtle wide" style={{ margin: 0 }}>Note: Settings are stored for future coin/voucher logic. Existing checkout, cart, pricing, and orders are not changed in this phase.</p>
  </form>;
}

function ProductReviewActions({ item, update, canReply, canDelete }: { item: Item; update: (url: string, method: "PATCH" | "DELETE", body?: unknown) => Promise<string | null>; canReply: boolean; canDelete: boolean }) {
  const [activeAction, setActiveAction] = useState<"reply" | "delete" | null>(null);
  const [reply, setReply] = useState(item.adminReply ?? "");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  async function submitReply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError("");
    setBusy(true);
    try {
      const failure = await update(`/api/admin/product-comments/${item._id}`, "PATCH", { reply: reply.trim() });
      if (failure) setActionError(failure);
      else setActiveAction(null);
    } finally {
      setBusy(false);
    }
  }

  async function deleteReview() {
    setActionError("");
    setBusy(true);
    try {
      const failure = await update(`/api/admin/product-comments/${item._id}`, "DELETE");
      if (failure) setActionError(failure);
      else setActiveAction(null);
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="product-review-actions">
      {canReply && <button type="button" className="product-review-action" aria-expanded={activeAction === "reply"} onClick={() => {
        setActionError("");
        setActiveAction((current) => current === "reply" ? null : "reply");
      }}>{item.adminReply ? "Edit reply" : "Reply to customer"}</button>}
      {canDelete && <button type="button" className="product-review-action is-destructive" aria-expanded={activeAction === "delete"} onClick={() => {
        setActionError("");
        setActiveAction((current) => current === "delete" ? null : "delete");
      }}>Delete review</button>}
    </div>
    {canReply && activeAction === "reply" && <form className="product-review-action-panel" onSubmit={submitReply}>
      <label htmlFor={`review-reply-${item._id}`}>Reply to customer</label>
      <textarea id={`review-reply-${item._id}`} value={reply} onChange={(event) => setReply(event.target.value)} minLength={2} maxLength={2000} required rows={3} />
      {actionError && <p className="form-error" role="alert">{actionError}</p>}
      <div className="product-review-action-buttons">
        <button type="submit" className="product-review-action" disabled={busy || reply.trim().length < 2}>{busy ? "Sending…" : "Send reply"}</button>
        <button type="button" className="product-review-action" disabled={busy} onClick={() => setActiveAction(null)}>Cancel</button>
      </div>
    </form>}
    {canDelete && activeAction === "delete" && <div className="product-review-action-panel is-delete">
      <p>Delete this review? This action cannot be undone.</p>
      {actionError && <p className="form-error" role="alert">{actionError}</p>}
      <div className="product-review-action-buttons">
        <button type="button" className="product-review-action is-destructive" disabled={busy} onClick={() => void deleteReview()}>{busy ? "Deleting…" : "Confirm delete"}</button>
        <button type="button" className="product-review-action" disabled={busy} onClick={() => setActiveAction(null)}>Cancel</button>
      </div>
    </div>}
  </>;
}

function DataTable({ tab, items, update, can, categories, vendors, userRole, userId, setError, setNotice, showAddForm, setShowAddForm, newOffer, setNewOffer, load }: { tab: string; items: Item[]; update: (url: string, method: "PATCH" | "DELETE" | "POST", body?: unknown) => Promise<string | null>; can: (permission: string) => boolean; categories: Category[]; vendors: VendorOption[]; userRole: string; userId: string; setError: (message: string) => void; setNotice: (message: string) => void; showAddForm: boolean; setShowAddForm: (v: boolean) => void; newOffer: { title: { en: string; bn: string }; subtitle: { en: string; bn: string }; link: string; order: number; active: boolean; image: string }; setNewOffer: (v: { title: { en: string; bn: string }; subtitle: { en: string; bn: string }; link: string; order: number; active: boolean; image: string }) => void; load: (t: string) => void }) {
  const [editingProduct, setEditingProduct] = useState<Item | null>(null);
  const [editingAdminId, setEditingAdminId] = useState("");
  const [editingAdminPermissions, setEditingAdminPermissions] = useState<string[]>([]);
  const [deliveryActors, setDeliveryActors] = useState<DeliveryStaffOption[]>([]);
  const [deliveryAssignees, setDeliveryAssignees] = useState<DeliveryAssigneeOption[]>([]);
  const [auditFrequency, setAuditFrequency] = useState(0);
  const [draggedCategoryId, setDraggedCategoryId] = useState("");
  const [, setDefaultDeliveryCharge] = useState(60);
  const [notificationProviders, setNotificationProviders] = useState<{ emailConfigured: boolean; smsConfigured: boolean } | null>(null);

  async function saveAdminSections(id: string) {
    const failure = await update(`/api/admin/users/${id}`, "PATCH", { adminPermissions: editingAdminPermissions });
    if (!failure) {
      setEditingAdminId("");
      setEditingAdminPermissions([]);
    }
  }

  function deleteCategory(item: Item) {
    if (!window.confirm(`Permanently delete "${localizedName(item)}"? This only works if it has no products or sub-categories.`)) return;
    void update(`/api/categories/${item._id}`, "DELETE", { action: "delete" });
  }

  function reassignAndDeleteCategory(item: Item) {
    const targets = categories.filter((category) =>
      category._id !== item._id && category.active !== false && category.archived !== true,
    );
    if (targets.length === 0) {
      setError("Create or activate another category before reassigning products.");
      return;
    }

    const choices = targets.map((category, index) => `${index + 1}. ${category.name.en} (${category._id})`).join("\n");
    const selection = window.prompt(`Choose a replacement category by number:\n${choices}`);
    if (selection === null) return;
    const target = targets[Number(selection) - 1];
    if (!target) {
      setError("Enter the number of an active replacement category.");
      return;
    }

    const parentId = typeof item.parentCategory === "string" ? item.parentCategory : null;
    const parent = categories.find((category) =>
      category._id === parentId && category.active !== false && category.archived !== true,
    );
    const subcategoryTarget = parent?._id ?? null;
    const subcategoryDestination = parent ? `under "${parent.name.en}"` : "at the top level";
    if (!window.confirm(`Move this category's products to "${target.name.en}", move its sub-categories ${subcategoryDestination}, and permanently delete it?`)) return;

    void update(`/api/categories/${item._id}`, "DELETE", {
      action: "reassign",
      reassignTo: target._id,
      reassignSubcategoriesTo: subcategoryTarget,
    });
  }

  useEffect(() => {
    if (!["Bookings", "Customer Orders", "My bookings"].includes(tab) || !can("customer_orders.manage")) return;
    let active = true;
    Promise.all([fetch("/api/admin/delivery-settings"), fetch("/api/admin/delivery-staff"), fetch("/api/admin/delivery-assignees")])
      .then(async ([settingsResponse, actorsResponse, assigneesResponse]) => {
        const [settings, staff] = await Promise.all([
          (async()=>{try{return JSON.parse(await settingsResponse.text()||"{}")}catch{return {error:"Server returned an invalid response."}}})() as Promise<{ auditFrequencyPercent?: number; defaultDeliveryCharge?: number; notifications?: { emailConfigured: boolean; smsConfigured: boolean }; error?: string }>,
        (async()=>{try{return JSON.parse(await actorsResponse.text()||"{}")}catch{return {error:"Server returned an invalid response."}}})() as Promise<{ items?: DeliveryStaffOption[]; error?: string }>,
        ]);
        if (!settingsResponse.ok) throw new Error(settings.error || "Could not load delivery settings");
        if (!actorsResponse.ok) throw new Error(staff.error || "Could not load delivery actors");
        const _safeText_assignees = await assigneesResponse.text(); let assignees: { items?: DeliveryAssigneeOption[]; error?: string } = {};
        try { assignees = _safeText_assignees ? JSON.parse(_safeText_assignees) : {}; } catch { assignees = { error: _safeText_assignees?.startsWith("<") ? "Server returned an invalid response." : "Invalid server response" }; }
        if (!assigneesResponse.ok) throw new Error(assignees.error || "Could not load delivery staff");
        if (!active) return;
        setAuditFrequency(settings.auditFrequencyPercent ?? 0);
        setDefaultDeliveryCharge(settings.defaultDeliveryCharge ?? 60);
        setNotificationProviders(settings.notifications ?? null);
        setDeliveryActors(staff.items ?? []);
        setDeliveryAssignees(assignees.items ?? []);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load delivery configuration");
      });
    return () => { active = false; };
  }, [tab, can, setError]);

  if (tab === "Product reviews") return <div className="product-admin-comments">{items.map((item) => {
    const product = typeof item.product === "object" && item.product ? item.product.title?.en : "";
    return <article className="product-admin-comment" key={item._id}>
      <p className="eyebrow">{product || "Product"} · {item.customerName} · {item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</p>
      {item.rating !== undefined && <div className="product-review-stars" aria-label={`${item.rating} out of 5 stars`}>{"★".repeat(item.rating)}{"☆".repeat(5 - item.rating)}</div>}
      <p>{item.message}</p>
      {item.images?.length ? <div className="product-comment-images">{item.images.map((url, index) => <a key={`${url}-${index}`} href={url} target="_blank" rel="noreferrer"><Image src={url} alt={`Review image ${index + 1}`} width={140} height={140} unoptimized /></a>)}</div> : null}
      {item.adminReply && <p className="product-comment-reply"><strong>Current reply:</strong> {item.adminReply}</p>}
      <ProductReviewActions item={item} update={update} canReply={can("product_reviews.reply")} canDelete={can("product_reviews.delete")} />
    </article>;
  })}{items.length === 0 && <p className="subtle">No customer reviews yet.</p>}</div>;

  if (tab === "Delivery staff") return <DeliveryStaffManager staff={items as unknown as { _id: string; employeeId?: string; name: string; email: string; phone?: string; address?: string; status: string; createdAt?: string }[]} reload={() => load(tab)} setNotice={setNotice} setError={setError} canAdd={can("delivery_staff.add")} canEdit={can("delivery_staff.edit")} />;

  if (["Categories", "Banners", "Offers", "Announcements", "Products", "My products", "Featured products"].includes(tab)) {
    const endpoint = tab === "Categories" ? "/api/categories" : tab === "Banners" ? "/api/banners" : tab === "Offers" ? "/api/offers" : tab === "Announcements" ? "/api/announcements" : "/api/products";

    const isSimpleTab = tab === "Offers" || tab === "Announcements";

    return <>
    {isSimpleTab && showAddForm && ((tab === "Offers" && can("offers.add")) || (tab === "Announcements" && can("announcements.add"))) && (
      <section className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 16 }}>
          {tab === "Offers" ? "নতুন অফার যোগ করুন / Add New Offer" : "নতুন ঘোষণা যোগ করুন / Add New Announcement"}
        </h2>
        <div className="simple-content-form">
          <div>
            <label className="form-label" htmlFor="offer-title-en">{tab === "Announcements" ? "উপরের চলমান বারের লেখা (ইংরেজি) / Scrolling bar text (English)" : "শিরোনাম (ইংরেজি) / Title (English)"}</label>
            <input
              id="offer-title-en"
              className="form-input"
              value={newOffer.title.en}
              onChange={(e) => setNewOffer({ ...newOffer, title: { ...newOffer.title, en: e.target.value } })}
              placeholder={tab === "Announcements" ? "e.g. Eid special offer — shop now" : "e.g. Today's Offer"}
            />
          </div>
          <div>
            <label className="form-label" htmlFor="offer-title-bn">{tab === "Announcements" ? "উপরের চলমান বারের লেখা (বাংলা) / Scrolling bar text (Bangla)" : "শিরোনাম (বাংলা) / Title (Bangla)"}</label>
            <input
              id="offer-title-bn"
              className="form-input"
              value={newOffer.title.bn}
              onChange={(e) => setNewOffer({ ...newOffer, title: { ...newOffer.title, bn: e.target.value } })}
              placeholder={tab === "Announcements" ? "যেমন: ঈদ উপলক্ষে বিশেষ অফার" : "যেমন: আজকের অফার"}
            />
          </div>
          {tab === "Offers" && (
            <>
              <div>
                <label className="form-label" htmlFor="offer-subtitle-en">উপশিরোনাম (ইংরেজি) / Subtitle (English)</label>
                <input
                  id="offer-subtitle-en"
                  className="form-input"
                  value={newOffer.subtitle.en}
                  onChange={(e) => setNewOffer({ ...newOffer, subtitle: { ...newOffer.subtitle, en: e.target.value } })}
                  placeholder="e.g. 50% off, special price today"
                />
              </div>
              <div>
                <label className="form-label" htmlFor="offer-subtitle-bn">উপশিরোনাম (বাংলা) / Subtitle (Bangla)</label>
                <input
                  id="offer-subtitle-bn"
                  className="form-input"
                  value={newOffer.subtitle.bn}
                  onChange={(e) => setNewOffer({ ...newOffer, subtitle: { ...newOffer.subtitle, bn: e.target.value } })}
                  placeholder="যেমন: ৫০% ছাড়, আজকের বিশেষ দাম"
                />
              </div>
            </>
          )}
          {tab === "Offers" && <div>
            <label className="form-label" htmlFor="offer-link">লিংক / Link</label>
            <input
              id="offer-link"
              className="form-input"
              value={newOffer.link}
              onChange={(e) => setNewOffer({ ...newOffer, link: e.target.value })}
              placeholder="/products?discounted=true"
            />
          </div>}
          {tab === "Offers" && <div>
            <label className="form-label" htmlFor="offer-image">ছবির URL (Cloudinary) / Image URL (Cloudinary)</label>
            <input
              id="offer-image"
              className="form-input"
              value={newOffer.image}
              onChange={(e) => setNewOffer({ ...newOffer, image: e.target.value })}
              placeholder="ছবির URL দিন / Enter image URL"
            />
          </div>}
          {tab === "Offers" && <div>
            <label className="form-label" htmlFor="offer-order">সাজানোর ক্রম / Sort Order</label>
            <input
              id="offer-order"
              type="number"
              className="form-input"
              value={newOffer.order}
              onChange={(e) => setNewOffer({ ...newOffer, order: Number(e.target.value) || 0 })}
            />
          </div>}
          {tab === "Offers" && <div>
            <label className="form-label" htmlFor="offer-active">সক্রিয় থাকবে? / Active?</label>
            <select
              id="offer-active"
              className="form-input"
              value={newOffer.active ? "true" : "false"}
              onChange={(e) => setNewOffer({ ...newOffer, active: e.target.value === "true" })}
            >
              <option value="true">হ্যাঁ / Yes</option>
              <option value="false">না / No</option>
            </select>
          </div>}
          <div className="simple-content-actions">
            <button
              type="button"
              className="button-primary"
              onClick={async () => {
                if (tab === "Announcements" && !newOffer.title.en.trim() && !newOffer.title.bn.trim()) {
                  setError("বাংলা অথবা English—যেকোনো এক ঘরে ঘোষণা লিখুন / Enter the announcement in either Bangla or English");
                  return;
                }
                if (tab === "Offers" && newOffer.image.trim() && !/^https:\/\/res\.cloudinary\.com\/[^/]+\//i.test(newOffer.image.trim())) {
                  setError("একটি বৈধ Cloudinary image URL দিন / Enter a valid Cloudinary image URL");
                  return;
                }
                try {
                  const response = await fetch(endpoint, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(tab === "Announcements"
                      ? { title: { en: newOffer.title.en.trim(), bn: newOffer.title.bn.trim() } }
                      : newOffer),
                  });
                  const result = await response.json() as { item?: Item; error?: string };
                  if (!response.ok) throw new Error(result.error || (tab === "Announcements" ? "Could not save the announcement" : "অফার সেভ হয়নি / Could not save the offer"));
                  if (!result.item?._id) throw new Error("সেভ নিশ্চিত করা যায়নি; তালিকা রিফ্রেশ করে দেখুন / Save could not be confirmed; refresh the list");
                  setShowAddForm(false);
                  setNewOffer({
                    title: { en: "", bn: "" },
                    subtitle: { en: "", bn: "" },
                    link: "/products",
                    order: 0,
                    active: true,
                    image: "",
                  });
                  await load(tab);
                  setNotice(tab === "Offers"
                    ? (newOffer.active ? "অফার সেভ হয়েছে এবং সক্রিয় / Offer saved and active" : "অফার সেভ হয়েছে, তবে নিষ্ক্রিয় / Offer saved but inactive")
                    : "যোগ করা হয়েছে / Added successfully");
                } catch (err) {
                  setError(err instanceof Error ? err.message : "সমস্যা হয়েছে / Something went wrong");
                }
              }}
            >
              যোগ করুন / Add
            </button>
            <button className="inline-button" onClick={() => setShowAddForm(false)}>বাতিল / Cancel</button>
          </div>
        </div>
      </section>
    )}
    {isSimpleTab && !showAddForm && (tab !== "Announcements" || can("announcements.add")) && (
      <div className="simple-content-toolbar">
        <button
          type="button"
          className="button-primary"
          onClick={() => setShowAddForm(true)}
        >
          {tab === "Offers" ? "+ নতুন অফার যোগ করুন / Add Offer" : "+ নতুন ঘোষণা যোগ করুন / Add Announcement"}
        </button>
      </div>
    )}
    {editingProduct && <ProductEditor
      product={editingProduct}
      categories={categories}
      vendors={vendors}
      userRole={userRole}
      onClose={() => setEditingProduct(null)}
      onSave={(body) => update(`/api/products/${editingProduct._id}`, "PATCH", body)}
    />}
    <table className="data-table"><thead><tr><th>{tab === "Announcements" ? "Announcement" : "Name"}</th>{tab === "Offers" && <><th>Subtitle</th><th>Link</th><th>Order</th></>}{(tab === "Products" || tab === "My products" || tab === "Featured products") && <><th>Category / options</th><th>Price</th><th>Featured</th></>}{tab !== "Announcements" && <th>Status</th>}{tab === "Products" && <th>Approval</th>}<th>Actions</th></tr></thead><tbody>{items.map((item) => {
      const variants = item.variants ?? [];
      const effectivePrice = item.discountPrice ?? item.price;
      const categoryName = typeof item.category === "object" && item.category !== null ? item.category.name?.en : "";
      const announcementTitle = item.title as { en?: string; bn?: string } | undefined;
      return <tr
        key={item._id}
        draggable={tab === "Categories" && can("categories.edit")}
        onDragStart={tab === "Categories" && can("categories.edit") ? (event) => {
          setDraggedCategoryId(item._id);
          event.dataTransfer.effectAllowed = "move";
        } : undefined}
        onDrop={tab === "Categories" && can("categories.edit") ? (event) => {
          event.preventDefault();
          if (!draggedCategoryId || draggedCategoryId === item._id) return;
          const ordered = items.map((category) => category._id);
          const from = ordered.indexOf(draggedCategoryId);
          const to = ordered.indexOf(item._id);
          if (from < 0 || to < 0) return;
          ordered.splice(from, 1);
          ordered.splice(to, 0, draggedCategoryId);
          void update("/api/categories/reorder", "POST", { items: ordered.map((id, order) => ({ id, order })) });
          setDraggedCategoryId("");
        } : undefined}
        onDragOver={tab === "Categories" && can("categories.edit") ? (event) => event.preventDefault() : undefined}
      >
        <td>{tab === "Announcements" ? <><div><strong>English:</strong> {announcementTitle?.en ?? ""}</div><small className="admin-product-unit"><strong>বাংলা:</strong> {announcementTitle?.bn ?? ""}</small></> : localizedName(item)}{tab === "Categories" && <><small className="admin-product-unit">{item.parentCategory ? "Sub-category" : "Main category"} · Order: {item.order ?? 0} · Drag to reorder</small></>}</td>
        {tab === "Offers" && <>
          <td>{(item.subtitle as { en?: string } | undefined)?.en ?? ""}</td>
          <td>{item.link ?? ""}</td>
          <td>{item.order ?? 0}</td>
        </>}
        {(tab === "Products" || tab === "My products" || tab === "Featured products") && <>
          <td><strong>{categoryName || "—"}</strong><small className="admin-product-unit">{variants.length ? variants.map((variant) => `${variant.label}: ৳${variant.price.toLocaleString("en-BD")} · stock ${variant.stock}`).join(" | ") : `${unitLabel(item.unit)}${item.stock !== undefined ? ` · stock ${item.stock}` : ""}`}</small></td>
          <td>{variants.length ? <><strong>From ৳{Math.min(...variants.map((variant) => variant.price)).toLocaleString("en-BD")}</strong><small className="admin-product-unit">Price varies by option</small></> : effectivePrice === undefined ? "—" : <><strong>৳{effectivePrice.toLocaleString("en-BD")}</strong>{item.discountPrice != null && item.price != null && <small className="admin-product-unit"><del className="admin-regular-price">Regular ৳{item.price.toLocaleString("en-BD")}</del> sale / {unitLabel(item.unit)}</small>}{item.discountPrice == null && <small className="admin-product-unit">per {unitLabel(item.unit)}</small>}</>}</td>
          <td>{item.featured ? "Yes" : "No"}{can("featured_products.edit") && <button className="inline-button" onClick={() => void update(`/api/products/${item._id}`, "PATCH", { featured: !item.featured })}>Toggle</button>}</td>
        </>}
        {tab !== "Announcements" && <td><span className="status-pill">{tab === "Categories" && item.archived === true ? "archived" : item.active === false ? "inactive" : "active"}</span></td>}
        {tab === "Products" && <td><span className="status-pill">{item.approved === false ? "pending review" : "approved"}</span>{can("products.approve") && <button className="inline-button" onClick={() => void update(`/api/products/${item._id}`, "PATCH", { approved: item.approved === false, active: item.approved === false })}>{item.approved === false ? "Approve" : "Unapprove"}</button>}</td>}
        <td>{tab !== "Featured products" && ((tab === "Categories" && can("categories.edit")) || (tab === "Banners" && can("banners.edit")) || (tab === "Offers" && can("offers.edit")) || (tab === "Announcements" && can("announcements.edit")) || ((tab === "Products" || tab === "My products") && can("products.edit"))) && <button className="inline-button" onClick={() => {
      if (tab === "Categories") {
        const name = item.name as { en?: string; bn?: string };
        const en = window.prompt("Category name in English", name?.en ?? "");
        if (en === null) return;
        const bn = window.prompt("Category name in Bangla", name?.bn ?? "");
        if (bn === null) return;
        const parentCategory = window.prompt("Parent category ID (optional; leave blank for none)", String(item.parentCategory ?? ""));
        if (parentCategory === null) return;
        const order = window.prompt("Order / Priority", String(item.order ?? 0));
        if (order === null) return;
        const variantTemplate = window.prompt(`Default product options (${VARIANT_TEMPLATE_KEYS.filter((key) => key !== "standard_default").join(", ")}; leave blank to detect automatically)`, typeof item.variantTemplate === "string" ? item.variantTemplate : "");
        if (variantTemplate === null) return;
        const isFeatured = window.prompt("Show in homepage category strip? (yes/no)", item.isFeatured ? "yes" : "no");
        if (isFeatured === null) return;
        void update(`${endpoint}/${item._id}`, "PATCH", {
          name: { en, bn },
          parentCategory: parentCategory.trim() || undefined,
          variantTemplate: variantTemplate.trim(),
          order: Number(order),
          isFeatured: /^y(es)?|true|1$/i.test(isFeatured.trim()),
          attributeDefinitions: item.attributeDefinitions ?? [],
        });
      } else if (tab === "Banners") {
        const title = item.title as { en?: string; bn?: string };
        const en = window.prompt("Banner title in English", title?.en ?? "");
        if (en === null) return;
        const bn = window.prompt("Banner title in Bangla", title?.bn ?? "");
        if (bn === null) return;
        const subtitle = item.subtitle as { en?: string; bn?: string };
        const subtitleEn = window.prompt("Banner subtitle in English", subtitle?.en ?? "");
        if (subtitleEn === null) return;
        const subtitleBn = window.prompt("Banner subtitle in Bangla", subtitle?.bn ?? "");
        if (subtitleBn === null) return;
        const button = item.buttonText as { en?: string; bn?: string } | undefined;
        const buttonEn = window.prompt("Shop Now button text in English (optional)", button?.en ?? "");
        if (buttonEn === null) return;
        const buttonBn = window.prompt("Shop Now button text in Bangla (optional)", button?.bn ?? "");
        if (buttonBn === null) return;
        const bgColor = window.prompt("Background color (optional: #hex, CSS color, or gradient; leave blank for default #020617)", String(item.bgColor ?? ""));
        if (bgColor === null) return;
        const link = window.prompt("Destination link (optional: relative path or HTTPS URL; leave blank for no redirect)", item.link ?? "");
        if (link === null) return;
        const order = window.prompt("Sort order", String(item.order ?? 0));
        if (order === null) return;
        const startDate = window.prompt("Start date (optional, ISO or YYYY-MM-DDTHH:mm; leave blank to clear)", String(item.startDate ?? ""));
        if (startDate === null) return;
        const endDate = window.prompt("End date (optional, ISO or YYYY-MM-DDTHH:mm; leave blank to clear)", String(item.endDate ?? ""));
        if (endDate === null) return;
        void update(`${endpoint}/${item._id}`, "PATCH", {
          title: { en, bn },
          subtitle: { en: subtitleEn, bn: subtitleBn },
          buttonText: buttonEn.trim() || buttonBn.trim() ? { en: buttonEn.trim(), bn: buttonBn.trim() } : { en: "", bn: "" },
          bgColor: bgColor.trim() || undefined,
          link: link.trim(),
          order: Number(order),
          startDate: startDate.trim() || undefined,
          endDate: endDate.trim() || undefined,
        });
      } else if (tab === "Offers") {
        const offerTitle = item.title as { en?: string; bn?: string };
        const en = window.prompt("Offer title in English", offerTitle?.en ?? "");
        if (en === null) return;
        const bn = window.prompt("Offer title in Bangla", offerTitle?.bn ?? "");
        if (bn === null) return;
        const offerSubtitle = item.subtitle as { en?: string; bn?: string };
        const subtitleEn = window.prompt("Offer subtitle in English", offerSubtitle?.en ?? "");
        if (subtitleEn === null) return;
        const subtitleBn = window.prompt("Offer subtitle in Bangla", offerSubtitle?.bn ?? "");
        if (subtitleBn === null) return;
        const link = window.prompt("Destination link (relative path or HTTPS URL)", item.link ?? "/products");
        if (link === null) return;
        const order = window.prompt("Sort order", String(item.order ?? 0));
        if (order === null) return;
        const image = window.prompt("Cloudinary image URL", String(item.image ?? ""));
        if (image !== null) void update(`${endpoint}/${item._id}`, "PATCH", { title: { en, bn }, subtitle: { en: subtitleEn, bn: subtitleBn }, link, order: Number(order), ...(image.trim() ? { image: image.trim() } : {}) });
      } else if (tab === "Announcements") {
        const announcementTitle = item.title as { en?: string; bn?: string } | undefined;
        const en = window.prompt("Announcement text in English", announcementTitle?.en ?? "");
        if (en === null) return;
        const bn = window.prompt("Announcement text in Bangla", announcementTitle?.bn ?? "");
        if (bn === null) return;
        if (!en.trim() && !bn.trim()) {
          setError("Enter the announcement in English or Bangla.");
          return;
        }
        const link = window.prompt("Destination link (optional)", String(item.link ?? ""));
        if (link === null) return;
        const order = window.prompt("Sort order", String(item.order ?? 0));
        if (order === null) return;
        void update(`${endpoint}/${item._id}`, "PATCH", {
          title: { en: en.trim(), bn: bn.trim() },
          link: link.trim() || "/products",
          order: Number(order),
        });
      } else {
        setEditingProduct(item);
      }
    }}>Edit</button>}
    {tab === "Categories" && can("categories.edit") && <CategoryImageUploader item={item} update={update} setError={setError} />}
    {tab === "Banners" && can("banners.edit") && <BannerMediaUploader item={item} update={update} setError={setError} setNotice={setNotice} />}
    {tab === "Categories" && can("categories.edit") && item.archived === true && <button className="inline-button" onClick={() => void update(`${endpoint}/${item._id}`, "PATCH", { archived: false, active: true })}>Restore</button>}
    {tab === "Categories" && can("categories.delete") && item.archived !== true && <button className="inline-button" onClick={() => {
      const reason = window.prompt("Archive reason (optional)", "");
      if (reason !== null && window.confirm("Archive this category? Existing products and sub-categories will be preserved.")) void update(`${endpoint}/${item._id}`, "DELETE", { action: "archive", reason: reason.trim() });
    }}>Archive</button>}
    {tab !== "Categories" && tab !== "Featured products" && tab !== "My products" && ((tab === "Banners" && can("banners.edit")) || (tab === "Offers" && can("offers.edit")) || (tab === "Announcements" && can("announcements.edit"))) && <button className="inline-button" onClick={() => void update(`${endpoint}/${item._id}`, "PATCH", { active: item.active === false })}>{item.active === false ? "Activate" : "Deactivate"}</button>}
    {tab === "Banners" && can("banners.delete") && <button className="inline-button" onClick={() => {
      if (window.confirm("Delete this banner permanently?")) void update(`${endpoint}/${item._id}`, "DELETE");
    }}>Delete banner</button>}
    {tab === "Categories" && can("categories.delete") && <><button className="inline-button" onClick={() => deleteCategory(item)}>Delete</button><button className="inline-button" onClick={() => reassignAndDeleteCategory(item)}>Reassign &amp; delete</button></>}
    {tab === "Announcements" && can("announcements.delete") && <button className="inline-button" onClick={() => {
      if (window.confirm("Delete this announcement?")) void update(`${endpoint}/${item._id}`, "DELETE");
    }}>Delete</button>}
    {(tab === "Products" || tab === "My products") && can("products.delete") && <button className="inline-button" title="Moves the product to the recycle bin; it can be restored." onClick={() => {
      const isProduct = tab === "Products" || tab === "My products" || tab === "Featured products";
      const prompt = isProduct ? "Move this product to the Product Recycle Bin? An admin can restore it." : "Delete this item?";
      if (window.confirm(prompt)) void update(`${endpoint}/${item._id}`, "DELETE");
    }}>Delete</button>}
    </td></tr>;
    })}</tbody></table></>;
  }
  if (["Bookings", "Customer Orders", "My bookings"].includes(tab)) {
    const staffStats = new Map<string, { delivered: number; failed: number; complaints: number }>();
    for (const order of items) {
      const delivery = order.delivery;
      const deliveryEvents = order.deliveryAudit?.filter((entry) => entry.event === "delivery_delivered" || entry.event === "delivery_failed") ?? [];
      const actors = new Set([
        ...deliveryEvents.map((entry) => entry.actorId),
        delivery?.deliveredBy,
        delivery?.failedBy,
      ].filter((actor): actor is string => Boolean(actor)));
      for (const actor of actors) {
        const stats = staffStats.get(actor) ?? { delivered: 0, failed: 0, complaints: 0 };
        const actorEvents = deliveryEvents.filter((entry) => entry.actorId === actor);
        if (actorEvents.length) {
          stats.delivered += actorEvents.filter((entry) => entry.event === "delivery_delivered").length;
          stats.failed += actorEvents.filter((entry) => entry.event === "delivery_failed").length;
        } else {
          if (delivery?.deliveredBy === actor && order.status === "delivered") stats.delivered += 1;
          if (delivery?.failedBy === actor && order.status === "failed") stats.failed += 1;
        }
        stats.complaints += delivery?.reports?.length ?? 0;
        staffStats.set(actor, stats);
      }
    }
    return <>{can("manage_bookings") && <AdminDeliveryTracking />}<p className="delivery-review-note">Delivery pattern flags are review signals only; they do not automatically penalize staff. Items and cash are counted as received only after admin verification or physical settlement.</p>
    {can("manage_bookings") && <section className="delivery-admin-settings" aria-label="Delivery settings">
      <label>Automatic audit sampling (%)
        <input type="number" min="0" max="100" step="1" value={auditFrequency} onChange={(event) => setAuditFrequency(Number(event.target.value))} />
      </label>
      <button className="button-secondary" onClick={() => void update("/api/admin/delivery-settings", "PATCH", { auditFrequencyPercent: auditFrequency })}>Save audit frequency</button>
      <p>Each order is sampled at most once after a successful delivery update. Sampling creates an admin review request only.</p>
      <p>In-site notifications: available.</p>
      <p>SMTP email: {notificationProviders ? notificationProviders.emailConfigured ? "configured" : "not configured" : "checking configuration"}.</p>
      {!notificationProviders?.emailConfigured && <p className="form-error" role="alert">Email is unavailable until SMTP_HOST, SMTP_USER, and SMTP_PASS are configured on the server. SMTP_PORT and SMTP_FROM are optional.</p>}
      <p>SMS provider credentials: {notificationProviders ? notificationProviders.smsConfigured ? "configured" : "not configured" : "checking configuration"}.</p>
      {!notificationProviders?.smsConfigured && <p className="form-error" role="alert">SMS is unavailable. Configure DELIVERY_SMS_PROVIDER_URL and DELIVERY_SMS_API_KEY on the server. Keep API keys secret and never prefix them with NEXT_PUBLIC_.</p>}
      <p>Delivery status updates currently appear in the customer account; external delivery email/SMS sending requires a provider integration.</p>
    </section>}
    <table className="data-table"><thead><tr><th>Order</th><th>Customer / items</th><th>Total</th><th>Status / verification</th><th>Delivery management</th></tr></thead><tbody>{items.map((item) => {
    const itemLines = item.items ?? [];
    const possible = statuses.filter((next) => {
      const eligible = itemLines.filter((line) => canMove(line.status, next));
      return tab === "My bookings" ? eligible.length > 0 : itemLines.length > 0 && eligible.length === itemLines.length;
    });
    const canManage = tab === "My bookings" || can("manage_bookings");
    const customer = item.customerInfo;
    const delivery = item.delivery;
    const assignedStaff = deliveryAssignees.find((staff) => staff.id === delivery?.assignment?.assignedTo);
    const openReports = delivery?.reports?.filter((report) => report.status === "open") ?? [];
    const pendingReturns = delivery?.returns?.filter((receipt) => receipt.status === "pending_confirmation") ?? [];
    const handovers = delivery?.handovers ?? [];
    const staffIds = new Set([delivery?.deliveredBy, delivery?.failedBy].filter((actor): actor is string => Boolean(actor)));
    const riskFlags = [...staffIds].flatMap((actor) => {
      const stats = staffStats.get(actor);
      if (!stats) return [];
      const outcomes = stats.delivered + stats.failed;
      return [
        ...(outcomes >= 20 && stats.delivered / outcomes >= 0.98 ? ["Unusually high delivery success rate"] : []),
        ...(stats.complaints >= 3 ? ["Repeated customer complaints"] : []),
      ];
    });
    const hasShippedItems = itemLines.some((line) => line.status === "shipped");
    const hasRetryItems = itemLines.some((line) => line.status === "failed");
    const canAssignOrder = (item.status === "shipped" || item.status === "failed") && itemLines.length > 0 && itemLines.every((line) => line.status === "shipped" || line.status === "failed");
    const canDeliver = canManage && (hasShippedItems || hasRetryItems);
    const deliveryEndpoint = `/api/orders/${item._id}/delivery`;
    return <tr key={item._id}><td>#{item._id.slice(-8).toUpperCase()}<br />{item.deliveryAuditValid === false && <span className="delivery-flag">Audit history integrity check failed</span>}</td><td>{customer && <><strong>{customer.name}</strong><br />{customer.phone}<br />{[customer.address, customer.area, customer.union, customer.upazila, customer.district, customer.division].filter(Boolean).join(", ")}<br />{customer.location && <a className="delivery-meta" href={`https://www.google.com/maps/search/?api=1&query=${customer.location.latitude},${customer.location.longitude}`} target="_blank" rel="noopener noreferrer">Open customer location in Maps</a>}</>}{itemLines.map((line) => `${line.title}${line.variantLabel ? ` (${line.variantLabel})` : ""} × ${line.quantity} ${unitLabel(line.unit)} · ৳${Number(line.unitPrice ?? 0).toLocaleString("en-BD")} each · ৳${(Number(line.unitPrice ?? 0) * Number(line.quantity ?? 0)).toLocaleString("en-BD")} total (${line.status})`).join(", ")}{riskFlags.map((flag) => <span className="delivery-flag" key={flag}>{flag}</span>)}</td><td>৳{Number(item.total ?? 0).toLocaleString("en-BD")}</td><td><span className="status-pill">{item.status}</span><br />{delivery?.assignment && <span className="delivery-meta">Assigned to {assignedStaff ? `${assignedStaff.name} (${assignedStaff.employeeId})` : delivery.assignment.assignedTo}</span>}{delivery?.progress && <span className="delivery-meta">Delivery progress: {delivery.progress.replaceAll("_", " ")}</span>}{delivery?.cod && <span className="delivery-meta">COD due ৳{delivery.cod.due.toLocaleString("en-BD")} · collected ৳{delivery.cod.collected.toLocaleString("en-BD")} · settled ৳{delivery.cod.settled.toLocaleString("en-BD")} · discrepancy ৳{delivery.cod.discrepancy.toLocaleString("en-BD")}</span>}<span className="delivery-meta">Admin verification: {delivery?.verificationStatus ?? "not_required"}</span>{item.deliveryAuditProtection && <span className="delivery-meta">Audit protection: {item.deliveryAuditProtection}</span>}{delivery?.deliveredAt && <span className="delivery-meta">Delivered {new Date(delivery.deliveredAt).toLocaleString()} · staff {delivery.deliveredBy}</span>}{delivery?.failedReason && <span className="delivery-meta">Failed: {delivery.failedReason}</span>}{delivery?.notes && <span className="delivery-meta">Note: {delivery.notes}</span>}{handovers.map((handover) => {
      const remaining = Math.max(0, handover.acceptedQuantity - handover.verifiedDeliveredQuantity - handover.returnedQuantity - handover.missingQuantity - handover.disputedQuantity);
      return <div className="delivery-ledger" key={handover._id}>
        <strong>{handover.title} · assigned to {handover.assignedTo}</strong>
        <span>Assigned {handover.assignedQuantity} · accepted {handover.acceptedQuantity} · delivered reported {handover.deliveredQuantity} · verified delivered {handover.verifiedDeliveredQuantity}</span>
        <span>Physically returned {handover.returnedQuantity} · remaining {remaining} · missing {handover.missingQuantity} · disputed {handover.disputedQuantity}</span>
        <span>COD due ৳{handover.codDue.toLocaleString("en-BD")} · reported collected ৳{handover.codCollected.toLocaleString("en-BD")} · physically settled ৳{handover.codSettled.toLocaleString("en-BD")} · discrepancy ৳{handover.codDisputed.toLocaleString("en-BD")}</span>
        {handover.assignedTo === userId && !handover.acceptedAt && <button className="inline-button" onClick={() => { const quantity = window.prompt(`Physical quantity accepted for ${handover.title}`, String(handover.assignedQuantity)); if (quantity !== null) void update(deliveryEndpoint, "POST", { action: "accept_handover", handoverId: handover._id, acceptedQuantity: Number(quantity) }); }}>Accept physical handover</button>}
        {handover.assignedTo === userId && Boolean(handover.acceptedAt) && <button className="inline-button" onClick={() => { const amount = window.prompt(`COD physically collected so far (due ৳${handover.codDue})`, String(handover.codCollected)); if (amount !== null) void update(deliveryEndpoint, "POST", { action: "record_cod_collection", handoverId: handover._id, amount: Number(amount) - handover.codCollected }); }}>Record COD collection</button>}
        {can("manage_bookings") && <><button className="inline-button" onClick={() => { const quantity = window.prompt(`Verified delivered quantity (reported: ${handover.deliveredQuantity})`, String(handover.deliveredQuantity)); if (quantity !== null) void update(deliveryEndpoint, "POST", { action: "verify_handover", handoverId: handover._id, verifiedQuantity: Number(quantity) }); }}>Verify delivered quantity</button><button className="inline-button" onClick={() => { const missing = window.prompt("Additional missing quantity", "0"); if (missing === null) return; const disputed = window.prompt("Additional disputed quantity", "0"); if (disputed !== null) void update(deliveryEndpoint, "POST", { action: "reconcile_handover", handoverId: handover._id, missingQuantity: Number(missing), disputedQuantity: Number(disputed) }); }}>Reconcile quantity</button><button className="inline-button" onClick={() => { const amount = window.prompt(`Physical COD amount received (reported: ৳${handover.codCollected})`, String(handover.codCollected)); if (amount !== null) void update(deliveryEndpoint, "POST", { action: "settle_cod", handoverId: handover._id, amount: Number(amount) }); }}>Settle COD physically</button></>}
      </div>;
    })}{openReports.map((report) => <span className="delivery-flag" key={report._id}>Customer report: {report.reason}{report.details ? ` — ${report.details}` : ""}</span>)}{item.deliveryAudit && item.deliveryAudit.length > 0 && <details className="delivery-audit-history"><summary>Audit history ({item.deliveryAudit.length})</summary><ol>{item.deliveryAudit.map((entry, index) => <li key={`${entry.hash}-${index}`}><strong>{entry.event}</strong><span>{new Date(entry.occurredAt).toLocaleString()} · {entry.actorRole} {entry.actorId}</span>{entry.details && <span>{entry.details}</span>}<code>{entry.hash}</code></li>)}</ol></details>}</td><td>{canManage ? <><select defaultValue="" aria-label="Update order status" onChange={(event) => { if (event.target.value) void update(`/api/orders/${item._id}`, "PATCH", { status: event.target.value }); }}><option value="">Order status</option>{possible.map((status) => <option key={status} value={status}>{status}</option>)}</select><div className="delivery-actions">
      {can("manage_bookings") && canAssignOrder && handovers.length === 0 && deliveryAssignees.length === 0 && <span className="delivery-meta">Assign order unavailable: no active delivery staff accounts found.</span>}
      {can("manage_bookings") && canAssignOrder && handovers.length === 0 && deliveryAssignees.length > 0 && <button className="inline-button" onClick={() => {
        const staffIndex = window.prompt(`Assign this order to which delivery staff member?\n${deliveryAssignees.map((staff, index) => `${index + 1}) ${staff.name} (${staff.employeeId})`).join("\n")}`);
        if (staffIndex === null) return;
        const staff = deliveryAssignees[Number(staffIndex) - 1];
        if (!staff) { setError("Choose a valid delivery staff number."); return; }
        void update(`/api/admin/orders/${item._id}/delivery-assignment`, "PATCH", { deliveryStaffId: staff.id });
      }}>{delivery?.assignment ? "Reassign order" : "Assign order"}</button>}
      {can("manage_bookings") && deliveryActors.length > 0 && itemLines.filter((line) => line.status === "shipped" && line.productId).map((line) => <button className="inline-button" key={`assign-${line.productId}-${line.variantId ?? ""}`} onClick={() => {
        const staffIndex = window.prompt(`Assign ${line.title} to which delivery actor?\n${deliveryActors.map((staff, index) => `${index + 1}) ${staff.name} (${staff.role})`).join("\n")}`);
        if (staffIndex === null) return;
        const staff = deliveryActors[Number(staffIndex) - 1];
        if (!staff) { setError("Choose a valid delivery actor number."); return; }
        const alreadyAssigned = handovers.filter((handover) => handover.productId === line.productId && handover.variantId === line.variantId).reduce((sum, handover) => sum + handover.assignedQuantity, 0);
        const quantity = window.prompt(`Quantity to assign (remaining: ${line.quantity - alreadyAssigned})`, String(line.quantity - alreadyAssigned));
        if (quantity !== null) void update(deliveryEndpoint, "POST", { action: "assign_handover", productId: line.productId, ...(line.variantId ? { variantId: line.variantId } : {}), assignedTo: staff.id, assignedQuantity: Number(quantity) });
      }}>Assign {line.title}</button>)}
      {canDeliver && <>{can("manage_bookings") && shouldShowAdminOutForDelivery(item.status, delivery?.progress) && <button className="inline-button" onClick={() => void update(deliveryEndpoint, "POST", { action: "progress", status: "out_for_delivery" })}>Mark out for delivery</button>}{(hasShippedItems || hasRetryItems) && delivery?.progress === "out_for_delivery" && <button className="inline-button" onClick={() => { const notes = window.prompt("Optional delivery notes", ""); if (notes === null) return; void update(deliveryEndpoint, "POST", { action: "delivered", notes, notifyCustomer: window.confirm("Send an in-site delivery notification to the customer?") }); }}>{hasRetryItems ? "Retry delivery / mark delivered" : "Mark delivered"}</button>}{(hasShippedItems || hasRetryItems) && delivery?.progress !== "out_for_delivery" && <span className="delivery-meta">Mark out for delivery before delivered.</span>}{hasShippedItems && <button className="inline-button" onClick={() => { const reason = window.prompt("Required reason for failed delivery"); if (reason?.trim()) void update(deliveryEndpoint, "POST", { action: "failed", reason: reason.trim() }); }}>Mark failed</button>}</>}
      {can("manage_bookings") && delivery?.cod?.collectedAt && !delivery.cod.settledAt && <button className="inline-button" onClick={() => { const amount = window.prompt(`Physical COD amount received (reported: ৳${delivery.cod?.collected.toLocaleString("en-BD")})`, String(delivery.cod?.collected ?? 0)); if (amount === null) return; const settled = Number(amount); if (!amount.trim() || !Number.isFinite(settled) || settled < 0) { setError("Enter a valid COD settlement amount."); return; } void update(deliveryEndpoint, "POST", { action: "settle_order_cod", amount: settled }); }}>Settle order COD</button>}
      {can("manage_bookings") && <><button className="inline-button" onClick={() => { const reason = window.prompt("Reason for requesting admin verification or audit"); if (reason?.trim()) void update(deliveryEndpoint, "POST", { action: "request_verification", reason: reason.trim() }); }}>Request audit</button>{delivery?.verificationStatus === "pending" && <><button className="inline-button" onClick={() => void update(deliveryEndpoint, "POST", { action: "verify", status: "verified" })}>Verify delivery</button><button className="inline-button" onClick={() => { const notes = window.prompt("Reason for flagging this delivery"); if (notes?.trim()) void update(deliveryEndpoint, "POST", { action: "verify", status: "flagged", notes: notes.trim() }); }}>Flag delivery</button></>}</>}
      {canManage && itemLines.some((line) => line.status === "delivered" || line.status === "failed") && <button className="inline-button" onClick={() => { const counted = []; for (const line of itemLines.filter((entry) => entry.status === "delivered" || entry.status === "failed")) { if (!line.productId) { setError("Order product details are unavailable for return counting."); return; } const value = window.prompt(`Physical count received for ${line.title} (ordered: ${line.quantity})`, String(line.quantity)); if (value === null) return; const quantity = Number(value); if (!Number.isFinite(quantity) || quantity < 0 || quantity > line.quantity) { setError(`Enter a physical count from 0 to ${line.quantity} for ${line.title}.`); return; } if (quantity > 0) counted.push({ productId: line.productId, ...(line.variantId ? { variantId: line.variantId } : {}), countedQuantity: quantity }); } if (!counted.length) { setError("At least one returned product must be physically counted."); return; } const notes = window.prompt("Optional return receipt notes", ""); if (notes !== null) void update(deliveryEndpoint, "POST", { action: "record_return", items: counted, notes }); }}>Record physical return</button>}
      {can("manage_bookings") && pendingReturns.map((receipt) => <button className="inline-button" key={receipt._id} onClick={() => { const condition = window.prompt(`Inspect returned item condition for ${receipt.title}: good / damaged / disputed`, "good"); if (condition && ["good", "damaged", "disputed"].includes(condition)) void update(deliveryEndpoint, "POST", { action: "confirm_return", returnId: receipt._id, condition }); else if (condition !== null) setError("Choose good, damaged, or disputed. Only good items are restocked."); }}>Inspect and confirm return: {receipt.title} ({receipt.countedQuantity}/{receipt.expectedQuantity})</button>)}
      {can("manage_bookings") && openReports.map((report) => <button className="inline-button" key={report._id} onClick={() => { if (window.confirm("Mark this customer delivery report as reviewed and resolved?")) void update(deliveryEndpoint, "POST", { action: "resolve_report", reportId: report._id }); }}>Resolve report: {report.reason}</button>)}
      {tab === "Customer Orders" && can("customer_orders.delete") && <button className="inline-button" onClick={() => { if (window.confirm("Remove this order from active order lists? The order and its delivery/audit history will be retained.")) void update(`/api/orders/${item._id}`, "DELETE"); }}>Delete order</button>}
      </div></> : <span className="subtle">View only</span>}</td></tr>;
  })}</tbody></table></>;
  }
  if (tab === "Vendor applications" || tab === "Reseller & Wholesaler applications" || tab === "Reseller Applications" || tab === "Wholesaler Applications") {
    const filtered = tab === "Reseller Applications" ? items.filter((item) => item.applicationType === "reseller")
      : tab === "Wholesaler Applications" ? items.filter((item) => item.applicationType === "wholesaler")
      : tab === "Reseller & Wholesaler applications" ? items.filter((item) => item.applicationType === "reseller" || item.applicationType === "wholesaler")
      : items.filter((item) => (item.applicationType ?? "vendor") === "vendor");
    const emptyLabel = tab === "Reseller Applications" ? "কোনো রিসেলার আবেদন নেই।" : tab === "Wholesaler Applications" ? "কোনো হোলসেলার আবেদন নেই।" : tab === "Reseller & Wholesaler applications" ? "কোনো রিসেলার/হোলসেলার আবেদন নেই।" : "কোনো ভেন্ডর আবেদন নেই।";
    const canManageApplications = tab === "Reseller Applications" ? can("reseller_applications.manage")
      : tab === "Wholesaler Applications" ? can("wholesaler_applications.manage")
        : tab === "Reseller & Wholesaler applications" ? can("reseller_applications.manage") || can("wholesaler_applications.manage")
          : can("vendor_applications.manage");
    if (filtered.length === 0) return <p className="subtle">{emptyLabel}</p>;
    return <table className="data-table"><thead><tr><th>Type</th><th>Shop / contact</th><th>Details / documents</th><th>Status</th><th>Decision</th></tr></thead><tbody>{filtered.map((item) => <tr key={item._id}><td><span className="status-pill">{String((item as Record<string, unknown>).applicationType ?? "vendor")}</span></td><td>{String(item.shopName)}<br />{String(item.email)}<br />{item.createdAt ? new Date(String(item.createdAt)).toLocaleString() : ""}</td><td><strong>{String(item.name)}</strong> · {String(item.phone)}<br />{String(item.address)}{(item as Record<string, unknown>).tradeLicense ? <><br />Trade license: {String((item as Record<string, unknown>).tradeLicense)}</> : null}{(item as Record<string, unknown>).description ? <><br /><span className="subtle">{String((item as Record<string, unknown>).description)}</span></> : null}<br />{Array.isArray(item.documents) && item.documents.map((document, index) => <a className="inline-button" key={String(document)} href={String(document)} target="_blank" rel="noreferrer">Document {index + 1}</a>)}</td><td><span className="status-pill">{String(item.status)}</span></td><td>{canManageApplications && item.status === "pending" && <><button className="inline-button" onClick={() => void update(`/api/vendor-applications/${item._id}`, "PATCH", { status: "approved" })}>Approve</button><button className="inline-button" onClick={() => void update(`/api/vendor-applications/${item._id}`, "PATCH", { status: "rejected" })}>Reject</button></>}{canManageApplications && <button className="inline-button" onClick={() => { const approved = item.status === "approved"; if (window.confirm(approved ? "Remove this application? If the account has products or orders, it will be suspended instead of deleted." : "Delete this application permanently?")) void update(`/api/vendor-applications/${item._id}`, "DELETE").then((failure) => { if (!failure) setNotice("Application removed."); }); }}>Delete</button>}</td></tr>)}</tbody></table>;
  }
  if (tab === "Messages") return <table className="data-table"><thead><tr><th>From</th><th>Subject</th><th>Message</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>{items.map((item) => <tr key={item._id}><td><strong>{String(item.name)}</strong><br />{String(item.email)}{item.phone ? <><br />Phone: {String(item.phone)}</> : null}{item.address ? <><br />Address: {String(item.address)}</> : null}{item.inquiryType ? <><br /><span className="status-pill">{String(item.inquiryType)}</span></> : null}</td><td>{String(item.subject)}</td><td style={{ whiteSpace: "pre-wrap" }}>{String(item.message)}</td><td>{new Date(String(item.createdAt)).toLocaleDateString()}</td><td>{item.read ? <span className="status-pill">Read</span> : <span className="status-pill">New</span>}</td><td>{can("messages.edit") && <button className="inline-button" onClick={() => void update(`/api/contact/${item._id}`, "PATCH", { read: !item.read })}>{item.read ? "Mark unread" : "Mark read"}</button>}{can("messages.delete") && <button className="inline-button" onClick={() => { if (window.confirm("এই মেসেজটি স্থায়ীভাবে মুছে ফেলবেন?")) void update(`/api/contact/${item._id}`, "DELETE"); }}>Delete</button>}</td></tr>)}</tbody></table>;
  if (tab === "Admin users") return <table className="data-table">
    <thead><tr><th>Name</th><th>Email</th><th>Permissions granted</th><th>Products added / limit</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>{items.map((item) => {
      const id = String(item._id);
      const isEditing = editingAdminId === id;
      const currentUser = {
        role: "admin",
        permissions: Array.isArray(item.permissions) ? item.permissions.map(String) : [],
        ...(Array.isArray(item.adminSections) ? { adminSections: item.adminSections as AdminSection[] } : {}),
        ...(Array.isArray(item.adminPermissions) ? { adminPermissions: item.adminPermissions.filter((value): value is string => typeof value === "string") } : {}),
      };
      const currentPermissions = permissionOptions
        .filter(({ id: permission }) => hasRegisteredAdminPermission(currentUser, permission))
        .map(({ id: permission }) => permission);
      return <Fragment key={id}>
        <tr>
          <td>{String(item.name)}</td><td>{String(item.email)}</td>
          <td>{sectionLabels(item.adminSections, item.permissions, item.adminPermissions).join(" | ")}</td>
          <td>{typeof item.maxProducts === "number" ? `${Number(item.productsAdded ?? 0)} / ${item.maxProducts}` : "No limit (existing account)"}</td>
          <td>{String(item.status)}</td>
          <td>
            <button className="inline-button" onClick={() => {
              if (isEditing) {
                setEditingAdminId("");
                setEditingAdminPermissions([]);
              } else {
                setEditingAdminId(id);
                setEditingAdminPermissions(currentPermissions);
              }
            }}>{isEditing ? "Cancel" : "Edit permissions"}</button>
            <button className="inline-button" onClick={() => void update(`/api/admin/users/${id}`, "PATCH", { status: item.status === "active" ? "inactive" : "active" })}>{item.status === "active" ? "Deactivate" : "Activate"}</button>
            <button className="inline-button" disabled={id === userId} onClick={() => { if (window.confirm("Delete this sub-admin permanently?")) void update(`/api/admin/users/${id}`, "DELETE").then((failure) => { if (!failure) setNotice("Sub-admin deleted."); }); }}>Delete</button>
          </td>
        </tr>
        {isEditing && <tr><td colSpan={6}>
          <div className="permissions-field">
            <p>Select the menus and actions this sub-admin can use</p>
            <div className="permission-grid">{permissionOptions.map(({ id, label, details }) => <label className="permission-option" key={id}>
              <input type="checkbox" checked={editingAdminPermissions.includes(id)} onChange={(event) => setEditingAdminPermissions((current) => event.target.checked
                ? current.includes(id) ? current : [...current, id]
                : current.filter((value) => value !== id))} />
              <span><strong>{label}</strong><small>{details}</small></span>
            </label>)}</div>
            <button type="button" className="button-primary" onClick={() => void saveAdminSections(id)}>Save selected permissions</button>
          </div>
        </td></tr>}
      </Fragment>;
    })}</tbody>
  </table>;
  return items.length ? <pre>{JSON.stringify(items, null, 2)}</pre> : <p className="subtle">Nothing to show yet.</p>;
}

function CategoryImageUploader({ item, update, setError }: {
  item: Item;
  update: (url: string, method: "PATCH" | "DELETE" | "POST", body?: unknown) => Promise<string | null>;
  setError: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function uploadImage(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if ((file.type && !file.type.startsWith("image/")) || file.size > 10 * 1024 * 1024) {
      setError(file.size > 10 * 1024 * 1024 ? "Each image must be smaller than 10 MB." : "Choose an image file.");
      input.value = "";
      return;
    }

    setUploading(true);
    setError("");
    try {
      const image = await uploadToCloudinary(file);
      await update(`/api/categories/${item._id}`, "PATCH", { image });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Image upload failed.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  return <>
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      hidden
      disabled={uploading}
      onChange={(event) => void uploadImage(event)}
    />
    <button
      type="button"
      className="inline-button"
      disabled={uploading}
      onClick={() => inputRef.current?.click()}
    >
      {uploading ? "Uploading image…" : item.image ? "Change image" : "Add image"}
    </button>
  </>;
}

function BannerMediaUploader({ item, update, setError, setNotice }: {
  item: Item;
  update: (url: string, method: "PATCH" | "DELETE" | "POST", body?: unknown) => Promise<string | null>;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const media = item.media?.length ? item.media : item.image ? [item.image] : [];

  async function uploadMedia(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    if (!files.length) return;
    if (media.length + files.length > 12) {
      setError(`A banner can contain up to 12 images/videos. ${media.length} already added.`);
      input.value = "";
      return;
    }
    const supportedTypes = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm"];
    if (files.some((file) => !supportedTypes.includes(file.type))) {
      setError("Choose JPG, PNG, WebP, MP4, or WebM files.");
      input.value = "";
      return;
    }
    const oversized = files.find((file) => file.size > (file.type.startsWith("video/") ? 50 : 10) * 1024 * 1024);
    if (oversized) {
      setError(oversized.type.startsWith("video/") ? "Each video must be smaller than 50 MB." : "Each image must be smaller than 10 MB.");
      input.value = "";
      return;
    }

    setUploading(true);
    setError("");
    try {
      const results = await Promise.allSettled(files.map((file) => uploadToCloudinary(file, "banner-media")));
      const urls = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      if (urls.length) {
        const nextMedia = [...media, ...urls];
        const failure = await update(`/api/banners/${item._id}`, "PATCH", { media: nextMedia, image: nextMedia[0] });
        if (!failure) setNotice(`${urls.length} banner media file(s) added.`);
      }
      const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
      if (failed) setError(failed.reason instanceof Error ? failed.reason.message : `${urls.length} media file(s) uploaded, but another file failed.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Banner media upload failed.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  async function removeMedia(index: number) {
    if (media.length <= 1) {
      setError("A banner must keep at least one image or video.");
      return;
    }
    const nextMedia = media.filter((_, position) => position !== index);
    const failure = await update(`/api/banners/${item._id}`, "PATCH", { media: nextMedia, image: nextMedia[0] });
    if (!failure) setNotice("Banner media removed.");
  }

  return <div className="banner-media-manager">
    <input
      ref={inputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
      multiple
      hidden
      disabled={uploading || media.length >= 12}
      onChange={(event) => void uploadMedia(event)}
    />
    <button type="button" className="inline-button" disabled={uploading || media.length >= 12} onClick={() => inputRef.current?.click()}>
      {uploading ? "Uploading…" : "Add image/video"}
    </button>
    <small className="admin-product-unit">{media.length}/12 media files</small>
    <div className="banner-media-thumbnails">{media.map((url, index) => <div className="banner-media-thumbnail" key={`${url}-${index}`}>
      {isVideoMediaUrl(url)
        ? <video src={url} aria-label={`Banner video ${index + 1}`} muted playsInline preload="metadata" />
        : <Image src={url} alt={`Banner image ${index + 1}`} width={72} height={56} unoptimized />}
      <button type="button" className="inline-button" disabled={uploading || media.length <= 1} onClick={() => void removeMedia(index)} title={media.length <= 1 ? "A banner must keep at least one media file" : "Remove this media"}>Remove</button>
    </div>)}</div>
  </div>;
}

function localizedName(item: Item) {
  const value = item.name ?? item.title;
  if (typeof value === "object" && value !== null) return String(value.en || value.bn || "Untitled");
  return String(value ?? item.slug ?? "Untitled");
}

function canMove(current: string, next: string) {
  const transitions: Record<string, string[]> = { pending: ["confirmed", "cancelled"], confirmed: ["shipped", "cancelled"], shipped: ["delivered", "cancelled"], delivered: [], cancelled: [] };
  return transitions[current]?.includes(next) ?? false;
}


type RewardsVouchersData = {
  error?: string;
  coins?: { totalEarned?: number; totalRedeemed?: number; totalBalance?: number };
  vouchers?: {
    active?: { count?: number; amount?: number };
    used?: { count?: number; amount?: number };
    expired?: { count?: number; amount?: number };
  };
  roles?: { activeResellers?: number; activeWholesalers?: number };
  user?: { name?: string; email?: string };
  wallet?: { balanceCoins?: number };
  recentTransactions?: {
    _id: string; createdAt?: string; type: string; amount: number; description?: string;
    user?: { name?: string; email?: string };
  }[];
  recentVouchers?: {
    _id: string; voucherCode: string; status: string; amount?: number; minOrderAmount?: number; expiresAt?: string;
    user?: { name?: string; email?: string };
  }[];
};

function RewardsVouchersMonitor() {
  const [data, setData] = useState<RewardsVouchersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ user: "", action: "add" as "add" | "deduct", coins: 0, description: "" });

  async function load() {
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/admin/rewards-overview");
      const text = await res.text();
      let json: RewardsVouchersData = {};
      try { json = text ? (JSON.parse(text) as RewardsVouchersData) : {}; } catch { throw new Error(text?.startsWith("<") ? "Server returned an invalid response (rewards overview)." : "Invalid server response"); }
      if (!res.ok) throw new Error(json.error || "Could not load rewards overview");
      setData(json);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load rewards overview"); }
    finally { setLoading(false); }
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (active) await load();
    })();
    return () => { active = false; };
  }, []);

  async function submitAdjust(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); setNotice("");
    if (!form.user.trim()) return setError("User email or ID is required.");
    if (!Number.isInteger(form.coins) || form.coins <= 0) return setError("Coins must be a positive integer.");
    if (form.description.trim().length < 3) return setError("Description must be at least 3 characters.");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/wallet-adjust", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: form.user.trim(), action: form.action, coins: form.coins, description: form.description.trim() }) });
      const text = await res.text();
      let json: RewardsVouchersData = {};
      try { json = text ? (JSON.parse(text) as RewardsVouchersData) : {}; } catch { throw new Error(text?.startsWith("<") ? "Server returned an invalid response (wallet adjust)." : "Invalid server response"); }
      if (!res.ok) throw new Error(json.error || "Could not adjust wallet");
      setNotice(`Wallet updated for ${json.user?.email || form.user}. New balance: ${json.wallet?.balanceCoins ?? 0} coins.`);
      setForm({ user: "", action: "add", coins: 0, description: "" });
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not adjust wallet"); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="dashboard-card"><p className="subtle">Loading rewards overview…</p></div>;
  return <div className="stack">
    <div className="dashboard-card stack"><h2>Rewards &amp; Vouchers Monitor</h2><p className="subtle">Super-admin overview of coin circulation, vouchers, and business accounts.</p>
      {error && <p className="form-error">{error}</p>}{notice && <p style={{ color: "#166534" }}>{notice}</p>}
      <div className="dashboard-grid">
        <div className="dashboard-card"><h3>Coins</h3><p><strong>Total earned:</strong> {Number(data?.coins?.totalEarned || 0).toLocaleString("en-BD")}</p><p><strong>Total redeemed:</strong> {Number(data?.coins?.totalRedeemed || 0).toLocaleString("en-BD")}</p><p><strong>Total balance (wallets):</strong> {Number(data?.coins?.totalBalance || 0).toLocaleString("en-BD")}</p></div>
        <div className="dashboard-card"><h3>Vouchers</h3><p><strong>Active:</strong> {data?.vouchers?.active?.count || 0} (৳{Number(data?.vouchers?.active?.amount || 0).toLocaleString("en-BD")})</p><p><strong>Used:</strong> {data?.vouchers?.used?.count || 0} (৳{Number(data?.vouchers?.used?.amount || 0).toLocaleString("en-BD")})</p><p><strong>Expired:</strong> {data?.vouchers?.expired?.count || 0} (৳{Number(data?.vouchers?.expired?.amount || 0).toLocaleString("en-BD")})</p></div>
        <div className="dashboard-card"><h3>Business accounts</h3><p><strong>Active resellers:</strong> {data?.roles?.activeResellers || 0}</p><p><strong>Active wholesalers:</strong> {data?.roles?.activeWholesalers || 0}</p></div>
      </div>
    </div>

    <div className="dashboard-card stack"><h3>Manual Coin Adjustment</h3><p className="subtle">Adjust a user wallet by email or user ID. Deduction cannot make balance negative. Recorded as admin_adjust.</p>
      <form className="form-grid" onSubmit={submitAdjust}>
        <label className="field">User (email or ID)<input value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} required maxLength={254} /></label>
        <label className="field">Action<select value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value as "add" | "deduct" })}><option value="add">Add coins</option><option value="deduct">Deduct coins</option></select></label>
        <label className="field">Coins<input type="number" min={1} step={1} value={form.coins} onChange={(e) => setForm({ ...form, coins: Math.max(0, Math.floor(Number(e.target.value || 0))) })} required /></label>
        <label className="field wide">Reason / description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required minLength={3} maxLength={500} /></label>
        <div className="wide"><button className="button-primary" disabled={busy}>{busy ? "Saving…" : "Apply adjustment"}</button></div>
      </form>
    </div>

    <div className="dashboard-card stack"><h3>Recent coin transactions</h3>
      <div style={{ overflowX: "auto" }}><table className="admin-table"><thead><tr><th>Time</th><th>User</th><th>Type</th><th>Amount</th><th>Description</th></tr></thead><tbody>
        {(data?.recentTransactions ?? []).length === 0 ? <tr><td colSpan={5} className="subtle">No transactions.</td></tr> : (data?.recentTransactions ?? []).map((tx) => <tr key={tx._id}><td>{tx.createdAt ? new Date(tx.createdAt).toLocaleString() : "-"}</td><td>{tx.user ? `${tx.user.name || ""} (${tx.user.email || ""})` : "-"}</td><td>{tx.type === "admin_adjust" ? <><strong>Manual reward adjustment</strong><br /><span className="subtle">Recorded adjustment · not deleted</span></> : tx.type}</td><td style={{ color: tx.amount < 0 ? "#b91c1c" : "#166534" }}>{tx.amount > 0 ? "+" : ""}{tx.amount} coins</td><td>{tx.description || "-"}</td></tr>)}
      </tbody></table></div>
    </div>

    <div className="dashboard-card stack"><h3>Recent issued vouchers</h3>
      <div style={{ overflowX: "auto" }}><table className="admin-table"><thead><tr><th>Code</th><th>User</th><th>Amount</th><th>Min order</th><th>Status</th><th>Expires</th></tr></thead><tbody>
        {(data?.recentVouchers ?? []).length === 0 ? <tr><td colSpan={6} className="subtle">No vouchers.</td></tr> : (data?.recentVouchers ?? []).map((v) => <tr key={v._id}><td><strong>{v.voucherCode}</strong></td><td>{v.user ? `${v.user.name || ""} (${v.user.email || ""})` : "-"}</td><td>৳{Number(v.amount || 0).toLocaleString("en-BD")}</td><td>৳{Number(v.minOrderAmount || 0).toLocaleString("en-BD")}</td><td>{v.status}</td><td>{v.expiresAt ? new Date(v.expiresAt).toLocaleDateString() : "-"}</td></tr>)}
      </tbody></table></div>
    </div>
  </div>;
}

const STOCK_REASON_LABELS: Record<string, string> = {
  product_created: "পণ্য তৈরি",
  product_updated: "স্টক আপডেট",
  order_placed: "অর্ডার প্লেস",
  order_cancelled: "অর্ডার বাতিল",
  order_rollback: "চেকআউট ব্যর্থ (ফেরত)",
  return_restocked: "ফেরত পণ্য ফিরে এসেছে",
};

type StockMovementRow = {
  _id: string;
  delta: number;
  stockBefore?: number | null;
  stockAfter?: number | null;
  reason: string;
  variantLabel?: string;
  note?: string;
  createdAt?: string;
  productId?: { title?: { en?: string }; slug?: string; unit?: string; deletedAt?: string } | null;
  productTitle?: string;
  actorId?: { name?: string; email?: string } | null;
};

function StockMovementsMonitor() {
  const [rows, setRows] = useState<StockMovementRow[]>([]);
  const [reason, setReason] = useState("");
  const [productId, setProductId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ limit: "200" });
      if (reason) query.set("reason", reason);
      if (productId.trim()) query.set("productId", productId.trim());
      const res = await fetch(`/api/admin/stock-movements?${query.toString()}`, { signal: AbortSignal.timeout(15_000) });
      const text = await res.text();
      let json: { items?: StockMovementRow[]; error?: string } = {};
      try { json = text ? (JSON.parse(text) as { items?: StockMovementRow[]; error?: string }) : {}; } catch { throw new Error(text.startsWith("<") ? "Server returned an invalid response." : "Invalid server response"); }
      if (!res.ok) throw new Error(json.error || "Could not load stock movements");
      setRows(json.items ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load stock movements");
    } finally { setLoading(false); }
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (active) await load();
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className="stack">
    <div className="dashboard-card stack"><h3>Stock movement log</h3>
      <p className="subtle">কে, কেন এবং কখন স্টক বদলেছে — প্রতিটি এন্ট্রি অপরিবর্তনযোগ্য। বাতিল বা ফেরত স্টক ফেরতও এখানে দেখা যায়।</p>
      <form className="form-grid" onSubmit={(event) => { event.preventDefault(); void load(); }}>
        <label className="field">Reason<select value={reason} onChange={(event) => setReason(event.target.value)}>
          <option value="">সব</option>
          {Object.entries(STOCK_REASON_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="field">Product ID (optional)<input value={productId} onChange={(event) => setProductId(event.target.value)} maxLength={24} placeholder="64b..." /></label>
        <div className="wide"><button className="button-primary" disabled={loading}>{loading ? "Loading..." : "Filter"}</button></div>
      </form>
      {error && <p className="form-error">{error}</p>}
    </div>
    <div className="dashboard-card stack"><h3>Movements ({rows.length})</h3>
      <div style={{ overflowX: "auto" }}><table className="admin-table"><thead><tr><th>Time</th><th>Product</th><th>Option</th><th>Change</th><th>Before to After</th><th>Reason</th><th>By</th><th>Note</th></tr></thead><tbody>
        {rows.length === 0 ? <tr><td colSpan={8} className="subtle">No stock movements recorded yet.</td></tr> : rows.map((row) => <tr key={row._id}>
          <td>{row.createdAt ? new Date(row.createdAt).toLocaleString() : "-"}</td>
          <td>{row.productId?.deletedAt ? <><strong>{row.productId.title?.en || row.productTitle || "Deleted product"}</strong><br /><span className="status-pill">Deleted product · historical stock log</span></> : (row.productId?.title?.en || row.productTitle || "Deleted product (removed)")}</td>
          <td>{row.variantLabel || "-"}</td>
          <td style={{ color: row.delta < 0 ? "#b91c1c" : "#166534", fontWeight: 600 }}>{row.delta > 0 ? "+" : ""}{row.delta}</td>
          <td>{row.stockBefore ?? "-"} &rarr; {row.stockAfter ?? "-"}</td>
          <td>{STOCK_REASON_LABELS[row.reason] ?? row.reason}</td>
          <td>{row.actorId ? `${row.actorId.name || ""} (${row.actorId.email || ""})` : "system"}</td>
          <td>{row.note || "-"}</td>
        </tr>)}
      </tbody></table></div>
    </div>
  </div>;
}

type ProductRecoveryBinProps = {
  items: Item[];
  page: number;
  pages: number;
  total: number;
  selectedIds: string[];
  canPermanentlyDelete: boolean;
  canRestore: boolean;
  onSelectionChange: (ids: string[]) => void;
  onPageChange: (page: number) => void;
  onRestore: (ids: string[]) => void;
  onPermanentlyDelete: (id: string) => void;
};

function ProductRecoveryBin({
  items, page, pages, total, selectedIds, canPermanentlyDelete, canRestore,
  onSelectionChange, onPageChange, onRestore, onPermanentlyDelete,
}: ProductRecoveryBinProps) {
  const allSelected = items.length > 0 && items.every((item) => selectedIds.includes(item._id));
  return <div className="stack">
    <div className="dashboard-card stack">
      <p className="subtle">Deleted products from every category, subcategory, creator, and approval state appear here. Restore preserves saved approval and visibility unless the associated vendor account is inactive.</p>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <strong>Deleted products: {total}</strong>
        {canRestore && <button className="button-primary" disabled={selectedIds.length === 0} onClick={() => onRestore(selectedIds)}>Restore selected ({selectedIds.length})</button>}
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="data-table">
          <thead><tr>
            <th>{canRestore && <input type="checkbox" aria-label="Select all products on this page" checked={allSelected} onChange={(event) => onSelectionChange(event.target.checked ? items.map((item) => item._id) : [])} />}</th>
            <th>Product</th><th>Category</th><th>Added by</th><th>Deleted by</th><th>Deleted date</th><th>Approval / visibility</th><th>Actions</th>
          </tr></thead>
          <tbody>
            {items.length === 0 ? <tr><td colSpan={8} className="subtle">No deleted products.</td></tr> : items.map((item) => {
              const productName = item.title?.en || item.title?.bn || "Untitled product";
              const categoryName = typeof item.category === "object" && item.category !== null ? item.category.name?.en || item.category.name?.bn || "—" : "—";
              const addedBy = item.createdByName
                ? `${item.createdByName}${item.createdByRole ? ` (${item.createdByRole.replace(/_/g, " ")})` : ""}`
                : typeof item.vendor === "object" && item.vendor !== null
                  ? item.vendor.shopName || item.vendor.name || "Vendor"
                  : "Not recorded (legacy product)";
              const deletedBy = item.deletedByName || (isRecord(item.deletedBy) && typeof item.deletedBy.name === "string" ? item.deletedBy.name : "Unknown");
              const deletedByRole = item.deletedByRole ? ` (${item.deletedByRole.replace(/_/g, " ")})` : "";
              const imageUrl = item.images?.[0];
              return <tr key={item._id}>
                <td>{canRestore && <input type="checkbox" aria-label={`Select ${productName}`} checked={selectedIds.includes(item._id)} onChange={(event) => onSelectionChange(event.target.checked ? [...selectedIds, item._id] : selectedIds.filter((id) => id !== item._id))} />}</td>
                <td><div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 180 }}>
                  {imageUrl ? <Image src={productImageUrl(imageUrl, 96)} alt="" width={48} height={48} unoptimized style={{ objectFit: "contain", borderRadius: 4, background: "#f8f7f2" }} /> : <span className="subtle">No image</span>}
                  <strong>{productName}</strong>
                </div></td>
                <td>{categoryName}</td>
                <td>{addedBy}</td>
                <td>{deletedBy}{deletedByRole}</td>
                <td>{item.deletedAt ? new Date(item.deletedAt).toLocaleString() : "—"}</td>
                <td>{item.approved === false ? "Pending approval" : "Approved"} · {item.deletedActive === true ? "Active before deletion" : "Inactive before deletion"}</td>
                <td>
                  {canRestore && <button className="inline-button" onClick={() => onRestore([item._id])}>Restore</button>}
                  {canPermanentlyDelete && <button className="inline-button" onClick={() => onPermanentlyDelete(item._id)}>Permanently delete</button>}
                </td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 10 }}>
        <button className="button-secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</button>
        <span className="subtle">Page {page} of {pages}</span>
        <button className="button-secondary" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>Next</button>
      </div>
    </div>
  </div>;
}

type PaymentRow = {
  _id: string;
  status: string;
  total: number;
  paymentMethod?: string;
  createdAt?: string;
  customerInfo?: { name?: string; phone?: string };
  payment?: { transactionId?: string; senderNumber?: string; senderAccountInfo?: string; amount?: number; status?: string; rejectReason?: string; verifiedAt?: string };
  customer?: { name?: string; email?: string } | null;
};

type PaymentMethodSetting = { method: string; label: string; enabled: boolean; accountNumber: string; accountName: string; instructions: string };
type DeliveryConfigState = { deliveryChargeEnabled: boolean; insideDhakaCharge: number; outsideDhakaCharge: number; freeDeliveryEnabled: boolean; freeDeliveryThreshold: number };

function ShippingPaymentSettings({ canEdit = true }: { canEdit?: boolean }) {
  const [delivery, setDelivery] = useState<DeliveryConfigState>({ deliveryChargeEnabled: true, insideDhakaCharge: 60, outsideDhakaCharge: 120, freeDeliveryEnabled: false, freeDeliveryThreshold: 5000 });
  const [methods, setMethods] = useState<PaymentMethodSetting[]>([
    { method: "COD", label: "Cash on Delivery", enabled: true, accountNumber: "", accountName: "", instructions: "" },
    { method: "BKASH", label: "bKash", enabled: false, accountNumber: "", accountName: "", instructions: "" },
    { method: "NAGAD", label: "Nagad", enabled: false, accountNumber: "", accountName: "", instructions: "" },
    { method: "ROCKET", label: "Rocket", enabled: false, accountNumber: "", accountName: "", instructions: "" },
    { method: "BANK", label: "Bank Transfer", enabled: false, accountNumber: "", accountName: "", instructions: "" },
  ]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true); setError("");
      try {
        const [dRes, pRes] = await Promise.all([fetch("/api/admin/delivery-settings"), fetch("/api/admin/payment-settings")]);
        const dText = await dRes.text(); const pText = await pRes.text();
        let dJson: { error?: string; deliveryChargeEnabled?: boolean; insideDhakaCharge?: number; outsideDhakaCharge?: number; freeDeliveryEnabled?: boolean; freeDeliveryThreshold?: number; defaultDeliveryCharge?: number } = {};
        let pJson: { error?: string; items?: PaymentMethodSetting[] } = {};
        try { dJson = dText ? (JSON.parse(dText) as typeof dJson) : {}; } catch { dJson = {}; }
        try { pJson = pText ? (JSON.parse(pText) as typeof pJson) : {}; } catch { pJson = {}; }
        if (!dRes.ok) throw new Error(dJson.error || "Could not load delivery settings");
        if (!pRes.ok) throw new Error(pJson.error || "Could not load payment settings");
        if (!active) return;
        setDelivery({
          deliveryChargeEnabled: dJson.deliveryChargeEnabled !== false,
          insideDhakaCharge: Number(dJson.insideDhakaCharge ?? dJson.defaultDeliveryCharge ?? 60),
          outsideDhakaCharge: Number(dJson.outsideDhakaCharge ?? 120),
          freeDeliveryEnabled: Boolean(dJson.freeDeliveryEnabled),
          freeDeliveryThreshold: Number(dJson.freeDeliveryThreshold ?? 5000),
        });
        if (Array.isArray(pJson.items) && pJson.items.length) setMethods(pJson.items);
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Could not load settings"); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  async function save() {
    setBusy(true); setError(""); setNotice("");
    try {
      const [dRes, pRes] = await Promise.all([
        fetch("/api/admin/delivery-settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...delivery, defaultDeliveryCharge: delivery.insideDhakaCharge }) }),
        fetch("/api/admin/payment-settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ methods }) }),
      ]);
      const dJson = await dRes.json().catch(() => ({} as { error?: string }));
      const pJson = await pRes.json().catch(() => ({} as { error?: string }));
      if (!dRes.ok) throw new Error(dJson.error || "Could not save delivery settings");
      window.dispatchEvent(new Event("eshop:delivery-settings-changed"));
      if (!pRes.ok) throw new Error(pJson.error || "Could not save payment settings");
      setNotice("Shipping & payment settings saved.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save settings"); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="dashboard-card"><p className="subtle">Loading shipping & payment settings…</p></div>;
  return <div className="stack">
    <div className="dashboard-card stack"><h3>Shipping / Delivery Settings (Regular customers)</h3><p className="subtle">সাধারণ কাস্টমারের চেকআউটের জন্য ডেলিভারি চার্জ নিয়ন্ত্রণ। হোলসেল/রিসেলার অর্ডার রিকোয়েস্টের নিয়ম অপরিবর্তিত।</p>
      {error && <p className="form-error">{error}</p>}{notice && <p className="form-success">{notice}</p>}
      <fieldset disabled={!canEdit} style={{ display: "contents" }}>
      <div className="form-grid">
        <label className="field"><span>Free delivery for all orders</span><select value={delivery.deliveryChargeEnabled ? "off" : "on"} onChange={(e) => setDelivery({ ...delivery, deliveryChargeEnabled: e.target.value !== "on" })}><option value="off">Disabled (use area charges)</option><option value="on">Enabled (৳0 for every order)</option></select></label>
        <label className="field"><span>Inside Dhaka charge (৳)</span><input type="number" min={0} step={1} value={delivery.insideDhakaCharge} onChange={(e) => setDelivery({ ...delivery, insideDhakaCharge: Number(e.target.value || 0) })} /></label>
        <label className="field"><span>Outside Dhaka charge (৳)</span><input type="number" min={0} step={1} value={delivery.outsideDhakaCharge} onChange={(e) => setDelivery({ ...delivery, outsideDhakaCharge: Number(e.target.value || 0) })} /></label>
        <label className="field"><span>Extra free delivery above threshold</span><select value={delivery.freeDeliveryEnabled ? "on" : "off"} onChange={(e) => setDelivery({ ...delivery, freeDeliveryEnabled: e.target.value === "on" })}><option value="off">Disabled</option><option value="on">Enabled</option></select></label>
        <label className="field"><span>Free delivery threshold (৳ order total ≥)</span><input type="number" min={0} step={1} value={delivery.freeDeliveryThreshold} onChange={(e) => setDelivery({ ...delivery, freeDeliveryThreshold: Number(e.target.value || 0) })} /></label>
      </div>
      <p className="subtle">Free delivery for all orders চালু থাকলে সব অর্ডারে ৳0; বন্ধ থাকলে ঢাকার ভেতর/বাইরের নির্ধারিত চার্জ প্রযোজ্য। Extra threshold চালু থাকলে নির্দিষ্ট সাবটোটালের ওপরে আলাদা ফ্রি ডেলিভারি প্রযোজ্য।</p>
      </fieldset>
    </div>

    <div className="dashboard-card stack"><h3>Payment Methods (COD, bKash, Nagad, Rocket, Bank)</h3><p className="subtle">প্রতিটি মেথড Enable/Disable করুন এবং অ্যাকাউন্ট নম্বর/নির্দেশনা দিন। অ্যাকাউন্ট নম্বর না থাকলেও চেকআউটে অপশনটি ক্লিকেবল থাকবে।</p>
      <fieldset disabled={!canEdit} style={{ display: "contents" }}>
      {methods.map((m, i) => <div key={m.method} className="form-card" style={{ width: "100%", marginBottom: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}><strong>{m.method}</strong><label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={m.enabled} onChange={(e) => setMethods((cur) => cur.map((x, idx) => idx === i ? { ...x, enabled: e.target.checked } : x))} /> Enabled</label></div>
        <div className="form-grid" style={{ marginTop: 10 }}>
          <label className="field"><span>Display label</span><input value={m.label} onChange={(e) => setMethods((cur) => cur.map((x, idx) => idx === i ? { ...x, label: e.target.value } : x))} maxLength={120} /></label>
          <label className="field"><span>Account / Merchant name</span><input value={m.accountName} onChange={(e) => setMethods((cur) => cur.map((x, idx) => idx === i ? { ...x, accountName: e.target.value } : x))} maxLength={120} /></label>
          <label className="field wide"><span>Account number</span><input value={m.accountNumber} onChange={(e) => setMethods((cur) => cur.map((x, idx) => idx === i ? { ...x, accountNumber: e.target.value } : x))} maxLength={120} placeholder={m.method === "COD" ? "N/A for COD" : "e.g. 01XXXXXXXXX or bank account"} /></label>
          <label className="field wide"><span>Instructions (checkout-এ দেখাবে)</span><textarea value={m.instructions} onChange={(e) => setMethods((cur) => cur.map((x, idx) => idx === i ? { ...x, instructions: e.target.value } : x))} maxLength={1000} /></label>
        </div>
      </div>)}
      {canEdit && <div><button className="button-primary" disabled={busy} onClick={() => void save()}>{busy ? "Saving..." : "Save Shipping & Payment Settings"}</button></div>}
      </fieldset>
    </div>
  </div>;
}

function BkashPaymentsMonitor({ canVerify = true }: { canVerify?: boolean }) {
  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [status, setStatus] = useState("pending");
  const [method, setMethod] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const q = new URLSearchParams({ status });
      if (method) q.set("method", method);
      const res = await fetch(`/api/admin/order-payments?${q.toString()}`, { signal: AbortSignal.timeout(15_000) });
      const text = await res.text();
      let json: { items?: PaymentRow[]; error?: string } = {};
      try { json = text ? (JSON.parse(text) as { items?: PaymentRow[]; error?: string }) : {}; } catch { throw new Error(text.startsWith("<") ? "Server returned an invalid response." : "Invalid server response"); }
      if (!res.ok) throw new Error(json.error || "Could not load manual payments");
      setRows(json.items ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load manual payments");
    } finally { setLoading(false); }
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (active) await load();
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function act(orderId: string, action: "verify" | "reject") {
    const reason = action === "reject" ? window.prompt("Rejection reason (required):") : "";
    if (action === "reject" && !reason?.trim()) return;
    setBusyId(orderId); setError(""); setNotice("");
    try {
      const res = await fetch("/api/admin/order-payments", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, action, ...(reason ? { reason } : {}) }),
      });
      const text = await res.text();
      let json: { error?: string } = {};
      try { json = text ? (JSON.parse(text) as { error?: string }) : {}; } catch { json = {}; }
      if (!res.ok) throw new Error(json.error || "Could not update the payment");
      setNotice(action === "verify" ? "Payment verified. Order confirmed." : "Payment rejected.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update the payment");
    } finally { setBusyId(""); }
  }

  return <div className="stack">
    <div className="dashboard-card stack"><h3>Manual payments (bKash / Nagad / Rocket / Bank)</h3>
      <p className="subtle">কাস্টমার প্রদত্ত Transaction/Reference ID ও Sender/Account তথ্য নিজস্ব অ্যাকাউন্টে মিলিয়ে Verify/Reject করুন। Verify করলে pending অর্ডার confirmed হবে।</p>
      <form className="form-grid" onSubmit={(event) => { event.preventDefault(); void load(); }}>
        <label className="field">Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
          <option value="">All</option>
        </select></label>
        <label className="field">Method<select value={method} onChange={(event) => setMethod(event.target.value)}>
          <option value="">All (bKash/Nagad/Rocket/Bank)</option>
          <option value="BKASH">bKash</option>
          <option value="NAGAD">Nagad</option>
          <option value="ROCKET">Rocket</option>
          <option value="BANK">Bank</option>
        </select></label>
        <div className="wide"><button className="button-primary" disabled={loading}>{loading ? "Loading..." : "Refresh"}</button></div>
      </form>
      {error && <p className="form-error">{error}</p>}{notice && <p className="form-success">{notice}</p>}
    </div>
    <div className="dashboard-card stack"><h3>Payments ({rows.length})</h3>
      <div style={{ overflowX: "auto" }}><table className="admin-table"><thead><tr><th>Date</th><th>Method</th><th>Customer</th><th>Phone</th><th>Trx/Ref ID</th><th>Sender/Account</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {rows.length === 0 ? <tr><td colSpan={9} className="subtle">No manual payments in this view.</td></tr> : rows.map((row) => <tr key={row._id}>
          <td>{row.createdAt ? new Date(row.createdAt).toLocaleString() : "-"}</td>
          <td>{row.paymentMethod || "-"}</td>
          <td>{row.customerInfo?.name || row.customer?.name || "-"}</td>
          <td>{row.customerInfo?.phone || "-"}</td>
          <td><strong>{row.payment?.transactionId || "-"}</strong></td>
          <td>{row.paymentMethod === "BANK" ? (row.payment?.senderAccountInfo || row.payment?.senderNumber || "-") : (row.payment?.senderNumber || "-")}</td>
          <td>Tk {Number(row.payment?.amount ?? row.total ?? 0).toLocaleString("en-BD")}</td>
          <td>{row.payment?.status || "-"}{row.payment?.rejectReason ? ` - ${row.payment.rejectReason}` : ""}</td>
          <td>{row.payment?.status === "pending" && canVerify ? <>
            <button className="button-primary" disabled={busyId === row._id} onClick={() => void act(row._id, "verify")}>Verify</button>{" "}
            <button className="button-secondary" disabled={busyId === row._id} onClick={() => void act(row._id, "reject")}>Reject</button>
          </> : "-"}</td>
        </tr>)}
      </tbody></table></div>
    </div>
  </div>;
}


