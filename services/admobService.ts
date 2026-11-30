import { Platform } from 'react-native';
import {
  AD_UNIT_IDS,
  TEST_AD_UNIT_IDS,
  GOOGLE_TEST_PUBLISHER_PREFIX,
  type AdFormat,
} from '../constants/ads';

type AdsModule = typeof import('react-native-google-mobile-ads');
type TrackingModule = typeof import('expo-tracking-transparency');

let ads: AdsModule | null = null;
let tracking: TrackingModule | null = null;

try {
  ads = require('react-native-google-mobile-ads') as AdsModule;
} catch { /* unavailable in Expo Go */ }

try {
  tracking = require('expo-tracking-transparency') as TrackingModule;
} catch { /* unavailable in Expo Go */ }

export function getAdsModule(): AdsModule | null {
  return ads;
}

const ENV_UNIT_IDS: Record<AdFormat, Record<'ios' | 'android', string | undefined>> = {
  rewarded: {
    ios: process.env.EXPO_PUBLIC_ADMOB_REWARDED_IOS,
    android: process.env.EXPO_PUBLIC_ADMOB_REWARDED_ANDROID,
  },
  banner: {
    ios: process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS,
    android: process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID,
  },
};

/**
 * Resolves the ad unit ID for the current platform.
 * - __DEV__ → Google test units (never click your own live ads).
 * - production → constants/ads.ts, else .env. Returns null if no real ID is
 *   configured, so a release build never silently serves test ads.
 */
export function getAdUnitId(format: AdFormat): string | null {
  const os = Platform.OS === 'ios' ? 'ios' : 'android';
  if (__DEV__) return TEST_AD_UNIT_IDS[format][os];

  const id = AD_UNIT_IDS[format][os] || ENV_UNIT_IDS[format][os] || '';
  if (!id || id.startsWith(GOOGLE_TEST_PUBLISHER_PREFIX)) {
    console.warn(`[ads] No production ${format} ad unit ID for ${os}; ads disabled.`);
    return null;
  }
  return id;
}

let initPromise: Promise<boolean> | null = null;
let resolveReady: (ready: boolean) => void = () => {};
const readyPromise = new Promise<boolean>((resolve) => { resolveReady = resolve; });

/**
 * ATT (iOS) → UMP/GDPR consent → MobileAds SDK init. Idempotent.
 * Call after onboarding so the ATT prompt appears once the user understands
 * the app (higher opt-in = higher eCPM). Resolves true if ads may be requested.
 */
export function initializeAds(): Promise<boolean> {
  if (!initPromise) {
    initPromise = runInitialization();
    initPromise.then(resolveReady);
  }
  return initPromise;
}

/** Resolves once initializeAds() has finished — waits if it hasn't started yet. */
export function whenAdsReady(): Promise<boolean> {
  return readyPromise;
}

async function runInitialization(): Promise<boolean> {
  if (!ads) return false;
  try {
    if (Platform.OS === 'ios' && tracking) {
      const { status } = await tracking.getTrackingPermissionsAsync();
      if (status === 'undetermined') await tracking.requestTrackingPermissionsAsync();
    }

    let canRequestAds = true;
    try {
      const info = await ads.AdsConsent.gatherConsent();
      canRequestAds = info.canRequestAds;
    } catch {
      // UMP not configured in AdMob console (Privacy & messaging) — outside the
      // EEA/UK ads still serve; inside, Google limits them automatically.
      canRequestAds = true;
    }

    if (!canRequestAds) return false;
    await ads.default().initialize();
    return true;
  } catch {
    return false;
  }
}
