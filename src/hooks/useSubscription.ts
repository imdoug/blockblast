import { useEffect, useState } from "react";
import Purchases, { CustomerInfo } from "react-native-purchases";
import { REVENUECAT_API_KEY } from "../constants/config";

// Call this once at app startup in app/_layout.tsx
export function initRevenueCat() {
  if (!REVENUECAT_API_KEY) return; // Android key is "" for now — skip until we add it
  Purchases.configure({ apiKey: REVENUECAT_API_KEY });
}

export function useSubscription() {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Not configured on this platform (e.g. Android key is "") — treat as not subscribed
    if (!REVENUECAT_API_KEY) {
      setIsSubscribed(false);
      setIsLoading(false);
      return;
    }

    async function checkStatus() {
      try {
        const info: CustomerInfo = await Purchases.getCustomerInfo();
        setIsSubscribed(info.entitlements.active["pro"] !== undefined);
      } catch (e) {
        // If RevenueCat fails (e.g. no internet on first launch), default to false
        setIsSubscribed(false);
      } finally {
        setIsLoading(false);
      }
    }
    checkStatus();
  }, []);

  async function subscribe(packageId: string): Promise<boolean> {
    if (!REVENUECAT_API_KEY) return false; // not configured on this platform
    try {
      const offerings = await Purchases.getOfferings();
      const pkg = offerings.current?.availablePackages.find(
        (p) => p.identifier === packageId
      );
      if (!pkg) return false;
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      const active = customerInfo.entitlements.active["pro"] !== undefined;
      setIsSubscribed(active);
      return active;
    } catch (e) {
      // User cancelled or purchase failed — not an error worth crashing over
      return false;
    }
  }

  async function restore(): Promise<boolean> {
    if (!REVENUECAT_API_KEY) return false; // not configured on this platform
    try {
      const info = await Purchases.restorePurchases();
      const active = info.entitlements.active["pro"] !== undefined;
      setIsSubscribed(active);
      return active;
    } catch (e) {
      return false;
    }
  }

  return { isSubscribed, isLoading, subscribe, restore };
}