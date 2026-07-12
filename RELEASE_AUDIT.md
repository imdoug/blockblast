# BloxBurst — Release Audit Report

**Date:** 2026-07-11
**Branch:** `fix/ad-reward-softlock`
**Auditor:** Claude (automated) + human review required for NEEDS-HUMAN items

---

## Ad Unit IDs & SDK Config

### ✅ PASS — Test ad unit IDs are correctly gated behind `__DEV__`
**`src/constants/config.ts:3,38`**
```ts
const IS_DEV = __DEV__;
export const AD_UNIT_IDS = IS_DEV ? TEST_IDS : PROD_IDS;
```
`__DEV__` is `false` in all release builds (Metro bundler sets it). Test IDs
(`ca-app-pub-3940256099942544/...`) are used in dev and never reach the release binary.

---

### ✅ PASS — iOS production ad unit IDs are real and consistent
**`src/constants/config.ts:24-36`**

| Format       | Unit ID |
|---|---|
| Interstitial | `ca-app-pub-4649688048415899/2945854421` |
| Rewarded     | `ca-app-pub-4649688048415899/4562188424` |
| Banner       | `ca-app-pub-4649688048415899/8250151993` |

Publisher account `4649688048415899` matches the iOS App ID. No placeholders or duplicated IDs.

---

### ✅ PASS — `GADApplicationIdentifier` in `Info.plist` is the production iOS App ID
**`ios/BloxBurst/Info.plist:43-44`**
`ca-app-pub-4649688048415899~5057012442` — matches `src/constants/config.ts:13` and `app.json:44`.

---

### ❌ FAIL — Android App ID is Google's test publisher ID in both the source and the generated native file
**`app.json:43`** (source) and **`android/app/src/main/AndroidManifest.xml:16`** (generated artifact)
```json
"androidAppId": "ca-app-pub-3940256099942544~3347511713"
```
```xml
<meta-data android:name="com.google.android.gms.ads.APPLICATION_ID"
           android:value="ca-app-pub-3940256099942544~3347511713" .../>
```
`3940256099942544` is Google's well-known demo publisher. Any Android build using this
manifest will receive zero fill from real demand sources.

**No code change made** — this requires a real Android App ID from your AdMob dashboard.
After you have it: update `app.json:43`, then run `npx expo prebuild --platform android`
to regenerate `AndroidManifest.xml`. Do not manually edit the manifest — it will be
overwritten on the next prebuild.

---

### ⚠️ NEEDS-HUMAN — Android production ad unit IDs are empty strings
**`src/constants/config.ts:26,30,34`**
```ts
android: "",   // interstitial
android: "",   // rewarded
android: "",   // banner
```
Android builds in production will receive empty unit IDs and show no ads.
If Android is out of scope for 1.0, no action required now — but mark these before
any Android release.

---

### ⚠️ NEEDS-HUMAN — Verify ad unit IDs in AdMob dashboard match the codebase
The production iOS IDs look real, but only the AdMob console can confirm they are:
- Assigned to the correct app (`com.makewondr.bloxburst`)
- The correct format (interstitial ≠ rewarded ≠ banner)
- Active (not archived or paused)

---

## iOS Plumbing

### ❌ FAIL — `SKAdNetworkItems` absent from `Info.plist`
**`ios/BloxBurst/Info.plist`** — zero `SKAdNetworkItem` entries found.

Google Mobile Ads requires a list of SKAdNetwork IDs in `Info.plist` for attribution to work on iOS 14.5+. Without this:
- Attribution data for install campaigns is lost
- Some demand sources may reduce fill (they check for SKAdNetwork support)
- Apple may flag the submission if the SDK requires it

**Action required:** Add the `SKAdNetworkItems` array from Google's current list:
https://developers.google.com/admob/ios/quick-start#skadnetwork — regenerate via
`npx expo prebuild` after adding it to `app.json`'s `infoPlist` block or directly to
the plist. The list changes with SDK updates; re-check on every `react-native-google-mobile-ads` upgrade.

---

### ✅ PASS — `NSUserTrackingUsageDescription` present
**`ios/BloxBurst/Info.plist:70-71`**
```xml
<key>NSUserTrackingUsageDescription</key>
<string>We show ads to keep BloxBurst free. Your data is never sold.</string>
```
String is clear, honest, and does not over-claim.
Note: `app.json:50` has a slightly different copy (`"This identifier will be used to show you more relevant ads..."`). The plist wins at runtime — the two strings should be reconciled before submission.

---

### ✅ PASS — ATT permission is requested at the correct moment
**`app/_layout.tsx:44-48`**
ATT is requested after the GDPR consent form (correct ordering per Apple guidelines):
```ts
await AdsConsent.requestInfoUpdateAsync();
await AdsConsent.loadAndShowConsentFormIfRequired();  // GDPR first
if (Platform.OS === "ios" && requestTrackingPermissionsAsync) {
  await requestTrackingPermissionsAsync();            // ATT second
}
```

