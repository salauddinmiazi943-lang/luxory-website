import type { Metadata } from "next";
import Link from "next/link";
import { canonicalSiteUrl } from "@/config/server";

const canonical = canonicalSiteUrl("/about");
const title = "About Luxora Global Trade";
const description = "Learn about our saree-only store in Laksham, Cumilla, offering sarees sourced from India and free delivery across Bangladesh.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", ...(canonical ? { url: canonical } : {}) },
  ...(canonical ? { alternates: { canonical } } : {}),
};

export default function AboutPage() {
  return <div className="page-shell">
    <p className="breadcrumb"><Link href="/">Home</Link>　/　About</p>
    <h1 className="page-title">About Luxora Global Trade</h1>
    <p>We are a saree retailer based in Laksham, Cumilla, Bangladesh. We sell sarees only, and our sarees are sourced from India.</p>
    <p>We offer free delivery across Bangladesh and cash on delivery. For questions about an item or an order, call or WhatsApp us at <a href="https://wa.me/8801756522453">01756-522453</a> or email <a href="mailto:luxoraglobaltrade@gmail.com">luxoraglobaltrade@gmail.com</a>.</p>
    <p>Visit our <Link href="/products">saree collection</Link> or <Link href="/contact">contact us</Link>.</p>
  </div>;
}
