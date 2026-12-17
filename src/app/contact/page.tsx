import { ContactForm } from "@/components/contact-form";
import type { Metadata } from "next";
import { canonicalSiteUrl } from "@/config/server";

const canonical = canonicalSiteUrl("/contact");
const title = "Contact Luxora Global Trade";
const description = "Contact us in Laksham, Cumilla. Call or WhatsApp 01756-522453, or email luxoraglobaltrade@gmail.com.";
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: "website", ...(canonical ? { url: canonical } : {}) },
  ...(canonical ? { alternates: { canonical } } : {}),
};

export default function ContactPage() {
  return <div className="page-shell">
    <p className="breadcrumb">Home　/　Contact</p>
    <h1 className="page-title">Contact us</h1>
    <p className="subtle" style={{ marginBottom: 25 }}>Questions about our sarees or an order? Get in touch.</p>
    <section className="form-card" aria-label="Business contact details" style={{ marginBottom: 24 }}>
      <h2 style={{ marginTop: 0 }}>Luxora Global Trade</h2>
      <p><strong>Phone:</strong> <a href="tel:+8801756522453">01756-522453</a></p>
      <p><strong>WhatsApp:</strong> <a href="https://wa.me/8801756522453">01756-522453</a></p>
      <p><strong>Email:</strong> <a href="mailto:luxoraglobaltrade@gmail.com">luxoraglobaltrade@gmail.com</a></p>
      <p><strong>Address:</strong> Laksham, Cumilla, Bangladesh</p>
      <p><strong>Opening hours:</strong> Online orders are accepted 24/7. You can message us on WhatsApp anytime; reply times may vary.</p>
    </section>
    <h2>Send us a message</h2>
    <ContactForm />
  </div>;
}
