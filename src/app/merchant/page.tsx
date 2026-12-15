import { MerchantCatalog } from "@/components/MerchantCatalog";
import { ManualOrdersPanel } from "@/components/ManualOrdersPanel";
import {
  fetchBank,
  fetchMerchantItems,
  fetchMerchantReports,
  fetchMerchantSellReports,
} from "@/lib/api";
import { MerchantOfferView, MerchantSellOfferView } from "@/types/merchant";
import { ManualTaskReport } from "@/types/manual-task";

export const metadata = { title: "Marchand — Artifacts MMO" };

export default async function MerchantPage() {
  let offers: MerchantOfferView[] = [];
  let sellOffers: MerchantSellOfferView[] = [];
  let failed = false;
  try {
    const [items, bank] = await Promise.all([
      fetchMerchantItems(),
      fetchBank().catch(() => null),
    ]);
    const balances = new Map(
      (bank?.items ?? []).map((stack) => [stack.code, stack.quantity]),
    );

    offers = items.flatMap((item) => {
      if (item.buyPrice === null) return [];
      const currencyInBank =
        item.currency === "gold"
          ? bank?.gold ?? null
          : balances.get(item.currency) ?? 0;
      const affordable =
        currencyInBank === null
          ? null
          : Math.floor(currencyInBank / item.buyPrice);
      return [{ ...item, buyPrice: item.buyPrice, currencyInBank, affordable }];
    });

    sellOffers = items.flatMap((item) =>
      item.sellPrice === null ? [] : [{ ...item, sellPrice: item.sellPrice }],
    );
  } catch {
    failed = true;
  }

  const reports: ManualTaskReport[] = await Promise.all([
    fetchMerchantReports().catch(() => []),
    fetchMerchantSellReports().catch(() => []),
  ]).then(([buys, sells]) => [...buys, ...sells].sort((a, b) => b.id - a.id));

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold">Marchand</h1>
        <p className="mt-1 text-sm text-gray-400">
          Achète et vends directement chez un marchand fixe de la carte. Les
          marchands d&apos;événement, eux, sont gérés automatiquement.
        </p>
      </div>

      <section className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold">Catalogue des marchands fixes</h2>
        <p className="text-sm text-gray-400">
          Achète ou vends directement chez les marchands fixes de la carte.
          L&apos;onglet « Achat » liste ce qu&apos;ils vendent (avec ton solde de
          devise et ce que tu peux te payer) ; l&apos;onglet « Vente » liste ce
          qu&apos;ils rachètent et à quel prix.
        </p>

        {failed ? (
          <p className="text-sm text-red-400">Backend injoignable.</p>
        ) : offers.length === 0 && sellOffers.length === 0 ? (
          <p className="text-sm text-gray-500">
            Aucun marchand fixe ne propose d&apos;item pour l&apos;instant.
          </p>
        ) : (
          <MerchantCatalog offers={offers} sellOffers={sellOffers} />
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
            Ordres marchand récents
          </h2>
          <p className="text-xs text-gray-500">
            Achats et ventes passés par la file manuelle.
          </p>
        </div>
        <ManualOrdersPanel reports={reports} />
      </section>
    </main>
  );
}
