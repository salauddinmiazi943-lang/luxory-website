import type { Metadata } from "next";
import { connectDb } from "@/lib/db";
import { Product } from "@/lib/models";
import { ProductDetail } from "@/components/product-detail";
import { canonicalSiteUrl } from "@/config/server";
import { formatBdt } from "@/lib/pricing";
import { normalizeStoreCopy } from "@/lib/localization";

type ProductPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const canonical = canonicalSiteUrl(`/products/${encodeURIComponent(slug)}`);
  await connectDb();
  const product = await Product.findOne({ slug, active: true, approved: true })
    .select("title price discountPrice images")
    .lean();
  const name = normalizeStoreCopy(product?.title?.en?.trim() || "Saree");
  const price = product && typeof product.discountPrice === "number" && product.discountPrice > 0 && product.discountPrice < product.price
    ? product.discountPrice
    : product?.price;
  const description = product
    ? `${name} from Luxora Global Trade. ${formatBdt(Number(price))} with free nationwide delivery and Cash on Delivery in Bangladesh.`
    : "India-sourced sarees with free nationwide delivery and Cash on Delivery in Bangladesh.";
  return {
    title: name,
    description,
    ...(canonical ? { alternates: { canonical } } : {}),
    openGraph: {
      title: `${name}${price === undefined ? "" : ` | ${formatBdt(Number(price))}`}`,
      description,
      type: "website",
      ...(canonical ? { url: canonical } : {}),
      ...(product?.images?.[0] ? { images: [{ url: product.images[0], alt: name }] } : {}),
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  return <ProductDetail slug={(await params).slug} />;
}
