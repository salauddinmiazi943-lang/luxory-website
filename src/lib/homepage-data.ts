import { unstable_cache } from "next/cache";
import type { ProductView } from "@/components/product-card";
import { connectDb } from "@/lib/db";
import { normalizeHomepageLink, type HomepageContent } from "@/lib/homepage-content";
import { Banner, Category, HomepageContent as HomepageContentModel, OfferCategory, Product } from "@/lib/models";
import { containsUnsupportedCatalogClaims } from "@/lib/localization";

type HomepageBanner = {
  _id: string;
  image: string;
  media?: string[];
  title: { en: string; bn?: string };
  subtitle: { en: string; bn?: string };
  buttonText?: { en?: string; bn?: string };
  link?: string;
};

type HomepageCategory = {
  _id: string;
  slug: string;
  name: { en: string; bn?: string };
  image?: string;
  parentCategory?: string;
  isActive?: boolean;
  order?: number;
};

export type HomepageData = {
  banners: HomepageBanner[];
  categories: HomepageCategory[];
  homepageContent: HomepageContent;
  hasOfferProducts: boolean;
  products: {
    newest: ProductView[];
    featured: ProductView[];
    bestSeller: ProductView[];
    byCategory: Record<string, ProductView[]>;
  };
};

const publicProductFilter = { active: true, approved: true, deletedAt: { $exists: false } };

function toSerializable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function getCategoryProducts(categoryId: string): Promise<ProductView[]> {
  const categoryIds = [categoryId];
  const seenCategoryIds = new Set(categoryIds);
  let parents = [categoryId];
  while (parents.length > 0) {
    const children = await Category.find({
      parentCategory: { $in: parents },
      active: true,
      archived: { $ne: true },
    }).select("_id").lean();
    parents = children.map((child) => String(child._id)).filter((id) => !seenCategoryIds.has(id));
    parents.forEach((id) => seenCategoryIds.add(id));
    categoryIds.push(...parents);
  }

  const items = await Product.find({ ...publicProductFilter, category: { $in: categoryIds } })
    .select("_id slug title price discountPrice images stock unit variants._id variants.label variants.price variants.originalPrice variants.stock variants.colorHex")
    .populate("category", "name slug")
    .sort({ createdAt: -1 })
    .limit(4)
    .lean();
  return toSerializable(items) as ProductView[];
}

