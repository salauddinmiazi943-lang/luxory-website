import type { Metadata } from "next";
import { OrdersPage } from "@/components/orders-page";

export const metadata: Metadata = {
  title: "My Orders",
  description: "Sign in to track your Luxora Global Trade saree orders and delivery updates.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "My Orders | Luxora Global Trade",
    description: "Track your saree orders and delivery updates.",
    type: "website",
  },
};

export default function OrdersRoute() { return <OrdersPage />; }
