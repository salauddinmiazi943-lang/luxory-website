import type { Metadata } from "next";
import { HomeStorefront } from "@/components/home-storefront";
import { canonicalSiteUrl } from "@/config/server";
import { getHomepageData, type HomepageData } from "@/lib/homepage-data";

export const dynamic = "force-dynamic";

const canonical = canonicalSiteUrl("/");
const title = "India-Sourced Sarees in Bangladesh";
const description = "Shop sarees sourced from India only, with free delivery across Bangladesh and cash on delivery. Based in Laksham, Cumilla.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", ...(canonical ? { url: canonical } : {}) },
  ...(canonical ? { alternates: { canonical } } : {}),
};

export default async function Home() {
  let data: HomepageData | null = null;
  try {
    data = await getHomepageData();
  } catch (error) {
    console.error("Could not preload homepage data.", error);
  }
  return <HomeStorefront data={data} />;
}
