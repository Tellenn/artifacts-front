"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MerchantActionResult, submitMerchantBuy } from "@/app/merchant/actions";
import { MerchantOfferView } from "@/types/merchant";

function currencyLabel(currency: string): string {
  return currency === "gold" ? "or" : currency;
}

function offerKey(offer: MerchantOfferView): string {
  return `${offer.code}-${offer.npc}`;
}

export function MerchantCatalog({ offers }: { offers: MerchantOfferView[] }) {
  const router = useRouter();
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<
    (MerchantActionResult & { code: string }) | null
  >(null);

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

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500">
              <th className="py-1.5 pr-4 font-medium">Item</th>
              <th className="py-1.5 pr-4 font-medium">Marchand</th>
              <th className="py-1.5 pr-4 font-medium">Prix / unité</th>
              <th className="py-1.5 pr-4 font-medium">En banque</th>
              <th className="py-1.5 pr-4 font-medium">Achetable</th>
              <th className="py-1.5 font-medium">Achat</th>
            </tr>
          </thead>
          <tbody>
            {offers.map((offer) => {
              const key = offerKey(offer);
              const soldOut = offer.affordable !== null && offer.affordable <= 0;
              const pending = pendingKey === key;
              return (
                <tr key={key} className="border-t border-gray-800">
                  <td className="py-1.5 pr-4 font-mono">{offer.code}</td>
                  <td className="py-1.5 pr-4 text-gray-400">{offer.npc}</td>
                  <td className="py-1.5 pr-4 font-mono text-amber-300">
                    {offer.buyPrice} {currencyLabel(offer.currency)}
                  </td>
                  <td className="py-1.5 pr-4 font-mono">
                    {offer.currencyInBank ?? "?"} {currencyLabel(offer.currency)}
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
            })}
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
    </div>
  );
}