async function loadHomepageData(): Promise<HomepageData> {
  await connectDb();

  const now = new Date();
  const [banners, featuredCategories, savedContent, activeOfferCategories, newest, featured, bestSeller] = await Promise.all([
    Banner.find({
      active: true,
      $and: [
        { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: now } }] },
      ],
    }).select("_id image media title subtitle buttonText link").sort({ order: 1, createdAt: -1 }).lean(),
    Category.find({ active: true, archived: { $ne: true }, isFeatured: true })
      .select("_id slug name image parentCategory order active")
      .sort({ order: 1, name: 1 })
      .lean(),
    HomepageContentModel.findById("homepage").lean(),
    OfferCategory.find({
      active: true,
      $and: [
        { $or: [{ startDate: { $exists: false } }, { startDate: null }, { startDate: { $lte: now } }] },
        { $or: [{ endDate: { $exists: false } }, { endDate: null }, { endDate: { $gte: now } }] },
      ],
    }).select("products").lean(),
    Product.find(publicProductFilter)
      .select("_id slug title price discountPrice images stock unit variants._id variants.label variants.price variants.originalPrice variants.stock variants.colorHex")
      .populate("category", "name slug")
      .sort({ createdAt: -1 })
      .limit(4)
      .lean(),
    Product.find({ ...publicProductFilter, featured: true })
      .select("_id slug title price discountPrice images stock unit variants._id variants.label variants.price variants.originalPrice variants.stock variants.colorHex")
      .populate("category", "name slug")
      .sort({ createdAt: -1 })
      .limit(4)
      .lean(),
    Product.find({ ...publicProductFilter, bestSeller: true })
      .select("_id slug title price discountPrice images stock unit variants._id variants.label variants.price variants.originalPrice variants.stock variants.colorHex")
      .populate("category", "name slug")
      .sort({ createdAt: -1 })
      .limit(4)
      .lean(),
  ]);

  const categories = featuredCategories.length > 0
    ? featuredCategories
    : await Category.find({ active: true, archived: { $ne: true } })
      .select("_id slug name image parentCategory order active")
      .sort({ order: 1, name: 1 })
      .limit(8)
      .lean();

  const contentPromotions = (savedContent?.promotions ?? []).filter((promotion) =>
    promotion.active && !containsUnsupportedCatalogClaims(
      promotion.eyebrow?.en, promotion.eyebrow?.bn, promotion.title?.en, promotion.title?.bn,
      promotion.description?.en, promotion.description?.bn,
    ),
  ).map((promotion) => ({ ...promotion, link: normalizeHomepageLink(promotion.link) }));
  const campaign = savedContent?.campaign;
  const campaignIsCurrent = campaign?.enabled
    && (!campaign.startDate || campaign.startDate.getTime() <= now.getTime())
    && (!campaign.endDate || campaign.endDate.getTime() >= now.getTime())
    && !containsUnsupportedCatalogClaims(
      campaign.eyebrow?.en, campaign.eyebrow?.bn, campaign.title?.en, campaign.title?.bn,
      campaign.description?.en, campaign.description?.bn,
    );
  const homepageContent: HomepageContent = {
    promotions: contentPromotions,
    campaign: campaignIsCurrent && campaign
      ? {
        enabled: campaign.enabled,
        eyebrow: campaign.eyebrow,
        title: campaign.title,
        description: campaign.description,
        buttonText: campaign.buttonText,
        link: normalizeHomepageLink(campaign.link),
        ...(campaign.startDate ? { startDate: campaign.startDate.toISOString() } : {}),
        ...(campaign.endDate ? { endDate: campaign.endDate.toISOString() } : {}),
      }
      : null,
  };

  const linkedOfferProductIds = activeOfferCategories.flatMap((offerCategory) => offerCategory.products
    .filter((offerProduct) => offerProduct.active && offerProduct.productId)
    .map((offerProduct) => offerProduct.productId));
  const hasOfferProducts = linkedOfferProductIds.length > 0
    ? Boolean(await Product.exists({ ...publicProductFilter, _id: { $in: linkedOfferProductIds } }))
    : Boolean(await Product.exists({
      ...publicProductFilter,
      $or: [
        { $expr: { $and: [{ $gt: ["$discountPrice", 0] }, { $lt: ["$discountPrice", "$price"] }] } },
        { $expr: { $gt: [{ $size: { $filter: { input: { $ifNull: ["$variants", []] }, as: "v", cond: { $and: [{ $gt: ["$$v.originalPrice", 0] }, { $lt: ["$$v.price", "$$v.originalPrice"] }] } } } }, 0] } },
      ],
    }));

  const rootCategories = categories.filter((category) => !category.parentCategory);
  const categoryProducts = await Promise.all(rootCategories.map(async (category) => [
    String(category._id),
    await getCategoryProducts(String(category._id)),
  ] as const));

  return toSerializable({
    banners,
    categories: categories.map((category) => ({
      ...category,
      _id: String(category._id),
      ...(category.parentCategory ? { parentCategory: String(category.parentCategory) } : {}),
      isActive: category.active,
    })),
    homepageContent,
    hasOfferProducts,
    products: {
      newest: toSerializable(newest) as ProductView[],
      featured: toSerializable(featured) as ProductView[],
      bestSeller: toSerializable(bestSeller) as ProductView[],
      byCategory: Object.fromEntries(categoryProducts),
    },
  });
}

export const getHomepageData = unstable_cache(loadHomepageData, ["homepage-storefront"], {
  revalidate: 60,
  tags: ["homepage-storefront"],
});
