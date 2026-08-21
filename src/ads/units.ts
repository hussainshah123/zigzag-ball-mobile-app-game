/**
 * Ad unit resolution.
 *
 * One place decides test-vs-live for every ad in the game, so a release build
 * cannot accidentally ship a hardcoded test unit. Never reference `TestIds`
 * directly from a screen — go through here.
 */
import { BANNER_UNIT_ID, REWARDED_UNIT_ID, USE_TEST_ADS } from './config';

/** Google's test ids, or null when the SDK is unavailable. */
function testIds(): { REWARDED: string; BANNER: string } | null {
  try {
    return require('react-native-google-mobile-ads').TestIds;
  } catch {
    return null;
  }
}

export function rewardedUnitId(): string {
  if (!USE_TEST_ADS) return REWARDED_UNIT_ID ?? '';
  return testIds()?.REWARDED ?? '';
}

export function bannerUnitId(): string {
  if (!USE_TEST_ADS) return BANNER_UNIT_ID ?? '';
  return testIds()?.BANNER ?? '';
}
