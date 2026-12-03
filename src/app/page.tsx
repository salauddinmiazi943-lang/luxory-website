import type { Metadata } from "next";
import { HomeStorefront } from "@/components/home-storefront";
import { canonicalSiteUrl } from "@/config/server";

const canonical = canonicalSiteUrl("/");
export const metadata: Metadata = canonical ? { alternates: { canonical } } : {};

export default function Home() {
  return <HomeStorefront />;
}
