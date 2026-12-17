import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Administrator Sign In",
  description: "Secure sign-in for Luxora Global Trade administrators.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Administrator Sign In | Luxora Global Trade",
    description: "Secure administrator access for Luxora Global Trade.",
    type: "website",
  },
};

export default function AdminLoginLayout({ children }: { children: ReactNode }) {
  return children;
}
