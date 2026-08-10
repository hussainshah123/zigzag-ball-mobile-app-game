/**
 * Screen-facing wrapper around the rewarded ad.
 *
 * Keeps the button state (busy / not-ready notice) out of every screen, and
 * guarantees a single ad at a time even if the player taps twice.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { adsAvailable, isRewardedReady, preloadRewarded, showRewarded } from './rewarded';

export function useRewarded() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const alive = useRef(true);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    alive.current = true;
    // Warm one up on mount so the first tap has something to show.
    preloadRewarded();
    return () => {
      alive.current = false;
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
    };
  }, []);

  const flash = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => {
      if (alive.current) setNotice(null);
    }, 2200);
  }, []);

  /** Resolves true only when the reward was actually earned. */
  const watch = useCallback(async (): Promise<boolean> => {
    if (busy) return false;
    if (!adsAvailable()) {
      flash('Ads unavailable');
      return false;
    }
    if (!isRewardedReady()) {
      preloadRewarded();
      flash('Ad not ready — try again');
      return false;
    }

    setBusy(true);
    const earned = await showRewarded();
    if (alive.current) setBusy(false);
    if (!earned) flash('No reward — watch the full ad');
    return earned;
  }, [busy, flash]);

  return { busy, notice, watch, available: adsAvailable() };
}
