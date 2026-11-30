import { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useEffectiveTier } from '../hooks/useEffectiveTier';
import { getAdsModule, getAdUnitId, whenAdsReady } from '../services/admobService';

/** Anchored adaptive banner for free-tier users. Renders nothing otherwise. */
export default function AdBanner() {
  const tier = useEffectiveTier();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const ads = getAdsModule();
  const unitId = getAdUnitId('banner');

  useEffect(() => {
    let cancelled = false;
    whenAdsReady().then((ok) => { if (!cancelled) setReady(ok); });
    return () => { cancelled = true; };
  }, []);

  if (tier !== 'free' || !ads || !unitId || !ready || failed) return null;

  const { BannerAd, BannerAdSize } = ads;
  return (
    <View style={styles.container}>
      <BannerAd
        unitId={unitId}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', width: '100%' },
});