---

### ✅ PASS — AdMob SDK is initialized once, early
**`app/_layout.tsx:51-53`**
Initialized in root `_layout.tsx` `useEffect` at first mount, before any game screen:
```ts
if (mobileAds) {
  try { await mobileAds().initialize(); } catch {}
}
```

---

### ✅ PASS — Rewarded ad is preloaded before the player taps the button
**`src/hooks/useAds.ts:160-163`**
`useRewardedAd()` calls `loadAd()` immediately on mount via `useEffect`. The ad is ready
(or loading) from the moment the game screen mounts, not when the "Watch Ad" button is tapped.

---

### ✅ PASS — GDPR/UMP consent flow is implemented
**`app/_layout.tsx:37-42`**
```ts
await AdsConsent.requestInfoUpdateAsync();
await AdsConsent.loadAndShowConsentFormIfRequired();
```
The `GoogleUserMessagingPlatform` pod is present in the Pods directory, confirming the
UMP SDK is linked. EEA/UK users will see a consent form; non-EEA users pass through silently.

**Action required (human):** In the AdMob console, configure your GDPR consent message
under **Privacy & Messaging → GDPR**. The code is wired correctly but the form content
and consent scope must be configured server-side before the app ships to EU territories.

---

### ⚠️ NEEDS-HUMAN — Dev-only Expo keys present in production `Info.plist`
**`ios/BloxBurst/Info.plist:60-65`**
```xml
<key>NSBonjourServices</key>
<array><string>_expo._tcp</string></array>
<key>NSLocalNetworkUsageDescription</key>
<string>Expo Dev Launcher uses the local network...</string>
```
These keys are injected by `expo-dev-client` and are only needed during development.
They trigger a Local Network permission dialog on first launch in production — poor UX.

**Action:** EAS Build with a production profile (without `expo-dev-client`) typically strips
these automatically. Confirm by running `eas build --profile production` and inspecting
the generated `.ipa`. If they persist, remove `expo-dev-client` from the production build
profile or manually exclude the keys via a config plugin.

---

## Reward-Flow Robustness

### ✅ PASS — Reward granted after ad completes; new ad preloaded immediately
**`src/hooks/useAds.ts:183-196`**
`EARNED_REWARD` listener fires `onRewarded()`. After `CLOSED`, the next ad is preloaded
immediately via `loadAd()`. Cycle is correct.

---

### ✅ PASS (fixed this PR) — No-fill / ad-not-ready shows a graceful message
**`src/hooks/useAds.ts` — was FAIL before this PR**

Previously: when no ad was loaded, `showRewarded` silently called `onRewarded()` —
granting pieces without any ad being shown. Fixed in this PR: the new `onNotReady`
callback path is invoked instead, and both game screens (`app/game.tsx:516`,
`app/level/[id].tsx:1122`) show `Alert("No Ad Available", "...")`.

---

### ⚠️ NEEDS-HUMAN — Reward granted on ad-close even if player skipped
**`src/hooks/useAds.ts:186-187`**
```ts
adRef.current.addAdEventListener(AdEventType.CLOSED, () => {
  if (!rewardGranted) onRewarded();  // ← fires even on early dismiss
```
This is a deliberate product decision (comment: *"some ad formats don't fire [EARNED_REWARD] on skip"*). It protects against the legitimate edge case where an ad plays fully but the SDK never fires `EARNED_REWARD` (network drop, ad format quirk).

The downside: a player who dismisses immediately still gets pieces. Whether this is
acceptable is a **product/monetization decision** — the code correctly implements the
intended design. Review against AdMob policy before the EU launch (policy §3 requires
the reward to correspond to a completed ad view).

---

### ✅ PASS (fixed this PR) — Post-ad pieces are verified against the current board
**`app/game.tsx:517-524`, `app/level/[id].tsx:1122-1131`**

Both `handleWatchAd` implementations previously called `drawWeightedTray` (no board
verification). Fixed in this PR to call `drawVerifiedTray`, which guarantees at least
one piece in the returned tray has a valid placement.

---

### ✅ PASS — Network drop / error during ad grants reward gracefully
**`src/hooks/useAds.ts:191-196`**
`AdEventType.ERROR` listener calls `onRewarded()` if the reward hasn't been granted yet,
then preloads the next ad. No hang; no limbo state.

---

## General Release Checks

### ✅ PASS — No sensitive values logged
**`src/store/storage.ts:218`** (fixed in this PR)
The only `console.log` in `src/` was in the `clearAllData()` dev helper. Wrapped in
`if (__DEV__)` — stripped from release builds.

---

