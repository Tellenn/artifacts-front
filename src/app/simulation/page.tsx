import { fetchAllMonsters, fetchCharacters } from "@/lib/api";
import { SimulationForm } from "@/components/SimulationForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Simulation — Artifacts MMO" };

export default async function SimulationPage() {
  // Les deux listes ne servent qu'aux sélecteurs : leur échec ne bloque pas la
  // page (personnages vides, monstres en saisie libre).
  const [characters, monsters] = await Promise.all([
    fetchCharacters()
      .then((crew) => crew.map((character) => character.name))
      .catch(() => [] as string[]),
    fetchAllMonsters(),
  ]);

  monsters.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            ⚔️ Simulation de combat
          </h1>
          <p className="text-xs text-gray-500">
            Monte-Carlo du moteur de combat backend : un personnage contre un
            monstre, sur N batailles. Aucune action de jeu n&apos;est envoyée.
          </p>
        </div>

        <section className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 sm:p-6">
          <SimulationForm characters={characters} monsters={monsters} />
        </section>
      </div>
    </main>
  );
}
