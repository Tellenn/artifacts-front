"use server";

import { revalidatePath } from "next/cache";
import { API_BASE } from "@/lib/backend";
import { fetchBank, fetchCharacterDetail, fetchItemCatalog } from "@/lib/api";
import { cancelCommand, CommandOutcome, runCommand } from "@/lib/commands";
import { ArtifactsCharacter } from "@/types/character";
import { ItemCatalogEntry } from "@/types/bank";
import { SimulationRequest, SimulationView } from "@/types/simulation";

export type ManualOrderKind =
  | "gather"
  | "fight"
  | "group-up"
  | "grind"
  | "merchant-sell";

export interface ManualOrderForm {
  kind: ManualOrderKind;
  code?: string;
  monster?: string;
  npc?: string;
  quantity?: number;
  character?: string;
}

const ORDER_PATHS: Record<ManualOrderKind, string> = {
  gather: "/commands/gather",
  fight: "/commands/fight",
  "group-up": "/commands/group-up",
  grind: "/commands/grind",
  "merchant-sell": "/commands/merchant-sell",
};

/** Met un ordre manuel en file ; le rapport initial est renvoyé sans attendre. */
export async function submitManualOrder(
  form: ManualOrderForm,
): Promise<CommandOutcome> {
  const body: Record<string, unknown> = {};
  if (form.code) body.code = form.code;
  if (form.monster) body.monster = form.monster;
  if (form.npc) body.npc = form.npc;
  if (form.quantity != null) body.quantity = form.quantity;
  if (form.character) body.character = form.character;

  const outcome = await runCommand(ORDER_PATHS[form.kind], body, 30, false);
  if (outcome.ok) revalidatePath("/commands");
  return outcome;
}

/** Annule un ordre encore en file. */
export async function cancelManualOrder(id: number): Promise<CommandOutcome> {
  const outcome = await cancelCommand(id);
  if (outcome.ok) revalidatePath("/commands");
  return outcome;
}

export interface SimulationOutcome {
  ok: boolean;
  message?: string;
  view?: SimulationView;
}

export interface BestGearOutcome {
  ok: boolean;
  message?: string;
  /** Overlay à envoyer dans `SimulationRequest.gear` (slots améliorés seulement). */
  gear?: Record<string, string>;
  /** Les pièces retenues, lisibles, pour l'affichage. */
  labels?: { slot: string; code: string; name: string }[];
}

/** Les slots d'équipement acceptés par `POST /simulation/local`, type d'item attendu. */
const GEAR_SLOTS: {
  slot: string;
  type: string;
  worn: (character: ArtifactsCharacter) => string | null;
}[] = [
  { slot: "weapon", type: "weapon", worn: (c) => c.weapon_slot },
  { slot: "rune", type: "rune", worn: (c) => c.rune_slot },
  { slot: "shield", type: "shield", worn: (c) => c.shield_slot },
  { slot: "helmet", type: "helmet", worn: (c) => c.helmet_slot },
  { slot: "body_armor", type: "body_armor", worn: (c) => c.body_armor_slot },
  { slot: "leg_armor", type: "leg_armor", worn: (c) => c.leg_armor_slot },
  { slot: "boots", type: "boots", worn: (c) => c.boots_slot },
  { slot: "ring1", type: "ring", worn: (c) => c.ring1_slot },
  { slot: "ring2", type: "ring", worn: (c) => c.ring2_slot },
  { slot: "amulet", type: "amulet", worn: (c) => c.amulet_slot },
  { slot: "artifact1", type: "artifact", worn: (c) => c.artifact1_slot },
  { slot: "artifact2", type: "artifact", worn: (c) => c.artifact2_slot },
  { slot: "artifact3", type: "artifact", worn: (c) => c.artifact3_slot },
];

/** Les effets qui comptent pour le score de combat (miroir de GearScoring.combat). */
const COMBAT_EFFECTS = new Set([
  "attack_fire", "attack_earth", "attack_water", "attack_air",
  "dmg", "dmg_fire", "dmg_earth", "dmg_water", "dmg_air",
  "res_fire", "res_earth", "res_water", "res_air",
  "hp", "haste", "critical_strike",
]);

function combatScore(item: ItemCatalogEntry | undefined): number {
  return (item?.effects ?? [])
    .filter((effect) => COMBAT_EFFECTS.has(effect.code))
    .reduce((sum, effect) => sum + effect.value, 0);
}

/**
 * Calcule l'overlay d'équipement « meilleur stuff de combat disponible en
 * banque » pour un personnage : par slot, la meilleure pièce du bon type,
 * de niveau ≤ celui du personnage, en tenant compte du stock (deux anneaux).
 * Ne renvoie que les slots qui battent ce qui est déjà porté.
 */
export async function bestGearOverlay(characterName: string): Promise<BestGearOutcome> {
  try {
    const [character, bank, catalog] = await Promise.all([
      fetchCharacterDetail(characterName),
      fetchBank(),
      fetchItemCatalog(),
    ]);

    const used = new Map<string, number>();
    const gear: Record<string, string> = {};
    const labels: { slot: string; code: string; name: string }[] = [];

    for (const { slot, type, worn } of GEAR_SLOTS) {
      const wornCode = worn(character);
      const wornScore = wornCode ? combatScore(catalog.get(wornCode)) : 0;

      let best: ItemCatalogEntry | undefined;
      for (const stack of bank.items) {
        const item = catalog.get(stack.code);
        if (!item || item.type !== type || item.level > character.level) continue;
        if (stack.quantity - (used.get(item.code) ?? 0) <= 0) continue;
        if (!best || combatScore(item) > combatScore(best)) best = item;
      }

      if (best && combatScore(best) > wornScore) {
        gear[slot] = best.code;
        labels.push({ slot, code: best.code, name: best.name });
        used.set(best.code, (used.get(best.code) ?? 0) + 1);
      }
    }

    return { ok: true, gear, labels };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? `Stuff impossible : ${error.message}`
          : "Stuff impossible : erreur inconnue.",
    };
  }
}

/** Lance une simulation Monte-Carlo locale (`POST /simulation/local`). */
export async function runSimulation(
  request: SimulationRequest,
): Promise<SimulationOutcome> {
  try {
    const response = await fetch(`${API_BASE}/simulation/local`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      cache: "no-store",
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        detail?: unknown;
        message?: unknown;
        error?: unknown;
      } | null;
      const detail = payload?.detail ?? payload?.message ?? payload?.error;
      return {
        ok: false,
        message:
          typeof detail === "string" ? detail : `Refusé (${response.status}).`,
      };
    }

    return { ok: true, view: await response.json() };
  } catch {
    return { ok: false, message: "Backend injoignable." };
  }
}
