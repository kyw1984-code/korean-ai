// Web has no AdMob SDK; this stub keeps the web preview bundle working.
import type { AdFormat } from '../constants/ads';

export function getAdsModule(): typeof import('react-native-google-mobile-ads') | null {
  return null;
}

export function getAdUnitId(_format: AdFormat): string | null {
  return null;
}

export function initializeAds(): Promise<boolean> {
  return Promise.resolve(false);
}

export function whenAdsReady(): Promise<boolean> {
  return Promise.resolve(false);
}
