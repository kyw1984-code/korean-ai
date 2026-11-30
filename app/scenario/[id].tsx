import { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Speech from 'expo-speech';
import Animated, { FadeInDown } from 'react-native-reanimated';
import PressableScale from '../../components/ui/PressableScale';
import { SCENARIOS, LEVEL_LABELS, LEVEL_COLORS } from '../../constants/Scenarios';
import { getScenarioContent } from '../../constants/scenarioContent';
import { useThemeColors, type ThemeColors } from '../../hooks/useThemeColors';
import { useTranslation } from '../../hooks/useTranslation';
import { Colors } from '../../constants/Colors';
import { Gradients, Radius, Spacing, Typography, elevation } from '../../constants/Theme';

/** Pre-conversation briefing: role, situation, missions, key phrases, culture tip. */
export default function ScenarioBriefingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scenario = SCENARIOS.find((s) => s.id === id);
  const content = id ? getScenarioContent(id) : null;
  const colors = useThemeColors();
  const t = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [speaking, setSpeaking] = useState<string | null>(null);

  if (!scenario) return null;

  function start() {
    Speech.stop();
    router.replace({ pathname: '/chat/[scenarioId]', params: { scenarioId: scenario!.id } });
  }

  function speak(text: string) {
    Speech.stop();
    setSpeaking(text);
    Speech.speak(text, {
      language: 'ko-KR',
      rate: 0.85,
      onDone: () => setSpeaking(null),
      onStopped: () => setSpeaking(null),
      onError: () => setSpeaking(null),
    });
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.topBar}>
        <PressableScale onPress={() => { Speech.stop(); router.back(); }} haptic="none" accessibilityLabel="Close">
          <Text style={styles.close}>✕</Text>
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(400)}>
          <LinearGradient colors={Gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <Text style={styles.heroEmoji}>{scenario.emoji}</Text>
            <Text style={styles.heroTitle}>{scenario.titleEn}</Text>
            <Text style={styles.heroKo}>{scenario.titleKo}</Text>
            <View style={styles.heroMeta}>
              <View style={styles.heroChip}>
                <Text style={[styles.heroChipText, { color: LEVEL_COLORS[scenario.level] }]}>{LEVEL_LABELS[scenario.level]}</Text>
              </View>
              <Text style={styles.heroTime}>~{scenario.estimatedMinutes} min</Text>
            </View>
          </LinearGradient>
        </Animated.View>

        {content ? (
          <>
            <Animated.View entering={FadeInDown.delay(80).duration(400)} style={styles.card}>
              <Text style={styles.label}>{t.briefing.aiRole}</Text>
              <Text style={styles.role}>{content.roleEn}  ·  {content.role}</Text>
              <Text style={[styles.label, styles.gap]}>{t.briefing.situation}</Text>
              <Text style={styles.body}>{content.setting}</Text>
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(140).duration(400)} style={styles.card}>
              <Text style={styles.label}>🎯  {t.briefing.missions}</Text>
              {content.missions.map((m, i) => (
                <View key={m} style={styles.missionRow}>
                  <View style={styles.missionNum}><Text style={styles.missionNumText}>{i + 1}</Text></View>
                  <Text style={styles.missionText}>{m}</Text>
                </View>
              ))}
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(200).duration(400)} style={styles.card}>
              <Text style={styles.label}>💬  {t.briefing.keyPhrases}</Text>
              <Text style={styles.hint}>{t.briefing.tapToListen}</Text>
              {content.phrases.map((p) => (
                <PressableScale key={p.ko} onPress={() => speak(p.ko)} style={[styles.phrase, speaking === p.ko && styles.phraseActive]}>
                  <View style={styles.phraseText}>
                    <Text style={styles.phraseKo}>{p.ko}</Text>
                    <Text style={styles.phraseRom}>{p.romanization}</Text>
                    <Text style={styles.phraseEn}>{p.en}</Text>
                  </View>
                  <Text style={styles.play}>{speaking === p.ko ? '■' : '▶'}</Text>
                </PressableScale>
              ))}
            </Animated.View>

            <Animated.View entering={FadeInDown.delay(260).duration(400)} style={[styles.card, styles.tipCard]}>
              <Text style={styles.tipLabel}>💡  {t.briefing.tip}</Text>
              <Text style={styles.tipText}>{content.tip}</Text>
            </Animated.View>
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.body}>{scenario.descriptionEn}</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <PressableScale onPress={start} haptic="medium" style={styles.ctaShadow}>
          <LinearGradient colors={Gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
            <Text style={styles.ctaText}>{t.briefing.start}  →</Text>
          </LinearGradient>
        </PressableScale>
      </View>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: Spacing.xl, paddingVertical: Spacing.xs },
    close: { fontSize: 18, color: colors.textSecondary, padding: Spacing.sm },
    scroll: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xxxl, gap: Spacing.md },

    hero: { borderRadius: Radius.xl, padding: Spacing.xl, ...elevation(colors.isDark, 2) },
    heroEmoji: { fontSize: 40, marginBottom: Spacing.sm },
    heroTitle: { ...Typography.title, color: '#FFFFFF' },
    heroKo: { ...Typography.body, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
    heroMeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.lg },
    heroChip: { backgroundColor: '#FFFFFF', paddingHorizontal: Spacing.sm, paddingVertical: 4, borderRadius: Radius.pill },
    heroChipText: { fontSize: 11, fontWeight: '800' },
    heroTime: { ...Typography.caption, color: 'rgba(255,255,255,0.9)' },

    card: {
      backgroundColor: colors.surface, borderRadius: Radius.lg, padding: Spacing.lg,
      borderWidth: 1, borderColor: colors.border, ...elevation(colors.isDark, 1),
    },
    label: { ...Typography.overline, fontSize: 10, color: colors.textSecondary },
    gap: { marginTop: Spacing.md },
    role: { ...Typography.headline, color: colors.text, marginTop: 4 },
    body: { ...Typography.body, color: colors.text, marginTop: 4, lineHeight: 22 },

    missionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md, marginTop: Spacing.md },
    missionNum: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primaryTint, justifyContent: 'center', alignItems: 'center' },
    missionNumText: { fontSize: 12, fontWeight: '800', color: Colors.primary },
    missionText: { ...Typography.body, color: colors.text, flex: 1, lineHeight: 21 },

    hint: { fontSize: 12, color: colors.textTertiary, marginTop: 4, marginBottom: Spacing.xs },
    phrase: {
      flexDirection: 'row', alignItems: 'center', marginTop: Spacing.sm, padding: Spacing.md,
      borderRadius: Radius.md, backgroundColor: colors.background,
    },
    phraseActive: { backgroundColor: colors.primaryTint },
    phraseText: { flex: 1 },
    phraseKo: { fontSize: 17, fontWeight: '700', color: colors.text },
    phraseRom: { fontSize: 12, color: Colors.primary, marginTop: 2, fontStyle: 'italic' },
    phraseEn: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
    play: { fontSize: 12, color: Colors.primary, marginLeft: Spacing.md },

    tipCard: { backgroundColor: colors.feedbackBg, borderColor: 'transparent' },
    tipLabel: { ...Typography.overline, fontSize: 10, color: Colors.gold },
    tipText: { ...Typography.body, color: colors.feedbackText, marginTop: 4, lineHeight: 21 },

    footer: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.md, paddingBottom: Spacing.xxl, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.background },
    ctaShadow: { borderRadius: Radius.lg, ...elevation(colors.isDark, 2) },
    cta: { borderRadius: Radius.lg, paddingVertical: 17, alignItems: 'center' },
    ctaText: { ...Typography.headline, color: '#FFFFFF' },
  });
}
