import { Platform } from "react-native";

const IS_DEV = __DEV__;

// ─── RevenueCat ───────────────────────────────────────────────────────────────
export const REVENUECAT_API_KEY = Platform.select({
  ios:     "appl_tKAfBKFCeyYEwKcDYEozJbQwKxN", // ← your BloxBurst iOS key
  android: "",
})!;

// ─── AdMob ────────────────────────────────────────────────────────────────────
export const ADMOB_APP_ID = Platform.select({
  ios:     "ca-app-pub-4649688048415899~5057012442", // ← your iOS App ID
  android: "ca-app-pub-4649688048415899~8470514357", // ← your Android App ID
})!;

const TEST_IDS = {
  interstitial: "ca-app-pub-3940256099942544/1033173712",
  rewarded:     "ca-app-pub-3940256099942544/5224354917",
  banner:       "ca-app-pub-3940256099942544/6300978111",
};

const PROD_IDS = {
  interstitial: Platform.select({
    ios:     "ca-app-pub-4649688048415899/2945854421", // ← bloxburst_interstitial_ios
    android: "ca-app-pub-4649688048415899/7826536584", // ← bloxburst_interstitial_android
  })!,
  rewarded: Platform.select({
    ios:     "ca-app-pub-4649688048415899/4562188424", // ← bloxburst_rewarded_ios
    android: "ca-app-pub-4649688048415899/7634964897", // ← bloxburst_rewarded_android
  })!,
  banner: Platform.select({
    ios:     "ca-app-pub-4649688048415899/8250151993", // ← bloxburst_banner_ios
    android: "ca-app-pub-4649688048415899/1960946321", // ← bloxburst_banner_android
  })!,
};

export const AD_UNIT_IDS = IS_DEV ? TEST_IDS : PROD_IDS;

export const PRIVACY_POLICY_URL = "https://imdoug.github.io/bloxburst-privacy/";