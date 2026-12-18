/** Miroir des DTO de la voie manuelle du backend (`/commands`, camelCase). */

/** Les types d'ordre manuels (`ManualOrder`). */
export type ManualOrder =
  | "GATHER"
  | "FIGHT"
  | "GROUP_UP"
  | "GRIND"
  | "MERCHANT_SELL"
  | "MERCHANT_BUY"
  | "GRAND_EXCHANGE"
  | "CRAFT";

/** Où en est un ordre manuel (`ManualTaskState`). */
export type ManualTaskState =
  | "QUEUED"
  | "RUNNING"
  /** Matériaux délégués à l'équipage : l'ordre réessaiera à une prochaine passe. */
  | "WAITING"
  | "DONE"
  | "FAILED"
  | "CANCELLED";

/** Les cinq actions Grand Exchange (`GeAction`). */
export type GeAction = "BUY" | "FILL" | "CREATE_BUY" | "CREATE_SELL" | "CANCEL";

/** Corps commun à tous les ordres (`ManualCommand`) : chaque ordre lit ses champs. */
export interface ManualCommand {
  code?: string | null;
  monster?: string | null;
  npc?: string | null;
  quantity?: number | null;
  character?: string | null;
  action?: GeAction | null;
  orderId?: string | null;
  price?: number | null;
}

/** Rapport d'un ordre manuel (`ManualTaskReport`). */
export interface ManualTaskReport {
  id: number;
  order: ManualOrder;
  command: ManualCommand;
  /** Le membre d'équipage à qui l'ordre a été routé. */
  runner: string;
  state: ManualTaskState;
  submittedAt: string;
  finishedAt?: string | null;
  /** Résumé du résultat si succès, cause de l'échec sinon. */
  detail?: string | null;
}
