import { fetchCharacters, fetchManualReports } from "@/lib/api";
import { ManualOrderForm } from "@/components/ManualOrderForm";
import { ManualOrdersPanel } from "@/components/ManualOrdersPanel";
import { SimulationForm } from "@/components/SimulationForm";
import { ManualTaskReport } from "@/types/manual-task";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ordres — Artifacts MMO" };

export default async function CommandsPage() {
  // Les personnages ne servent qu'à l'override de routage : leur échec ne
  // bloque pas la file d'ordres, et inversement.
  const [charactersResult, reportsResult] = await Promise.allSettled([
    fetchCharacters(),
    fetchManualReports(),
  ]);

  const characters =
    charactersResult.status === "fulfilled"
      ? charactersResult.value.map((character) => character.name)
      : [];
  const reports: ManualTaskReport[] =
    reportsResult.status === "fulfilled" ? reportsResult.value : [];
  const error =
    reportsResult.status === "rejected"
      ? reportsResult.reason instanceof Error
        ? reportsResult.reason.message
        : "Erreur inconnue"
      : null;

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        <div>
          <h1 className="text-xl font-bold tracking-tight">🎮 Ordres</h1>
          <p className="text-xs text-gray-500">
            Voie manuelle du backend : ordres ponctuels et simulateur de combat
            local.
          </p>
        </div>

        {error && (
          <div className="bg-red-900/40 border border-red-700 rounded-xl p-6 text-center">
            <p className="text-red-400 font-medium">
              Impossible de lire la file d&apos;ordres
            </p>
            <p className="text-sm text-gray-400 mt-1">{error}</p>
          </div>
        )}

        <Section
          title="Nouvel ordre"
          hint="Mis en file pour le membre d'équipage routé (ou celui choisi)"
        >
          <ManualOrderForm characters={characters} />
        </Section>

        <Section
          title="Ordres récents"
          hint="Les 50 derniers ordres de la voie manuelle, du plus récent au plus ancien"
        >
          <ManualOrdersPanel reports={reports} />
        </Section>

        <Section
          title="Simulateur local"
          hint="Monte-Carlo du moteur de combat backend sur un personnage et un monstre"
        >
          <SimulationForm characters={characters} />
        </Section>
      </div>
    </main>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
          {title}
        </h2>
        <p className="text-xs text-gray-500">{hint}</p>
      </div>
      {children}
    </section>
  );
}
