"use client";

import { usePathname } from "next/navigation";
import { useStore } from "@/components/store-context";
import { useProductContact } from "@/components/product-contact-context";
import { MessengerIcon } from "@/components/messenger-icon";
import { WhatsAppIcon } from "@/components/whatsapp-icon";
import { BUSINESS_MESSENGER_URL, normalizeWhatsAppNumber } from "@/lib/product-contact";

export function FloatingContactButtons() {
  const pathname = usePathname();
  const { t } = useStore();
  const { settings } = useProductContact();
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return null;

  const whatsappNumber = settings?.enabled
    ? normalizeWhatsAppNumber(settings.whatsappNumber)
    : "";

  return <aside className="floating-contact-buttons" aria-label="Contact us">
    {whatsappNumber && <a
      className="floating-contact-button floating-contact-whatsapp"
      href={`https://wa.me/${whatsappNumber}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${t("contactOnWhatsApp")} +${whatsappNumber}`}
    >
      <WhatsAppIcon size={22} />
      <span>{t("contactOnWhatsApp")} +{whatsappNumber}</span>
    </a>}
    <a
      className="floating-contact-button floating-contact-messenger"
      href={BUSINESS_MESSENGER_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("contactOnMessenger")}
    >
      <MessengerIcon size={22} />
      <span>{t("contactOnMessenger")}</span>
    </a>
  </aside>;
}
