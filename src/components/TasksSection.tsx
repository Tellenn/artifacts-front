import {
  fetchCharacters,
  fetchGatheringTasks,
  fetchItemCatalog,
  fetchQueueProgress,
  fetchResource,
} from "@/lib/api";
import {
  SKILL_FALLBACK_ICON,
  SKILL_ICONS,
  WorkChunk,
  WorkProgress,
} from "@/types/gathering";
import {
  CharacterStatus,
  CHARACTER_META,
  ROLE_COLORS,
} from "@/types/character";
import { TasksAnchor } from "@/components/TasksAnchor";

/** Chunks d'un même matériau, agrégés pour l'affichage. */
interface QueueGroup {
  itemCode: string;
  itemName: string;
  chunks: WorkChunk[];
  /** Unités déjà livrées, chunks terminés inclus (registre du backend). */
  delivered: number;
  /** Demande totale suivie : livré + restant. */
  total: number;
  /** Restant des chunks verrouillés : en cours de récolte, pas encore livré. */
  reserved: number;
  skill: string | null;
  /** Les objectifs finaux servis par ce matériau, agrégés. */
  goals: { code: string; name: string; quantity: number }[];
}

/** Nom lisible d'un code d'item : le catalogue, sinon le code humanisé. */
function itemName(code: string, catalog: Map<string, { name: string }>): string {
  return catalog.get(code)?.name ?? code.replaceAll("_", " ");
}

/**
 * Section Tâches de la page Personnages : file de travail de l'artisan et
 * tâche de jeu en cours de chaque personnage. Rendue sous les cartes de
 * l'équipage (le paramètre `focusOnMount` vient de `?section=taches`).
 */
