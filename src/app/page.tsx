import { Suspense } from "react";
import { fetchAllMaps, fetchCharacters, fetchObjectives } from "@/lib/api";
import { LiveCharacterCard } from "@/components/LiveCharacterCard";
import { TasksSection } from "@/components/TasksSection";
import { HistoryDialog } from "@/components/HistoryDialog";
import { CharacterStatus } from "@/types/character";
import { ArtifactsMap } from "@/types/map";
import { buildMapLookup, getNeighborhood } from "@/lib/maps";
import { resolveTileContents } from "@/lib/tile-content";

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  searchParams: Promise<{ section?: string; history?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const params = await searchParams;

  let characters: CharacterStatus[] = [];
  let maps: ArtifactsMap[] = [];
  let objectives = new Map<string, string>();
  let error: string | null = null;

  try {
    [characters, maps] = await Promise.all([
      fetchCharacters(),
      fetchAllMaps(),
    ]);
    // Un objectif manquant ne doit jamais vider le tableau de bord.
    objectives = new Map(
      (await fetchObjectives().catch(() => [])).map((o) => [o.character, o.label]),
    );
  } catch (e) {
    error = e instanceof Error ? e.message : "Erreur inconnue";
  }

  const mapLookup = buildMapLookup(maps);
  const neighborhoods = new Map(
    characters.map((char) => [
      char.name,
      getNeighborhood(mapLookup, char.x, char.y, char.layer),
    ]),
  );
  const tileContents = await resolveTileContents(
    [...neighborhoods.values()].flat(),
  );

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold tracking-tight">⚔️ Personnages</h1>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="#taches"
              className="flex min-h-11 items-center rounded-lg border border-gray-700 px-3 text-sm text-gray-300 transition-colors hover:border-gray-500 hover:text-white"
            >
              📋 Tâches
            </a>
            <HistoryDialog initialOpen={params.history === "1"} />
          </div>
        </div>

        {error ? (
          <div className="bg-red-900/40 border border-red-700 rounded-xl p-6 text-center">
            <p className="text-red-400 font-medium">Impossible de contacter le backend</p>
            <p className="text-sm text-gray-400 mt-1">{error}</p>
            <p className="text-xs text-gray-500 mt-3">Vérifiez que le serveur tourne sur localhost:8880</p>
          </div>
        ) : characters.length === 0 ? (
          <p className="text-gray-500 text-center mt-20">Aucun personnage trouvé.</p>
        ) : (
          <div data-testid="crew-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {characters.map((char) => (
              <LiveCharacterCard
                key={char.name}
                character={char}
                objective={objectives.get(char.name)}
                neighborhood={neighborhoods.get(char.name) ?? []}
                tileContents={tileContents}
              />
            ))}
          </div>
        )}

        <Suspense
          fallback={
            <p className="rounded-xl border border-gray-800 bg-gray-900 px-4 py-6 text-center text-sm text-gray-500">
              Chargement des tâches…
            </p>
          }
        >
          <TasksSection focusOnMount={params.section === "taches"} />
        </Suspense>
      </div>
    </main>
  );
}
