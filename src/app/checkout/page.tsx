import { Suspense } from "react";
import type { Metadata } from "next";
import { CheckoutPage } from "@/components/checkout-page";

export const metadata: Metadata = {
  title: "Secure Checkout",
  description: "Complete your saree order with free delivery across Bangladesh and Cash on Delivery available.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Checkout | Luxora Global Trade",
    description: "Free nationwide saree delivery in Bangladesh with Cash on Delivery.",
    type: "website",
  },
};

export default function CheckoutRoute() { return <Suspense fallback={null}><CheckoutPage /></Suspense>; }