export async function TasksSection({
  focusOnMount = false,
}: {
  focusOnMount?: boolean;
}) {
  let groups: QueueGroup[] = [];
  let characters: CharacterStatus[] = [];
  let error: string | null = null;

  try {
    // Les sources sont indépendantes : la file de travail reste consultable
    // même si l'API du jeu (personnages) ou le catalogue ne répond pas.
    const [queue, progress, crew, catalog] = await Promise.all([
      fetchGatheringTasks(),
      fetchQueueProgress().catch(() => [] as WorkProgress[]),
      fetchCharacters().catch(() => [] as CharacterStatus[]),
      fetchItemCatalog().catch(() => new Map()),
    ]);
    characters = crew;

    // Registre cumulatif par matériau : le backend suit chaque besoin
    // (demandeur, item, objectif) et le front agrège par item pour la carte.
    const advancedByCode = new Map<string, { delivered: number; total: number }>();
    for (const need of progress) {
      const advanced = advancedByCode.get(need.itemCode) ?? {
        delivered: 0,
        total: 0,
      };
      advanced.delivered += need.delivered;
      advanced.total += need.total;
      advancedByCode.set(need.itemCode, advanced);
    }

    const byCode = new Map<string, WorkChunk[]>();
    for (const chunk of queue) {
      const list = byCode.get(chunk.itemCode) ?? [];
      list.push(chunk);
      byCode.set(chunk.itemCode, list);
    }

    // Compétence de récolte : enrichissement via la ressource publique
    // (cachée 24 h), jamais bloquant.
    const skillEntries = await Promise.all(
      [...byCode.keys()].map(async (code) => {
        const resource = await fetchResource(code).catch(() => null);
        return [code, resource?.skill ?? null] as const;
      }),
    );
    const skillByCode = new Map(skillEntries);

    groups = [...byCode.entries()].map(([itemCode, chunks]) => {
      const goals = new Map<string, number>();
      for (const chunk of chunks) {
        if (chunk.goal) goals.set(chunk.goal, (goals.get(chunk.goal) ?? 0) + chunk.quantity);
      }
      const advanced = advancedByCode.get(itemCode);
      return {
        itemCode,
        itemName: itemName(itemCode, catalog),
        chunks,
        // Sans le registre (backend plus ancien), on retombe sur la file seule.
        delivered:
          advanced?.delivered ??
          chunks.reduce((sum, chunk) => sum + chunk.banked, 0),
        total:
          advanced?.total ??
          chunks.reduce((sum, chunk) => sum + chunk.quantity, 0),
        reserved: chunks
          .filter((chunk) => chunk.state === "LOCKED")
          .reduce((sum, chunk) => sum + (chunk.quantity - chunk.banked), 0),
        skill: skillByCode.get(itemCode) ?? null,
        goals: [...goals.entries()].map(([code, quantity]) => ({
          code,
          name: itemName(code, catalog),
          quantity,
        })),
      };
    });
  } catch (e) {
    error = e instanceof Error ? e.message : "Erreur inconnue";
  }

  return (
    <section id="taches" aria-labelledby="tasks-heading" className="scroll-mt-20 space-y-8">
      <TasksAnchor focusOnMount={focusOnMount} />
      <h2
        id="tasks-heading"
        tabIndex={-1}
        className="text-xl font-bold tracking-tight outline-none"
      >
        📋 Tâches
      </h2>

      {error ? (
        <div className="bg-red-900/40 border border-red-700 rounded-xl p-6 text-center">
          <p className="text-red-400 font-medium">
            Impossible de contacter le backend
          </p>
          <p className="text-sm text-gray-400 mt-1">{error}</p>
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <SectionHeading
              title="File de travail"
              hint="Besoin publié par l'artisan, découpé en chunks libres pris par qui peut les servir"
            />
            {groups.length === 0 ? (
              <p className="text-gray-500 text-sm bg-gray-900 border border-gray-800 rounded-xl px-4 py-6 text-center">
                La file est vide. Elle se remplit quand l&apos;artisan publie
                ses besoins en matériaux.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {groups.map((group) => (
                  <QueueGroupCard key={group.itemCode} group={group} />
                ))}
              </div>
            )}
          </section>

          {characters.length > 0 && (
            <section className="space-y-3">
              <SectionHeading
                title="Tâches de jeu"
                hint="Tâche en cours de chaque personnage (maître des tâches)"
              />
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {characters.map((char) => (
                  <GameTaskRow key={char.name} character={char} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}

interface SectionHeadingProps {
  title: string;
  hint: string;
}

function SectionHeading({ title, hint }: SectionHeadingProps) {
  return (
    <div>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-300">
        {title}
      </h3>
      <p className="text-xs text-gray-500">{hint}</p>
    </div>
  );
}

function QueueGroupCard({ group }: { group: QueueGroup }) {
  const deliveredPct = group.total > 0 ? (group.delivered / group.total) * 100 : 0;
  const reservedPct = group.total > 0 ? (group.reserved / group.total) * 100 : 0;
  const progressPct = Math.round(deliveredPct);
  const locked = group.chunks.filter((chunk) => chunk.state === "LOCKED").length;
  const goalNames = new Map(group.goals.map((goal) => [goal.code, goal.name]));

  return (
    <article className="rounded-xl bg-gray-900 border border-gray-800 p-4 space-y-3">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h4 className="font-medium capitalize truncate">
            {SKILL_ICONS[group.skill ?? ""] ?? SKILL_FALLBACK_ICON}{" "}
            {group.itemName}
          </h4>
          <p className="text-xs text-gray-500">
            {group.skill ? (
              <span className="capitalize">{group.skill}</span>
            ) : (
              <span>récolte</span>
            )}{" "}
            ·{" "}
            <span className="font-mono tabular-nums">
              {group.delivered.toLocaleString("fr-FR")} /{" "}
              {group.total.toLocaleString("fr-FR")}
            </span>{" "}
            · {group.chunks.length} chunk{group.chunks.length > 1 ? "s" : ""}
          </p>
        </div>
        <span className="font-mono text-lg tabular-nums text-gray-200 shrink-0">
          {progressPct}%
        </span>
      </header>

      {/* Barre segmentée : livré / en cours / restant */}
      <div
        className="flex h-2 w-full gap-[2px] rounded-full overflow-hidden bg-gray-950"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={group.total}
        aria-valuenow={group.delivered}
        aria-label={`Progression de ${group.itemName}`}
      >
        {deliveredPct > 0 && (
          <div
            className="bg-emerald-500 rounded-full"
            style={{ width: `${Math.min(deliveredPct, 100)}%` }}
          />
        )}
        {reservedPct > 0 && (
          <div
            className="bg-amber-500 rounded-full"
            style={{ width: `${Math.min(reservedPct, 100 - deliveredPct)}%` }}
          />
        )}
        <div className="flex-1 bg-gray-800 rounded-full" />
      </div>

      {group.goals.length > 0 && (
        <p className="text-xs text-gray-400">
          <span className="text-gray-500">Pour :</span>{" "}
          {group.goals.map((goal) => (
            <span key={goal.code} className="mr-2 whitespace-nowrap">
              {goal.name}
              <span className="text-gray-600 font-mono tabular-nums">
                {" "}
                ×{goal.quantity.toLocaleString("fr-FR")}
              </span>
            </span>
          ))}
        </p>
      )}

      <p className="text-xs text-gray-400 font-mono tabular-nums">
        <span className="text-emerald-400">
          ● {group.delivered.toLocaleString("fr-FR")} livré
        </span>
        {" · "}
        <span className="text-amber-400">
          ● {group.reserved.toLocaleString("fr-FR")} en cours ({locked})
        </span>
        {" · "}
        <span className="text-gray-500">
          ● {Math.max(group.total - group.delivered, 0).toLocaleString("fr-FR")} restant
        </span>
      </p>

      <ul className="space-y-1">
        {group.chunks.map((chunk) => (
          <li
            key={chunk.id}
            className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-gray-950/60 border border-gray-800 px-2.5 py-1.5 text-xs"
          >
            <span className="font-mono text-gray-500">#{chunk.id}</span>
            <span
              className={`rounded-full px-1.5 py-px font-medium ${
                chunk.state === "LOCKED"
                  ? "bg-amber-500/15 text-amber-300"
                  : "bg-emerald-500/15 text-emerald-300"
              }`}
            >
              {chunk.state}
            </span>
            {chunk.claimedBy ? (
              <span className="text-amber-400/80">← {chunk.claimedBy}</span>
            ) : (
              <span className="text-gray-500">libre</span>
            )}
            {chunk.goal && (
              <span className="text-gray-500 truncate">
                pour {goalNames.get(chunk.goal) ?? chunk.goal.replaceAll("_", " ")}
              </span>
            )}
            <span className="ml-auto font-mono tabular-nums text-gray-400">
              {chunk.banked}/{chunk.quantity}
            </span>
          </li>
        ))}
      </ul>

      <p className="text-[11px] text-gray-500">
        Demandé par{" "}
        <span className="text-gray-300">
          {[...new Set(group.chunks.map((chunk) => chunk.requester))].join(", ")}
        </span>
      </p>
    </article>
  );
}

function roleColorFor(characterName: string): string {
  const meta = CHARACTER_META[characterName];
  return meta ? ROLE_COLORS[meta.role] : "bg-gray-500";
}

interface GameTaskRowProps {
  character: CharacterStatus;
}

function GameTaskRow({ character }: GameTaskRowProps) {
  const hasTask = character.task !== "" && character.task != null;
  const pct =
    hasTask && character.taskTotal > 0
      ? (character.taskProgress / character.taskTotal) * 100
      : 0;

  return (
    <li className="rounded-xl bg-gray-900 border border-gray-800 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium min-w-0">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${roleColorFor(character.name)}`}
            aria-hidden
          />
          <span className="truncate">{character.name}</span>
        </p>
        {hasTask ? (
          <p className="text-xs text-gray-400 truncate">
            <span className="capitalize">
              {character.task.replaceAll("_", " ")}
            </span>
            <span className="text-gray-600"> · {character.taskType}</span>
          </p>
        ) : (
          <p className="text-xs text-gray-600">Aucune tâche</p>
        )}
      </div>
      {hasTask && (
        <div className="mt-2 flex items-center gap-2">
          <div className="h-1.5 flex-1 rounded-full bg-gray-800">
            <div
              className="h-full rounded-full bg-violet-500"
              style={{ width: `${Math.min(pct, 100)}%` }}
            />
          </div>
          <span className="font-mono text-xs text-gray-400 tabular-nums">
            {character.taskProgress}/{character.taskTotal}
          </span>
        </div>
      )}
    </li>
  );
}
