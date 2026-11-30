import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { UserProfile, UsageRecord } from '../types';
import { DEFAULT_DAILY_GOAL_MINUTES } from '../constants/Theme';

/** Local-date key (YYYY-MM-DD). toISOString() is UTC and would reset limits mid-day in Asia/US. */
export function getTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function generateDeviceId(): string {
  return `device_${Date.now()}_${Math.random().toString(36).slice(2)}`;
}

interface UserState {
  profile: UserProfile | null;
  usageToday: UsageRecord;
  isOnboarded: boolean;
  /** Daily practice goal in minutes (goal ring on Home). */
  dailyGoalMinutes: number;
  /** Local-date keys (YYYY-MM-DD) of days with practice, newest last, max 120. */
  practiceDays: string[];

  setDailyGoal: (minutes: number) => void;
  initProfile: () => void;
  setLevel: (level: UserProfile['level']) => void;
  addMinutesUsed: (minutes: number) => void;
  addAdWatched: () => void;
  incrementSessions: () => void;
  recordPracticeDay: () => void;
  completeOnboarding: () => void;
}

const defaultUsage = (): UsageRecord => ({
  date: getTodayKey(),
  minutesUsed: 0,
  adsWatched: 0,
  sessionsCompleted: 0,
});

/** Today's usage, rolling over to a fresh record when the day has changed. */
export function currentUsage(usage: UsageRecord): UsageRecord {
  return usage.date === getTodayKey() ? usage : defaultUsage();
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      profile: null,
      usageToday: defaultUsage(),
      isOnboarded: false,
      dailyGoalMinutes: DEFAULT_DAILY_GOAL_MINUTES,
      practiceDays: [],

      setDailyGoal: (minutes) => set({ dailyGoalMinutes: minutes }),

      initProfile: () => {
        const { profile } = get();
        if (!profile) {
          set({
            profile: {
              id: generateDeviceId(),
              deviceId: generateDeviceId(),
              level: 'beginner',
              createdAt: Date.now(),
              streakDays: 0,
              lastPracticeDate: null,
            },
          });
        } else if (profile != null && !('streakDays' in (profile as UserProfile))) {
          const p = profile as UserProfile;
          set({ profile: { ...p, streakDays: 0, lastPracticeDate: null } });
        }
        // Reset daily usage if it's a new day
        const usage = get().usageToday;
        if (usage.date !== getTodayKey()) {
          set({ usageToday: defaultUsage() });
        }
      },

      setLevel: (level) => set((s) => ({
        profile: s.profile ? { ...s.profile, level } : s.profile,
      })),

      addMinutesUsed: (minutes) => set((s) => {
        const u = currentUsage(s.usageToday);
        return { usageToday: { ...u, minutesUsed: u.minutesUsed + minutes } };
      }),

      addAdWatched: () => set((s) => {
        const u = currentUsage(s.usageToday);
        return { usageToday: { ...u, adsWatched: u.adsWatched + 1 } };
      }),

      incrementSessions: () => set((s) => {
        const u = currentUsage(s.usageToday);
        return { usageToday: { ...u, sessionsCompleted: u.sessionsCompleted + 1 } };
      }),

      recordPracticeDay: () => {
        const { profile, practiceDays } = get();
        if (!profile) return;
        const today = getTodayKey();
        if (!practiceDays.includes(today)) {
          set({ practiceDays: [...practiceDays, today].slice(-120) });
        }
        if (profile.lastPracticeDate === today) return;

        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayKey = getTodayKey(yesterday);
        const isConsecutive = profile.lastPracticeDate === yesterdayKey;

        set({
          profile: {
            ...profile,
            streakDays: isConsecutive ? profile.streakDays + 1 : 1,
            lastPracticeDate: today,
          },
        });
      },

      completeOnboarding: () => set({ isOnboarded: true }),
    }),
    {
      name: 'user-store',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
