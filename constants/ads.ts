/**
 * AdMob ad unit IDs.
 *
 * Ad unit IDs are NOT secrets — they ship inside every app binary — so they
 * live here as the source of truth instead of only in `.env`.
 * Reason: `.env` is gitignored, and EAS builds (even `--local`) archive the
 * project respecting `.gitignore`, so `EXPO_PUBLIC_ADMOB_*` was empty at build
 * time and the app silently fell back to Google TEST ad units (= $0 revenue).
 *
 * Fill in the real IDs from AdMob console → Apps → KoreanTalk → Ad units.
 * Format: ca-app-pub-6220210021054377/XXXXXXXXXX  (slash, not tilde)
 */
export const AD_UNIT_IDS = {
  rewarded: {
    ios: 'ca-app-pub-6220210021054377/2276337833',
    android: '', // TODO: KoreanTalk (Android) → 광고 단위 → reward
  },
  banner: {
    ios: 'ca-app-pub-6220210021054377/6678617272',
    android: '', // TODO: KoreanTalk (Android) → 광고 단위 → banner
  },
} as const;

/** Google's official test unit IDs — used only in __DEV__ builds. */
export const TEST_AD_UNIT_IDS = {
  rewarded: {
    ios: 'ca-app-pub-3940256099942544/1712485313',
    android: 'ca-app-pub-3940256099942544/5224354917',
  },
  banner: {
    ios: 'ca-app-pub-3940256099942544/2934735716',
    android: 'ca-app-pub-3940256099942544/6300978111',
  },
} as const;

export const ADMOB_PUBLISHER_PREFIX = 'ca-app-pub-6220210021054377/';
export const GOOGLE_TEST_PUBLISHER_PREFIX = 'ca-app-pub-3940256099942544/';

export type AdFormat = keyof typeof AD_UNIT_IDS;
