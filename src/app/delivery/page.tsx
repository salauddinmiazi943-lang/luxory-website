import type { Metadata } from "next";
import { DeliveryStaffDashboard } from "@/components/delivery-staff-dashboard";

export const metadata: Metadata = {
  title: "Delivery Dashboard",
  description: "Secure delivery staff tools for Luxora Global Trade orders.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Delivery Dashboard | Luxora Global Trade",
    description: "Secure delivery staff tools for Luxora Global Trade.",
    type: "website",
  },
};

export default function DeliveryPage() {
  return <DeliveryStaffDashboard />;
}