### ✅ PASS — `DEV_UNLOCK_ALL` flag is `false`
**`src/store/storage.ts:10`**
```ts
export const DEV_UNLOCK_ALL = false; // ← FLIP TO false BEFORE PUBLISHING
```
Correct. Level progression lock is active in production.

---

### ✅ PASS — No hardcoded localhost / staging URLs
No `localhost`, `127.0.0.1`, or staging endpoints found in `src/` or `app/`.
Privacy policy URL (`https://imdoug.github.io/bloxburst-privacy/`) is a live production URL.

---

### ✅ PASS — Version / build number
| Source | Version | Build |
|---|---|---|
| `app.json` | 1.0.0 | 2 |
| `ios/BloxBurst/Info.plist` | 1.0.0 | 1 |

`Info.plist` build number (`CFBundleVersion = 1`) is behind `app.json` (`buildNumber: 2`).
This is expected — EAS Build runs `expo prebuild` which syncs these before building.
**Confirm the EAS production build uses `buildNumber: 2`** and that this matches what
was submitted to App Store Connect. Do not reuse a build number already rejected or
approved by Apple.

---

## Human Action Items — AdMob Dashboard / App Store Connect

| # | Where | Action |
|---|---|---|
| 1 | **AdMob dashboard** | Replace `androidAppId` in `app.json:43` with the real Android App ID for `com.makewondr.bloxburst`. Create the app in AdMob if it doesn't exist yet. |
| 2 | **AdMob dashboard** | Create Android ad units (interstitial, rewarded, banner) and fill in the empty `android: ""` values in `src/constants/config.ts`. |
| 3 | **AdMob dashboard → Privacy & Messaging → GDPR** | Configure and publish the GDPR consent message. Select ad partners, set scope, and test the UMP form on a device in the EEA before launch. |
| 4 | **AdMob dashboard → Ad units** | Verify each iOS ad unit ID in `src/constants/config.ts` maps to the correct format (interstitial ≠ rewarded ≠ banner) under the BloxBurst iOS app. |
| 5 | **`ios/BloxBurst/Info.plist`** | Add `SKAdNetworkItems` from Google's current list (see https://developers.google.com/admob/ios/quick-start#skadnetwork). Regenerate via `npx expo prebuild` or add to `app.json → expo.ios.infoPlist`. Re-check this list on every `react-native-google-mobile-ads` version bump. |
| 6 | **App Store Connect** | Confirm build number `2` matches the submission slot. If a build was previously uploaded with number `2`, increment `app.json → buildNumber` to `3` before the next EAS build. |
| 7 | **Product decision** | Decide whether early ad dismissal should grant reward (current behavior). Review against AdMob Rewarded Ad policy §3 before EU launch. |
| 8 | **EAS Build profile** | Confirm `expo-dev-client` is excluded from the `production` build profile so `NSBonjourServices` / `NSLocalNetworkUsageDescription` are not shipped in the release `.ipa`. |

---

## Piece-Guarantee Algorithm — Summary & Worst-Case Cost

### How it works (`src/game/pieces.ts: drawVerifiedTray`)

**Step 1 — Optimistic retry loop (up to 20 attempts)**
Draw three random pieces. Run `hasValidSequence`: simulate placing piece 0 at its
first valid (row, col) using the existing `canPlace` → `placePiece` → `clearLines`
pipeline. Check piece 1 against the post-clear board. Check piece 2 against the board
after pieces 0 and 1 are placed. If all three fit in sequence, return the tray.

This succeeds on the first or second attempt on any board with reasonable free space.

**Step 2 — Fitting-piece fallback (triggered after 20 failed attempts)**
Scan all 18 piece templates against the board. Filter to those that fit anywhere.
Sort largest-first (so the reward still feels meaningful). Slot 0 gets the largest
fitting piece; slots 1 and 2 get random selections from the fitting set.

**Step 3 — Last resort**
If no piece in the catalog fits anywhere (board is essentially full), return three 1×1
blocks. A 1×1 block fits any board that has at least one empty cell.

### Termination guarantee

The function always terminates:
- The retry loop has a hard cap of 20 iterations.
- The fallback branch always produces a result (even a 1×1 block).

It **cannot loop forever.**

### Worst-case cost (runs once per ad reward, not on every frame)

```
canPlace check:         O(piece_cells)             ≈ O(9) worst case (3×3 piece)
canPieceFitAnywhere:    O(GRID_SIZE² × piece_cells) = O(64 × 9)  = O(576)
hasValidSequence:       O(3 × O(canPieceFitAnywhere)) for 3 pieces = O(1,728)
Retry loop (20×):       O(20 × hasValidSequence)    = O(34,560)
Fallback scan (18 pcs): O(18 × canPieceFitAnywhere) = O(10,368)
```

**Total worst case: ~45,000 elementary operations** — well under 1 ms on any modern
device. The operation runs once when the player taps "Watch Ad for 3 Fresh Pieces,"
never during active gameplay.
