import { cookies } from "next/headers";
import { API_BASE } from "@/lib/backend";
import { ArtifactsCharacter, CharacterStatus } from "@/types/character";
import { API_KEY_COOKIE } from "@/lib/api-key";
import {
  BankReport,
  ItemCatalogEntry,
  ItemCondition,
  ItemCraft,
  ItemEffect,
  RecipeIngredient,
} from "@/types/bank";
import { WorkChunk, WorkProgress } from "@/types/gathering";
import { ArtifactsMap } from "@/types/map";
import { MerchantItem, MerchantItemsPage } from "@/types/merchant";
import { MonsterData, MonsterSummary, ResourceData } from "@/types/tile-content";
import { ActivityEntry } from "@/types/activity";
import { ManualTaskReport } from "@/types/manual-task";
import {
  ApiErrorView,
  CharacterObjective,
  CrewStatus,
  RaidReport,
  WorldEventsReport,
} from "@/types/report";

// `API_BASE` vit dans lib/backend.ts (API_URL runtime, fallback NEXT_PUBLIC_API_URL).

/** Erreur HTTP du backend, typée pour que les pages distinguent un 404. */
export class BackendHttpError extends Error {
  constructor(
    readonly status: number,
    statusText: string,
  ) {
    super(`Erreur API: ${status} ${statusText}`);
    this.name = "BackendHttpError";
  }
}

/**
 * GET JSON sur le backend, avec la revalidation Next demandée. Toutes les
 * lectures du backend passent par ici (`/report/*`).
 */
async function backendGet<T>(path: string, revalidate: number): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    next: { revalidate },
  });

  if (!response.ok) {
    throw new BackendHttpError(response.status, response.statusText);
  }

  return response.json();
}

// Revalidation à 60 s (et non 10 s) : chaque rendu appelle /report/characters,
// qui interroge l'API Artifacts en amont — quota 2000 req/h partagé avec le bot.
export async function fetchCharacters(): Promise<CharacterStatus[]> {
  return backendGet<CharacterStatus[]>("/report/characters", 60);
}

/**
 * Un personnage complet (même forme snake_case que le flux SSE), pour la page
 * détail. 404 (`BackendHttpError`) si le nom n'est pas dans l'équipage.
 */
export async function fetchCharacterDetail(name: string): Promise<ArtifactsCharacter> {
  return backendGet<ArtifactsCharacter>(
    `/report/characters/${encodeURIComponent(name)}`,
    10,
  );
}

export async function fetchBank(): Promise<BankReport> {
  return backendGet<BankReport>("/report/bank", 10);
}

export async function fetchGatheringTasks(): Promise<WorkChunk[]> {
  return backendGet<WorkChunk[]>("/report/queue", 10);
}

/**
 * Progression cumulée de chaque besoin en matériau (chunks terminés inclus),
 * pour que la barre des tâches de récolte ne retombe pas à zéro quand un chunk
 * se termine.
 */
export async function fetchQueueProgress(): Promise<WorkProgress[]> {
  return backendGet<WorkProgress[]>("/report/queue/progress", 10);
}

// Catalogue d'achat des marchands fixes, paginé côté backend. Revalidation
// 60 s : le backend interroge l'API Artifacts (quota partagé avec le bot).
export async function fetchMerchantItems(): Promise<MerchantItem[]> {
  const items: MerchantItem[] = [];
  let page = 1;
  let pages = 1;

  do {
    const body = await backendGet<MerchantItemsPage>(
      `/report/merchant-items?page=${page}&size=100`,
      60,
    );
    items.push(...body.items);
    pages = body.pages;
    page++;
  } while (page <= pages && page <= 50);

  return items;
}

/**
 * Historique d'activité de l'équipage (logs de compte captés par le listener
 * temps réel et stockés en base). Revalidation courte : le flux bouge en
 * continu quand les boucles tournent.
 */
export async function fetchActivityHistory(limit = 200): Promise<ActivityEntry[]> {
  return backendGet<ActivityEntry[]>(`/report/history?limit=${limit}`, 10);
}

