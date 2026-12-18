/** Miroirs de `POST /advisor/crafts` (backend, camelCase). */

export interface AdvisorQuery {
  monster: string;
  character?: string;
  maxSetSize?: number;
  craftableNow?: boolean;
  seed?: number;
  /** Même overlay d'équipement que la simulation : slot → code d'item. */
  gear?: Record<string, string>;
}

/** La requête normalisée, renvoyée dans le rapport pour être reproductible. */
export interface AdvisorQueryView {
  monster: string;
  character: string;
  maxSetSize: number;
  craftableNow: boolean;
  gear: Record<string, string>;
}

/** Un matériau de la recette d'un item proposé, avec ce que la banque peut payer. */
export interface AdvisorMaterial {
  code: string;
  name: string;
  /** Unités nécessaires pour la quantité recommandée (recette × pile). */
  quantity: number;
  /** Unités en banque, plafonnées à `quantity`. */
  banked: number;
  /** `quantity − banked` (toute la quantité quand la banque est inconnue). */
  missing: number;
}

/** Un item proposé : une pièce d'équipement dans son slot, ou une pile de potions. */
export interface AdvisorItem {
  code: string;
  name: string;
  /** Le slot d'équipement, ou `potion` pour une pile de consommables. */
  slot: string;
  quantity: number;
  craftableNow: boolean;
  /** Matériaux directs de recette que la banque ne couvre pas. */
  missingMaterials: Record<string, number>;
  /** Métier de craft du catalogue, en minuscules (`weaponcrafting`, `alchemy`…), null sans recette. */
  craftSkill: string | null;
  /** Toute la recette directe, avec requis / en banque / manquant. */
  recipe: AdvisorMaterial[];
}

/** Un stuff classé avec son résultat simulé. */
export interface AdvisorRecommendation {
  rank: number;
  setSize: number;
  items: AdvisorItem[];
  battles: number;
  wins: number;
  winRate: number;
  /** Tours moyens sur les batailles GAGNÉES. */
  meanTurns: number;
}

/** Ce que la recherche a réellement couvert : un meilleur borné, pas une preuve. */
export interface AdvisorBounds {
  candidates: number;
  loadoutsSimulated: number;
  maxSetSize: number;
  truncated: boolean;
}

/** La réponse de l'advisor. */
export interface AdvisorReport {
  query: AdvisorQueryView;
  seed: number;
  /** Le stuff actuel du personnage passe-t-il déjà la porte ? */
  baselineWinnable: boolean;
  recommendations: AdvisorRecommendation[];
  /** La meilleure option non gagnante quand rien ne passe, sinon null. */
  bestAttempt: AdvisorRecommendation | null;
  bounds: AdvisorBounds;
  /** Une raison de ne pas évaluer ce combat (boss de groupe…), sinon null. */
  unsupported: string | null;
  notes: string[];
}
