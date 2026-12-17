import type { Metadata } from "next";
import { ServicesPage } from "@/components/services-page";
import { canonicalSiteUrl } from "@/config/server";

const canonical = canonicalSiteUrl("/services");
const title = "Delivery and Payment";
const description = "Free delivery across Bangladesh and cash on delivery for saree orders from Luxora Global Trade.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", ...(canonical ? { url: canonical } : {}) },
  ...(canonical ? { alternates: { canonical } } : {}),
};

export default function ServicesRoute() {
  return <ServicesPage />;
}
