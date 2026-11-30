import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'nativewind';
import '../global.css';
import { useUserStore } from '../stores/useUserStore';
import { initializeAds } from '../services/admobService';
import { useSubscription } from '../hooks/useSubscription';
import OfflineBanner from '../components/OfflineBanner';

export default function RootLayout() {
  const { colorScheme } = useColorScheme();
  const initProfile = useUserStore((s) => s.initProfile);
  const isOnboarded = useUserStore((s) => s.isOnboarded);
  useSubscription(); // init RevenueCat + sync entitlements on every launch

  useEffect(() => {
    initProfile();
  }, [initProfile]);

  useEffect(() => {
    // ATT (iOS) + GDPR (EEA) consent + SDK init. Deferred until after onboarding
    // so the ATT prompt has context — higher opt-in means higher ad revenue.
    if (isOnboarded) initializeAds();
  }, [isOnboarded]);

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <OfflineBanner />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="chat/[scenarioId]"
          options={{ presentation: 'card', animation: 'slide_from_right' }}
        />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
        <Stack.Screen name="review" options={{ presentation: 'modal' }} />
        <Stack.Screen name="free-talk" options={{ presentation: 'modal' }} />
        <Stack.Screen name="scenario/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="report/[sessionId]" options={{ animation: 'fade_from_bottom', gestureEnabled: false }} />
      </Stack>
    </View>
  );
}
