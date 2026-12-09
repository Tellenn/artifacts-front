/** Une entrée de l'historique d'activité de l'équipage (`GET /report/history`). */
export interface ActivityEntry {
  character: string;
  /** Type d'action, ex. "gathering" ou "deposit_item". */
  type: string;
  description: string;
  /** Horodatage du jeu (ISO-8601). */
  createdAt: string;
  /** Horodatage de réception par le listener temps réel (ISO). */
  receivedAt: string;
}

/** Icône par famille d'action, avec un fallback pour les types inconnus. */
export const ACTIVITY_ICONS: Record<string, string> = {
  movement: "🚶",
  transition: "🪜",
  gathering: "⛏️",
  crafting: "🔨",
  fight: "⚔️",
  multi_fight: "⚔️",
  raid_fight: "🐉",
  rest: "😴",
  deposit_item: "🏦",
  withdraw_item: "🏦",
  deposit_gold: "💰",
  withdraw_gold: "💰",
  equip: "🛡️",
  unequip: "🛡️",
  new_task: "📋",
  task_completed: "📋",
  task_cancelled: "📋",
  task_exchange: "📋",
  task_trade: "📋",
  use: "🧪",
  recycling: "♻️",
};

export const ACTIVITY_FALLBACK_ICON = "•";
