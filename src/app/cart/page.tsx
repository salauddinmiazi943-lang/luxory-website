import type { Metadata } from "next";
import { CartPage } from "@/components/cart-page";

export const metadata: Metadata = {
  title: "Shopping Cart",
  description: "Review your saree order and see your product subtotal. Delivery is free nationwide in Bangladesh.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Shopping Cart | Luxora Global Trade",
    description: "Review your saree order with free nationwide delivery.",
    type: "website",
  },
};

export default function CartRoute() { return <CartPage />; }
