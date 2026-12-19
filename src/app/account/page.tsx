import type { Metadata } from "next";
import { AccountPage } from "@/components/account-page";

export const metadata: Metadata = {
  title: "Customer Account",
  description: "Sign in or create a Luxora Global Trade customer account to manage your saree orders.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Customer Account | Luxora Global Trade",
    description: "Manage your saree orders with Luxora Global Trade.",
    type: "website",
  },
};

export default function AccountRoute() { return <AccountPage />; }
