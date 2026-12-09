import { fetchActivityHistory } from "@/lib/api";
import {
  ACTIVITY_FALLBACK_ICON,
  ACTIVITY_ICONS,
  ActivityEntry,
} from "@/types/activity";
import { CHARACTER_META, ROLE_COLORS } from "@/types/character";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  let entries: ActivityEntry[] = [];
  let error: string | null = null;

  try {
    entries = await fetchActivityHistory();
  } catch (e) {
    error = e instanceof Error ? e.message : "Erreur inconnue";
  }

  // Regroupement par personnage, en préservant l'ordre du flux (du plus récent au plus ancien).
  const byCharacter = new Map<string, ActivityEntry[]>();
  for (const entry of entries) {
    const list = byCharacter.get(entry.character) ?? [];
    list.push(entry);
    byCharacter.set(entry.character, list);
  }

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight">📜 Historique</h1>
          <p className="text-xs text-gray-500">
            Activité récente de l&apos;équipage, captée en temps réel
            {entries.length > 0 && ` (${entries.length} entrées)`}
          </p>
        </div>

        {error ? (
          <div className="bg-red-900/40 border border-red-700 rounded-xl p-6 text-center">
            <p className="text-red-400 font-medium">
              Impossible de contacter le backend
            </p>
            <p className="text-sm text-gray-400 mt-1">{error}</p>
          </div>
        ) : entries.length === 0 ? (
          <p className="text-gray-500 text-sm bg-gray-900 border border-gray-800 rounded-xl px-4 py-6 text-center">
            Aucune activité enregistrée pour l&apos;instant.
          </p>
        ) : (
          [...byCharacter.entries()].map(([character, activities]) => (
            <section key={character} className="space-y-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-gray-300">
                <span
                  className={`h-2 w-2 rounded-full ${roleColorFor(character)}`}
                  aria-hidden
                />
                {character}
                <span className="text-xs font-normal text-gray-500">
                  {activities.length}
                </span>
              </h2>
              <ul className="rounded-xl bg-gray-900 border border-gray-800 divide-y divide-gray-800 overflow-hidden">
                {activities.map((entry, index) => (
                  <li
                    key={`${entry.receivedAt}-${index}`}
                    className="flex items-start gap-3 px-4 py-2 text-sm"
                  >
                    <span className="shrink-0" aria-hidden>
                      {ACTIVITY_ICONS[entry.type] ?? ACTIVITY_FALLBACK_ICON}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="text-gray-200">{entry.description}</span>
                      <span className="ml-2 text-xs text-gray-500">
                        {entry.type.replaceAll("_", " ")}
                      </span>
                    </span>
                    <time
                      className="shrink-0 font-mono text-xs text-gray-500 tabular-nums"
                      dateTime={entry.createdAt}
                    >
                      {timeOf(entry.createdAt)}
                    </time>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </main>
  );
}

function roleColorFor(characterName: string): string {
  const meta = CHARACTER_META[characterName];
  return meta ? ROLE_COLORS[meta.role] : "bg-gray-500";
}

/** L'heure locale HH:MM:SS d'un horodatage ISO ; la valeur brute si illisible. */
function timeOf(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
}
