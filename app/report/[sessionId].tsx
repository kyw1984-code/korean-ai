import { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';
import PressableScale from '../../components/ui/PressableScale';
import ProgressRing from '../../components/ui/ProgressRing';
import { useConversationStore } from '../../stores/useConversationStore';
import { useUserStore, currentUsage } from '../../stores/useUserStore';
import { useVocabStore } from '../../stores/useVocabStore';
import { buildSessionReport } from '../../services/sessionReport';
import { useThemeColors, type ThemeColors } from '../../hooks/useThemeColors';
import { useTranslation } from '../../hooks/useTranslation';
import { Colors } from '../../constants/Colors';
import { Gradients, Radius, Spacing, Typography, elevation } from '../../constants/Theme';

export default function ReportScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const session = useConversationStore((s) => s.sessionHistory.find((x) => x.id === sessionId));
  const usageToday = currentUsage(useUserStore((s) => s.usageToday));
  const dailyGoal = useUserStore((s) => s.dailyGoalMinutes);
  const { saveWord, hasWord } = useVocabStore();
  const colors = useThemeColors();
  const t = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [savedAll, setSavedAll] = useState(false);

  const report = useMemo(() => (session ? buildSessionReport(session) : null), [session]);
  const goalReached = usageToday.minutesUsed >= dailyGoal;

  useEffect(() => {
    if (report) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [report]);

  if (!session || !report) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.footer}>
          <PressableScale onPress={() => router.back()} style={styles.secondaryBtn}>
            <Text style={styles.secondaryText}>{t.report.done}</Text>
          </PressableScale>
        </View>
      </SafeAreaView>
    );
  }

  const headline = report.grade === 'excellent' ? t.report.excellent : report.grade === 'good' ? t.report.good : t.report.keepGoing;
  const corrections = report.corrections.filter((c) => c.grammar || c.better);

  function handleSaveAll() {
    if (!session) return;
    report?.phrases.forEach((p) => { if (!hasWord(p)) saveWord(p, '', session.scenario.id); });
    setSavedAll(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  function handlePracticeAgain() {
    if (!session) return;
    if (session.customTopic) {
      router.replace({ pathname: '/chat/[scenarioId]', params: { scenarioId: session.scenario.id, topic: session.customTopic } });
    } else {
      router.replace({ pathname: '/chat/[scenarioId]', params: { scenarioId: session.scenario.id } });
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <Animated.View entering={FadeInDown.duration(450)}>
          <LinearGradient colors={Gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <Text style={styles.heroOverline}>{t.report.title.toUpperCase()}</Text>
            <View style={styles.heroRow}>
              <ProgressRing
                size={104}
                strokeWidth={10}
                progress={(report.avgScore ?? 0) / 10}
                colors={['#FFFFFF', '#E0E7FF']}
                trackColor="rgba(255,255,255,0.25)"
              >
                <Text style={styles.scoreValue}>{report.avgScore ?? '—'}</Text>
                <Text style={styles.scoreLabel}>/ 10</Text>
              </ProgressRing>
              <View style={styles.heroText}>
                <Text style={styles.heroTitle}>{headline}</Text>
                <Text style={styles.heroSub}>{session.scenario.emoji}  {session.customTopic || session.scenario.titleEn}</Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Stats */}
        <Animated.View entering={FadeInDown.delay(100).duration(450)} style={styles.statsRow}>
          <Stat label={t.report.turns} value={String(report.turns)} styles={styles} />
          <Stat label={t.report.minutes} value={String(report.minutes)} styles={styles} />
          <Stat label={t.report.score} value={report.avgScore !== null ? `${report.avgScore}` : '—'} styles={styles} />
        </Animated.View>

        {goalReached && (
          <Animated.View entering={FadeInDown.delay(180).duration(450)}>
            <LinearGradient colors={Gradients.success} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.goalBanner}>
              <Text style={styles.goalText}>{t.report.goalReached}</Text>
            </LinearGradient>
          </Animated.View>
        )}

        {/* Corrections */}
        <Animated.View entering={FadeInDown.delay(240).duration(450)}>
          <Text style={styles.sectionTitle}>{t.report.corrections}</Text>
          {corrections.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.cardBody}>{t.report.noCorrections}</Text>
            </View>
          ) : (
            corrections.map((c, i) => (
              <View key={`${i}-${c.original}`} style={styles.card}>
                <Text style={styles.cardLabel}>{t.report.yourSentence}</Text>
                <Text style={styles.original}>{c.original}</Text>
                {c.better && (
                  <>
                    <Text style={[styles.cardLabel, styles.labelGap]}>{t.report.better}</Text>
                    <Text style={styles.better}>{c.better}</Text>
                  </>
                )}
                {c.grammar && (
                  <>
                    <Text style={[styles.cardLabel, styles.labelGap]}>{t.report.grammar}</Text>
                    <Text style={styles.cardBody}>{c.grammar}</Text>
                  </>
                )}
                {c.score !== null && <Text style={styles.scorePill}>{c.score}/10</Text>}
              </View>
            ))
          )}
        </Animated.View>

        {/* Phrases */}
        {report.phrases.length > 0 && (
          <Animated.View entering={FadeInDown.delay(320).duration(450)}>
            <Text style={styles.sectionTitle}>{t.report.phrases}</Text>
            <View style={styles.card}>
              {report.phrases.map((p) => (
                <Text key={p} style={styles.phrase}>•  {p}</Text>
              ))}
              <PressableScale onPress={handleSaveAll} disabled={savedAll} style={styles.saveBtn}>
                <Text style={styles.saveText}>{savedAll ? t.report.saved : `📖  ${t.report.saveAll}`}</Text>
              </PressableScale>
            </View>
          </Animated.View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <PressableScale onPress={handlePracticeAgain} style={styles.secondaryBtn}>
          <Text style={styles.secondaryText}>{t.report.practiceAgain}</Text>
        </PressableScale>
        <PressableScale onPress={() => router.back()} haptic="medium" style={styles.primaryShadow}>
          <LinearGradient colors={Gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.primaryBtn}>
            <Text style={styles.primaryText}>{t.report.done}</Text>
          </LinearGradient>
        </PressableScale>
      </View>
    </SafeAreaView>
  );
}

function Stat({ label, value, styles }: { label: string; value: string; styles: ReturnType<typeof createStyles> }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { padding: Spacing.xl, paddingBottom: Spacing.xxxl, gap: Spacing.lg },
    hero: { borderRadius: Radius.xl, padding: Spacing.xl, ...elevation(colors.isDark, 3) },
    heroOverline: { ...Typography.overline, color: 'rgba(255,255,255,0.75)', marginBottom: Spacing.lg },
    heroRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xl },
    heroText: { flex: 1 },
    heroTitle: { ...Typography.title, color: '#FFFFFF' },
    heroSub: { ...Typography.body, color: 'rgba(255,255,255,0.85)', marginTop: Spacing.xs },
    scoreValue: { fontSize: 28, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.5 },
    scoreLabel: { ...Typography.caption, color: 'rgba(255,255,255,0.75)' },
    statsRow: { flexDirection: 'row', gap: Spacing.md },
    stat: {
      flex: 1, backgroundColor: colors.surface, borderRadius: Radius.lg, paddingVertical: Spacing.lg,
      alignItems: 'center', borderWidth: 1, borderColor: colors.border, ...elevation(colors.isDark, 1),
    },
    statValue: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
    statLabel: { ...Typography.caption, color: colors.textSecondary, marginTop: 2 },
    goalBanner: { borderRadius: Radius.lg, paddingVertical: Spacing.md, alignItems: 'center' },
    goalText: { ...Typography.headline, color: '#FFFFFF' },
    sectionTitle: { ...Typography.overline, color: colors.textSecondary, marginBottom: Spacing.sm, marginTop: Spacing.sm },
    card: {
      backgroundColor: colors.surface, borderRadius: Radius.lg, padding: Spacing.lg, marginBottom: Spacing.md,
      borderWidth: 1, borderColor: colors.border, ...elevation(colors.isDark, 1),
    },
    cardLabel: { ...Typography.caption, color: colors.textTertiary },
    labelGap: { marginTop: Spacing.md },
    original: { ...Typography.body, color: colors.textSecondary, marginTop: 4, textDecorationLine: 'line-through' },
    better: { ...Typography.headline, color: Colors.primary, marginTop: 4 },
    cardBody: { ...Typography.body, color: colors.text, marginTop: 4, lineHeight: 21 },
    scorePill: {
      ...Typography.caption, alignSelf: 'flex-start', marginTop: Spacing.md, color: colors.feedbackText,
      backgroundColor: colors.feedbackBg, paddingHorizontal: Spacing.sm, paddingVertical: 3, borderRadius: Radius.pill, overflow: 'hidden',
    },
    phrase: { ...Typography.body, color: colors.text, marginBottom: Spacing.sm },
    saveBtn: { marginTop: Spacing.sm, paddingVertical: Spacing.md, borderRadius: Radius.md, backgroundColor: colors.primaryTint, alignItems: 'center' },
    saveText: { ...Typography.headline, fontSize: 15, color: Colors.primary },
    footer: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, paddingBottom: Spacing.xxl, borderTopWidth: 0.5, borderTopColor: colors.border, backgroundColor: colors.background },
    secondaryBtn: { flex: 1, paddingVertical: 16, borderRadius: Radius.lg, alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    secondaryText: { ...Typography.headline, fontSize: 15, color: colors.text },
    primaryShadow: { flex: 1, borderRadius: Radius.lg, ...elevation(colors.isDark, 2) },
    primaryBtn: { paddingVertical: 16, borderRadius: Radius.lg, alignItems: 'center' },
    primaryText: { ...Typography.headline, fontSize: 15, color: '#FFFFFF' },
  });
}