/** État des boucles de chaque membre de l'équipage (aucune lecture jeu). */
export async function fetchCrewStatus(): Promise<CrewStatus> {
  return backendGet<CrewStatus>("/report/status", 10);
}

/** Objectif courant de chaque membre, dérivé de l'état en mémoire (#23). */
export async function fetchObjectives(): Promise<CharacterObjective[]> {
  return backendGet<CharacterObjective[]>("/report/objectives", 10);
}

/** Raid en cours (ou `run: null`), depuis l'état en mémoire du backend. */
export async function fetchRaids(): Promise<RaidReport> {
  return backendGet<RaidReport>("/report/raids", 10);
}

/** Flux d'événements monde persistés + vue dérivée des événements actifs. */
export async function fetchWorldEvents(limit = 100): Promise<WorldEventsReport> {
  return backendGet<WorldEventsReport>(`/report/events?limit=${limit}`, 10);
}

/** Journal des erreurs API persistées, les plus récentes d'abord. */
export async function fetchApiErrors(limit = 100): Promise<ApiErrorView[]> {
  return backendGet<ApiErrorView[]>(`/report/errors?limit=${limit}`, 10);
}

/** Ordres manuels récents (tous types), du plus récent au plus ancien. */
export async function fetchManualReports(): Promise<ManualTaskReport[]> {
  return backendGet<ManualTaskReport[]>("/commands/manual", 0);
}

/** Ordres Grand Exchange récents (file manuelle filtrée par famille). */
export async function fetchGeReports(): Promise<ManualTaskReport[]> {
  return backendGet<ManualTaskReport[]>("/commands/grand-exchange", 0);
}

/** Ordres d'achat marchand récents (file manuelle filtrée par famille). */
export async function fetchMerchantReports(): Promise<ManualTaskReport[]> {
  return backendGet<ManualTaskReport[]>("/commands/merchant-buy", 0);
}

/** Ordres de vente marchand récents (file manuelle filtrée par famille). */
export async function fetchMerchantSellReports(): Promise<ManualTaskReport[]> {
  return backendGet<ManualTaskReport[]>("/commands/merchant-sell", 0);
}

// L'API publique Artifacts MMO est distincte du backend : elle sert les
// données de cartes et de catalogue (statiques) sans authentification.
// Surchargeable en test pour rester hors réseau.
const ARTIFACTS_PUBLIC_API =
  process.env.ARTIFACTS_PUBLIC_API ?? "https://api.artifactsmmo.com";

/**
 * Header Authorization pour l'API Artifacts si l'utilisateur a enregistré sa
 * clé dans les Réglages (cookie navigateur, lu ici côté serveur). Les endpoints
 * publics fonctionnent sans clé — le header est un enrichissement, jamais requis.
 */
async function artifactsAuthHeaders(): Promise<Record<string, string>> {
  const key = (await cookies()).get(API_KEY_COOKIE)?.value;
  return key ? { Authorization: `Bearer ${key}` } : {};
}

interface MapsPage {
  data: ArtifactsMap[];
  pages: number;
}

/**
 * Récupère toutes les cartes du jeu (~1428, paginées par 100).
 * Cache long (1 h) : les cartes sont quasi statiques.
 * Retourne [] en cas d'erreur — la mini-carte est un enrichissement,
 * le dashboard doit s'afficher sans elle.
 */
export async function fetchAllMaps(): Promise<ArtifactsMap[]> {
  try {
    const maps: ArtifactsMap[] = [];
    let page = 1;
    let pages = 1;

    do {
      const response = await fetch(
        `${ARTIFACTS_PUBLIC_API}/maps?size=100&page=${page}`,
        { headers: await artifactsAuthHeaders(), next: { revalidate: 3600 } },
      );

      if (!response.ok) {
        throw new Error(`Erreur API maps: ${response.status} ${response.statusText}`);
      }

      const body: MapsPage = await response.json();
      maps.push(...body.data);
      pages = body.pages;
      page++;
    } while (page <= pages);

    return maps;
  } catch {
    return [];
  }
}

