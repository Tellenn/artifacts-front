"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  MerchantActionResult,
  submitMerchantBuy,
  submitMerchantSell,
} from "@/app/merchant/actions";
import { MerchantOfferView, MerchantSellOfferView } from "@/types/merchant";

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
        onChange={(event) => setQuery(event.target.value)}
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
                        <td className="py-1.5 pr-4 font-mono">{offer.code}</td>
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
                        <td className="py-1.5 pr-4 font-mono">{offer.code}</td>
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
    </div>
  );
}
