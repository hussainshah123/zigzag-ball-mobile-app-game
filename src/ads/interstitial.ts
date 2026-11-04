/**
 * Interstitial ads, shown between runs.
 *
 * Like the rewarded module, the SDK stays behind this file: screens only call
 * `maybeShowRetryInterstitial()`, which resolves once the player may continue —
 * after the ad closes, or immediately if there is no ad. A failed or missing ad
 * never blocks a retry.
 */
import { INTERSTITIAL_EVERY_N_RETRIES } from './config';
import { interstitialUnitId } from './units';

type Interstitial = {
  load: () => void;
  show: () => Promise<void>;
  addAdEventListener: (type: string, cb: (arg?: unknown) => void) => () => void;
  removeAllListeners: () => void;
};

let sdk: any = null;
let ad: Interstitial | null = null;
let loaded = false;
let loading = false;
/** Retries since the last interstitial. Kept for the whole session. */
let retries = 0;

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

/** Build and load an ad so the next show is instant. */
export function preloadInterstitial() {
  const S = lib();
  if (!S || loading || loaded) return;
  const unit = interstitialUnitId();
  if (!unit) return;

  try {
    loading = true;
    ad = S.InterstitialAd.createForAdRequest(unit, {
      requestNonPersonalizedAdsOnly: true,
    });

    ad!.addAdEventListener(S.AdEventType.LOADED, () => {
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
  }
}

/** Show the preloaded interstitial. Resolves when it closes or fails. */
function showInterstitial(): Promise<void> {
  const S = lib();
  if (!S || !loaded || !ad) {
    preloadInterstitial();
    return Promise.resolve();
  }

  const current = ad;
  ad = null;
  loaded = false;

  return new Promise<void>(resolve => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      try {
        current.removeAllListeners();
      } catch {}
      preloadInterstitial();
      resolve();
    };

    try {
      current.addAdEventListener(S.AdEventType.CLOSED, finish);
      current.addAdEventListener(S.AdEventType.ERROR, finish);
      current.show().catch(finish);
    } catch {
      finish();
    }
  });
}

/**
 * Count a retry and show the interstitial on every Nth one. If no ad is ready on
 * that retry, the count stays put so the very next retry tries again.
 */
export async function maybeShowRetryInterstitial(): Promise<void> {
  retries += 1;
  if (retries < INTERSTITIAL_EVERY_N_RETRIES) return;
  if (!loaded) {
    preloadInterstitial();
    return;
  }
  retries = 0;
  await showInterstitial();
}
