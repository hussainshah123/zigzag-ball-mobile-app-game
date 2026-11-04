/**
 * Ad unit resolution.
 *
 * One place decides test-vs-live for every ad in the game, so a release build
 * cannot ship a hardcoded test unit. Never reference `TestIds` from a screen —
 * go through here.
 *
 * An unconfigured platform resolves to '' rather than to a test unit, so a
 * half-configured build shows no ads instead of the wrong ones.
 */
import {
  BANNER_UNIT_ID,
  INTERSTITIAL_UNIT_ID,
  REWARDED_UNIT_ID,
  USE_TEST_ADS,
  unitConfigured,
} from './config';

/** Google's sample ids, or null when the SDK is unavailable. */
function testIds(): { REWARDED: string; BANNER: string; INTERSTITIAL: string } | null {
  try {
    return require('react-native-google-mobile-ads').TestIds;
  } catch {
    return null;
  }
}

export function rewardedUnitId(): string {
  if (USE_TEST_ADS) return testIds()?.REWARDED ?? '';
  return unitConfigured(REWARDED_UNIT_ID) ? (REWARDED_UNIT_ID as string) : '';
}

export function interstitialUnitId(): string {
  if (USE_TEST_ADS) return testIds()?.INTERSTITIAL ?? '';
  return unitConfigured(INTERSTITIAL_UNIT_ID) ? (INTERSTITIAL_UNIT_ID as string) : '';
}

export function bannerUnitId(): string {
  if (USE_TEST_ADS) return testIds()?.BANNER ?? '';
  return unitConfigured(BANNER_UNIT_ID) ? (BANNER_UNIT_ID as string) : '';
}