interface PublicItem {
  code: string;
  name: string;
  description?: string;
  type: string;
  subtype?: string;
  level: number;
  tradeable?: boolean;
  recyclable?: boolean;
  effects?: ItemEffect[] | null;
  craft?: {
    skill?: string | null;
    level?: number | null;
    items?: RecipeIngredient[];
    quantity?: number | null;
  } | null;
  conditions?: ItemCondition[] | null;
}

/**
 * Catalogue d'items du backend (`GET /report/items`, servi depuis le cache
 * Mongo partagé), indexé par code : il fournit les métadonnées (nom, type,
 * niveau…) que `/report/bank` ne renvoie pas. Revalidation 1 h : le cache
 * backend est resynchronisé au boot.
 */
export async function fetchItemCatalog(
  revalidate = 3600,
): Promise<Map<string, ItemCatalogEntry>> {
  const items = await backendGet<PublicItem[]>("/report/items", revalidate);
  const catalog = new Map<string, ItemCatalogEntry>();

  for (const item of items) {
    const craft: ItemCraft | null = item.craft
      ? {
          skill: item.craft.skill ?? "",
          level: item.craft.level ?? 0,
          items: item.craft.items ?? [],
          quantity: item.craft.quantity ?? 0,
        }
      : null;
    catalog.set(item.code, {
      code: item.code,
      name: item.name,
      description: item.description ?? "",
      type: item.type,
      subtype: item.subtype ?? "",
      level: item.level,
      tradeable: item.tradeable ?? false,
      recyclable: item.recyclable ?? false,
      effects: item.effects ?? null,
      craft,
      conditions: item.conditions ?? null,
    });
  }

  return catalog;
}

/**
 * Détail d'une ressource publique (skill, niveau, drops) pour les tooltips et
 * la page Tâches. Cache très long (24 h) : données statiques hors patch du jeu.
 * `null` en cas d'erreur — l'enrichissement n'est jamais bloquant.
 */
export async function fetchResource(code: string): Promise<ResourceData | null> {
  return fetchPublicDetail(`/resources/${code}`);
}

/** Détail d'un monstre public (niveau, HP, drops) — mêmes règles que fetchResource. */
export async function fetchMonster(code: string): Promise<MonsterData | null> {
  return fetchPublicDetail(`/monsters/${code}`);
}

interface MonstersPage {
  data: MonsterSummary[];
  pages: number;
}

/**
 * Tous les monstres du jeu, paginés par 100. Cache long (24 h) : le catalogue
 * est statique hors patch. Retourne [] en cas d'erreur — le sélecteur retombe
 * alors sur une saisie libre.
 */
export async function fetchAllMonsters(): Promise<MonsterSummary[]> {
  try {
    const monsters: MonsterSummary[] = [];
    let page = 1;
    let pages = 1;

    do {
      const response = await fetch(
        `${ARTIFACTS_PUBLIC_API}/monsters?size=100&page=${page}`,
        { headers: await artifactsAuthHeaders(), next: { revalidate: 86400 } },
      );

      if (!response.ok) {
        throw new Error(`Erreur API monsters: ${response.status} ${response.statusText}`);
      }

      const body: MonstersPage = await response.json();
      monsters.push(...body.data);
      pages = body.pages;
      page++;
    } while (page <= pages && page <= 50);

    return monsters;
  } catch {
    return [];
  }
}

async function fetchPublicDetail<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${ARTIFACTS_PUBLIC_API}${path}`, {
      headers: await artifactsAuthHeaders(),
      next: { revalidate: 86400 },
    });

    if (!response.ok) {
      return null;
    }

    const body: { data: T } = await response.json();

    // Réponse dégradée (rate limit ou erreur upstream renvoyée en 200) : la
    // mettre en cache sous forme de crash a déjà cassé /map — on la rejette.
    if (typeof body?.data !== "object" || body.data === null) {
      return null;
    }

    return body.data;
  } catch {
    return null;
  }
}
