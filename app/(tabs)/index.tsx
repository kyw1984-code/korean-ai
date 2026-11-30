import { useState, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SCENARIOS, FREE_TALK_SCENARIO, Scenario, ScenarioLevel, LEVEL_LABELS, LEVEL_COLORS } from '../../constants/Scenarios';
import { useUserStore, currentUsage, getTodayKey } from '../../stores/useUserStore';
import { useEffectiveTier } from '../../hooks/useEffectiveTier';
import { useRewardedAd } from '../../hooks/useRewardedAd';
import { getRemainingSeconds, canEarnMinutesByAd } from '../../services/usageService';
import AdBanner from '../../components/AdBanner';
import PressableScale from '../../components/ui/PressableScale';
import ProgressRing from '../../components/ui/ProgressRing';
import { Colors } from '../../constants/Colors';
import { Gradients, Radius, Spacing, Typography, elevation } from '../../constants/Theme';
import { useThemeColors, type ThemeColors } from '../../hooks/useThemeColors';
import { useTranslation } from '../../hooks/useTranslation';

const LEVEL_FILTERS: Array<ScenarioLevel | 'all'> = ['all', 'beginner', 'intermediate', 'advanced'];

function getDailyChallenge(): Scenario {
  const seed = parseInt(getTodayKey().replace(/-/g, ''), 10);
  return SCENARIOS[seed % SCENARIOS.length];
}

/** Local-date keys for Monday..Sunday of the current week. */
function getCurrentWeekKeys(): string[] {
  const now = new Date();
  const mondayOffset = (now.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(now.getDate() - mondayOffset + i);
    return getTodayKey(d);
  });
}

