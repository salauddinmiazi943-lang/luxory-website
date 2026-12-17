import type { Metadata } from "next";
import Link from "next/link";
import { canonicalSiteUrl } from "@/config/server";

const canonical = canonicalSiteUrl("/shipping-returns");
const title = "Shipping & Returns";
const description = "Free nationwide delivery across Bangladesh, cash on delivery, and how to contact us about a saree order.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", ...(canonical ? { url: canonical } : {}) },
  ...(canonical ? { alternates: { canonical } } : {}),
};

export default function ShippingReturnsPage() {
  return <div className="page-shell">
    <p className="breadcrumb"><Link href="/">Home</Link>　/　Shipping &amp; Returns</p>
    <h1 className="page-title">Shipping &amp; Returns</h1>
    <h2>Delivery</h2>
    <p>We offer free delivery nationwide across Bangladesh. Cash on delivery is available. Our team may contact you to confirm your order and delivery details.</p>
    <h2>Returns and order issues</h2>
    <p>If your order arrives damaged or is not the item you ordered, contact us with your order details and a description of the issue. Please contact us before sending an item back so we can review the request and confirm the next steps.</p>
    <p>For help, call or WhatsApp <a href="https://wa.me/8801756522453">01756-522453</a> or email <a href="mailto:luxoraglobaltrade@gmail.com">luxoraglobaltrade@gmail.com</a>.</p>
  </div>;
}
