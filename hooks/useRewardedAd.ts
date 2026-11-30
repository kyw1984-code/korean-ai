import { useState, useEffect, useRef, useCallback } from 'react';
import { useUserStore } from '../stores/useUserStore';
import { useEffectiveTier } from './useEffectiveTier';
import { getAdsModule, getAdUnitId, whenAdsReady } from '../services/admobService';

type RewardedAdInstance = ReturnType<
  typeof import('react-native-google-mobile-ads')['RewardedAd']['createForAdRequest']
>;

interface UseRewardedAdResult {
  isLoaded: boolean;
  isLoading: boolean;
  /** Shows the ad. Resolves true only if the user earned the reward. */
  showAd: () => Promise<boolean>;
}

/**
 * Preloads a rewarded ad and reloads after each show.
 * Earning a reward always records +1 ad in today's usage; `onEarned` lets the
 * caller apply extra effects (e.g. extend the running chat timer).
 */
export function useRewardedAd(onEarned?: () => void): UseRewardedAdResult {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const adRef = useRef<RewardedAdInstance | null>(null);
  const earnedRef = useRef(false);
  const closeResolverRef = useRef<((earned: boolean) => void) | null>(null);
  const onEarnedRef = useRef(onEarned);
  onEarnedRef.current = onEarned;

  const addAdWatched = useUserStore((s) => s.addAdWatched);
  const tier = useEffectiveTier();
  const adsEnabled = tier === 'free';

  useEffect(() => {
    const ads = getAdsModule();
    if (!ads || !adsEnabled) return;
    const unitId = getAdUnitId('rewarded');
    if (!unitId) return;

    let cancelled = false;
    const unsubscribers: Array<() => void> = [];

    whenAdsReady().then((ready) => {
      if (cancelled || !ready) return;
      const rewarded = ads.RewardedAd.createForAdRequest(unitId);
      adRef.current = rewarded;
      setIsLoading(true);

      unsubscribers.push(
        rewarded.addAdEventListener(ads.RewardedAdEventType.LOADED, () => {
          setIsLoaded(true);
          setIsLoading(false);
        }),
        rewarded.addAdEventListener(ads.RewardedAdEventType.EARNED_REWARD, () => {
          earnedRef.current = true;
          addAdWatched();
          onEarnedRef.current?.();
        }),
        rewarded.addAdEventListener(ads.AdEventType.CLOSED, () => {
          closeResolverRef.current?.(earnedRef.current);
          closeResolverRef.current = null;
          adRef.current = null;
          setIsLoaded(false);
          setReloadKey((k) => k + 1); // preload the next one
        }),
        rewarded.addAdEventListener(ads.AdEventType.ERROR, () => {
          closeResolverRef.current?.(false);
          closeResolverRef.current = null;
          adRef.current = null;
          setIsLoaded(false);
          setIsLoading(false);
        }),
      );

      rewarded.load();
    });

    return () => {
      cancelled = true;
      unsubscribers.forEach((u) => u());
    };
  }, [adsEnabled, reloadKey, addAdWatched]);

  const showAd = useCallback(async (): Promise<boolean> => {
    const ad = adRef.current;
    if (!ad || !isLoaded) return false;
    earnedRef.current = false;
    return new Promise<boolean>((resolve) => {
      closeResolverRef.current = resolve;
      ad.show().catch(() => {
        closeResolverRef.current = null;
        resolve(false);
      });
    });
  }, [isLoaded]);

  return { isLoaded, isLoading, showAd };
}