export default function HomeScreen() {
  const [activeFilter, setActiveFilter] = useState<ScenarioLevel | 'all'>('all');
  const profile = useUserStore((s) => s.profile);
  const usageToday = currentUsage(useUserStore((s) => s.usageToday));
  const dailyGoal = useUserStore((s) => s.dailyGoalMinutes);
  const practiceDays = useUserStore((s) => s.practiceDays);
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
  const weekKeys = useMemo(() => getCurrentWeekKeys(), []);
  const todayKey = getTodayKey();

  const minutesToday = Math.floor(usageToday.minutesUsed);
  const goalProgress = dailyGoal > 0 ? usageToday.minutesUsed / dailyGoal : 0;
  const goalDone = goalProgress >= 1;
  const streak = profile?.streakDays ?? 0;

  const filtered = activeFilter === 'all' ? SCENARIOS : SCENARIOS.filter((s) => s.level === activeFilter);

  async function handleWatchAd() {
    if (!adLoaded) {
      Alert.alert(t.chat.adLoadingTitle, t.chat.adLoadingMsg);
      return;
    }
    const earned = await showAd();
    if (!earned) Alert.alert(t.errors.adNotReady);
  }

  /** Returns false (and explains why) when the user can't start a conversation now. */
  function ensureTimeLeft(): boolean {
    if (remainingSeconds === null || remainingSeconds >= 30) return true;
    type AlertButton = { text: string; style?: 'cancel' | 'default'; onPress?: () => void };
    const buttons: AlertButton[] = [{ text: t.home.cancel, style: 'cancel' }];
    if (canWatchAd) buttons.push({ text: t.chat.watchAdBtn(adLoaded), onPress: handleWatchAd });
    buttons.push({ text: t.chat.goPro, onPress: () => router.push('/paywall') });
    Alert.alert(t.home.dailyLimit, canWatchAd ? t.home.outOfTimeMsg : t.home.capReachedMsg, buttons);
    return false;
  }

  function handleScenario(scenario: Scenario) {
    if (scenario.isPremium && !isPro) {
      router.push('/paywall');
      return;
    }
    if (!ensureTimeLeft()) return;
    router.push({ pathname: '/chat/[scenarioId]', params: { scenarioId: scenario.id } });
  }

  function handleFreeTalk() {
    if (!isPro) {
      router.push('/paywall');
      return;
    }
    router.push('/free-talk');
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.overline}>{(profile?.level ?? 'beginner').toUpperCase()}</Text>
            <Text style={styles.greeting}>{t.home.greeting}</Text>
          </View>
          <View style={styles.headerPills}>
            <View style={styles.pill}>
              <Text style={styles.pillEmoji}>{streak > 0 ? '🔥' : '💤'}</Text>
              <Text style={styles.pillText}>{streak}</Text>
            </View>
            <PressableScale style={styles.pill} onPress={isPro ? undefined : () => router.push('/paywall')} haptic={isPro ? 'none' : 'light'}>
              <Text style={styles.pillEmoji}>⏱</Text>
              <Text style={styles.pillText}>{displayMinutes}m</Text>
            </PressableScale>
          </View>
        </View>

        {/* Daily goal */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.goalCard}>
          <ProgressRing size={92} strokeWidth={10} progress={goalProgress} colors={goalDone ? Gradients.success : Gradients.brand} trackColor={colors.shimmer}>
            <Text style={styles.ringValue}>{minutesToday}</Text>
            <Text style={styles.ringUnit}>/ {dailyGoal}m</Text>
          </ProgressRing>
          <View style={styles.goalInfo}>
            <Text style={styles.goalTitle}>{t.home.goalTitle}</Text>
            <Text style={styles.goalSub}>{goalDone ? t.home.goalDone : t.home.goalKeep}</Text>
            <Text style={styles.streakText}>{t.home.streak(streak)}</Text>
            <View style={styles.weekRow}>
              {weekKeys.map((key, i) => {
                const done = practiceDays.includes(key);
                const isToday = key === todayKey;
                return (
                  <View key={key} style={styles.dayCol}>
                    <View style={[styles.dayDot, done && styles.dayDotDone, isToday && !done && styles.dayDotToday]}>
                      {done && <Text style={styles.dayCheck}>✓</Text>}
                    </View>
                    <Text style={[styles.dayLabel, isToday && styles.dayLabelToday]}>{t.home.weekdays[i]}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </Animated.View>

        {canWatchAd && (
          <PressableScale style={styles.watchAdButton} onPress={handleWatchAd}>
            <Text style={styles.watchAdText}>▶  {t.home.watchAd}</Text>
          </PressableScale>
        )}

        {/* Free Talk */}
        <Animated.View entering={FadeInDown.delay(80).duration(400)}>
          <PressableScale onPress={handleFreeTalk} haptic="medium" style={styles.heroShadow}>
            <LinearGradient colors={Gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroCard}>
              <View style={styles.heroTextWrap}>
                <View style={styles.heroTagRow}>
                  <Text style={styles.heroTag}>{FREE_TALK_SCENARIO.emoji}  {t.home.freeTalkTitle.toUpperCase()}</Text>
                  {!isPro && <Text style={styles.proTag}>PRO</Text>}
                </View>
                <Text style={styles.heroTitle}>{t.home.freeTalkDesc}</Text>
              </View>
              <Text style={styles.heroArrow}>→</Text>
            </LinearGradient>
          </PressableScale>
        </Animated.View>

        {/* Daily challenge */}
        <Animated.View entering={FadeInDown.delay(140).duration(400)}>
          <PressableScale style={styles.challenge} onPress={() => handleScenario(dailyChallenge)}>
            <Text style={styles.challengeEmoji}>{dailyChallenge.emoji}</Text>
            <View style={styles.challengeText}>
              <Text style={styles.challengeTag}>✦  {t.home.dailyChallenge.toUpperCase()}</Text>
              <Text style={styles.challengeTitle} numberOfLines={1}>{dailyChallenge.titleEn}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </PressableScale>
        </Animated.View>

        {/* Scenarios */}
        <Text style={styles.sectionTitle}>{t.home.scenarios}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {LEVEL_FILTERS.map((f) => (
            <PressableScale
              key={f}
              style={[styles.filterChip, activeFilter === f && styles.filterChipActive]}
              onPress={() => setActiveFilter(f)}
            >
              <Text style={[styles.filterText, activeFilter === f && styles.filterTextActive]}>
                {f === 'all' ? t.home.filterAll : LEVEL_LABELS[f]}
              </Text>
            </PressableScale>
          ))}
        </ScrollView>

        <View style={styles.grid}>
          {filtered.map((item) => (
            <ScenarioCard
              key={item.id}
              scenario={item}
              isLocked={item.isPremium && !isPro}
              onPress={() => handleScenario(item)}
              styles={styles}
            />
          ))}
        </View>
      </ScrollView>
      <AdBanner />
    </SafeAreaView>
  );
}

function ScenarioCard({ scenario, isLocked, onPress, styles }: {
  scenario: Scenario;
  isLocked: boolean;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <PressableScale style={[styles.card, isLocked && styles.cardLocked]} onPress={onPress}>
      {isLocked && (
        <View style={styles.lockBadge}>
          <Text style={styles.lockText}>PRO</Text>
        </View>
      )}
      <View style={styles.cardEmojiWrap}>
        <Text style={styles.cardEmoji}>{scenario.emoji}</Text>
      </View>
      <Text style={styles.cardTitle} numberOfLines={2}>{scenario.titleEn}</Text>
      <View style={styles.cardFooter}>
        <View style={[styles.levelTag, { backgroundColor: LEVEL_COLORS[scenario.level] + '1F' }]}>
          <Text style={[styles.levelTagText, { color: LEVEL_COLORS[scenario.level] }]}>{LEVEL_LABELS[scenario.level]}</Text>
        </View>
        <Text style={styles.cardTime}>~{scenario.estimatedMinutes}m</Text>
      </View>
    </PressableScale>
  );
}

function createStyles(colors: ThemeColors) {
  const cardBase = {
    backgroundColor: colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation(colors.isDark, 1),
  };
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxxl },

    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.xs, paddingTop: Spacing.sm, paddingBottom: Spacing.lg },
    headerText: { flex: 1 },
    overline: { ...Typography.overline, color: Colors.primary },
    greeting: { ...Typography.title, color: colors.text, marginTop: 2 },
    headerPills: { flexDirection: 'row', gap: Spacing.sm },
    pill: { ...cardBase, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.md, paddingVertical: 8, borderRadius: Radius.pill },
    pillEmoji: { fontSize: 14 },
    pillText: { fontSize: 14, fontWeight: '700', color: colors.text },

    goalCard: { ...cardBase, flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, padding: Spacing.lg, borderRadius: Radius.xl, marginBottom: Spacing.md },
    ringValue: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
    ringUnit: { fontSize: 11, fontWeight: '600', color: colors.textTertiary },
    goalInfo: { flex: 1 },
    goalTitle: { ...Typography.headline, color: colors.text },
    goalSub: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
    streakText: { fontSize: 12, fontWeight: '700', color: '#FF7A3D', marginTop: Spacing.sm },
    weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.sm },
    dayCol: { alignItems: 'center', gap: 3 },
    dayDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.shimmer, justifyContent: 'center', alignItems: 'center' },
    dayDotDone: { backgroundColor: Colors.success },
    dayDotToday: { borderWidth: 2, borderColor: Colors.primary, backgroundColor: 'transparent' },
    dayCheck: { fontSize: 11, fontWeight: '800', color: '#FFFFFF' },
    dayLabel: { fontSize: 10, fontWeight: '600', color: colors.textTertiary },
    dayLabelToday: { color: Colors.primary },

    watchAdButton: {
      marginBottom: Spacing.md, paddingVertical: Spacing.md, borderRadius: Radius.lg, alignItems: 'center',
      backgroundColor: colors.isDark ? 'rgba(45,212,191,0.14)' : 'rgba(45,212,191,0.10)', borderWidth: 1, borderColor: 'rgba(45,212,191,0.35)',
    },
    watchAdText: { fontSize: 14, fontWeight: '700', color: Colors.teal },

    heroShadow: { borderRadius: Radius.xl, marginBottom: Spacing.md, ...elevation(colors.isDark, 2) },
    heroCard: { borderRadius: Radius.xl, padding: Spacing.xl, flexDirection: 'row', alignItems: 'center' },
    heroTextWrap: { flex: 1 },
    heroTagRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
    heroTag: { ...Typography.overline, color: 'rgba(255,255,255,0.85)' },
    proTag: { fontSize: 10, fontWeight: '800', color: '#5A3A00', backgroundColor: '#F7D774', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
    heroTitle: { ...Typography.headline, color: '#FFFFFF', marginTop: Spacing.sm, lineHeight: 23 },
    heroArrow: { fontSize: 24, color: '#FFFFFF', fontWeight: '700', marginLeft: Spacing.md },

    challenge: { ...cardBase, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.lg, marginBottom: Spacing.xl },
    challengeEmoji: { fontSize: 30 },
    challengeText: { flex: 1 },
    challengeTag: { ...Typography.overline, fontSize: 10, color: Colors.primary },
    challengeTitle: { ...Typography.headline, color: colors.text, marginTop: 3 },
    chevron: { fontSize: 26, color: colors.textTertiary, fontWeight: '300' },

    sectionTitle: { ...Typography.title, fontSize: 19, color: colors.text, marginBottom: Spacing.md, paddingHorizontal: Spacing.xs },
    filterRow: { gap: Spacing.sm, paddingBottom: Spacing.lg, paddingHorizontal: Spacing.xs },
    filterChip: { paddingHorizontal: Spacing.lg, paddingVertical: 9, borderRadius: Radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    filterChipActive: { backgroundColor: colors.text, borderColor: colors.text },
    filterText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
    filterTextActive: { color: colors.background },

    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: Spacing.md },
    card: { ...cardBase, width: '48.5%', padding: Spacing.lg, minHeight: 150 },
    cardLocked: { opacity: 0.78 },
    lockBadge: { position: 'absolute', top: Spacing.md, right: Spacing.md, backgroundColor: colors.lockBg, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7 },
    lockText: { fontSize: 9, fontWeight: '800', color: colors.lockText, letterSpacing: 0.8 },
    cardEmojiWrap: { width: 46, height: 46, borderRadius: Radius.md, backgroundColor: colors.primaryTint, justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.md },
    cardEmoji: { fontSize: 24 },
    cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text, letterSpacing: -0.2, lineHeight: 20, flex: 1 },
    cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: Spacing.md },
    levelTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 },
    levelTagText: { fontSize: 10, fontWeight: '700' },
    cardTime: { fontSize: 11, fontWeight: '600', color: colors.textTertiary },
  });
}
