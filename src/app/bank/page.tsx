import { fetchBank, fetchItemCatalog } from "@/lib/api";
import { BankBrowser } from "@/components/BankBrowser";
import { BankItem, toBankItem } from "@/types/bank";

export const dynamic = "force-dynamic";

export default async function BankPage() {
  let items: BankItem[] = [];
  let gold = 0;
  let error: string | null = null;

  try {
    // Les piles et l'or viennent du backend local ; les métadonnées du
    // catalogue (cache Mongo côté backend) sont un enrichissement.
    const [bank, catalog] = await Promise.all([
      fetchBank(),
      fetchItemCatalog().catch(() => new Map()),
    ]);
    items = bank.items.map((stack) => toBankItem(stack, catalog.get(stack.code)));
    gold = bank.gold;
  } catch (e) {
    error = e instanceof Error ? e.message : "Erreur inconnue";
  }

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl font-bold tracking-tight">🏦 Banque</h1>
          {!error && (
            <p className="text-xs text-gray-500">
              <span className="text-amber-400 font-mono tabular-nums">
                {gold.toLocaleString("fr-FR")} or
              </span>{" "}
              · {items.length} piles ·{" "}
              {items
                .reduce((sum, item) => sum + item.quantity, 0)
                .toLocaleString("fr-FR")}{" "}
              unités
            </p>
          )}
        </div>

        {error ? (
          <div className="bg-red-900/40 border border-red-700 rounded-xl p-6 text-center">
            <p className="text-red-400 font-medium">
              Impossible de contacter le backend
            </p>
            <p className="text-sm text-gray-400 mt-1">{error}</p>
          </div>
        ) : (
          <BankBrowser items={items} />
        )}
      </div>
    </main>
  );
}
