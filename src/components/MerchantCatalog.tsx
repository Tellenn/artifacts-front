"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  MerchantActionResult,
  submitMerchantBuy,
  submitMerchantSell,
} from "@/app/merchant/actions";
import { ItemDetailCard } from "@/components/ItemDetailCard";
import { ItemDetailPopover } from "@/components/ItemDetailPopover";
import { ItemDetailSheet } from "@/components/ItemDetailSheet";
import { useItemCatalog } from "@/hooks/use-item-catalog";
import {
  CardOpenedBy,
  CardPresentation,
  MerchantOfferView,
  MerchantSellOfferView,
} from "@/types/merchant";

function currencyLabel(currency: string): string {
  return currency === "gold" ? "or" : currency;
}

function offerKey(offer: { code: string; npc: string }): string {
  return `${offer.code}-${offer.npc}`;
}

type Tab = "buy" | "sell";

type SortKey =
  | "code"
  | "npc"
  | "buyPrice"
  | "sellPrice"
  | "currencyInBank"
  | "affordable";

interface Sort {
  key: SortKey;
  dir: 1 | -1;
}

/** Fiche ouverte : la présentation active plus la ligne et le code qu'elle décrit. */
type OpenCard = Omit<CardPresentation, "item"> & {
  code: string;
  rowKey: string;
};

function buyValue(offer: MerchantOfferView, key: SortKey): string | number | null {
  switch (key) {
    case "code":
      return offer.code;
    case "npc":
      return offer.npc;
    case "buyPrice":
      return offer.buyPrice;
    case "currencyInBank":
      return offer.currencyInBank;
    case "affordable":
      return offer.affordable;
    default:
      return null;
  }
}

function sellValue(offer: MerchantSellOfferView, key: SortKey): string | number | null {
  switch (key) {
    case "code":
      return offer.code;
    case "npc":
      return offer.npc;
    case "sellPrice":
      return offer.sellPrice;
    default:
      return null;
  }
}

function sortRows<T>(
  rows: T[],
  getValue: (row: T, key: SortKey) => string | number | null,
  sort: Sort,
): T[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const av = getValue(a.row, sort.key);
      const bv = getValue(b.row, sort.key);
      // Les valeurs inconnues (« ? ») restent toujours en fin de liste.
      if (av === null && bv !== null) return 1;
      if (bv === null && av !== null) return -1;
      let cmp = 0;
      if (typeof av === "string" && typeof bv === "string") {
        cmp = av.localeCompare(bv);
      } else if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      }
      return cmp !== 0 ? cmp * sort.dir : a.index - b.index;
    })
    .map((entry) => entry.row);
}

function matchesQuery(row: { code: string; npc: string }, query: string): boolean {
  const q = query.trim().toLowerCase();
  return (
    q === "" ||
    row.code.toLowerCase().includes(q) ||
    row.npc.toLowerCase().includes(q)
  );
}

