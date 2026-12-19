import type { Metadata, Viewport } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";
import { StoreProvider } from "@/components/store-context";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SiteBottomNav } from "@/components/site-bottom-nav";
import { AnnouncementBar } from "@/components/announcement-bar";
import { SiteMotion } from "@/components/site-motion";
import { ProductContactProvider } from "@/components/product-contact-context";
import { FloatingContactButtons } from "@/components/floating-contact-buttons";
import { SERVER_SITE_CONFIG } from "@/config/server";
import { PUBLIC_SITE_CONFIG } from "@/config/site";

const siteTitle = "Luxora Global Trade | Sarees from India";
const siteDescription = "Shop India-sourced Katan, silk, and cotton sarees from Laksham, Bangladesh. Free nationwide delivery and Cash on Delivery.";
const siteLogo = "/images/logo/luxora-logo.png";
const siteLogoUrl = SERVER_SITE_CONFIG.baseUrl
  ? new URL(siteLogo, `${SERVER_SITE_CONFIG.baseUrl}/`).toString()
  : null;
const organizationJsonLd = SERVER_SITE_CONFIG.baseUrl
  ? {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "OnlineStore",
          "@id": `${SERVER_SITE_CONFIG.baseUrl}/#organization`,
          name: "Luxora Global Trade",
          url: SERVER_SITE_CONFIG.baseUrl,
          logo: siteLogoUrl,
          telephone: `+${SERVER_SITE_CONFIG.whatsappBusinessNumber}`,
          email: "luxoraglobaltrade@gmail.com",
          address: {
            "@type": "PostalAddress",
            addressLocality: "Laksham",
            addressRegion: "Cumilla",
            addressCountry: "BD",
          },
          contactPoint: {
            "@type": "ContactPoint",
            telephone: `+${SERVER_SITE_CONFIG.whatsappBusinessNumber}`,
            email: "luxoraglobaltrade@gmail.com",
            contactType: "customer service",
            areaServed: "BD",
            availableLanguage: ["Bengali", "English"],
          },
          sameAs: [PUBLIC_SITE_CONFIG.facebookPageUrl],
        },
        {
          "@type": "WebSite",
          "@id": `${SERVER_SITE_CONFIG.baseUrl}/#website`,
          url: SERVER_SITE_CONFIG.baseUrl,
          name: "Luxora Global Trade",
          publisher: { "@id": `${SERVER_SITE_CONFIG.baseUrl}/#organization` },
          inLanguage: ["en-BD", "bn-BD"],
        },
      ],
    }
  : null;

export const metadata: Metadata = {
  title: { default: siteTitle, template: "%s | Luxora Global Trade" },
  description: siteDescription,
  ...(SERVER_SITE_CONFIG.baseUrl ? { metadataBase: new URL(SERVER_SITE_CONFIG.baseUrl) } : {}),
  icons: { icon: siteLogo, apple: siteLogo },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    siteName: "Luxora Global Trade",
    title: siteTitle,
    description: siteDescription,
    ...(siteLogoUrl ? { images: [{ url: siteLogoUrl, alt: "Luxora Global Trade" }] } : {}),
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    ...(siteLogoUrl ? { images: [{ url: siteLogoUrl, alt: "Luxora Global Trade" }] } : {}),
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <head>
        {organizationJsonLd && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c") }}
          />
        )}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* App Router-এ root layout-এর <head> সব page-এ প্রযোজ্য, তাই এই rule এখানে false positive */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased">
        <StoreProvider><ProductContactProvider><AnnouncementBar /><SiteHeader /><SiteMotion>{children}</SiteMotion><SiteFooter /><SiteBottomNav /><FloatingContactButtons /></ProductContactProvider></StoreProvider>
      </body>
    </html>
  );
}
