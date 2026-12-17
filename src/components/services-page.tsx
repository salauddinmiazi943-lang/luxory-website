"use client";

import Link from "next/link";
import { Banknote, MessageCircle, PackageCheck } from "lucide-react";
import { useStore } from "@/components/store-context";

export function ServicesPage() {
  const { t } = useStore();
  const services = [
    { icon: PackageCheck, title: "Free nationwide delivery", description: "We deliver across Bangladesh at no delivery charge." },
    { icon: Banknote, title: "Cash on delivery", description: "Pay for your order when it is delivered." },
    { icon: MessageCircle, title: t("contactUs"), description: "Call or WhatsApp 01756-522453 for help with a saree or order.", href: "/contact" },
  ];

  return <div className="page-shell">
    <div className="breadcrumb"><Link href="/">{t("home")}</Link>　/　{t("services")}</div>
    <p className="eyebrow">Customer information</p>
    <h1 className="page-title">Delivery and payment</h1>
    <div className="service-grid">{services.map(({ icon: Icon, title, description, href }) => <article className="service-card" key={title}>
      <span className="service-icon"><Icon size={22} strokeWidth={1.8} /></span>
      <h2>{title}</h2>
      <p>{description}</p>
      {href && <Link className="text-link" href={href}>{t("contactUs")}</Link>}
    </article>)}</div>
  </div>;
}
