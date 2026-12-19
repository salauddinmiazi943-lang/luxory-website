import type { Metadata } from "next";
import { WishlistPage } from "@/components/wishlist-page";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Save your favourite India-sourced sarees from Luxora Global Trade for later.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Wishlist | Luxora Global Trade",
    description: "Save your favourite sarees for later.",
    type: "website",
  },
};

export default function WishlistRoute() {
  return <WishlistPage />;
}
