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
import { REWARDED_UNIT_ID, USE_TEST_ADS } from './config';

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

function unitId(): string {
  const S = lib();
  if (!S) return '';
  return USE_TEST_ADS ? S.TestIds.REWARDED : REWARDED_UNIT_ID;
}

/** Start the SDK. Safe to call more than once; never throws. */
export function initAds() {
  const S = lib();
  if (!S || broken) return;
  try {
    // The default export is a factory — `MobileAds()` returns the module.
    S.default()
      .initialize()
      .then(() => preloadRewarded())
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

  try {
    loading = true;
    ad = S.RewardedAd.createForAdRequest(unitId(), {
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

/** True when rewarded ads are possible at all on this build. */
export function adsAvailable() {
  return lib() !== null && !broken;
}

/**
 * Show a rewarded ad.
 *
 * Resolves true only if the player watched far enough to earn the reward —
 * closing early resolves false, and so does any failure.
 */
export function showRewarded(): Promise<boolean> {
  const S = lib();
  if (!S || broken) return Promise.resolve(false);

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
