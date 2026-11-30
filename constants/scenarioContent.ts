import content from './scenarioContent.json';

export interface KeyPhrase {
  ko: string;
  romanization: string;
  en: string;
}

export interface ScenarioContent {
  /** AI tutor's roleplay role (Korean) */
  role: string;
  roleEn: string;
  /** One-line scene description (English) */
  setting: string;
  /** Three goals for the learner (English) */
  missions: string[];
  phrases: KeyPhrase[];
  /** Cultural / etiquette tip (English) */
  tip: string;
}

const CONTENT = content as Record<string, ScenarioContent>;

/**
 * Briefing content for a scenario. Source of truth: scenarioContent.json
 * (copied to api-server/data/ by scripts/sync-scenario-content.js so the
 * server prompt uses the same role and missions).
 */
export function getScenarioContent(scenarioId: string): ScenarioContent | null {
  return CONTENT[scenarioId] ?? null;
}
