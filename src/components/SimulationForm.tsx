"use client";

import { FormEvent, useState } from "react";
import {
  cancelManualOrder,
  loadGearPlan,
  refreshManualOrder,
  runAdvisor,
  runSimulation,
  submitManualOrder,
} from "@/app/commands/actions";
import type { SimulationOutcome } from "@/app/commands/actions";
import type { CommandOutcome } from "@/lib/commands";
import { AdvisorPanel } from "@/components/AdvisorPanel";
import { GearEditor } from "@/components/GearEditor";
import type { AdvisorItem, AdvisorReport } from "@/types/advisor";
import type { GearPlan, SimulationView } from "@/types/simulation";
import type { MonsterSummary } from "@/types/tile-content";

interface SimulationFormProps {
  characters: string[];
  /** Le catalogue public ; vide → saisie libre du code de monstre. */
  monsters?: MonsterSummary[];
}

interface GearLabel {
  slot: string;
  code: string;
  name: string;
}

export function SimulationForm({ characters, monsters = [] }: SimulationFormProps) {
  const [character, setCharacter] = useState(characters[0] ?? "");
  const [monster, setMonster] = useState("");
  const [runs, setRuns] = useState("100");
  const [seed, setSeed] = useState("");
  const [includeLogs, setIncludeLogs] = useState(false);

  // Le stuff « et si » : l'overlay envoyé à la simulation et au conseiller.
  const [overlay, setOverlay] = useState<Record<string, string>>({});
  const [gearLabels, setGearLabels] = useState<GearLabel[]>([]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [plan, setPlan] = useState<GearPlan | null>(null);
  const [planPending, setPlanPending] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<SimulationOutcome | null>(null);

  const [advisor, setAdvisor] = useState<AdvisorReport | null>(null);
  const [advisorPending, setAdvisorPending] = useState(false);
  const [advisorError, setAdvisorError] = useState<string | null>(null);
  const [crafts, setCrafts] = useState<Record<string, CommandOutcome>>({});

  const canPlan = character !== "" && monster.trim() !== "";

  /** A new loadout or target invalidates the advisor's answer. */
  function clearAdvisor() {
    setAdvisor(null);
    setAdvisorError(null);
    setCrafts({});
  }

  function handleCharacter(name: string) {
    setCharacter(name);
    setPlan(null);
    setPlanError(null);
    clearAdvisor();
  }

  function handleMonster(code: string) {
    setMonster(code);
    setPlan(null);
    setPlanError(null);
    clearAdvisor();
  }

  async function fetchPlan(ch: string, mon: string): Promise<GearPlan | null> {
    if (!ch || !mon.trim()) {
      setPlanError("Choisis un personnage et un monstre.");
      return null;
    }
    setPlanPending(true);
    setPlanError(null);
    const result = await loadGearPlan(ch, mon.trim().toLowerCase());
    setPlanPending(false);
    if (!result.ok || !result.plan) {
      setPlanError(result.message ?? "Plan de stuff indisponible.");
      return null;
    }
    setPlan(result.plan);
    return result.plan;
  }

  async function toggleEditor() {
    const next = !editorOpen;
    setEditorOpen(next);
    if (next && !plan) await fetchPlan(character, monster);
  }

  async function handleBestGear() {
    const current = plan ?? (await fetchPlan(character, monster));
    if (!current) return;
    const next: Record<string, string> = {};
    const labels: GearLabel[] = [];
    for (const slot of current.slots) {
      if (!slot.best) continue;
      next[slot.slot] = slot.best;
      labels.push({
        slot: slot.slot,
        code: slot.best,
        name: slot.options.find((option) => option.code === slot.best)?.name ?? slot.best,
      });
    }
    setOverlay(next);
    setGearLabels(labels);
    clearAdvisor();
  }

  function handleSlot(slot: string, code: string | null) {
    setOverlay((current) => {
      const next = { ...current };
      if (code === null) delete next[slot];
      else next[slot] = code;
      return next;
    });
    setGearLabels((current) => current.filter((label) => label.slot !== slot));
    clearAdvisor();
  }

  function handleResetAll() {
    setOverlay({});
    setGearLabels([]);
    clearAdvisor();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!character || !monster.trim()) {
      setOutcome({ ok: false, message: "Personnage et monstre sont requis." });
      return;
    }
    const runCount = Number(runs);
    if (!Number.isInteger(runCount) || runCount <= 0) {
      setOutcome({ ok: false, message: "Le nombre de runs doit être > 0." });
      return;
    }
    const parsedSeed = seed.trim() === "" ? undefined : Number(seed);
    if (parsedSeed !== undefined && !Number.isInteger(parsedSeed)) {
      setOutcome({ ok: false, message: "La graine doit être un entier." });
      return;
    }

    setPending(true);
    clearAdvisor();

    // L'overlay est celui de l'éditeur (ou du meilleur stuff appliqué) : les
    // slots non édités gardent le stuff porté du snapshot live.
    const result = await runSimulation({
      character,
      monster: monster.trim().toLowerCase(),
      runs: runCount,
      seed: parsedSeed,
      includeLogs,
      gear: Object.keys(overlay).length > 0 ? overlay : undefined,
    });
    setPending(false);
    setOutcome(result);
  }

  async function handleAdvisor() {
    if (!monster.trim() || !character) return;
    const parsedSeed = seed.trim() === "" ? undefined : Number(seed);
    if (parsedSeed !== undefined && !Number.isInteger(parsedSeed)) {
      setAdvisorError("La graine doit être un entier.");
      return;
    }
    setAdvisorPending(true);
    setAdvisorError(null);
    const result = await runAdvisor({
      monster: monster.trim().toLowerCase(),
      character,
      seed: parsedSeed,
      gear: Object.keys(overlay).length > 0 ? overlay : undefined,
    });
    setAdvisorPending(false);
    if (result.ok && result.report) setAdvisor(result.report);
    else setAdvisorError(result.message ?? "Conseiller indisponible.");
  }

  async function handleCraft(item: AdvisorItem) {
    const result = await submitManualOrder({
      kind: "craft",
      code: item.code,
      quantity: item.quantity > 1 ? item.quantity : undefined,
    });
    setCrafts((current) => ({ ...current, [item.code]: result }));
  }

  async function handleCancelCraft(id: number) {
    const result = await cancelManualOrder(id);
    setCrafts((current) => {
      const next = { ...current };
      for (const [code, entry] of Object.entries(next)) {
        if (entry.taskId === id) next[code] = result;
      }
      return next;
    });
  }

  async function handleRefreshCraft(id: number) {
    const result = await refreshManualOrder(id);
    setCrafts((current) => {
      const next = { ...current };
      for (const [code, entry] of Object.entries(next)) {
        if (entry.taskId === id) next[code] = result;
      }
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-gray-500">Personnage</span>
          <select
            value={character}
            onChange={(event) => handleCharacter(event.target.value)}
            className={inputClass}
          >
            {characters.length === 0 && <option value="">Aucun personnage</option>}
            {characters.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs text-gray-500">Monstre</span>
          {monsters.length > 0 ? (
            <select
              value={monster}
              onChange={(event) => handleMonster(event.target.value)}
              className={inputClass}
            >
              <option value="">Choisir…</option>
              {monsters.map((entry) => (
                <option key={entry.code} value={entry.code}>
                  {entry.name} (niv. {entry.level})
                </option>
              ))}
            </select>
          ) : (
            <input
              value={monster}
              onChange={(event) => handleMonster(event.target.value)}
              placeholder="chicken"
              autoComplete="off"
              className={inputClass}
            />
          )}
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs text-gray-500">Runs</span>
          <input
            type="number"
            min={1}
            max={10000}
            value={runs}
            onChange={(event) => setRuns(event.target.value)}
            className={`${inputClass} w-24`}
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs text-gray-500">Graine (optionnel)</span>
          <input
            type="number"
            value={seed}
            onChange={(event) => setSeed(event.target.value)}
            className={`${inputClass} w-28`}
          />
        </label>

        <label className="flex items-center gap-1.5 pb-2 text-sm text-gray-400">
          <input
            type="checkbox"
            checked={includeLogs}
            onChange={(event) => setIncludeLogs(event.target.checked)}
          />
          Journal de la bataille d&apos;exemple
        </label>

        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-gray-100 px-4 py-1.5 text-sm font-medium text-gray-950 transition-colors hover:bg-white disabled:opacity-40"
        >
          {pending ? "Simulation…" : "Simuler"}
        </button>

        <button
          type="button"
          onClick={handleBestGear}
          disabled={!canPlan || planPending}
          title="Remplit chaque slot avec la meilleure pièce de la banque contre ce monstre (le score du backend)"
          className={toolbarClass}
        >
          Meilleur stuff de la banque
        </button>

        <button
          type="button"
          onClick={toggleEditor}
          className={toolbarClass}
          aria-expanded={editorOpen}
        >
          {editorOpen ? "Masquer le stuff ▴" : "Éditer le stuff ▾"}
        </button>
      </form>

      {editorOpen && (
        <GearEditor
          plan={plan}
          pending={planPending}
          error={planError}
          overlay={overlay}
          canPlan={canPlan}
          onSelect={handleSlot}
          onResetAll={handleResetAll}
          onBestGear={handleBestGear}
          onRefresh={() => void fetchPlan(character, monster)}
        />
      )}

      {gearLabels.length > 0 && (
        <p className="text-xs text-gray-400">
          <span className="text-gray-500">Stuff appliqué :</span>{" "}
          {gearLabels.map((entry) => `${entry.slot} → ${entry.name}`).join(" · ")}
        </p>
      )}

      {outcome && !outcome.ok && (
        <p className="text-sm text-red-400">{outcome.message}</p>
      )}

      {outcome?.view && (
        <>
          <SimulationResult view={outcome.view} />
          {outcome.view.losses > 0 && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleAdvisor}
                disabled={advisorPending}
                className="rounded-lg border border-emerald-700/60 bg-emerald-500/10 px-3 py-1.5 text-sm text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:opacity-40"
              >
                {advisorPending ? "Recherche…" : "Conseiller une amélioration"}
              </button>
              {(advisor || advisorPending || advisorError) && (
                <AdvisorPanel
                  report={advisor}
                  pending={advisorPending}
                  error={advisorError}
                  crafts={crafts}
                  onCraft={handleCraft}
                  onCancel={handleCancelCraft}
                  onRefresh={handleRefreshCraft}
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const inputClass =
  "rounded-lg border border-gray-700 bg-gray-950 px-3 py-1.5 text-sm placeholder:text-gray-600 focus:border-gray-500 focus:outline-none";

const toolbarClass =
  "rounded-lg border border-gray-700 px-3 py-1.5 text-sm text-gray-300 transition-colors hover:border-gray-500 hover:text-white disabled:opacity-40";

function SimulationResult({ view }: { view: SimulationView }) {
  const drops = Object.entries(view.drops ?? {});
  const sampleLog = view.sampleBattle.log ?? [];

  return (
    <div className="space-y-3 rounded-xl border border-gray-800 bg-gray-900/60 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold font-mono">
          {view.characterName} vs {view.monsterName}
        </h3>
        <p className="text-sm">
          <span
            className={`font-bold ${
              view.winRate >= 90
                ? "text-emerald-400"
                : view.winRate >= 50
                  ? "text-amber-400"
                  : "text-red-400"
            }`}
          >
            {view.winRate.toFixed(1)}%
          </span>{" "}
          <span className="text-gray-500">
            ({view.wins}/{view.battles} victoires · {view.executionMillis} ms)
          </span>
        </p>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <Metric label="HP restants" value={`${view.hpLeftMean.toFixed(1)} (${view.hpLeftLowest}–${view.hpLeftHighest})`} />
        <Metric label="Tours pour gagner" value={view.turnsToWinMean.toFixed(1)} />
        <Metric label="XP moyen" value={view.xpMean.toFixed(1)} />
        <Metric label="Or moyen" value={view.goldMean.toFixed(1)} />
        <Metric label="Potions bues" value={String(view.consumablesTaken)} />
        <Metric label="Défaites" value={String(view.losses)} />
      </dl>

      {drops.length > 0 && (
        <p className="text-xs text-gray-400">
          Butin moyen :{" "}
          {drops.map(([code, quantity]) => `${code} ×${quantity}`).join(" · ")}
        </p>
      )}

      {view.loadout ? (
        <div className="rounded-lg border border-gray-800 bg-gray-950 p-3 text-xs">
          <p className="mb-1 font-medium text-gray-300">Stuff simulé</p>
          <div className="grid gap-x-4 gap-y-0.5 sm:grid-cols-2">
            {view.loadout.slots.map((slot) => (
              <p key={slot.slot} className="flex justify-between gap-2">
                <span className="text-gray-500">{slot.slot}</span>
                <span className={slot.code ? "text-gray-200" : "text-gray-600"}>
                  {slot.name ?? "(vide)"}
                  {slot.source === "OVERLAY" && (
                    <span className="ml-1 text-sky-400">(overlay)</span>
                  )}
                </span>
              </p>
            ))}
          </div>
          {view.loadout.potions.length > 0 && (
            <p className="mt-1 text-gray-400">
              Potions :{" "}
              {view.loadout.potions
                .map((potion) => `${potion.name} ×${potion.quantity}`)
                .join(" · ")}
            </p>
          )}
        </div>
      ) : (
        // Un backend plus ancien que le front omet le loadout : le résultat
        // reste lisible, la page ne tombe pas.
        <p className="text-xs text-amber-400">
          Stuff simulé indisponible : le backend ne l&apos;a pas renvoyé
          (version plus ancienne que le front ?).
        </p>
      )}

      <div className="rounded-lg border border-gray-800 bg-gray-950 p-3 text-xs">
        <p className="mb-1 font-medium text-gray-300">
          Bataille d&apos;exemple :{" "}
          <span className={view.sampleBattle.won ? "text-emerald-400" : "text-red-400"}>
            {view.sampleBattle.won ? "victoire" : "défaite"}
          </span>{" "}
          <span className="text-gray-500">
            en {view.sampleBattle.turns} tours · {view.sampleBattle.hpLeft} HP ·{" "}
            {view.sampleBattle.xp} XP · {view.sampleBattle.gold} or
          </span>
        </p>
        {sampleLog.length > 0 ? (
          <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap text-gray-400">
            {sampleLog.join("\n")}
          </pre>
        ) : (
          <p className="text-gray-600">
            Journal non demandé (coche la case pour le recevoir).
          </p>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-gray-950 px-2.5 py-1.5">
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="font-mono text-gray-200">{value}</dd>
    </div>
  );
}
