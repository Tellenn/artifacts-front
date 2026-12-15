// Miroir de WorkChunkView (backend, `GET /report/queue`, camelCase).
// La file de travail est un pool libre de chunks : chaque chunk est une tranche
// d'un besoin en matériau, prise (verrouillée) par qui peut la servir.

export interface WorkChunk {
  id: number;
  /** Le personnage (artisan) qui a publié le besoin. */
  requester: string;
  itemCode: string;
  quantity: number;
  /** L'item final que ce matériau sert (le craft de tête), null si inconnu. */
  goal: string | null;
  /** Unités déjà banquées par le claimer — progression live. */
  banked: number;
  /** "OPEN" ou "LOCKED". */
  state: "OPEN" | "LOCKED";
  /** Le verrou : le récolteur qui travaille ce chunk, null tant qu'il est ouvert. */
  claimedBy: string | null;
}

/** Émoji par compétence de récolte. */
export const SKILL_ICONS: Record<string, string> = {
  mining: "⛏️",
  woodcutting: "🪓",
  fishing: "🎣",
  alchemy: "🧪",
};

export const SKILL_FALLBACK_ICON: string = "🧺";
