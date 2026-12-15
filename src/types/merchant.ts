// Miroir de MerchantItemView / MerchantItemsView (backend,
// `GET /report/merchant-items`, camelCase) + la vue calculée côté front.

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
