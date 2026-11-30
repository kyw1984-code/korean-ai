import { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Speech from 'expo-speech';
import { useVocabStore, isDue, type VocabEntry } from '../stores/useVocabStore';
import { Colors } from '../constants/Colors';
import { useThemeColors, type ThemeColors } from '../hooks/useThemeColors';
import { useTranslation } from '../hooks/useTranslation';

export default function ReviewScreen() {
  const entries = useVocabStore((s) => s.entries);
  const reviewWord = useVocabStore((s) => s.reviewWord);
  const colors = useThemeColors();
  const t = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);

  // Snapshot the queue on open so cards don't reshuffle while reviewing.
  const [queue] = useState<VocabEntry[]>(() => entries.filter((e) => isDue(e)));
  const [index, setIndex] = useState(0);
  const card = queue[index];

  function handleAnswer(remembered: boolean) {
    if (!card) return;
    Speech.stop();
    reviewWord(card.id, remembered);
    setIndex((i) => i + 1);
  }

  function handleListen() {
    if (!card) return;
    Speech.stop();
    Speech.speak(card.korean, { language: 'ko-KR', rate: 0.85 });
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{t.review.title}</Text>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.close}>✕</Text>
        </TouchableOpacity>
      </View>

      {card ? (
        <View style={styles.body}>
          <Text style={styles.counter}>{index + 1} / {queue.length}</Text>
          <View style={styles.card}>
            <Text style={styles.korean}>{card.korean}</Text>
            <TouchableOpacity style={styles.listenButton} onPress={handleListen} activeOpacity={0.7}>
              <Text style={styles.listenText}>{t.review.listen}</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.prompt}>{t.review.prompt}</Text>
          <View style={styles.answerRow}>
            <TouchableOpacity style={[styles.answer, styles.answerForgot]} onPress={() => handleAnswer(false)} activeOpacity={0.85}>
              <Text style={styles.answerForgotText}>{t.review.forgot}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.answer, styles.answerRemembered]} onPress={() => handleAnswer(true)} activeOpacity={0.85}>
              <Text style={styles.answerRememberedText}>{t.review.remembered}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.done}>
          <Text style={styles.doneTitle}>{t.review.doneTitle}</Text>
          <Text style={styles.doneMsg}>{t.review.doneMsg}</Text>
          <TouchableOpacity style={[styles.answer, styles.answerRemembered]} onPress={() => router.back()} activeOpacity={0.85}>
            <Text style={styles.answerRememberedText}>{t.review.close}</Text>
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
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
      paddingVertical: 14,
    },
    title: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
    close: { fontSize: 18, color: colors.textSecondary },
    body: { flex: 1, paddingHorizontal: 20, justifyContent: 'center', gap: 18 },
    counter: { textAlign: 'center', fontSize: 13, color: colors.textTertiary, fontWeight: '600' },
    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 24,
      paddingVertical: 40,
      paddingHorizontal: 22,
      alignItems: 'center',
      gap: 20,
    },
    korean: { fontSize: 24, fontWeight: '700', color: colors.text, textAlign: 'center', lineHeight: 34 },
    listenButton: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
    },
    listenText: { fontSize: 14, fontWeight: '600', color: Colors.primary },
    prompt: { textAlign: 'center', fontSize: 13, color: colors.textSecondary },
    answerRow: { flexDirection: 'row', gap: 12 },
    answer: { flex: 1, paddingVertical: 16, borderRadius: 18, alignItems: 'center' },
    answerForgot: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    answerForgotText: { fontSize: 15, fontWeight: '700', color: colors.text },
    answerRemembered: { backgroundColor: Colors.primary },
    answerRememberedText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
    done: { flex: 1, justifyContent: 'center', alignItems: 'stretch', paddingHorizontal: 32, gap: 12 },
    doneTitle: { fontSize: 22, fontWeight: '800', color: colors.text, textAlign: 'center' },
    doneMsg: { fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginBottom: 12 },
  });
}
