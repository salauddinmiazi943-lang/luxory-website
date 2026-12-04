"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/components/store-context";
import { useProductContact } from "@/components/product-contact-context";
import { MessengerIcon } from "@/components/messenger-icon";
import { WhatsAppIcon } from "@/components/whatsapp-icon";
import { BUSINESS_MESSENGER_URL, normalizeWhatsAppNumber } from "@/lib/product-contact";

export function FloatingContactButtons() {
  const pathname = usePathname();
  const { t } = useStore();
  const { settings } = useProductContact();
  const [expandedContact, setExpandedContact] = useState<"whatsapp" | "messenger" | null>(null);
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  const whatsappNumber = settings?.enabled
    ? normalizeWhatsAppNumber(settings.whatsappNumber)
    : "";

  return <aside className="floating-contact-buttons" aria-label="Contact us">
    {whatsappNumber && <div className="floating-contact-item">
      <button
        type="button"
        className="floating-contact-button floating-contact-whatsapp"
        aria-label={`${expandedContact === "whatsapp" ? "Collapse" : "Expand"} ${t("contactOnWhatsApp")}`}
        aria-expanded={expandedContact === "whatsapp"}
        aria-controls="floating-contact-whatsapp-panel"
        onClick={() => setExpandedContact((current) => current === "whatsapp" ? null : "whatsapp")}
      >
        <WhatsAppIcon size={22} />
      </button>
      <div id="floating-contact-whatsapp-panel" className="floating-contact-panel" hidden={expandedContact !== "whatsapp"}>
        <a className="floating-contact-link floating-contact-whatsapp" href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer">
          {t("contactOnWhatsApp")} +{whatsappNumber}
        </a>
      </div>
    </div>}
    <div className="floating-contact-item">
      <button
        type="button"
        className="floating-contact-button floating-contact-messenger"
        aria-label={`${expandedContact === "messenger" ? "Collapse" : "Expand"} ${t("contactOnMessenger")}`}
        aria-expanded={expandedContact === "messenger"}
        aria-controls="floating-contact-messenger-panel"
        onClick={() => setExpandedContact((current) => current === "messenger" ? null : "messenger")}
      >
        <MessengerIcon size={22} />
      </button>
      <div id="floating-contact-messenger-panel" className="floating-contact-panel" hidden={expandedContact !== "messenger"}>
        <a className="floating-contact-link floating-contact-messenger" href={BUSINESS_MESSENGER_URL} target="_blank" rel="noopener noreferrer">
          {t("contactOnMessenger")}
        </a>
      </div>
    </div>
  </aside>;
}
