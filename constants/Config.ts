export const Config = {
  // API
  apiBaseUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000',

  // Usage limits (per local day)
  freeMinutesDaily: 5, // free taste before the first ad
  freeMinutesPerAd: 5,
  maxDailyMinutesFree: 30,
  maxDailyMinutesAdFree: 20,
  maxSessionTurns: 10,
  maxOutputTokens: 300,

  // Subscription
  proMonthlyPrice: '$7.99',
  proYearlyPrice: '$59.99',
  adFreePrice: '$4.99',

  // RevenueCat
  revenueCatApiKey: {
    ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
    android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '',
  },
} as const;
