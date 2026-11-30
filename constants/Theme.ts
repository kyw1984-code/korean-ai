/**
 * Design tokens for the premium UI (1.1.0).
 * Colors live in Colors.ts; this file holds gradients, spacing, radius,
 * typography and elevation so every screen shares one visual language.
 */
export const Gradients = {
  /** Brand hero: sky blue → indigo → violet */
  brand: ['#1CB0F6', '#4F6BFF', '#7B5CFF'] as const,
  /** Pro / premium: warm gold */
  gold: ['#F7D774', '#F0B43C', '#E08A1E'] as const,
  /** Success / goal reached */
  success: ['#34D399', '#10B981'] as const,
  /** Streak flame */
  flame: ['#FFB347', '#FF6B3D'] as const,
  /** Subtle card sheen for dark mode */
  darkCard: ['#1A1A2E', '#12121F'] as const,
  /** Subtle card sheen for light mode */
  lightCard: ['#FFFFFF', '#F7F8FD'] as const,
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

export const Radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  pill: 999,
} as const;

export const Typography = {
  display: { fontSize: 30, fontWeight: '800' as const, letterSpacing: -0.8 },
  title: { fontSize: 22, fontWeight: '800' as const, letterSpacing: -0.5 },
  headline: { fontSize: 17, fontWeight: '700' as const, letterSpacing: -0.3 },
  body: { fontSize: 15, fontWeight: '500' as const, letterSpacing: -0.1 },
  caption: { fontSize: 12, fontWeight: '600' as const, letterSpacing: 0.2 },
  overline: { fontSize: 11, fontWeight: '700' as const, letterSpacing: 1.4 },
} as const;

/** Soft, layered shadow — premium cards float rather than outline. */
export function elevation(isDark: boolean, level: 1 | 2 | 3 = 1) {
  if (isDark) {
    return { shadowColor: '#000', shadowOffset: { width: 0, height: 6 * level }, shadowOpacity: 0.35, shadowRadius: 10 * level, elevation: 2 * level };
  }
  return { shadowColor: '#1B2559', shadowOffset: { width: 0, height: 4 * level }, shadowOpacity: 0.07 + 0.02 * level, shadowRadius: 10 * level, elevation: 2 * level };
}

/** Daily goal options (minutes) offered in Settings. */
export const DAILY_GOAL_OPTIONS = [5, 10, 15, 20] as const;
export const DEFAULT_DAILY_GOAL_MINUTES = 10;
