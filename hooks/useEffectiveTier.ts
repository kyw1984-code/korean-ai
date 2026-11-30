import { useSubscriptionStore } from '../stores/useSubscriptionStore';
import type { SubscriptionTier } from '../types';

/** Tier with Pro expiry applied (an expired Pro falls back to free). */
export function useEffectiveTier(): SubscriptionTier {
  return useSubscriptionStore((s) => (s.isPro() ? 'pro' : s.tier === 'ad_free' ? 'ad_free' : 'free'));
}
