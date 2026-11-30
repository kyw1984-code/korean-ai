import type { ConversationSession } from '../types';

export interface Correction {
  /** What the learner wrote */
  original: string;
  /** Grammar note from the tutor */
  grammar: string | null;
  /** More natural alternative, if suggested */
  better: string | null;
  score: number | null;
}

export interface SessionReport {
  turns: number;
  minutes: number;
  /** Average naturalness 0–10, null if the tutor gave no scores */
  avgScore: number | null;
  corrections: Correction[];
  /** Expressions worth saving: tutor's natural alternatives */
  phrases: string[];
  grade: 'excellent' | 'good' | 'keepGoing';
}

const FEEDBACK_MARKER = '💡 피드백:';
const PERFECT_MARKERS = ['완벽해요', 'N/A', '없음'];

function lineValue(block: string, label: string): string | null {
  const re = new RegExp(`${label}\\s*[:：]\\s*(.+)`);
  const m = block.match(re);
  if (!m) return null;
  const value = m[1].trim();
  return value.length > 0 ? value : null;
}

/**
 * Builds the end-of-conversation report from the tutor's structured feedback
 * (system prompt asks for: 문법 / 자연스러움: X/10 / 더 자연스럽게).
 */
export function buildSessionReport(session: ConversationSession, secondsElapsed?: number): SessionReport {
  const msgs = session.messages;
  const corrections: Correction[] = [];

  msgs.forEach((m, i) => {
    if (m.role !== 'assistant' || !m.content.includes(FEEDBACK_MARKER)) return;
    const prevUser = [...msgs.slice(0, i)].reverse().find((x) => x.role === 'user');
    if (!prevUser) return;
    const block = m.content.split(FEEDBACK_MARKER)[1] ?? '';
    const scoreRaw = block.match(/자연스러움\s*[:：]\s*(\d+(?:\.\d+)?)\s*\/\s*10/);
    const grammar = lineValue(block, '문법');
    const better = lineValue(block, '더 자연스럽게');
    corrections.push({
      original: prevUser.content,
      grammar: grammar && !PERFECT_MARKERS.some((p) => grammar.includes(p)) ? grammar : null,
      better: better?.replace(/^["'“]|["'”]$/g, '') ?? null,
      score: scoreRaw ? Math.min(10, Number(scoreRaw[1])) : null,
    });
  });

  const scores = corrections.map((c) => c.score).filter((s): s is number => s !== null);
  const avgScore = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null;
  const phrases = Array.from(new Set(corrections.map((c) => c.better).filter((b): b is string => !!b)));
  const minutes = secondsElapsed !== undefined
    ? Math.max(1, Math.round(secondsElapsed / 60))
    : Math.max(1, Math.round(((session.endedAt ?? Date.now()) - session.startedAt) / 60000));

  const grade: SessionReport['grade'] = avgScore === null ? 'good' : avgScore >= 8 ? 'excellent' : avgScore >= 6 ? 'good' : 'keepGoing';

  return { turns: session.turnsUsed, minutes, avgScore, corrections, phrases, grade };
}
