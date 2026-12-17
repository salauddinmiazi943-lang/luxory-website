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

export const metadata: Metadata = {
  title: { default: "Luxora Global Trade | Sarees from India", template: "%s | Luxora Global Trade" },
  description: "Shop India-sourced Katan, silk, and cotton sarees from Laksham, Bangladesh. Free nationwide delivery and Cash on Delivery.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  icons: { icon: "/images/logo/luxora-logo.png", apple: "/images/logo/luxora-logo.png" },
  openGraph: {
    type: "website",
    siteName: "Luxora Global Trade",
    title: "Luxora Global Trade | Sarees from India",
    description: "Shop India-sourced Katan, silk, and cotton sarees with free nationwide delivery and Cash on Delivery.",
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
