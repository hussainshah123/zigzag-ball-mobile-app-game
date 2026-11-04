/**
 * Rewarded ads.
 *
 * The whole SDK is kept behind this one module so the rest of the game only
 * ever sees `showRewarded(): Promise<boolean>` — true means the player actually
 * earned the reward. Everything degrades to `false` if the SDK is missing, the
 * device is offline, or no ad fills, so a failed ad can never block progress or
 * crash a run.
 *
 * An ad is preloaded ahead of time and immediately reloaded after each show, so
 * the button is responsive rather than spinning while an ad downloads.
 */
import { TEST_DEVICE_IDS } from './config';
import { preloadInterstitial } from './interstitial';
import { rewardedUnitId } from './units';

type Rewarded = {
  load: () => void;
  show: () => Promise<void>;
  addAdEventListener: (type: string, cb: (arg?: unknown) => void) => () => void;
  removeAllListeners: () => void;
};

let sdk: any = null;
let ad: Rewarded | null = null;
let loaded = false;
let loading = false;
/** Set when the SDK is unusable, so we stop retrying every button press. */
let broken = false;

function lib() {
  if (sdk === null) {
    try {
      sdk = require('react-native-google-mobile-ads');
    } catch {
      sdk = false;
    }
  }
  return sdk || null;
}

/** Start the SDK. Safe to call more than once; never throws. */
export function initAds() {
  const S = lib();
  if (!S || broken) return;
  try {
    // The default export is a factory — `MobileAds()` returns the module.
    const mobileAds = S.default();

    // Registered devices get test creatives against the live unit. Without this
    // your own taps count as real clicks, which is how accounts get suspended.
    if (TEST_DEVICE_IDS.length > 0) {
      mobileAds
        .setRequestConfiguration({ testDeviceIdentifiers: TEST_DEVICE_IDS })
        .catch(() => {});
    }

    mobileAds
      .initialize()
      .then(() => {
        preloadRewarded();
        preloadInterstitial();
      })
      .catch(() => {
        broken = true;
      });
  } catch {
    broken = true;
  }
}

/** Build and load an ad so the next `showRewarded` is instant. */
export function preloadRewarded() {
  const S = lib();
  if (!S || broken || loading || loaded) return;
  // No unit configured for this platform: never request against a bad id.
  const unit = rewardedUnitId();
  if (!unit) return;

  try {
    loading = true;
    ad = S.RewardedAd.createForAdRequest(unit, {
      requestNonPersonalizedAdsOnly: true,
    });

    ad!.addAdEventListener(S.RewardedAdEventType.LOADED, () => {
      loaded = true;
      loading = false;
    });
    ad!.addAdEventListener(S.AdEventType.ERROR, () => {
      loaded = false;
      loading = false;
    });

    ad!.load();
  } catch {
    loading = false;
    broken = true;
  }
}

/** True once an ad is ready to play right now. */
export function isRewardedReady() {
  return loaded && !broken;
}

/**
 * True when rewarded ads are possible at all on this build — the SDK is present,
 * healthy, and this platform has a real unit id. Screens use it to decide
 * whether to offer an ad at all.
 */
export function adsAvailable() {
  return lib() !== null && !broken && rewardedUnitId() !== '';
}

/**
 * Show a rewarded ad.
 *
 * Resolves true only if the player watched far enough to earn the reward —
 * closing early resolves false, and so does any failure.
 */
export function showRewarded(): Promise<boolean> {
  const S = lib();
  if (!S || broken || rewardedUnitId() === '') return Promise.resolve(false);

  // Nothing preloaded: kick off a load so the next attempt works, and tell the
  // caller now rather than leaving them on a spinner.
  if (!loaded || !ad) {
    preloadRewarded();
    return Promise.resolve(false);
  }

  const current = ad;
  ad = null;
  loaded = false;

  return new Promise<boolean>(resolve => {
    let earned = false;
    let settled = false;

    const finish = (value: boolean) => {
      if (settled) return;
      settled = true;
      try {
        current.removeAllListeners();
      } catch {}
      // Get the next one ready while the player is back in the game.
      preloadRewarded();
      resolve(value);
    };

    try {
      current.addAdEventListener(S.RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      });
      current.addAdEventListener(S.AdEventType.CLOSED, () => finish(earned));
      current.addAdEventListener(S.AdEventType.ERROR, () => finish(false));
      current.show().catch(() => finish(false));
    } catch {
      finish(false);
    }
  });
}
