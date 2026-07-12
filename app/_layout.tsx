// app/_layout.tsx

import { Stack } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { loadHapticsEnabled } from "../src/store/storage";
import { setHapticsEnabled } from "../src/hooks/useHaptics";
import { initRevenueCat } from "../src/hooks/useSubscription";

// Safe imports — graceful no-op if packages not installed
let mobileAds: any = null;
try { mobileAds = require("react-native-google-mobile-ads").default; } catch {}

let AdsConsent: any = null;
try { AdsConsent = require("react-native-google-mobile-ads").AdsConsent; } catch {}

let requestTrackingPermissionsAsync: any = null;
try {
  requestTrackingPermissionsAsync =
    require("expo-tracking-transparency").requestTrackingPermissionsAsync;
} catch {}

try { initRevenueCat(); } catch {}

export default function Layout() {
  useEffect(() => {
    async function init() {
      // ── Haptics preference ───────────────────────────────────────────────
      const hapticsOn = await loadHapticsEnabled();
      setHapticsEnabled(hapticsOn);

      // ── GDPR consent (UMP) ──────────────────────────────────────────────
      // requestInfoUpdateAsync checks the user's consent status.
      // loadAndShowConsentFormIfRequired shows the form for EEA/UK users
      // who haven't consented yet — non-EEA users pass through instantly.
      // This must run before ATT so EEA users see GDPR first.
      if (AdsConsent) {
        try {
          await AdsConsent.requestInfoUpdateAsync();
          await AdsConsent.loadAndShowConsentFormIfRequired();
        } catch {}
      }

      // ── ATT permission (iOS only) ────────────────────────────────────────
      // Runs after GDPR so EEA users see consent before the iOS ATT prompt.
      if (Platform.OS === "ios" && requestTrackingPermissionsAsync) {
        try { await requestTrackingPermissionsAsync(); } catch {}
      }

      // ── AdMob initialisation ─────────────────────────────────────────────
      if (mobileAds) {
        try { await mobileAds().initialize(); } catch {}
      }
    }

    init();
  }, []);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#0F1B35" },
        animation: "slide_from_right",
        gestureEnabled: false,
      }}
    />
  );
}