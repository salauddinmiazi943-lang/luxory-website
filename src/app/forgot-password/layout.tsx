import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Request a secure password reset for your Luxora Global Trade account.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Forgot Password | Luxora Global Trade",
    description: "Securely reset your Luxora Global Trade account password.",
    type: "website",
  },
};

export default function ForgotPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