function SortableHeader({
  label,
  active,
  dir,
  onClick,
}: {
  label: string;
  active: boolean;
  dir: 1 | -1;
  onClick: () => void;
}) {
  return (
    <th
      aria-sort={active ? (dir === 1 ? "ascending" : "descending") : "none"}
      className="py-1.5 pr-4 font-medium"
    >
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 transition-colors hover:text-gray-300 ${
          active ? "text-gray-300" : ""
        }`}
      >
        {label}
        <span className={active ? "text-gray-300" : "text-gray-700"}>
          {active ? (dir === 1 ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );
}

export function MerchantCatalog({
  offers,
  sellOffers,
}: {
  offers: MerchantOfferView[];
  sellOffers: MerchantSellOfferView[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("buy");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "code", dir: 1 });

  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<
    (MerchantActionResult & { code: string }) | null
  >(null);

  const [sellQuantities, setSellQuantities] = useState<Record<string, string>>({});
  const [sellPendingKey, setSellPendingKey] = useState<string | null>(null);
  const [sellFeedback, setSellFeedback] = useState<
    (MerchantActionResult & { code: string }) | null
  >(null);

  const titleId = useId();
  const summaryId = useId();
  const cardId = useId();
  const lastPointerType = useRef<string>("mouse");
  const suppressFocusOpen = useRef(false);
  const [card, setCard] = useState<OpenCard | null>(null);
  const codes = useMemo(
    () => [...new Set([...offers, ...sellOffers].map((offer) => offer.code))],
    [offers, sellOffers],
  );
  const itemState = useItemCatalog(codes);

  /** Ouvre la fiche d'une ligne ; la présentation dépend de la largeur et du doigt. */
  function openCard(
    trigger: HTMLElement,
    openedBy: CardOpenedBy,
    code: string,
    rowKey: string,
  ) {
    const sheet = openedBy === "touch" || window.innerWidth < 768;
    setCard({
      mode: sheet ? "sheet" : "popover",
      openedBy,
      open: true,
      craftExpanded: false,
      trigger,
      code,
      rowKey,
    });
  }

  function closeCard() {
    // La fermeture rend le focus au déclencheur : ce focus ne doit pas rouvrir
    // la fiche (une seule fois, jusqu'à la prochaine interaction).
    suppressFocusOpen.current = true;
    setCard(null);
  }

  // Une nouvelle interaction annule la suppression de focus en attente.
  useEffect(() => {
    function reset() {
      suppressFocusOpen.current = false;
    }
    document.addEventListener("pointerdown", reset);
    document.addEventListener("keydown", reset);
    return () => {
      document.removeEventListener("pointerdown", reset);
      document.removeEventListener("keydown", reset);
    };
  }, []);

  // Popover non modal : un clic ailleurs ou Échap le ferme.
  useEffect(() => {
    if (card?.mode !== "popover") return;
    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Element &&
        event.target.closest("[data-item-card-root]")
      ) {
        return;
      }
      setCard(null);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setCard(null);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [card]);

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === 1 ? -1 : 1 }
        : { key, dir: 1 },
    );
  }

  function switchTab(next: Tab) {
    setTab(next);
    // Les colonnes diffèrent d'un onglet à l'autre : tri par défaut partagé.
    setSort({ key: "code", dir: 1 });
    closeCard();
  }

  function header(label: string, key: SortKey) {
    return (
      <SortableHeader
        label={label}
        active={sort.key === key}
        dir={sort.dir}
        onClick={() => toggleSort(key)}
      />
    );
  }

  const visibleOffers = useMemo(
    () =>
      sortRows(
        offers.filter((offer) => matchesQuery(offer, query)),
        buyValue,
        sort,
      ),
    [offers, query, sort],
  );

  const visibleSellOffers = useMemo(
    () =>
      sortRows(
        sellOffers.filter((offer) => matchesQuery(offer, query)),
        sellValue,
        sort,
      ),
    [sellOffers, query, sort],
  );

  /** La cellule « Item » : un bouton qui ouvre la fiche de la ligne. */
  function itemTrigger(offer: { code: string; npc: string }) {
    const rowKey = offerKey(offer);
    const item = itemState(offer.code);
    const expanded = card?.open === true && card.rowKey === rowKey;

    return (
      <span
        data-item-card-root
        className="relative inline-flex"
        onMouseEnter={(event) => {
          const button = event.currentTarget.querySelector("button");
          if (!button || window.innerWidth < 768) return;
          if (
            !window.matchMedia("(hover: hover) and (pointer: fine)").matches
          ) {
            return;
          }
          openCard(button, "hover", offer.code, rowKey);
        }}
        onMouseLeave={() => {
          if (card?.rowKey === rowKey && card.openedBy === "hover") closeCard();
        }}
      >
        <button
          type="button"
          aria-label={
            item.entry
              ? `Détails de ${item.entry.name} (${offer.code})`
              : `Détails de ${offer.code}`
          }
          aria-expanded={expanded}
          aria-controls={expanded ? cardId : undefined}
          aria-describedby={expanded ? summaryId : undefined}
          onPointerDown={(event) => {
            lastPointerType.current = event.pointerType || "mouse";
          }}
          onFocus={(event) => {
            if (suppressFocusOpen.current) {
              suppressFocusOpen.current = false;
              return;
            }
            if (event.currentTarget.matches(":focus-visible")) {
              openCard(event.currentTarget, "focus", offer.code, rowKey);
            }
          }}
          onBlur={(event) => {
            if (
              card?.mode !== "popover" ||
              card.rowKey !== rowKey ||
              card.openedBy !== "focus"
            ) {
              return;
            }
            const next = event.relatedTarget;
            if (
              !(next instanceof Node) ||
              !event.currentTarget.parentElement?.contains(next)
            ) {
              closeCard();
            }
          }}
          onClick={(event) => {
            // Clavier : le focus a déjà ouvert la fiche.
            if (event.detail === 0) return;
            const touch = lastPointerType.current !== "mouse";
            if (!touch && window.innerWidth >= 768) return;
            if (expanded) closeCard();
            else {
              openCard(
                event.currentTarget,
                touch ? "touch" : "focus",
                offer.code,
                rowKey,
              );
            }
          }}
          className="inline-flex min-h-11 min-w-11 items-center text-left underline-offset-2 hover:text-gray-200 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400"
        >
          {offer.code}
        </button>
        {expanded && card?.mode === "popover" && card.trigger && (
          <ItemDetailPopover
            anchor={card.trigger}
            cardId={cardId}
            titleId={titleId}
          >
            <ItemDetailCard
              item={item}
              titleId={titleId}
              summaryId={summaryId}
              craftExpanded={card.craftExpanded}
              onCraftExpandedChange={(expanded) =>
                setCard((current) =>
                  current ? { ...current, craftExpanded: expanded } : current,
                )
              }
            />
          </ItemDetailPopover>
        )}
      </span>
    );
  }

  async function handleBuy(offer: MerchantOfferView) {
    const key = offerKey(offer);
    const quantity = Number(quantities[key] ?? "1");
    if (!Number.isInteger(quantity) || quantity <= 0) {
      setFeedback({
        code: offer.code,
        ok: false,
        message: "Quantité invalide (entier > 0).",
      });
      return;
    }

    setPendingKey(key);
    const outcome = await submitMerchantBuy(offer.npc, offer.code, quantity);
    setPendingKey(null);
    setFeedback({ code: offer.code, ...outcome });
    if (outcome.ok) {
      setQuantities((current) => ({ ...current, [key]: "1" }));
      // Re-rend le Server Component : soldes et quantités achetables à jour
      // (l'action invalide au préalable le cache de /merchant).
      router.refresh();
    }
  }

  async function handleSell(offer: MerchantSellOfferView) {
    const key = offerKey(offer);
    const quantity = Number(sellQuantities[key] ?? "1");
    if (!Number.isInteger(quantity) || quantity <= 0) {
      setSellFeedback({
        code: offer.code,
        ok: false,
        message: "Quantité invalide (entier > 0).",
      });
      return;
    }

    setSellPendingKey(key);
    const outcome = await submitMerchantSell(offer.npc, offer.code, quantity);
    setSellPendingKey(null);
    setSellFeedback({ code: offer.code, ...outcome });
    if (outcome.ok) {
      setSellQuantities((current) => ({ ...current, [key]: "1" }));
      router.refresh();
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1 border-b border-gray-800" role="tablist">
        {(["buy", "sell"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => switchTab(value)}
            className={`-mb-px border-b-2 px-3 py-1.5 text-sm transition-colors ${
              tab === value
                ? "border-gray-300 text-gray-100"
                : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            {value === "buy" ? `Achat (${offers.length})` : `Vente (${sellOffers.length})`}
          </button>
        ))}
      </div>

      <input
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          if (card) closeCard();
        }}
        placeholder="Rechercher un item ou un marchand…"
        aria-label="Rechercher un item ou un marchand"
        className="w-full max-w-sm rounded-lg border border-gray-700 bg-gray-950 px-3 py-1.5 text-sm focus:border-gray-500 focus:outline-none"
      />

      {tab === "buy" ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500">
                  {header("Item", "code")}
                  {header("Marchand", "npc")}
                  {header("Prix / unité", "buyPrice")}
                  {header("En banque", "currencyInBank")}
                  {header("Achetable", "affordable")}
                  <th className="py-1.5 font-medium">Achat</th>
                </tr>
              </thead>
              <tbody>
                {visibleOffers.length === 0 ? (
                  <tr className="border-t border-gray-800">
                    <td colSpan={6} className="py-3 text-gray-500">
                      {query.trim()
                        ? `Aucun item ne correspond à « ${query.trim()} ».`
                        : "Aucun marchand fixe ne propose d'item à l'achat."}
                    </td>
                  </tr>
                ) : (
                  visibleOffers.map((offer) => {
                    const key = offerKey(offer);
                    const soldOut =
                      offer.affordable !== null && offer.affordable <= 0;
                    const pending = pendingKey === key;
                    return (
                      <tr key={key} className="border-t border-gray-800">
                        <td className="py-1.5 pr-4 font-mono">
                          {itemTrigger(offer)}
                        </td>
                        <td className="py-1.5 pr-4 text-gray-400">{offer.npc}</td>
                        <td className="py-1.5 pr-4 font-mono text-amber-300">
                          {offer.buyPrice} {currencyLabel(offer.currency)}
                        </td>
                        <td className="py-1.5 pr-4 font-mono">
                          {offer.currencyInBank ?? "?"}{" "}
                          {currencyLabel(offer.currency)}
                        </td>
                        <td
                          className={`py-1.5 pr-4 font-mono ${
                            soldOut ? "text-gray-600" : "text-emerald-400"
                          }`}
                        >
                          {offer.affordable ?? "?"}
                        </td>
                        <td className="py-1.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              max={offer.affordable ?? undefined}
                              value={quantities[key] ?? "1"}
                              onChange={(event) =>
                                setQuantities((current) => ({
                                  ...current,
                                  [key]: event.target.value,
                                }))
                              }
                              disabled={soldOut}
                              aria-label={`Quantité de ${offer.code}`}
                              className="w-20 rounded-lg border border-gray-700 bg-gray-950 px-2 py-1 text-sm focus:border-gray-500 focus:outline-none disabled:opacity-40"
                            />
                            <button
                              type="button"
                              onClick={() => handleBuy(offer)}
                              disabled={soldOut || pendingKey !== null}
                              className="rounded-lg bg-gray-100 px-3 py-1 text-sm font-medium text-gray-950 transition-colors hover:bg-white disabled:opacity-40"
                            >
                              {pending ? "Envoi…" : "Acheter"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {feedback && (
            <p
              className={`text-sm ${
                feedback.ok ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {feedback.code} : {feedback.message}
            </p>
          )}
        </>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500">
                  {header("Item", "code")}
                  {header("Marchand", "npc")}
                  {header("Reprise / unité", "sellPrice")}
                  <th className="py-1.5 font-medium">Vente</th>
                </tr>
              </thead>
              <tbody>
                {visibleSellOffers.length === 0 ? (
                  <tr className="border-t border-gray-800">
                    <td colSpan={4} className="py-3 text-gray-500">
                      {query.trim()
                        ? `Aucun item ne correspond à « ${query.trim()} ».`
                        : "Aucun marchand fixe ne rachète d'item pour l'instant."}
                    </td>
                  </tr>
                ) : (
                  visibleSellOffers.map((offer) => {
                    const key = offerKey(offer);
                    const pending = sellPendingKey === key;
                    return (
                      <tr key={key} className="border-t border-gray-800">
                        <td className="py-1.5 pr-4 font-mono">
                          {itemTrigger(offer)}
                        </td>
                        <td className="py-1.5 pr-4 text-gray-400">{offer.npc}</td>
                        <td className="py-1.5 pr-4 font-mono text-amber-300">
                          {offer.sellPrice} {currencyLabel(offer.currency)}
                        </td>
                        <td className="py-1.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={1}
                              value={sellQuantities[key] ?? "1"}
                              onChange={(event) =>
                                setSellQuantities((current) => ({
                                  ...current,
                                  [key]: event.target.value,
                                }))
                              }
                              aria-label={`Quantité à vendre de ${offer.code}`}
                              className="w-20 rounded-lg border border-gray-700 bg-gray-950 px-2 py-1 text-sm focus:border-gray-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSell(offer)}
                              disabled={sellPendingKey !== null}
                              className="rounded-lg bg-gray-100 px-3 py-1 text-sm font-medium text-gray-950 transition-colors hover:bg-white disabled:opacity-40"
                            >
                              {pending ? "Envoi…" : "Vendre"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {sellFeedback && (
            <p
              className={`text-sm ${
                sellFeedback.ok ? "text-emerald-400" : "text-red-400"
              }`}
            >
              {sellFeedback.code} : {sellFeedback.message}
            </p>
          )}
        </>
      )}

      <ItemDetailSheet
        open={card?.mode === "sheet"}
        cardId={cardId}
        titleId={titleId}
        onClose={closeCard}
      >
        {card?.mode === "sheet" && (
          <ItemDetailCard
            item={itemState(card.code)}
            titleId={titleId}
            summaryId={summaryId}
            craftExpanded={card.craftExpanded}
            onCraftExpandedChange={(expanded) =>
              setCard((current) =>
                current ? { ...current, craftExpanded: expanded } : current,
              )
            }
          />
        )}
      </ItemDetailSheet>
    </div>
  );
}
