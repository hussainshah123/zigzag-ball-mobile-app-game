/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  AD CONFIGURATION — the only file to touch before shipping.
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Right now the game runs on Google's official TEST ad units, so rewarded ads
 * work end to end without an AdMob account. Test ads are always filled, so this
 * is also the right setup for development.
 *
 * To go live:
 *
 *  1. Create the app in AdMob and copy its App ID into BOTH places below —
 *     they are read by the native SDK at startup, not by this file:
 *       • app.json  ->  "react-native-google-mobile-ads".android_app_id
 *       • app.json  ->  "react-native-google-mobile-ads".ios_app_id
 *       • ios/zigzagball/Info.plist  ->  GADApplicationIdentifier
 *     Then rebuild the native apps (pod install for iOS).
 *
 *  2. Create one REWARDED ad unit per platform and set `USE_TEST_ADS` to false,
 *     filling in REWARDED_UNIT_ID below.
 *
 * NEVER ship with test units, and never click your own live ads — both get
 * AdMob accounts suspended.
 */
import { Platform } from 'react-native';

/** Flip to false once the real ad unit ids below are filled in. */
export const USE_TEST_ADS = true;

/** Your own rewarded ad unit ids. Only used when USE_TEST_ADS is false. */
export const REWARDED_UNIT_ID = Platform.select({
  android: 'ca-app-pub-9318693466829633/8435423552',
  ios: 'ca-app-pub-0000000000000000/0000000000',
  default: '',
});

/** Gems paid out for watching the "free gems" ad. */
export const AD_GEM_REWARD = 25;

/** Seconds before the free-gems ad can be watched again. */
export const AD_GEM_COOLDOWN = 60;
