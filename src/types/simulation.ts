/** Miroirs de `POST /simulation/local` (backend, camelCase). */

export interface SimulationRequest {
  character: string;
  monster: string;
  runs?: number;
  seed?: number;
  includeLogs?: boolean;
  /** Overlay d'équipement : slot (wire name) → code d'item. */
  gear?: Record<string, string>;
}

export interface SampleBattle {
  won: boolean;
  turns: number;
  hpLeft: number;
  consumablesTaken: number;
  xp: number;
  gold: number;
  drops: Record<string, number>;
  /** Narration tour par tour ; vide sans `includeLogs`. */
  log: string[];
}

export interface SimulationView {
  characterName: string;
  monsterName: string;
  battles: number;
  wins: number;
  losses: number;
  /** Taux de victoire en pourcentage (0–100). */
  winRate: number;
  hpLeftLowest: number;
  hpLeftMean: number;
  hpLeftHighest: number;
  /** Tours moyens sur les batailles gagnées. */
  turnsToWinMean: number;
  consumablesTaken: number;
  executionMillis: number;
  xpMean: number;
  goldMean: number;
  drops: Record<string, number>;
  sampleBattle: SampleBattle;
}
