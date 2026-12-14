import {
  fetchApiErrors,
  fetchCrewStatus,
  fetchRaids,
  fetchWorldEvents,
} from "@/lib/api";
import {
  ActiveEvent,
  ApiErrorView,
  CrewStatus,
  RaidReport,
  RaidRun,
  WorldEventsReport,
  WorldEvent,
} from "@/types/report";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ops — Artifacts MMO" };

type Loaded<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

function loaded<T>(result: PromiseSettledResult<T>): Loaded<T> {
  return result.status === "fulfilled"
    ? { ok: true, value: result.value }
    : {
        ok: false,
        error:
          result.reason instanceof Error
            ? result.reason.message
            : "Erreur inconnue",
      };
}

function dateOf(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString("fr-FR");
}

export default async function OpsPage() {
  const [status, raids, events, errors] = await Promise.allSettled([
    fetchCrewStatus(),
    fetchRaids(),
    fetchWorldEvents(),
    fetchApiErrors(),
  ]);

  const crew = loaded<CrewStatus>(status);
  const raid = loaded<RaidReport>(raids);
  const world = loaded<WorldEventsReport>(events);
  const apiErrors = loaded<ApiErrorView[]>(errors);

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold tracking-tight">🛠️ Ops</h1>
          <p className="text-xs text-gray-500">
            État des boucles, raid en cours, événements du monde et erreurs API
            persistées.
          </p>
        </div>

        <Section title="Équipage" hint="Qui tourne, qui est idle">
          {crew.ok ? (
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              {crew.value.characters.map((member) => (
                <li
                  key={member.name}
                  className="rounded-xl bg-gray-900 border border-gray-800 px-3 py-2 text-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{member.name}</span>
                    <span className="flex items-center gap-1.5 text-xs text-gray-400">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          member.loopRunning ? "bg-emerald-500" : "bg-gray-600"
                        }`}
                        aria-hidden
                      />
                      {member.role}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-gray-400 truncate" title={member.objective}>
                    {member.objective}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <ErrorLine error={crew.error} />
          )}
        </Section>

        <Section title="Raid en cours" hint="État en mémoire, aucune lecture jeu">
          {raid.ok ? (
            raid.value.run ? (
              <RaidCard run={raid.value.run} />
            ) : (
              <Empty>Le trio est sur ses métiers normaux (aucun raid armé).</Empty>
            )
          ) : (
            <ErrorLine error={raid.error} />
          )}
        </Section>

        <Section title="Événements du monde" hint="Feed persisté + événements actifs">
          {world.ok ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Actifs ({world.value.activeEvents.length})
                </h3>
                {world.value.activeEvents.length === 0 ? (
                  <Empty>Aucun événement actif.</Empty>
                ) : (
                  world.value.activeEvents.map((event) => (
                    <ActiveEventCard key={`${event.code}:${event.createdAt}`} event={event} />
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Feed récent ({world.value.events.length})
                </h3>
                {world.value.events.length === 0 ? (
                  <Empty>Aucune notification persistée.</Empty>
                ) : (
                  <ul className="rounded-xl bg-gray-900 border border-gray-800 divide-y divide-gray-800 overflow-hidden">
                    {world.value.events.map((event, index) => (
                      <WorldEventRow key={`${event.receivedAt}-${index}`} event={event} />
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <ErrorLine error={world.error} />
          )}
        </Section>

        <Section title="Erreurs API" hint="Journal persisté, les plus récentes d'abord">
          {apiErrors.ok ? (
            apiErrors.value.length === 0 ? (
              <Empty>Aucune erreur API enregistrée.</Empty>
            ) : (
              <ul className="rounded-xl bg-gray-900 border border-gray-800 divide-y divide-gray-800 overflow-hidden">
                {apiErrors.value.map((error, index) => (
                  <ApiErrorRow key={`${error.occurredAt}-${index}`} error={error} />
                ))}
              </ul>
            )
          ) : (
            <ErrorLine error={apiErrors.error} />
          )}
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

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm text-gray-500 bg-gray-900 border border-gray-800 rounded-xl px-4 py-6 text-center">
      {children}
    </p>
  );
}

function ErrorLine({ error }: { error: string }) {
  return (
    <p className="text-sm text-red-400 bg-red-900/20 border border-red-900 rounded-xl px-4 py-3">
      Backend injoignable : {error}
    </p>
  );
}

function RaidCard({ run }: { run: RaidRun }) {
  const potions = Object.entries(run.potions);

  return (
    <article className="rounded-xl bg-gray-900 border border-gray-800 p-4 space-y-2 text-sm">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">
          🐉 {run.raidName}{" "}
          <span className="text-xs font-normal text-gray-500">({run.raid})</span>
        </h3>
        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-300">
          {run.phase}
        </span>
      </header>
      <p className="text-gray-400">
        Boss <span className="text-gray-200">{run.bossName}</span> ({run.boss}) ·
        niv. {run.bossLevel} · chef {run.leader} · {run.fights} combat(s)
      </p>
      <p className="text-xs text-gray-500">
        Cible : map {run.target.mapId} ({run.target.x}, {run.target.y}) · armé le{" "}
        {dateOf(run.armedAt)}
      </p>
      <div className="flex flex-wrap gap-1.5 text-xs">
        {run.participants.map((name) => (
          <span
            key={name}
            className={`rounded-full px-2 py-0.5 ${
              run.ready.includes(name)
                ? "bg-emerald-500/15 text-emerald-300"
                : run.rested.includes(name)
                  ? "bg-sky-500/15 text-sky-300"
                  : "bg-gray-800 text-gray-400"
            }`}
          >
            {name}
            {run.ready.includes(name) ? " · prêt" : run.rested.includes(name) ? " · reposé" : ""}
          </span>
        ))}
      </div>
      {potions.length > 0 && (
        <p className="text-xs text-gray-500">
          Potions planifiées :{" "}
          {potions
            .map(([name, stacks]) => `${name} (${stacks.map((s) => `${s.code}×${s.quantity}`).join(", ")})`)
            .join(" · ")}
        </p>
      )}
    </article>
  );
}

function ActiveEventCard({ event }: { event: ActiveEvent }) {
  return (
    <article className="rounded-xl bg-gray-900 border border-gray-800 px-3 py-2 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="font-medium">{event.name}</h4>
        <span className="font-mono text-xs text-gray-500">{event.code}</span>
      </div>
      <p className="text-xs text-gray-400">
        📍 map {event.map.mapId} ({event.map.x}, {event.map.y}) · {event.map.layer} ·
        expire le {dateOf(event.expiration)}
      </p>
    </article>
  );
}

function WorldEventRow({ event }: { event: WorldEvent }) {
  const payload =
    event.payload.length > 140 ? `${event.payload.slice(0, 140)}…` : event.payload;

  return (
    <li className="px-3 py-2 text-xs">
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-mono text-gray-300">{event.type}</span>
        <time className="shrink-0 text-gray-600" dateTime={event.receivedAt}>
          {dateOf(event.receivedAt)}
        </time>
      </div>
      <p className="mt-0.5 truncate font-mono text-gray-500" title={event.payload}>
        {payload}
      </p>
    </li>
  );
}

function ApiErrorRow({ error }: { error: ApiErrorView }) {
  return (
    <li className="px-3 py-2 text-xs">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center gap-x-2 gap-y-1 text-gray-300 marker:text-gray-600">
          <span className="font-mono font-semibold">{error.method}</span>
          <span className="font-mono truncate">{error.path}</span>
          <span
            className={`rounded-full px-1.5 py-px font-medium ${
              error.statusCode === null
                ? "bg-red-500/15 text-red-300"
                : "bg-amber-500/15 text-amber-300"
            }`}
          >
            {error.statusCode ?? "réseau"}
          </span>
          {error.character && (
            <span className="text-gray-500">{error.character}</span>
          )}
          <time className="ml-auto text-gray-600" dateTime={error.occurredAt}>
            {dateOf(error.occurredAt)}
          </time>
        </summary>

        <div className="mt-2 space-y-1 pl-2 border-l border-gray-800 text-gray-400">
          {error.message && <p>Message : {error.message}</p>}
          {Object.keys(error.params).length > 0 && (
            <p className="font-mono">
              params :{" "}
              {Object.entries(error.params)
                .map(([key, value]) => `${key}=${value}`)
                .join(" · ")}
            </p>
          )}
          {error.errorData && <Block label="errorData" value={error.errorData} />}
          {error.requestBody && <Block label="requête" value={error.requestBody} />}
          {error.responseBody && <Block label="réponse" value={error.responseBody} />}
          {error.exception && (
            <p className="font-mono text-red-400">{error.exception}</p>
          )}
          {error.stackTrace && (
            <details>
              <summary className="cursor-pointer text-gray-500">Stack trace</summary>
              <pre className="mt-1 max-h-64 overflow-auto whitespace-pre-wrap text-[11px] text-gray-500">
                {error.stackTrace}
              </pre>
            </details>
          )}
        </div>
      </details>
    </li>
  );
}

function Block({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-gray-500">{label} :</span>
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-gray-500">
        {value}
      </pre>
    </div>
  );
}
