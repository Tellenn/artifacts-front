import { MerchantCatalog } from "@/components/MerchantCatalog";
import { fetchMerchantOffers } from "@/lib/api";
import { MerchantOffer } from "@/types/merchant";

export const metadata = { title: "Marchand — Artifacts MMO" };

export default async function MerchantPage() {
  let offers: MerchantOffer[] = [];
  let failed = false;
  try {
    offers = await fetchMerchantOffers();
  } catch {
    failed = true;
  }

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
    </main>
  );
}
