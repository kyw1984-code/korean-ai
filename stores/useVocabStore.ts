import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface VocabEntry {
  id: string;
  korean: string;
  note: string;
  scenarioId: string;
  savedAt: number;
  /** Leitner box (0 = new). Optional for entries saved before reviews existed. */
  box?: number;
  /** Next review time (ms). Missing = due now. */
  dueAt?: number;
}

/** Days until next review per Leitner box. */
const BOX_INTERVAL_DAYS = [0, 1, 3, 7, 14, 30, 60];
const DAY_MS = 24 * 60 * 60 * 1000;

export function isDue(entry: VocabEntry, now: number = Date.now()): boolean {
  return (entry.dueAt ?? 0) <= now;
}

interface VocabState {
  entries: VocabEntry[];
  saveWord: (korean: string, note: string, scenarioId: string) => void;
  removeWord: (id: string) => void;
  hasWord: (korean: string) => boolean;
  /** Spaced repetition: remembered → next box, forgot → back to box 1 (due tomorrow). */
  reviewWord: (id: string, remembered: boolean) => void;
}

export const useVocabStore = create<VocabState>()(
  persist(
    (set, get) => ({
      entries: [],

      saveWord: (korean, note, scenarioId) => {
        if (get().hasWord(korean)) return;
        const entry: VocabEntry = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
          korean,
          note,
          scenarioId,
          savedAt: Date.now(),
          box: 0,
          dueAt: Date.now() + DAY_MS, // first review the next day
        };
        set((s) => ({ entries: [entry, ...s.entries] }));
      },

      removeWord: (id) => set((s) => ({
        entries: s.entries.filter((e) => e.id !== id),
      })),

      hasWord: (korean) => get().entries.some((e) => e.korean === korean),

      reviewWord: (id, remembered) => set((s) => ({
        entries: s.entries.map((e) => {
          if (e.id !== id) return e;
          const box = remembered ? Math.min((e.box ?? 0) + 1, BOX_INTERVAL_DAYS.length - 1) : 1;
          return { ...e, box, dueAt: Date.now() + BOX_INTERVAL_DAYS[box] * DAY_MS };
        }),
      })),
    }),
    {
      name: 'vocab-store',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);
