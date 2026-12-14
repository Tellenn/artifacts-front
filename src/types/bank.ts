// Miroir des modèles Kotlin du backend.
// `GET /report/bank` renvoie des piles {code, quantity} ; les métadonnées de
// l'item viennent du catalogue public (GET /items) et sont jointes côté front.

/** Une pile de la banque partagée (`GET /report/bank`). */
export interface BankStack {
  code: string;
  quantity: number;
}

/** Réponse complète de `GET /report/bank` : le contenu et le solde d'or. */
export interface BankReport {
  gold: number;
  items: BankStack[];
}

/** Entrée du catalogue d'items public (GET /items), réduite aux champs utiles. */
export interface ItemCatalogEntry {
  code: string;
  name: string;
  description: string;
  type: string;
  subtype: string;
  level: number;
  tradeable: boolean;
  recyclable: boolean;
  effects: ItemEffect[] | null;
  craft: ItemCraft | null;
  conditions: ItemCondition[] | null;
}

export interface ItemEffect {
  code: string;
  value: number;
  description: string | null;
}

export interface RecipeIngredient {
  code: string;
  quantity: number;
}

export interface ItemCraft {
  skill: string;
  level: number;
  items: RecipeIngredient[];
  quantity: number;
}

export interface ItemCondition {
  code: string;
  operator: string;
  value: number;
}

export interface BankItem {
  code: string;
  name: string;
  description: string;
  type: string;
  subtype: string;
  level: number;
  tradeable: boolean;
  recyclable: boolean;
  effects: ItemEffect[] | null;
  craft: ItemCraft | null;
  conditions: ItemCondition[] | null;
  quantity: number;
}

/** Joint une pile de banque à son entrée de catalogue (fallback : le code). */
export function toBankItem(stack: BankStack, entry?: ItemCatalogEntry): BankItem {
  return {
    code: stack.code,
    name: entry?.name ?? stack.code,
    description: entry?.description ?? "",
    type: entry?.type ?? "unknown",
    subtype: entry?.subtype ?? "",
    level: entry?.level ?? 0,
    tradeable: entry?.tradeable ?? false,
    recyclable: entry?.recyclable ?? false,
    effects: entry?.effects ?? null,
    craft: entry?.craft ?? null,
    conditions: entry?.conditions ?? null,
    quantity: stack.quantity,
  };
}

/** Émoji par type d'item, pour rester dans le langage visuel emoji de l'app. */
export const ITEM_TYPE_ICONS: Record<string, string> = {
  resource: "🪨",
  consumable: "🍖",
  weapon: "⚔️",
  shield: "🛡️",
  helmet: "🪖",
  body_armor: "🥋",
  leg_armor: "👖",
  boots: "🥾",
  ring: "💍",
  amulet: "📿",
  artifact: "🏺",
  rune: "🔮",
  utility: "🧪",
  currency: "🪙",
  bag: "🎒",
};

export const ITEM_TYPE_FALLBACK_ICON = "📦";
