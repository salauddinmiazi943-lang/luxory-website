import type { Metadata } from "next";
import Link from "next/link";
import { canonicalSiteUrl } from "@/config/server";

const canonical = canonicalSiteUrl("/privacy-policy");
const title = "Privacy Policy";
const description = "How Luxora Global Trade uses information submitted for saree orders and customer enquiries.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", ...(canonical ? { url: canonical } : {}) },
  ...(canonical ? { alternates: { canonical } } : {}),
};

export default function PrivacyPolicyPage() {
  return <div className="page-shell">
    <p className="breadcrumb"><Link href="/">Home</Link>　/　Privacy Policy</p>
    <h1 className="page-title">Privacy Policy</h1>
    <p>Luxora Global Trade, based in Laksham, Cumilla, Bangladesh, uses the details you provide to handle your orders and respond to your enquiries.</p>
    <h2>Information we use</h2>
    <p>When you place an order or contact us, we may use the contact, delivery, and order details you submit to confirm and deliver the order, provide customer support, and maintain necessary business records.</p>
    <h2>Contact and questions</h2>
    <p>Please do not include sensitive personal information in a general enquiry. To ask about information related to an order, contact us at <a href="mailto:luxoraglobaltrade@gmail.com">luxoraglobaltrade@gmail.com</a> or WhatsApp <a href="https://wa.me/8801756522453">01756-522453</a>.</p>
    <p>See our <Link href="/terms">Terms of Service</Link> and <Link href="/shipping-returns">Shipping &amp; Returns</Link> information.</p>
  </div>;
}
