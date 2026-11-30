import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SubscriptionState, SubscriptionTier } from '../types';

interface SubscriptionStoreState extends SubscriptionState {
  setTier: (tier: SubscriptionTier, expiresAt?: number | null) => void;
  setLoading: (loading: boolean) => void;
  isPro: () => boolean;
  isAdFree: () => boolean;
}

export const useSubscriptionStore = create<SubscriptionStoreState>()(
  persist(
    (set, get) => ({
      tier: 'free' as SubscriptionTier,
      expiresAt: null,
      isLoading: false,

      setTier: (tier, expiresAt = null) => set({ tier, expiresAt }),
      setLoading: (loading) => set({ isLoading: loading }),

      isPro: () => {
        const { tier, expiresAt } = get();
        if (tier !== 'pro') return false;
        if (expiresAt && Date.now() > expiresAt) return false;
        return true;
      },

      isAdFree: () => {
        const { tier } = get();
        return tier === 'ad_free' || get().isPro();
      },
    }),
    {
      name: 'subscription-store',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
