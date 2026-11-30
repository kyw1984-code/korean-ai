import { useState, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, FlatList, Alert } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SCENARIOS, Scenario, ScenarioLevel, LEVEL_LABELS, LEVEL_COLORS } from '../../constants/Scenarios';
import { useUserStore, currentUsage } from '../../stores/useUserStore';
import { useEffectiveTier } from '../../hooks/useEffectiveTier';
import { useRewardedAd } from '../../hooks/useRewardedAd';
import { getRemainingSeconds, canEarnMinutesByAd } from '../../services/usageService';
import AdBanner from '../../components/AdBanner';
import { Colors } from '../../constants/Colors';
import { useThemeColors, type ThemeColors } from '../../hooks/useThemeColors';
import { useTranslation } from '../../hooks/useTranslation';

const LEVEL_FILTERS: Array<ScenarioLevel | 'all'> = ['all', 'beginner', 'intermediate', 'advanced'];

function getDailyChallenge(): Scenario {
  const seed = parseInt(new Date().toISOString().split('T')[0].replace(/-/g, ''), 10);
  return SCENARIOS[seed % SCENARIOS.length];
}

export default function HomeScreen() {
  const [activeFilter, setActiveFilter] = useState<ScenarioLevel | 'all'>('all');
  const profile = useUserStore((s) => s.profile);
  const usageToday = currentUsage(useUserStore((s) => s.usageToday));
  const tier = useEffectiveTier();
  const isPro = tier === 'pro';
  const { isLoaded: adLoaded, showAd } = useRewardedAd();
  const colors = useThemeColors();
  const t = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const remainingSeconds = getRemainingSeconds(tier, usageToday);
  const displayMinutes = remainingSeconds === null ? '∞' : String(Math.floor(remainingSeconds / 60));
  const canWatchAd = canEarnMinutesByAd(tier, usageToday);
  const dailyChallenge = useMemo(() => getDailyChallenge(), []);

  const filtered = activeFilter === 'all'
    ? SCENARIOS
    : SCENARIOS.filter((s) => s.level === activeFilter);

  async function handleWatchAd() {
    if (!adLoaded) {
      Alert.alert(t.chat.adLoadingTitle, t.chat.adLoadingMsg);
      return;
    }
    const earned = await showAd();
    if (!earned) Alert.alert(t.errors.adNotReady);
  }

  function handleScenario(scenario: Scenario) {
    if (scenario.isPremium && !isPro) {
      router.push('/paywall');
      return;
    }
    if (remainingSeconds !== null && remainingSeconds < 30) {
      type AlertButton = { text: string; style?: 'cancel' | 'default'; onPress?: () => void };
      const buttons: AlertButton[] = [{ text: t.home.cancel, style: 'cancel' }];
      if (canWatchAd) buttons.push({ text: t.chat.watchAdBtn(adLoaded), onPress: handleWatchAd });
      buttons.push({ text: t.chat.goPro, onPress: () => router.push('/paywall') });
      Alert.alert(t.home.dailyLimit, canWatchAd ? t.home.outOfTimeMsg : t.home.capReachedMsg, buttons);
      return;
    }
    router.push(`/chat/${scenario.id}`);
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{t.home.greeting}</Text>
          <Text style={styles.levelBadge}>
            <Text style={styles.levelValue}>{(profile?.level ?? 'beginner').toUpperCase()}</Text>
          </Text>
        </View>
        <TouchableOpacity
          style={styles.timerBadge}
          onPress={isPro ? undefined : () => router.push('/paywall')}
        >
          <Text style={styles.timerEmoji}>⏱</Text>
          <Text style={styles.timerText}>{displayMinutes} min</Text>
        </TouchableOpacity>
      </View>

      {canWatchAd && (
        <TouchableOpacity style={styles.watchAdButton} onPress={handleWatchAd} activeOpacity={0.85}>
          <Text style={styles.watchAdText}>▶  {t.home.watchAd}</Text>
        </TouchableOpacity>
      )}

      {/* Daily Challenge */}
      <TouchableOpacity style={styles.challenge} onPress={() => handleScenario(dailyChallenge)} activeOpacity={0.85}>
        <View style={styles.challengeGlow} />
        <View style={styles.challengeLeft}>
          <Text style={styles.challengeTag}>✦  오늘의 챌린지</Text>
          <Text style={styles.challengeTitle}>{dailyChallenge.emoji}  {dailyChallenge.titleEn}</Text>
        </View>
        <Text style={styles.challengeArrow}>›</Text>
      </TouchableOpacity>

      {/* Level Filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {LEVEL_FILTERS.map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterChip, activeFilter === f && styles.filterChipActive]}
            onPress={() => setActiveFilter(f)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterText, activeFilter === f && styles.filterTextActive]}>
              {f === 'all' ? t.home.filterAll : LEVEL_LABELS[f]}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={filtered as Scenario[]}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={styles.gridRow}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <ScenarioCard
            scenario={item}
            isLocked={item.isPremium && !isPro}
            onPress={() => handleScenario(item)}
            colors={colors}
          />
        )}
      />
      <AdBanner />
    </SafeAreaView>
  );
}

function ScenarioCard({
  scenario,
  isLocked,
  onPress,
  colors,
}: {
  scenario: Scenario;
  isLocked: boolean;
  onPress: () => void;
  colors: ThemeColors;
}) {
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <TouchableOpacity
      style={[styles.card, isLocked && styles.cardLocked]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      {isLocked && (
        <View style={styles.lockBadge}>
          <Text style={styles.lockText}>PRO</Text>
        </View>
      )}
      <Text style={styles.cardEmoji}>{scenario.emoji}</Text>
      <Text style={styles.cardTitle} numberOfLines={2}>{scenario.titleEn}</Text>
      <View style={[styles.levelTag, { backgroundColor: LEVEL_COLORS[scenario.level] + '18' }]}>
        <Text style={[styles.levelTagText, { color: LEVEL_COLORS[scenario.level] }]}>
          {LEVEL_LABELS[scenario.level]}
        </Text>
      </View>
      <Text style={styles.cardTime}>~{scenario.estimatedMinutes} min</Text>
    </TouchableOpacity>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 22,
      paddingTop: 6,
      paddingBottom: 18,
    },
    greeting: {
      fontSize: 24,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.5,
    },
    levelBadge: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 3,
      letterSpacing: 1.2,
    },
    levelValue: {
      color: Colors.primary,
      fontWeight: '700',
    },
    timerBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 24,
      gap: 5,
    },
    timerEmoji: { fontSize: 14 },
    watchAdButton: {
      marginHorizontal: 16,
      marginBottom: 12,
      paddingVertical: 12,
      borderRadius: 16,
      alignItems: 'center',
      backgroundColor: colors.isDark ? 'rgba(45,212,191,0.14)' : 'rgba(45,212,191,0.10)',
      borderWidth: 1,
      borderColor: 'rgba(45,212,191,0.35)',
    },
    watchAdText: { fontSize: 14, fontWeight: '700', color: Colors.teal, letterSpacing: 0.2 },
    timerText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      letterSpacing: -0.2,
    },

    challenge: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 16,
      marginBottom: 16,
      backgroundColor: colors.isDark ? 'rgba(28,176,246,0.10)' : 'rgba(28,176,246,0.06)',
      borderRadius: 20,
      padding: 18,
      borderWidth: 2,
      borderBottomWidth: 5,
      borderColor: 'rgba(28,176,246,0.30)',
      overflow: 'hidden',
    },
    challengeGlow: {
      position: 'absolute',
      top: -40,
      right: -30,
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: 'rgba(28,176,246,0.12)',
    },
    challengeLeft: { flex: 1 },
    challengeTag: {
      fontSize: 11,
      fontWeight: '700',
      color: Colors.primary,
      marginBottom: 5,
      letterSpacing: 0.8,
    },
    challengeTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
      letterSpacing: -0.2,
    },
    challengeArrow: {
      fontSize: 28,
      color: Colors.primary,
      fontWeight: '300',
      marginLeft: 8,
    },

    filterRow: {
      paddingHorizontal: 16,
      paddingBottom: 14,
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 18,
      paddingVertical: 8,
      borderRadius: 24,
      borderWidth: 2,
      borderBottomWidth: 4,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surface,
    },
    filterChipActive: {
      backgroundColor: Colors.primary,
      borderColor: Colors.primaryDark,
      borderBottomWidth: 2,
      transform: [{ translateY: 2 }],
    },
    filterText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
      letterSpacing: 0.1,
    },
    filterTextActive: { color: '#FFFFFF' },

    grid: { paddingHorizontal: 12, paddingBottom: 32 },
    gridRow: { justifyContent: 'space-between', marginBottom: 12 },

    card: {
      flex: 1,
      margin: 6,
      padding: 18,
      backgroundColor: colors.card,
      borderRadius: 22,
      borderWidth: 2,
      borderBottomWidth: 5,
      borderColor: colors.borderStrong,
    },
    cardLocked: { opacity: 0.6 },
    lockBadge: {
      position: 'absolute',
      top: 12,
      right: 12,
      backgroundColor: colors.isDark ? 'rgba(240,192,64,0.15)' : 'rgba(240,192,64,0.15)',
      borderWidth: 1,
      borderColor: 'rgba(240,192,64,0.30)',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 8,
    },
    lockText: {
      fontSize: 9,
      fontWeight: '800',
      color: Colors.gold,
      letterSpacing: 0.8,
    },
    cardEmoji: { fontSize: 34, marginBottom: 10 },
    cardTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 10,
      lineHeight: 20,
      letterSpacing: -0.2,
    },
    levelTag: {
      alignSelf: 'flex-start',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 8,
      marginBottom: 8,
    },
    levelTagText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
    cardTime: { fontSize: 11, color: colors.textTertiary, fontWeight: '500' },
  });
}
