import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Order Confirmation",
  description: "View your Luxora Global Trade saree order details and delivery status.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Order Confirmation | Luxora Global Trade",
    description: "View your order details and delivery status.",
    type: "website",
  },
};

export default function OrderConfirmationLayout({ children }: { children: ReactNode }) {
  return children;
}
