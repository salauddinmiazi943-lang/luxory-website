import type { Metadata } from "next";
import Link from "next/link";
import { canonicalSiteUrl } from "@/config/server";

const canonical = canonicalSiteUrl("/terms");
const title = "Terms of Service";
const description = "Terms for ordering sarees from Luxora Global Trade in Bangladesh.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", ...(canonical ? { url: canonical } : {}) },
  ...(canonical ? { alternates: { canonical } } : {}),
};

export default function TermsPage() {
  return <div className="page-shell">
    <p className="breadcrumb"><Link href="/">Home</Link>　/　Terms of Service</p>
    <h1 className="page-title">Terms of Service</h1>
    <p>These terms apply to orders placed with Luxora Global Trade, a saree retailer based in Laksham, Cumilla, Bangladesh.</p>
    <h2>Products and orders</h2>
    <p>Our store sells sarees only, sourced from India. Product descriptions and images are provided to help you choose; colours may appear differently on different screens. An order is subject to confirmation by our team and availability of the selected item.</p>
    <h2>Payment and delivery</h2>
    <p>Cash on delivery is available, and delivery is free across Bangladesh. Please provide accurate contact and delivery details so we can confirm and deliver your order.</p>
    <h2>Questions or order issues</h2>
    <p>Contact us before taking action on an order issue. Call or WhatsApp <a href="https://wa.me/8801756522453">01756-522453</a> or email <a href="mailto:luxoraglobaltrade@gmail.com">luxoraglobaltrade@gmail.com</a>.</p>
    <p>For delivery and return enquiries, see <Link href="/shipping-returns">Shipping &amp; Returns</Link>.</p>
  </div>;
}
