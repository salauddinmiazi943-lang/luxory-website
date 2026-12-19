import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Set a new password for your Luxora Global Trade account.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Reset Password | Luxora Global Trade",
    description: "Securely update your Luxora Global Trade account password.",
    type: "website",
  },
};

export default function ResetPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
