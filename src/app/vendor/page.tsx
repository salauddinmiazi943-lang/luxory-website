import { Dashboard } from "@/components/dashboard";
export const metadata = {
  title: "Vendor Dashboard",
  robots: { index: false, follow: false },
};
export default function VendorPage() { return <Dashboard kind="vendor" />; }
