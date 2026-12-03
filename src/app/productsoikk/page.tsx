import { redirect } from "next/navigation";

export default function LegacyOfferPage() {
  redirect("/products?discounted=true");
}
