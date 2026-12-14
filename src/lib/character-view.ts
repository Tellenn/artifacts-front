import {
  ArtifactsCharacter,
  CHARACTER_META,
  CharacterRole,
  CharacterStatus,
} from "@/types/character";

/**
 * Vue normalisée pour la carte personnage : le snapshot SSE/WSS complet et le
 * `CharacterStatus` du REST n'ont pas la même forme, la carte affiche donc les
 * champs communs et masque ce que la source ne fournit pas.
 */
export interface CharacterSummary {
  name: string;
  role: CharacterRole;
  level: number;
  gold: number;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  layer: string;
  wisdom: number;
  task: string | null;
  taskType: string | null;
  taskProgress: number;
  taskTotal: number;
  inventoryUsed: number;
  inventoryMaxItems: number | null;
  xp: number | null;
  maxXp: number | null;
  haste: number | null;
  criticalStrike: number | null;
  cooldownExpiration: string | null;
}

const ROLES: CharacterRole[] = ["crafter", "fighter", "alchemist", "miner", "woodworker"];

function normalizeRole(raw: string | undefined): CharacterRole {
  const lower = raw?.toLowerCase();
  return ROLES.find((role) => role === lower) ?? "fighter";
}

function roleOf(name: string, raw: string | undefined): CharacterRole {
  return CHARACTER_META[name]?.role ?? normalizeRole(raw);
}

/** Résumé d'un `CharacterStatus` REST (champs complets absents). */
export function summaryFromStatus(status: CharacterStatus): CharacterSummary {
  return {
    name: status.name,
    role: roleOf(status.name, status.role),
    level: status.level,
    gold: status.gold,
    hp: status.hp,
    maxHp: status.maxHp,
    x: status.x,
    y: status.y,
    layer: status.layer,
    wisdom: status.wisdom,
    task: status.task || null,
    taskType: status.taskType || null,
    taskProgress: status.taskProgress,
    taskTotal: status.taskTotal,
    inventoryUsed: status.inventory.filter((slot) => slot.code !== "").length,
    inventoryMaxItems: null,
    xp: null,
    maxXp: null,
    haste: null,
    criticalStrike: null,
    cooldownExpiration: null,
  };
}

/** Résumé d'un `Character` complet (SSE ou WSS du jeu). */
export function summaryFromCharacter(character: ArtifactsCharacter): CharacterSummary {
  return {
    name: character.name,
    role: roleOf(character.name, undefined),
    level: character.level,
    gold: character.gold,
    hp: character.hp,
    maxHp: character.max_hp,
    x: character.x,
    y: character.y,
    layer: character.layer,
    wisdom: character.wisdom,
    task: character.task || null,
    taskType: character.task_type || null,
    taskProgress: character.task_progress,
    taskTotal: character.task_total,
    inventoryUsed: character.inventory?.filter((slot) => slot.code !== "").length ?? 0,
    inventoryMaxItems: character.inventory_max_items,
    xp: character.xp,
    maxXp: character.max_xp,
    haste: character.haste,
    criticalStrike: character.critical_strike,
    cooldownExpiration: character.cooldown_expiration,
  };
}

