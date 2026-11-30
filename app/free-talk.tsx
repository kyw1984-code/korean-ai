import { useMemo, useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import PressableScale from '../components/ui/PressableScale';
import { useEffectiveTier } from '../hooks/useEffectiveTier';
import { useThemeColors, type ThemeColors } from '../hooks/useThemeColors';
import { useTranslation } from '../hooks/useTranslation';
import { Colors } from '../constants/Colors';
import { Gradients, Radius, Spacing, Typography, elevation } from '../constants/Theme';

const MAX_TOPIC_LENGTH = 120;

export default function FreeTalkScreen() {
  const [topic, setTopic] = useState('');
  const tier = useEffectiveTier();
  const colors = useThemeColors();
  const t = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const canStart = topic.trim().length >= 2;

  function handleStart() {
    if (tier !== 'pro') {
      router.replace('/paywall');
      return;
    }
    router.replace({ pathname: '/chat/[scenarioId]', params: { scenarioId: 'free_talk', topic: topic.trim() } });
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <PressableScale onPress={() => router.back()} haptic="none" accessibilityLabel="Close">
            <Text style={styles.close}>✕</Text>
          </PressableScale>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <LinearGradient colors={Gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.badge}>
            <Text style={styles.badgeEmoji}>✨</Text>
          </LinearGradient>
          <Text style={styles.title}>{t.freeTalk.title}</Text>
          <Text style={styles.subtitle}>{t.freeTalk.subtitle}</Text>
          {tier !== 'pro' && (
            <View style={styles.proPill}>
              <Text style={styles.proPillText}>👑  {t.freeTalk.proOnly}</Text>
            </View>
          )}

          <TextInput
            style={styles.input}
            value={topic}
            onChangeText={setTopic}
            placeholder={t.freeTalk.placeholder}
            placeholderTextColor={colors.textTertiary}
            maxLength={MAX_TOPIC_LENGTH}
            multiline
            autoFocus
          />

          <View style={styles.examples}>
            {t.freeTalk.examples.map((ex) => (
              <PressableScale key={ex} style={styles.chip} onPress={() => setTopic(ex)}>
                <Text style={styles.chipText}>{ex}</Text>
              </PressableScale>
            ))}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <PressableScale onPress={handleStart} disabled={!canStart} haptic="medium" style={styles.ctaShadow}>
            <LinearGradient colors={Gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.cta}>
              <Text style={styles.ctaText}>{t.freeTalk.start}  →</Text>
            </LinearGradient>
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    flex: { flex: 1 },
    header: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm },
    close: { fontSize: 18, color: colors.textSecondary, padding: Spacing.sm },
    body: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, paddingBottom: Spacing.xxl },
    badge: { width: 64, height: 64, borderRadius: Radius.lg, justifyContent: 'center', alignItems: 'center', marginBottom: Spacing.lg },
    badgeEmoji: { fontSize: 30 },
    title: { ...Typography.display, color: colors.text },
    subtitle: { ...Typography.body, color: colors.textSecondary, marginTop: Spacing.sm, lineHeight: 22 },
    proPill: { alignSelf: 'flex-start', marginTop: Spacing.md, backgroundColor: Colors.goldDim, paddingHorizontal: Spacing.md, paddingVertical: 6, borderRadius: Radius.pill },
    proPillText: { ...Typography.caption, color: colors.lockText },
    input: {
      marginTop: Spacing.xxl,
      minHeight: 110,
      backgroundColor: colors.surface,
      borderRadius: Radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      padding: Spacing.lg,
      fontSize: 16,
      color: colors.text,
      textAlignVertical: 'top',
      ...elevation(colors.isDark, 1),
    },
    examples: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.lg },
    chip: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radius.pill, backgroundColor: colors.primaryTint },
    chipText: { ...Typography.caption, color: Colors.primary },
    footer: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.lg },
    ctaShadow: { borderRadius: Radius.lg, ...elevation(colors.isDark, 2) },
    cta: { borderRadius: Radius.lg, paddingVertical: 17, alignItems: 'center' },
    ctaText: { ...Typography.headline, color: '#FFFFFF' },
  });
}
