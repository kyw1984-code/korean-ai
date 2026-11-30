import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Message, ConversationSession, FeedbackData } from '../types';
import { Scenario } from '../constants/Scenarios';

interface ConversationState {
  currentSession: ConversationSession | null;
  isLoading: boolean;
  /** null = unlimited (Pro) */
  timeRemainingSeconds: number | null;
  /** Seconds actually spent in the current session (counted by the on-screen timer). */
  secondsElapsed: number;
  sessionHistory: ConversationSession[];

  startSession: (scenario: Scenario, allowanceSeconds: number | null, customTopic?: string) => void;
  /** Id of the most recently ended session (for the report screen). */
  lastEndedSessionId: string | null;
  addMessage: (role: Message['role'], content: string, feedback?: FeedbackData) => void;
  endSession: () => void;
  setLoading: (loading: boolean) => void;
  addTime: (seconds: number) => void;
  tickTimer: () => void;
  clearSession: () => void;
}

function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

export const useConversationStore = create<ConversationState>()(persist((set, get) => ({
  currentSession: null,
  isLoading: false,
  timeRemainingSeconds: 0,
  secondsElapsed: 0,
  sessionHistory: [],
  lastEndedSessionId: null,

  startSession: (scenario, allowanceSeconds, customTopic) => {
    set({
      currentSession: {
        id: generateId(),
        scenario,
        messages: [],
        startedAt: Date.now(),
        endedAt: null,
        turnsUsed: 0,
        customTopic,
      },
      timeRemainingSeconds: allowanceSeconds,
      secondsElapsed: 0,
      isLoading: false,
    });
  },

  addMessage: (role, content, feedback) => {
    const { currentSession } = get();
    if (!currentSession) return;

    const message: Message = {
      id: generateId(),
      role,
      content,
      timestamp: Date.now(),
      feedback,
    };

    set({
      currentSession: {
        ...currentSession,
        messages: [...currentSession.messages, message],
        turnsUsed: role === 'user'
          ? currentSession.turnsUsed + 1
          : currentSession.turnsUsed,
      },
    });
  },

  endSession: () => {
    const { currentSession, sessionHistory } = get();
    if (!currentSession) return;

    const ended = { ...currentSession, endedAt: Date.now() };
    set({
      currentSession: null,
      timeRemainingSeconds: 0,
      sessionHistory: [ended, ...sessionHistory].slice(0, 30),
      lastEndedSessionId: ended.id,
    });
  },

  setLoading: (loading) => set({ isLoading: loading }),

  addTime: (seconds) => set((s) => ({
    timeRemainingSeconds: s.timeRemainingSeconds === null ? null : s.timeRemainingSeconds + seconds,
  })),

  tickTimer: () => set((s) => {
    if (s.timeRemainingSeconds === null) return { secondsElapsed: s.secondsElapsed + 1 };
    if (s.timeRemainingSeconds <= 0) return {};
    return {
      timeRemainingSeconds: s.timeRemainingSeconds - 1,
      secondsElapsed: s.secondsElapsed + 1,
    };
  }),

  clearSession: () => set({ currentSession: null, timeRemainingSeconds: 0, secondsElapsed: 0 }),
}), {
  name: 'conversation-store',
  storage: createJSONStorage(() => AsyncStorage),
  // Only finished sessions persist; an in-progress chat never survives a restart.
  partialize: (s) => ({ sessionHistory: s.sessionHistory, lastEndedSessionId: s.lastEndedSessionId }),
}));
