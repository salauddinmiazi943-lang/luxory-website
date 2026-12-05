"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ImageUploadSettings } from "@/components/image-upload-settings";
import { uploadToCloudinary } from "@/lib/cloudinary-client";
import {
  DEFAULT_PRODUCT_IMAGE_OPTIMIZATION_SETTINGS,
  formatFileSize,
  optimizeImage,
  type ImageOptimizationSettings,
} from "@/lib/image-optimization";
import { isVideoMediaUrl } from "@/lib/media";

type OfferProduct = {
  _id?: string;
  title: { en: string; bn: string };
  media: string[];
  link: string;
  active: boolean;
  order: number;
};
type OfferCategory = {
  _id: string;
  name: { en: string; bn: string };
  products: OfferProduct[];
  active: boolean;
  order: number;
};
type LocalizedText = { en: string; bn: string };

const emptyProduct = (): OfferProduct => ({
  title: { en: "", bn: "" },
  media: [],
  link: "",
  active: true,
  order: 0,
});

export function OfferManager({ legacyContent, canView = true, canAdd = true, canEdit = true, canDelete = true }: {
  legacyContent: React.ReactNode;
  canView?: boolean;
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}) {
  const [categories, setCategories] = useState<OfferCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [categoryName, setCategoryName] = useState<LocalizedText>({ en: "", bn: "" });
  const [categoryOrder, setCategoryOrder] = useState(0);
  const [productCategoryId, setProductCategoryId] = useState("");
  const [editingProductId, setEditingProductId] = useState("");
  const [productDraft, setProductDraft] = useState<OfferProduct | null>(null);
  const [imageSettings, setImageSettings] = useState<ImageOptimizationSettings>(DEFAULT_PRODUCT_IMAGE_OPTIMIZATION_SETTINGS);
  const [uploadInfo, setUploadInfo] = useState("");

  useEffect(() => {
    if (!canView) return;
    let active = true;
    async function loadCategories() {
      try {
        const response = await fetch("/api/offer-categories?all=true", { cache: "no-store" });
        const result = await response.json() as { items?: OfferCategory[]; error?: string };
        if (!response.ok) throw new Error(result.error || "Could not load offer categories.");
        if (active) setCategories(result.items ?? []);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load offer categories.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadCategories();
    return () => { active = false; };
  }, [canView]);

  async function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/offer-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: categoryName, order: categoryOrder, active: true }),
      });
      const result = await response.json() as { item?: OfferCategory; error?: string; details?: { fieldErrors?: Record<string, string[]> } };
      if (!response.ok) {
        const detail = Object.values(result.details?.fieldErrors ?? {}).flat().join("; ");
        throw new Error(detail || result.error || "Could not create offer category.");
      }
      if (!result.item?._id) throw new Error("Category was saved, but could not be confirmed. Refresh and check the list.");
      setCategoryName({ en: "", bn: "" });
      setCategoryOrder(0);
      setCategories((current) => [...current, result.item!].sort((a, b) => a.order - b.order));
      setNotice("Offer category added.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create offer category.");
    } finally {
      setBusy(false);
    }
  }

  async function updateCategory(categoryId: string, changes: Partial<Pick<OfferCategory, "name" | "active" | "order" | "products">>) {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/offer-categories/${categoryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes),
      });
      const result = await response.json() as { item?: OfferCategory; error?: string; details?: { fieldErrors?: Record<string, string[]> } };
      if (!response.ok) {
        const detail = Object.values(result.details?.fieldErrors ?? {}).flat().join("; ");
        throw new Error(detail || result.error || "Could not update offer category.");
      }
      if (!result.item?._id) throw new Error("Update succeeded, but could not be confirmed. Refresh and check the category.");
      setCategories((current) => current.map((category) => category._id === categoryId ? result.item! : category).sort((a, b) => a.order - b.order));
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update offer category.");
      return false;
    }
  }

  async function editCategory(category: OfferCategory) {
    const en = window.prompt("Offer menu name in English", category.name.en ?? "");
    if (en === null) return;
    const bn = window.prompt("Offer menu name in Bangla", category.name.bn ?? "");
    if (bn === null) return;
    const order = window.prompt("Menu order", String(category.order));
    if (order === null) return;
    const updated = await updateCategory(category._id, { name: { en, bn }, order: Number(order) || 0 });
    if (updated) setNotice("Offer menu updated.");
  }

  async function deleteCategory(category: OfferCategory) {
    if (!window.confirm(`Delete "${category.name.en || category.name.bn}" and all ${category.products.length} offer product(s) inside it?`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/offer-categories/${category._id}`, { method: "DELETE" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not delete offer category.");
      setCategories((current) => current.filter((entry) => entry._id !== category._id));
      if (productCategoryId === category._id) {
        setProductCategoryId("");
        setProductDraft(null);
      }
      setNotice("Offer menu and its products deleted.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not delete offer category.");
    }
  }

  function startProductEditor(categoryId: string, product?: OfferProduct) {
    setProductCategoryId(categoryId);
    setEditingProductId(product?._id ?? "");
    setProductDraft(product ? { ...product, title: { ...product.title }, media: [...product.media] } : emptyProduct());
    setUploadInfo("");
    setError("");
  }

  async function uploadMedia(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    if (!productDraft || files.length === 0) return;
    if (productDraft.media.length + files.length > 12) {
      setError(`You can add up to 12 images/videos. ${productDraft.media.length} already added.`);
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
    setUploadInfo("");
    try {
      const uploadFiles: File[] = [];
      const summaries: string[] = [];
      for (const file of files) {
        if (!file.type.startsWith("image/")) {
          uploadFiles.push(file);
          continue;
        }
        try {
          const optimized = await optimizeImage(file, imageSettings);
          uploadFiles.push(optimized.file);
          summaries.push(`${file.name}: ${formatFileSize(file.size)} → ${formatFileSize(optimized.file.size)}. ${optimized.message}`);
        } catch (reason) {
          uploadFiles.push(file);
          summaries.push(`${file.name}: original will be uploaded. ${reason instanceof Error ? reason.message : "Image optimization failed."}`);
        }
      }
      setUploadInfo(summaries.join(" "));
      const results = await Promise.allSettled(uploadFiles.map((file) => uploadToCloudinary(file, "offer-media")));
      const urls = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
      if (urls.length) setProductDraft((current) => current ? { ...current, media: [...current.media, ...urls] } : current);
      const failed = results.find((result): result is PromiseRejectedResult => result.status === "rejected");
      if (failed) setError(failed.reason instanceof Error ? failed.reason.message : `${urls.length} media file(s) uploaded, but another file failed.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Media upload failed.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  async function saveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!productDraft || !productCategoryId) return;
    const category = categories.find((entry) => entry._id === productCategoryId);
    if (!category) {
      setError("Offer category not found. Refresh the list and try again.");
      return;
    }
    if (!productDraft.media.length) {
      setError("Upload at least one product image or video.");
      return;
    }
    setBusy(true);
    const nextProduct = { ...productDraft, order: Number(productDraft.order) || 0 };
    const products = editingProductId
      ? category.products.map((product) => product._id === editingProductId ? { ...nextProduct, _id: editingProductId } : product)
      : [...category.products, nextProduct];
    const saved = await updateCategory(category._id, { products });
    if (saved) {
      setProductDraft(null);
      setProductCategoryId("");
      setEditingProductId("");
      setNotice(editingProductId ? "Offer product updated." : "Offer product added.");
    }
    setBusy(false);
  }

  async function removeProduct(category: OfferCategory, product: OfferProduct) {
    if (!window.confirm(`Delete "${product.title.en || product.title.bn}" from this offer menu?`)) return;
    const saved = await updateCategory(category._id, {
      products: category.products.filter((entry) => entry._id !== product._id),
    });
    if (saved) setNotice("Offer product deleted.");
  }

  if (canView && loading) return <p className="subtle">Loading offer menus…</p>;

  return <div className="offer-manager">
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    {canAdd && <section className="card offer-category-create">
      <h3>Add an offer menu / নতুন অফার মেনু</h3>
      <form className="admin-form" onSubmit={saveCategory}>
        <div className="field"><label htmlFor="offer-category-en">Menu name (English)</label><input id="offer-category-en" required maxLength={160} value={categoryName.en} onChange={(event) => setCategoryName((current) => ({ ...current, en: event.target.value }))} placeholder="Today's Offers" /></div>
        <div className="field"><label htmlFor="offer-category-bn">Menu name (বাংলা)</label><input id="offer-category-bn" maxLength={160} value={categoryName.bn} onChange={(event) => setCategoryName((current) => ({ ...current, bn: event.target.value }))} placeholder="আজকের অফার" /></div>
        <div className="field"><label htmlFor="offer-category-order">Menu order</label><input id="offer-category-order" type="number" value={categoryOrder} onChange={(event) => setCategoryOrder(Number(event.target.value) || 0)} /></div>
        <button type="submit" className="button-primary wide" disabled={busy}>Add menu</button>
      </form>
    </section>}

    {categories.length === 0 && <p className="subtle">No offer menus yet. Add one above.</p>}
    {categories.map((category) => <section className="card offer-admin-category" key={category._id}>
      <div className="offer-admin-category-heading">
        <div><h3>{category.name.en || category.name.bn}</h3><p className="subtle">{category.products.length} product(s) · order {category.order} · {category.active ? "Active" : "Inactive"}</p></div>
        <div className="offer-admin-actions">
          {canEdit && <><button type="button" className="button-secondary" onClick={() => void editCategory(category)}>Edit menu</button>
          <button type="button" className="button-secondary" onClick={() => void updateCategory(category._id, { active: !category.active })}>{category.active ? "Deactivate" : "Activate"}</button></>}
          {canDelete && <button type="button" className="button-secondary" onClick={() => void deleteCategory(category)}>Delete menu</button>}
          {canAdd && <button type="button" className="button-primary" onClick={() => startProductEditor(category._id)}>Add product</button>}
        </div>
      </div>
      {category.products.length > 0 && <div className="offer-admin-product-list">
        {category.products.map((product) => <article className="offer-admin-product" key={product._id}>
          <strong>{product.title.en || product.title.bn}</strong>
          <span>{product.media.length} image/video · {product.active ? "Active" : "Inactive"}</span>
          <span className="offer-admin-product-actions">
            {canEdit && <button type="button" className="inline-button" onClick={() => startProductEditor(category._id, product)}>Edit</button>}
            {canDelete && <button type="button" className="inline-button" onClick={() => void removeProduct(category, product)}>Delete</button>}
          </span>
        </article>)}
      </div>}
      {productDraft && productCategoryId === category._id && <form className="admin-form offer-product-editor" onSubmit={saveProduct}>
        <h4 className="wide">{editingProductId ? "Edit offer product" : "Add offer product"}</h4>
        <div className="field"><label htmlFor="offer-product-en">Product name (English)</label><input id="offer-product-en" required maxLength={160} value={productDraft.title.en} onChange={(event) => setProductDraft((current) => current ? { ...current, title: { ...current.title, en: event.target.value } } : current)} /></div>
        <div className="field"><label htmlFor="offer-product-bn">Product name (বাংলা)</label><input id="offer-product-bn" maxLength={160} value={productDraft.title.bn} onChange={(event) => setProductDraft((current) => current ? { ...current, title: { ...current.title, bn: event.target.value } } : current)} /></div>
        <div className="field wide"><label htmlFor="offer-product-link">Product / order page link</label><input id="offer-product-link" required maxLength={500} value={productDraft.link} onChange={(event) => setProductDraft((current) => current ? { ...current, link: event.target.value } : current)} placeholder="https://your-site.com/products/item or /products/item" /><small className="subtle">Enter the exact product or order page. Clicking the offer product opens this link.</small></div>
        <div className="field"><label htmlFor="offer-product-order">Display order</label><input id="offer-product-order" type="number" value={productDraft.order} onChange={(event) => setProductDraft((current) => current ? { ...current, order: Number(event.target.value) || 0 } : current)} /></div>
        <label className="admin-check"><input type="checkbox" checked={productDraft.active} onChange={(event) => setProductDraft((current) => current ? { ...current, active: event.target.checked } : current)} /> Active</label>
        <div className="field wide">
          <label htmlFor="offer-product-media">Product pictures/videos (up to 12)</label>
          <small className="subtle">Images: JPG, PNG, WebP up to 10 MB. Videos: MP4, WebM up to 50 MB. Select multiple files at once.</small>
          <ImageUploadSettings idPrefix="offer-product-media" value={imageSettings} onChange={setImageSettings} disabled={uploading || busy} />
          <input id="offer-product-media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple disabled={uploading || busy || productDraft.media.length >= 12} onChange={(event) => void uploadMedia(event)} />
          {uploading && <small className="subtle" role="status">Uploading media…</small>}
          {uploadInfo && <small className="subtle" role="status">{uploadInfo}</small>}
          {productDraft.media.length > 0 && <div className="product-image-previews">
            {productDraft.media.map((url, index) => <div className="product-image-preview" key={`${url}-${index}`}>
              {isVideoMediaUrl(url)
                ? <video src={url} aria-label={`Offer product video ${index + 1}`} controls muted playsInline preload="metadata" width={224} height={176} />
                : <Image src={url} alt={`Offer product image ${index + 1}`} width={224} height={176} unoptimized />}
              <button type="button" disabled={busy || uploading} onClick={() => setProductDraft((current) => current ? { ...current, media: current.media.filter((_, mediaIndex) => mediaIndex !== index) } : current)}>Remove</button>
            </div>)}
          </div>}
        </div>
        <div className="offer-product-editor-actions wide">
          <button type="submit" className="button-primary" disabled={busy || uploading}>{busy ? "Saving…" : "Save product"}</button>
          <button type="button" className="button-secondary" disabled={busy || uploading} onClick={() => { setProductDraft(null); setProductCategoryId(""); setEditingProductId(""); }}>Cancel</button>
        </div>
      </form>}
    </section>)}

    {legacyContent}
  </div>;
}
