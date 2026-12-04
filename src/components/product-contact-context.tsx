"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

export type ProductContactSettings = { enabled: boolean; whatsappNumber: string; businessEmail: string; mobileNumbers: string[] };
type ProductContactContextValue = { settings: ProductContactSettings | null; error: boolean };

const ProductContactContext = createContext<ProductContactContextValue | null>(null);
const emptyContactState: ProductContactContextValue = { settings: null, error: false };
let contactState = emptyContactState;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return contactState;
}

function notify() {
  for (const listener of listeners) listener();
}

async function loadSettings() {
  try {
    const response = await fetch("/api/product-contact-settings");
    const result = await response.json() as ProductContactSettings & { error?: string };
    if (!response.ok) throw new Error(result.error || "Could not load product contact settings");
    if (typeof result.enabled !== "boolean" || typeof result.whatsappNumber !== "string" || typeof result.businessEmail !== "string" ||
      !Array.isArray(result.mobileNumbers) || !result.mobileNumbers.every((number) => typeof number === "string")) {
      throw new Error("Product contact settings response is invalid");
    }
    contactState = { settings: result, error: false };
  } catch (reason) {
    console.error("Could not load WhatsApp contact settings.", reason);
    contactState = { settings: null, error: true };
  }
  notify();
}

export function ProductContactProvider({ children }: { children: React.ReactNode }) {
  const value = useSyncExternalStore(subscribe, getSnapshot, () => emptyContactState);
  useEffect(() => {
    void loadSettings();
    window.addEventListener("eshop:product-contact-settings-changed", loadSettings);
    return () => window.removeEventListener("eshop:product-contact-settings-changed", loadSettings);
  }, []);

  return <ProductContactContext.Provider value={value}>{children}</ProductContactContext.Provider>;
}

export function useProductContact() {
  const context = useContext(ProductContactContext);
  if (!context) throw new Error("useProductContact must be used within ProductContactProvider");
  return context;
}
