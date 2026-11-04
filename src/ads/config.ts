/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  AD CONFIGURATION — the only file to touch when ad ids change.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Android is live: the App ID and the BANNER unit are real, so RELEASE builds
 * serve real ads on the home screen. Debug builds deliberately use Google's
 * sample units instead — see USE_TEST_ADS.
 *
 * The REWARDED unit still has to be created in AdMob — see REWARDED_UNIT_ID
 * below for what stays hidden until it exists.
 *
 * iOS is NOT configured yet. AdMob treats the iOS app as a separate app with
 * its own App ID and its own ad units, so the Android ids cannot be reused.
 * Until they are filled in, `unitConfigured()` reports false on iOS and the
 * game simply hides every ad entry point there — no invalid requests, and no
 * test ads sneaking into a release. Before an iOS release, set:
 *   • IOS ids below
 *   • app.json -> "react-native-google-mobile-ads".ios_app_id
 *   • ios/zigzagball/Info.plist -> GADApplicationIdentifier
 * then run `pod install` and rebuild.
 *
 * The Android App ID is read by the native SDK from app.json at BUILD time, so
 * changing it there requires an Android rebuild, not just a JS reload.
 *
 * If you ever point a debug build at the live units, keep this device listed in
 * TEST_DEVICE_IDS below. Clicking your own live ads gets AdMob accounts
 * suspended; a registered test device gets test creatives against the real unit.
 */
import { Platform } from 'react-native';

/**
 * Test ads in development, live ads in release.
 *
 * `__DEV__` is true for debug builds and false for anything Gradle/Xcode builds
 * in release, so a release can never ship a sample unit and a dev build can
 * never bill a real impression — or get the account flagged for self-clicks.
 *
 * Set to a literal `false` temporarily if you need to confirm the live units
 * actually serve on a debug build.
 */
export const USE_TEST_ADS = __DEV__;

/** Placeholder shape written by the template — never a live id. */
const PLACEHOLDER = 'ca-app-pub-0000000000000000';

/**
 * Rewarded unit: ball / theme unlocks, free gems, continue-after-death.
 *
 * NOT CREATED YET. AdMob unit ids are format-specific, so the banner unit
 * cannot be reused here — requesting a banner id as rewarded fails with
 * "Cannot determine request type. Is your ad unit id correct?".
 *
 * Until a REWARDED unit exists in AdMob, `adsAvailable()` reports false and the
 * game hides all four reward entry points (ball unlock, theme unlock, free
 * gems, continue-after-death) instead of offering a button that cannot pay out.
 */
export const REWARDED_UNIT_ID = Platform.select({
  android: `${PLACEHOLDER}/0000000000`,
  ios: `${PLACEHOLDER}/0000000000`,
  default: '',
});

/**
 * Interstitial unit: full-screen ad shown on every third retry.
 *
 * NOT CREATED YET. Until an INTERSTITIAL unit exists in AdMob, release builds
 * simply skip the ad and retry straight away. Debug builds use Google's sample.
 */
export const INTERSTITIAL_UNIT_ID = Platform.select({
  android: `${PLACEHOLDER}/0000000000`,
  ios: `${PLACEHOLDER}/0000000000`,
  default: '',
});

/** Show the interstitial on every Nth retry (2 free retries, ad on the 3rd). */
export const INTERSTITIAL_EVERY_N_RETRIES = 3;

/** Banner unit, shown on the home screen. */
export const BANNER_UNIT_ID = Platform.select({
  android: 'ca-app-pub-4687548663016677/1170095485',
  ios: `${PLACEHOLDER}/0000000000`,
  default: '',
});

/**
 * Devices that should receive test creatives even against the live units.
 *
 * Find the id in the device log while an ad loads — the SDK prints:
 *   "Use RequestConfiguration.Builder.setTestDeviceIds(Arrays.asList("ABC123"))"
 * Android: `adb logcat | grep -i "setTestDeviceIds"`
 */
export const TEST_DEVICE_IDS: string[] = [
  // Infinix X6885 (dev). This id is per install — after a reinstall the SDK
  // prints a new one, so add the new value rather than replacing blindly.
  '6C91E59E2146EB73681FA03C0B62AE71',
  '20305CB2FE578D3912E81467C054AD9E',
];

/** True when a real (non-placeholder) unit id is configured for this platform. */
export function unitConfigured(id: string | undefined): boolean {
  return !!id && id.length > 0 && !id.startsWith(PLACEHOLDER);
}

/** Gems paid out for watching the "free gems" ad. */
export const AD_GEM_REWARD = 25;

/** Seconds before the free-gems ad can be watched again. */
export const AD_GEM_COOLDOWN = 60;
