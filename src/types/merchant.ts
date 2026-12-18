// Miroir de MerchantItemView / MerchantItemsView (backend,
// `GET /report/merchant-items`, camelCase) + la vue calculée côté front.

import type { ItemCatalogEntry } from "@/types/bank";

/** Une annonce NPC : ce que `npc` vend/achète pour `code`, en `currency`. */
export interface MerchantItem {
  code: string;
  npc: string;
  currency: string;
  buyPrice: number | null;
  sellPrice: number | null;
}

/** Une page d'annonces (`GET /report/merchant-items?page=&size=`). */
export interface MerchantItemsPage {
  items: MerchantItem[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

/**
 * Annonce enrichie pour l'UI : le solde de la devise en banque et le nombre
 * d'exemplaires finançables. `null` quand le solde n'est pas connaissable
 * (l'or n'est pas exposé par `/report/bank` aujourd'hui).
 */
export interface MerchantOfferView extends MerchantItem {
  buyPrice: number;
  currencyInBank: number | null;
  affordable: number | null;
}

/** Annonce de rachat pour l'UI : le prix auquel le marchand reprend l'item. */
export interface MerchantSellOfferView extends MerchantItem {
  sellPrice: number;
}

/** État de résolution du catalogue pour un code d'objet. */
export type ItemDetailStatus = "loading" | "ready" | "unavailable";

/**
 * La fiche d'un code : son état de résolution et, quand il est connu, son
 * entrée de catalogue. `code` est toujours présent pour nommer l'état
 * « détails indisponibles ».
 */
export interface ItemDetailState {
  status: ItemDetailStatus;
  entry: ItemCatalogEntry | null;
  code: string;
}

/** Ce qui a ouvert la fiche : survol, focus clavier ou toucher. */
export type CardOpenedBy = "hover" | "focus" | "touch";

/** Présentation active : popover ancré sur pointeur, feuille sur téléphone/tactile. */
export type CardMode = "popover" | "sheet";

/** L'état visible de la fiche d'objet (une seule fiche ouverte à la fois). */
export interface CardPresentation {
  mode: CardMode;
  openedBy: CardOpenedBy;
  open: boolean;
  item: ItemDetailState;
  craftExpanded: boolean;
  trigger: HTMLElement | null;
}
