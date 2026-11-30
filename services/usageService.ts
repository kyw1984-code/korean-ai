import { Config } from '../constants/Config';
import type { SubscriptionTier, UsageRecord } from '../types';

export type EffectiveTier = SubscriptionTier;

/** Total conversation seconds granted today. null = unlimited (Pro). */
export function getDailyAllowanceSeconds(tier: EffectiveTier, usage: UsageRecord): number | null {
  if (tier === 'pro') return null;
  if (tier === 'ad_free') return Config.maxDailyMinutesAdFree * 60;
  const earnedMinutes = Config.freeMinutesDaily + usage.adsWatched * Config.freeMinutesPerAd;
  return Math.min(earnedMinutes, Config.maxDailyMinutesFree) * 60;
}

/** Seconds left today. null = unlimited. */
export function getRemainingSeconds(tier: EffectiveTier, usage: UsageRecord): number | null {
  const allowance = getDailyAllowanceSeconds(tier, usage);
  if (allowance === null) return null;
  return Math.max(0, Math.floor(allowance - usage.minutesUsed * 60));
}

/** Free users can watch a rewarded ad while under the daily cap. */
export function canEarnMinutesByAd(tier: EffectiveTier, usage: UsageRecord): boolean {
  if (tier !== 'free') return false;
  const earned = Config.freeMinutesDaily + usage.adsWatched * Config.freeMinutesPerAd;
  return earned < Config.maxDailyMinutesFree;
}
