import { GrandExchangeBrowser } from "@/components/GrandExchangeBrowser";
import { ManualOrdersPanel } from "@/components/ManualOrdersPanel";
import { fetchGeReports } from "@/lib/api";
import { ManualTaskReport } from "@/types/manual-task";

/** Vue Grand Exchange de la page Échanges (données lues côté serveur). */
export async function GrandExchangeView() {
  const reports: ManualTaskReport[] = await fetchGeReports().catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Grand Exchange</h2>
        <p className="mt-1 text-sm text-gray-400">
          Parcours les ventes et les demandes d&apos;achat, et consulte
          l&apos;historique de prix de l&apos;API publique.
        </p>
      </div>

      <GrandExchangeBrowser />

      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
            Ordres récents
          </h3>
          <p className="text-xs text-gray-500">
            File manuelle filtrée sur la famille Grand Exchange.
          </p>
        </div>
        <ManualOrdersPanel reports={reports} />
      </section>
    </div>
  );
}
