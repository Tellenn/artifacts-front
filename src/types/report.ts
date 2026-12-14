/** Miroirs des vues du report API backend (`/report/*`, Jackson camelCase). */

// ── Statut de l'équipage ─────────────────────────────────────────────────────

export interface LoopStatus {
  name: string;
  /** Rôle de l'équipage (ex. "MINER"). */
  role: string;
  loopRunning: boolean;
  /** Objectif courant, ex. "Je récolte copper pour Renoir (0/80)" (#23). */
  objective: string;
}

export interface CrewStatus {
  characters: LoopStatus[];
}

// ── Objectifs des personnages ──────────────────────────────────────────────

/** Miroir de CharacterObjectiveView (`GET /report/objectives`, #23). */
export interface CharacterObjective {
  character: string;
  /** "MANUAL", "WORK", "RAID", "EVENT", "JOB" ou "IDLE" (ordre de priorité). */
  kind: string;
  label: string;
  /** Date ISO du dernier changement ; null pour l'objectif "Au repos". */
  updatedAt: string | null;
}

// ── Raid en cours ───────────────────────────────────────────────────────────

export interface RaidMap {
  mapId: number;
  x: number;
  y: number;
}

export interface RaidPotion {
  code: string;
  quantity: number;
}

export interface RaidRun {
  raid: string;
  raidName: string;
  boss: string;
  bossName: string;
  bossLevel: number;
  /** "PREPARING", "FIGHTING", "RESTING" ou "DONE". */
  phase: string;
  leader: string;
  participants: string[];
  ready: string[];
  rested: string[];
  fights: number;
  armedAt: string;
  target: RaidMap;
  potions: Record<string, RaidPotion[]>;
}

export interface RaidReport {
  run: RaidRun | null;
}

// ── Événements du monde ────────────────────────────────────────────────────

export interface WorldEvent {
  type: string;
  /** JSON brut du `data` de la notification. */
  payload: string;
  receivedAt: string;
}

export interface ActiveEventMap {
  mapId: number;
  x: number;
  y: number;
  layer: string;
  skin: string;
}

export interface ActiveEvent {
  name: string;
  code: string;
  map: ActiveEventMap;
  previousMap: ActiveEventMap;
  duration: number;
  expiration: string;
  createdAt: string;
}

export interface WorldEventsReport {
  events: WorldEvent[];
  activeEvents: ActiveEvent[];
}

// ── Erreurs API persistées ─────────────────────────────────────────────────

export interface ApiErrorView {
  occurredAt: string;
  method: string;
  path: string;
  params: Record<string, string>;
  /** null quand aucune réponse n'est arrivée (échec réseau). */
  statusCode: number | null;
  errorCode: number | null;
  message: string | null;
  errorData: string | null;
  requestBody: string | null;
  responseBody: string | null;
  character: string | null;
  exception: string | null;
  stackTrace: string | null;
}
