import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connectDb } from "@/lib/db";
import { Product } from "@/lib/models";
import { ProductDetail, type ProductDetailData } from "@/components/product-detail";
import { canonicalSiteUrl, SERVER_SITE_CONFIG } from "@/config/server";
import { formatBdt, resolveProductPricing } from "@/lib/pricing";
import { normalizeStoreCopy, sanitizeProductDescription } from "@/lib/localization";
import { productImageUrl } from "@/lib/cloudinary-image";

type ProductPageProps = { params: Promise<{ slug: string }> };
type ProductRecord = {
  _id: { toString(): string };
  slug: string;
  title: { en: string; bn?: string };
  description: { en: string; bn?: string };
  productDetails?: string;
  price: number;
  discountPrice?: number | null;
  stock: number;
  availability?: string;
  unit?: string;
  images: string[];
  sku?: string;
  variants: {
    _id?: { toString(): string } | string;
    label: string;
    colorHex?: string;
    price: number;
    originalPrice?: number;
    stock: number;
    sku?: string;
    availability?: string;
    images?: string[];
  }[];
  category?: { name?: { en?: string; bn?: string } } | null;
};

function productPricing(product: ProductRecord) {
  const availableVariants = product.variants.filter(
    (variant) => variant.stock > 0 && variant.availability !== "out_of_stock",
  );
  return resolveProductPricing({
    price: product.price,
    discountPrice: product.discountPrice,
    stock: product.stock,
    variants: (availableVariants.length ? availableVariants : product.variants).map(({ price, originalPrice, stock }) => ({
      price,
      originalPrice,
      stock,
    })),
  });
}

const getPublishedProduct = cache(async (slug: string) => {
  await connectDb();
  return Product.findOne({ slug, active: true, approved: true, deletedAt: { $exists: false } })
    .select("title description productDetails slug price discountPrice stock availability unit variants images sku category")
    .populate<{ category: ProductRecord["category"] }>("category", "name slug")
    .lean<ProductRecord>();
});

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const canonical = canonicalSiteUrl(`/products/${encodeURIComponent(slug)}`);
  const product = await getPublishedProduct(slug);
  if (!product) return { title: "Product not found", robots: { index: false, follow: false } };

  const name = normalizeStoreCopy(product.title?.en?.trim() || "Saree");
  const pricing = productPricing(product);
  const productDescription = sanitizeProductDescription(
    normalizeStoreCopy(product.description?.en ?? ""),
    pricing.discountPercent > 0,
  );
  const description = `${productDescription || name} ${formatBdt(pricing.current)}. Free nationwide delivery and Cash on Delivery in Bangladesh.`
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  return {
    title: name,
    description,
    ...(canonical ? { alternates: { canonical } } : {}),
    openGraph: {
      title: `${name} | ${formatBdt(pricing.current)}`,
      description,
      type: "website",
      ...(canonical ? { url: canonical } : {}),
      ...(product?.images?.[0] ? { images: [{ url: productImageUrl(product.images[0]), alt: name }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: `${name} | Luxora Global Trade`,
      description,
      ...(product.images?.[0] ? { images: [{ url: productImageUrl(product.images[0]), alt: name }] } : {}),
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getPublishedProduct(slug);
  if (!product) notFound();

  const initialProduct: ProductDetailData = {
    _id: String(product._id),
    slug: product.slug,
    title: product.title,
    description: product.description,
    productDetails: product.productDetails,
    price: product.price,
    discountPrice: product.discountPrice ?? undefined,
    stock: product.stock,
    availability: product.availability,
    unit: product.unit,
    images: product.images,
    sku: product.sku,
    variants: product.variants.map((variant) => ({
      _id: String(variant._id),
      label: variant.label,
      colorHex: variant.colorHex,
      price: variant.price,
      originalPrice: variant.originalPrice,
      stock: variant.stock,
      sku: variant.sku,
      availability: variant.availability,
      images: variant.images,
    })),
    category: product.category?.name?.en
      ? {
          name: {
            en: product.category.name.en,
            ...(product.category.name.bn ? { bn: product.category.name.bn } : {}),
          },
        }
      : undefined,
  };
  const canonical = canonicalSiteUrl(`/products/${encodeURIComponent(product.slug)}`);
  const pricing = productPricing(product);
  const description = sanitizeProductDescription(
    normalizeStoreCopy(product.description.en),
    pricing.discountPercent > 0,
  );
  const productJsonLd = canonical && SERVER_SITE_CONFIG.baseUrl
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        "@id": `${canonical}#product`,
        name: normalizeStoreCopy(product.title.en),
        description,
        image: product.images.filter((image) => image.startsWith("https://")),
        ...(product.category?.name?.en ? { category: normalizeStoreCopy(product.category.name.en) } : {}),
        brand: { "@type": "Brand", name: "Luxora Global Trade" },
        offers: {
          "@type": "Offer",
          url: canonical,
          priceCurrency: "BDT",
          price: pricing.current,
          availability: pricing.stock > 0
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
          itemCondition: "https://schema.org/NewCondition",
          seller: { "@id": `${SERVER_SITE_CONFIG.baseUrl}/#organization` },
        },
      }
    : null;

  return (
    <>
      {productJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd).replace(/</g, "\\u003c") }}
        />
      )}
      <ProductDetail slug={slug} initialProduct={initialProduct} />
    </>
  );
}
