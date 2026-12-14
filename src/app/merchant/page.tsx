import { MerchantCatalog } from "@/components/MerchantCatalog";
import { ManualOrdersPanel } from "@/components/ManualOrdersPanel";
import { fetchBank, fetchMerchantItems, fetchMerchantReports } from "@/lib/api";
import { MerchantOfferView } from "@/types/merchant";
import { ManualTaskReport } from "@/types/manual-task";

export const metadata = { title: "Marchand — Artifacts MMO" };

export default async function MerchantPage() {
  let offers: MerchantOfferView[] = [];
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
  } catch {
    failed = true;
  }

  const reports: ManualTaskReport[] = await fetchMerchantReports().catch(() => []);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold">Marchand</h1>
        <p className="mt-1 text-sm text-gray-400">
          Achète directement chez un marchand fixe de la carte. Les marchands
          d&apos;événement, eux, sont gérés automatiquement.
        </p>
      </div>

      <section className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold">Catalogue des marchands fixes</h2>
        <p className="text-sm text-gray-400">
          Items achetables et leur coût. La colonne « En banque » indique le
          solde de la devise, et « Achetable » combien tu peux en prendre
          maintenant. Choisis une quantité puis clique sur « Acheter ».
        </p>

        {failed ? (
          <p className="text-sm text-red-400">Backend injoignable.</p>
        ) : offers.length === 0 ? (
          <p className="text-sm text-gray-500">
            Aucun marchand fixe ne propose d&apos;item pour l&apos;instant.
          </p>
        ) : (
          <MerchantCatalog offers={offers} />
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
            Ordres d&apos;achat récents
          </h2>
          <p className="text-xs text-gray-500">
            File manuelle filtrée sur les achats marchand.
          </p>
        </div>
        <ManualOrdersPanel reports={reports} />
      </section>
    </main>
  );
}
