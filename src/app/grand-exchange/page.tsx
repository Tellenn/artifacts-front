import { GrandExchangeBrowser } from "@/components/GrandExchangeBrowser";
import { ManualOrdersPanel } from "@/components/ManualOrdersPanel";
import { fetchGeReports } from "@/lib/api";
import { ManualTaskReport } from "@/types/manual-task";

export const metadata = { title: "Grand Exchange — Artifacts MMO" };

export default async function GrandExchangePage() {
  const reports: ManualTaskReport[] = await fetchGeReports().catch(() => []);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold">Grand Exchange</h1>
        <p className="mt-1 text-sm text-gray-400">
          Parcours les ventes et les demandes d&apos;achat, et consulte
          l&apos;historique de prix de l&apos;API publique.
        </p>
      </div>
      <GrandExchangeBrowser />

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
            Ordres récents
          </h2>
          <p className="text-xs text-gray-500">
            File manuelle filtrée sur la famille Grand Exchange.
          </p>
        </div>
        <ManualOrdersPanel reports={reports} />
      </section>
    </main>
  );
}
