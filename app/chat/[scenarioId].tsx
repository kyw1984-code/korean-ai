import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import * as Speech from 'expo-speech';
import { router, useLocalSearchParams } from 'expo-router';
import * as StoreReview from 'expo-store-review';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Gradients } from '../../constants/Theme';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SCENARIOS, FREE_TALK_SCENARIO } from '../../constants/Scenarios';
import { getScenarioContent } from '../../constants/scenarioContent';
import { useConversationStore } from '../../stores/useConversationStore';
import { useUserStore, currentUsage } from '../../stores/useUserStore';
import { useEffectiveTier } from '../../hooks/useEffectiveTier';
import { useRewardedAd } from '../../hooks/useRewardedAd';
import { useVoiceInput } from '../../hooks/useVoiceInput';
import { getRemainingSeconds, canEarnMinutesByAd } from '../../services/usageService';
import { sendMessage } from '../../services/conversationService';
import { Colors } from '../../constants/Colors';
import { Config } from '../../constants/Config';
import { useThemeColors, type ThemeColors } from '../../hooks/useThemeColors';
import { useTranslation } from '../../hooks/useTranslation';
import { useVocabStore } from '../../stores/useVocabStore';
import { Message } from '../../types';

export default function ChatScreen() {
  const { scenarioId, topic } = useLocalSearchParams<{ scenarioId: string; topic?: string }>();
  const [inputText, setInputText] = useState('');
  const flatListRef = useRef<FlatList>(null);

  const isFreeTalk = scenarioId === FREE_TALK_SCENARIO.id;
  const freeTopic = isFreeTalk ? (topic ?? '').trim().slice(0, 120) : undefined;
  const scenario = isFreeTalk ? FREE_TALK_SCENARIO : SCENARIOS.find((s) => s.id === scenarioId);
  const colors = useThemeColors();
  const t = useTranslation();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const {
    currentSession,
    isLoading,
    timeRemainingSeconds,
    startSession,
    addMessage,
    endSession,
    setLoading,
    tickTimer,
    addTime,
  } = useConversationStore();

  const profile = useUserStore((s) => s.profile);
  const addMinutesUsed = useUserStore((s) => s.addMinutesUsed);
  const incrementSessions = useUserStore((s) => s.incrementSessions);
  const recordPracticeDay = useUserStore((s) => s.recordPracticeDay);
  const sessionHistory = useConversationStore((s) => s.sessionHistory);
  const tier = useEffectiveTier();
  const isPro = tier === 'pro';
  const { isLoaded: adLoaded, isLoading: adLoading, showAd } = useRewardedAd(
    () => addTime(Config.freeMinutesPerAd * 60),
  );
  const voice = useVoiceInput((text) => setInputText(text));
  const { saveWord, hasWord } = useVocabStore();
  const hasSession = currentSession !== null;
  const briefing = scenarioId ? getScenarioContent(scenarioId) : null;
  const missions = briefing?.missions ?? null;
  const roleLabel = briefing?.roleEn ?? null;
  const [missionsOpen, setMissionsOpen] = useState(true);
  const finalizedRef = useRef(false);

  useEffect(() => {
    if (!scenario) { router.back(); return; }
    const usage = currentUsage(useUserStore.getState().usageToday);
    const allowance = getRemainingSeconds(tier, usage);
    if (allowance !== null && allowance < 30) { router.back(); return; }
    if (isFreeTalk && (!isPro || !freeTopic)) { router.replace('/paywall'); return; }
    finalizedRef.current = false;
    startSession(scenario, allowance, freeTopic);
    sendInitialMessage(scenario.id, profile?.level ?? 'beginner');
    // Record usage even when the user leaves via swipe-back / hardware back.
    return () => { finalizeSession(); };
  }, []);

  useEffect(() => {
    if (!hasSession) return;
    const interval = setInterval(() => tickTimer(), 1000);
    return () => clearInterval(interval);
  }, [hasSession, tickTimer]);

  useEffect(() => {
    if (timeRemainingSeconds === 0 && currentSession) handleTimeUp();
  }, [timeRemainingSeconds]);

  function finalizeSession() {
    if (finalizedRef.current) return;
    const state = useConversationStore.getState();
    if (!state.currentSession) return;
    finalizedRef.current = true;
    voice.stop();
    addMinutesUsed(state.secondsElapsed / 60);
    incrementSessions();
    recordPracticeDay();
    endSession();
  }

  async function sendInitialMessage(sid: string, level: string) {
    if (!profile) return;
    setLoading(true);
    try {
      const res = await sendMessage({ messages: [], scenarioId: sid, userLevel: level, isPremium: isPro, deviceId: profile.deviceId, customTopic: freeTopic });
      addMessage('assistant', res.content);
    } catch {
      addMessage('assistant', "안녕하세요! 준비됐나요? Let's practice Korean! 😊\n\n💡 피드백:\n- 문법: N/A\n- 자연스러움: N/A");
    } finally {
      setLoading(false);
    }
  }

  async function handleSend() {
    const text = inputText.trim();
    if (!text || isLoading || !profile || !currentSession) return;
    if (timeRemainingSeconds === 0) { handleTimeUp(); return; }

    if (currentSession.turnsUsed >= Config.maxSessionTurns) {
      Alert.alert(t.chat.sessionComplete, t.chat.sessionCompleteMsg, [
        { text: t.chat.sessionCompleteBtn, onPress: handleEndSession },
      ]);
      return;
    }

    setInputText('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    addMessage('user', text);
    setLoading(true);

    try {
      const messages = currentSession.messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }));
      messages.push({ role: 'user', content: text });
      const res = await sendMessage({ messages, scenarioId: currentSession.scenario.id, userLevel: profile.level, isPremium: isPro, deviceId: profile.deviceId, customTopic: currentSession.customTopic });
      addMessage('assistant', res.content);
    } catch {
      addMessage('assistant', t.errors.apiError);
    } finally {
      setLoading(false);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }

  function handleTimeUp() {
    voice.stop();
    type AlertButton = { text: string; style?: 'destructive' | 'cancel' | 'default'; onPress?: () => void };
    const usage = currentUsage(useUserStore.getState().usageToday);
    const canWatch = canEarnMinutesByAd(tier, usage);
    const buttons: AlertButton[] = [
      { text: t.chat.endSession, style: 'destructive', onPress: handleEndSession },
    ];
    if (canWatch) buttons.push({ text: t.chat.watchAdBtn(adLoaded), onPress: handleWatchAd });
    if (!isPro) buttons.push({ text: t.chat.goPro, onPress: () => router.push('/paywall') });
    Alert.alert(t.chat.timeUp, canWatch ? t.chat.timeUpMsg : t.chat.limitReachedMsg, buttons);
  }

  async function handleWatchAd() {
    if (!adLoaded) {
      Alert.alert(adLoading ? t.chat.adLoadingTitle : t.rewarded.noAd, adLoading ? t.chat.adLoadingMsg : '', [
        { text: 'OK', onPress: handleTimeUp },
      ]);
      return;
    }
    const earned = await showAd();
    if (!earned) Alert.alert(t.errors.adNotReady, '', [{ text: 'OK', onPress: handleTimeUp }]);
  }

  async function handleMic() {
    if (voice.isListening) { voice.stop(); return; }
    const result = await voice.start();
    if (result === 'denied') {
      Alert.alert(t.chat.micPermissionDenied, '', [
        { text: t.home.cancel, style: 'cancel' },
        { text: 'Settings', onPress: () => Linking.openSettings() },
      ]);
    }
  }

  async function handleEndSession() {
    const hadTurns = (useConversationStore.getState().currentSession?.turnsUsed ?? 0) > 0;
    finalizeSession();

    const completedCount = sessionHistory.length + 1;
    if ([3, 10, 30].includes(completedCount) && await StoreReview.hasAction()) {
      await StoreReview.requestReview();
    }
    const endedId = useConversationStore.getState().lastEndedSessionId;
    if (hadTurns && endedId) {
      router.replace({ pathname: '/report/[sessionId]', params: { sessionId: endedId } });
    } else {
      router.back();
    }
  }

  if (!scenario) return null;

  const timeDisplay = timeRemainingSeconds === null
    ? '∞'
    : `${Math.floor(timeRemainingSeconds / 60)}:${String(timeRemainingSeconds % 60).padStart(2, '0')}`;
  const isTimeWarning = timeRemainingSeconds !== null && timeRemainingSeconds < 60 && timeRemainingSeconds > 0;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleEndSession} style={styles.backButton} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={styles.backArrow}>‹</Text>
          <Text style={styles.backText}>{t.chat.endSession}</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerEmoji}>{scenario.emoji}</Text>
          <Text style={styles.headerTitle} numberOfLines={1}>{freeTopic || scenario.titleEn}</Text>
        </View>
        <View style={[styles.timerChip, isTimeWarning && styles.timerChipWarning]}>
          <Text style={[styles.timerText, isTimeWarning && styles.timerTextWarning]}>
            {timeDisplay}
          </Text>
        </View>
      </View>

      <FlatList
        ref={flatListRef}
        data={currentSession?.messages ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.messageList}
        ListHeaderComponent={missions ? (
          <TouchableOpacity style={styles.missionCard} onPress={() => setMissionsOpen((v) => !v)} activeOpacity={0.8}>
            <View style={styles.missionHeader}>
              <Text style={styles.missionTitle}>🎯  {t.briefing.showMissions}{roleLabel ? `  ·  ${roleLabel}` : ''}</Text>
              <Text style={styles.missionToggle}>{missionsOpen ? '▲' : '▼'}</Text>
            </View>
            {missionsOpen && missions.map((m, i) => (
              <Text key={m} style={styles.missionItem}>{i + 1}.  {m}</Text>
            ))}
          </TouchableOpacity>
        ) : null}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <MessageBubble
            message={item}
            colors={colors}
            feedbackLabel={t.chat.feedbackLabel}
            onLongPress={item.role === 'assistant' ? () => {
              const korean = item.content.split('\n')[0].trim();
              if (hasWord(korean)) { Alert.alert('이미 저장된 표현이에요!'); return; }
              saveWord(korean, '', scenarioId ?? '');
              Alert.alert('단어장에 저장됐어요! 📖');
            } : undefined}
          />
        )}
        ListFooterComponent={isLoading ? <TypingIndicator colors={colors} /> : null}
      />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={0}>
        {voice.isListening && (
          <Text style={styles.listeningText} numberOfLines={2}>
            🎙 {voice.transcript || t.chat.listening}
          </Text>
        )}
        <View style={styles.inputRow}>
          {voice.isAvailable && (
            <TouchableOpacity
              style={[styles.micButton, voice.isListening && styles.micButtonActive]}
              onPress={handleMic}
              disabled={isLoading}
              accessibilityLabel="Speak your answer"
            >
              <Text style={styles.micText}>{voice.isListening ? '■' : '🎙'}</Text>
            </TouchableOpacity>
          )}
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={setInputText}
            placeholder={t.chat.placeholder}
            placeholderTextColor={colors.textTertiary}
            multiline
            maxLength={300}
            returnKeyType="send"
            onSubmitEditing={handleSend}
          />
          <TouchableOpacity
            style={[styles.sendButton, (!inputText.trim() || isLoading) && styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={!inputText.trim() || isLoading}
          >
            <Text style={styles.sendText}>↑</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MessageBubble({ message, colors, feedbackLabel, onLongPress }: {
  message: Message; colors: ThemeColors; feedbackLabel: string; onLongPress?: () => void;
}) {
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isUser = message.role === 'user';
  const parts = message.content.split('💡 피드백:');
  const mainText = parts[0].trim();
  const feedbackText = parts[1]?.trim();

  const handleSpeak = useCallback(async () => {
    if (isSpeaking) {
      await Speech.stop();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    Speech.speak(mainText, {
      language: 'ko-KR',
      rate: 0.85,
      onDone: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
      onStopped: () => setIsSpeaking(false),
    });
  }, [isSpeaking, mainText]);

  return (
    <View style={[styles.bubbleWrapper, isUser ? styles.bubbleRight : styles.bubbleLeft]}>
      {!isUser && <Text style={styles.avatar}>👩‍🏫</Text>}
      <View style={styles.bubbleColumn}>
        <TouchableOpacity
          onLongPress={onLongPress}
          activeOpacity={onLongPress ? 0.75 : 1}
          style={isUser ? styles.bubbleUserShadow : [styles.bubble, styles.bubbleAssistant]}
        >
          {isUser ? (
            <LinearGradient colors={Gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.bubble, styles.bubbleUser]}>
              <Text style={[styles.bubbleText, styles.bubbleTextUser]}>{mainText}</Text>
            </LinearGradient>
          ) : (
            <Text style={[styles.bubbleText, styles.bubbleTextAssistant]}>{mainText}</Text>
          )}
        </TouchableOpacity>
        {!isUser && (
          <TouchableOpacity style={styles.ttsButton} onPress={handleSpeak} activeOpacity={0.7}>
            <Text style={[styles.ttsIcon, isSpeaking && styles.ttsIconActive]}>
              {isSpeaking ? '■' : '▶'}
            </Text>
            <Text style={[styles.ttsLabel, isSpeaking && styles.ttsLabelActive]}>
              {isSpeaking ? '정지' : '듣기'}
            </Text>
          </TouchableOpacity>
        )}
        {feedbackText && (
          <View style={styles.feedbackCard}>
            <Text style={styles.feedbackTitle}>{feedbackLabel}</Text>
            <Text style={styles.feedbackText}>{feedbackText}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function TypingIndicator({ colors }: { colors: ThemeColors }) {
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <View style={styles.typingWrapper}>
      <Text style={styles.avatar}>👩‍🏫</Text>
      <View style={styles.typingBubble}>
        <Text style={styles.typingDot}>●</Text>
        <Text style={[styles.typingDot, { opacity: 0.5 }]}>●</Text>
        <Text style={[styles.typingDot, { opacity: 0.25 }]}>●</Text>
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 0.5,
      borderBottomColor: colors.border,
      backgroundColor: colors.background,
      gap: 8,
    },
    backButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      paddingRight: 6,
    },
    backArrow: { fontSize: 24, color: Colors.primary, lineHeight: 28 },
    backText: { fontSize: 14, color: Colors.primary, fontWeight: '600' },
    headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
    headerEmoji: { fontSize: 18 },
    headerTitle: { fontSize: 15, fontWeight: '700', color: colors.text, flex: 1, letterSpacing: -0.2 },
    timerChip: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 14,
    },
    timerChipWarning: { backgroundColor: 'rgba(232,50,90,0.12)', borderColor: 'rgba(232,50,90,0.30)' },
    timerText: { fontSize: 14, fontWeight: '700', color: colors.text, letterSpacing: 0.5 },
    timerTextWarning: { color: Colors.primary },

    missionCard: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 4,
    },
    missionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    missionTitle: { fontSize: 13, fontWeight: '700', color: colors.text, flex: 1 },
    missionToggle: { fontSize: 10, color: colors.textTertiary },
    missionItem: { fontSize: 13, color: colors.textSecondary, marginTop: 8, lineHeight: 19 },
    messageList: { paddingHorizontal: 16, paddingVertical: 20, gap: 14 },

    bubbleWrapper: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
    bubbleRight: { justifyContent: 'flex-end' },
    bubbleLeft: { justifyContent: 'flex-start' },
    avatar: { fontSize: 26, marginBottom: 2 },
    bubbleColumn: { flex: 1, maxWidth: '82%' },

    bubble: { borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12 },
    bubbleUser: { borderBottomRightRadius: 6 },
    bubbleUserShadow: {
      alignSelf: 'flex-end',
      borderRadius: 22,
      borderBottomRightRadius: 6,
      shadowColor: '#4F6BFF',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.28,
      shadowRadius: 10,
      elevation: 4,
    },
    bubbleAssistant: {
      backgroundColor: colors.surface,
      borderBottomLeftRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
    },
    bubbleText: { fontSize: 15, lineHeight: 22 },
    bubbleTextUser: { color: '#FFFFFF', fontWeight: '500' },
    bubbleTextAssistant: { color: colors.text },

    feedbackCard: {
      marginTop: 6,
      backgroundColor: colors.feedbackBg,
      borderRadius: 14,
      padding: 12,
      borderLeftWidth: 3,
      borderLeftColor: Colors.gold,
    },
    feedbackTitle: { fontSize: 11, fontWeight: '700', color: Colors.gold, marginBottom: 4, letterSpacing: 0.5 },
    feedbackText: { fontSize: 13, color: colors.feedbackText, lineHeight: 18 },

    ttsButton: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 5,
      marginTop: 6,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    ttsIcon: { fontSize: 9, color: colors.textSecondary },
    ttsIconActive: { color: Colors.primary },
    ttsLabel: { fontSize: 11, fontWeight: '600', color: colors.textSecondary, letterSpacing: 0.2 },
    ttsLabelActive: { color: Colors.primary },

    typingWrapper: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingTop: 4 },
    typingBubble: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderRadius: 22,
      borderBottomLeftRadius: 6,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 5,
      alignItems: 'center',
    },
    typingDot: { fontSize: 8, color: colors.textSecondary },

    inputRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderTopWidth: 0.5,
      borderTopColor: colors.border,
      backgroundColor: colors.background,
      gap: 10,
    },
    input: {
      flex: 1,
      minHeight: 44,
      maxHeight: 120,
      backgroundColor: colors.surface,
      borderRadius: 22,
      paddingHorizontal: 18,
      paddingVertical: 11,
      fontSize: 15,
      color: colors.text,
      borderWidth: 1,
      borderColor: colors.border,
      letterSpacing: -0.1,
    },
    micButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    micButtonActive: { backgroundColor: 'rgba(232,50,90,0.12)', borderColor: Colors.primary },
    micText: { fontSize: 18, color: Colors.primary },
    listeningText: {
      paddingHorizontal: 20,
      paddingTop: 8,
      fontSize: 13,
      color: colors.textSecondary,
    },
    sendButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: Colors.primary,
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: Colors.primary,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.35,
      shadowRadius: 8,
      elevation: 5,
    },
    sendButtonDisabled: { opacity: 0.35, shadowOpacity: 0 },
    sendText: { fontSize: 20, color: '#FFFFFF', fontWeight: '700' },
  });
}
