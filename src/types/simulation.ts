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

/** D'où vient l'item d'un slot simulé (`LoadoutSource`). */
export type LoadoutSource = "WORN" | "OVERLAY";

/** Un slot d'équipement du stuff réellement simulé. */
export interface LoadoutSlot {
  slot: string;
  /** Code de l'item, null quand le slot est vide. */
  code: string | null;
  name: string | null;
  source: LoadoutSource;
}

/** Une pile de potions avec laquelle les batailles sont parties. */
export interface PotionStack {
  code: string;
  name: string;
  quantity: number;
}

/** Ce que le moteur a réellement combattu : les 13 slots + les potions. */
export interface SimulationLoadout {
  slots: LoadoutSlot[];
  potions: PotionStack[];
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
  /** Le stuff que le moteur a réellement porté, slot par slot. */
  loadout: SimulationLoadout;
}

/** Miroirs de `POST /simulation/gear-plan` (backend, camelCase). */

/** Une pièce de banque (ou portée) classée contre le monstre. */
export interface GearOption {
  code: string;
  name: string;
  level: number;
  /** Score de combat contre le monstre (`GearScoring.combatAgainst`). */
  score: number;
  /** Unités en banque (0 pour ce qui est porté). */
  stock: number;
}

/** Un slot du plan : ce qui est porté, ce que la banque offre, le meilleur choix. */
export interface GearSlotPlan {
  slot: string;
  /** Type d'item attendu dans ce slot. */
  type: string;
  worn: GearOption | null;
  options: GearOption[];
  /** Meilleur code strictement au-dessus du porté (stock respecté), sinon null. */
  best: string | null;
}

/** Le plan read-only de `POST /simulation/gear-plan`. */
export interface GearPlan {
  character: string;
  monster: string;
  monsterName: string;
  /** false quand la banque est illisible : seuls les items portés sont renvoyés. */
  bankKnown: boolean;
  slots: GearSlotPlan[];
}
