"use client";

import { FormEvent, useState } from "react";
import { bestGearOverlay, runSimulation } from "@/app/commands/actions";
import type { SimulationOutcome } from "@/app/commands/actions";
import { SimulationView } from "@/types/simulation";
import { MonsterSummary } from "@/types/tile-content";

interface SimulationFormProps {
  characters: string[];
  /** Le catalogue public ; vide → saisie libre du code de monstre. */
  monsters?: MonsterSummary[];
}

export function SimulationForm({ characters, monsters = [] }: SimulationFormProps) {
  const [character, setCharacter] = useState(characters[0] ?? "");
  const [monster, setMonster] = useState("");
  const [runs, setRuns] = useState("100");
  const [seed, setSeed] = useState("");
  const [includeLogs, setIncludeLogs] = useState(false);
  const [autoGear, setAutoGear] = useState(false);
  const [usedGear, setUsedGear] = useState<{ slot: string; code: string; name: string }[]>([]);
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<SimulationOutcome | null>(null);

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
    setUsedGear([]);

    // « Essayer de le stuff » : on demande au backend le meilleur équipement
    // de combat disponible en banque, puis on l'envoie en overlay. Décoché,
    // la simulation garde le stuff porté (snapshot live).
    let gear: Record<string, string> | undefined;
    if (autoGear) {
      const loadout = await bestGearOverlay(character);
      if (!loadout.ok) {
        setPending(false);
        setOutcome({ ok: false, message: loadout.message });
        return;
      }
      gear = loadout.gear;
      setUsedGear(loadout.labels ?? []);
    }

    const result = await runSimulation({
      character,
      monster: monster.trim().toLowerCase(),
      runs: runCount,
      seed: parsedSeed,
      includeLogs,
      gear,
    });
    setPending(false);
    setOutcome(result);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-gray-500">Personnage</span>
          <select
            value={character}
            onChange={(event) => {
              setCharacter(event.target.value);
              setUsedGear([]);
            }}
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
              onChange={(event) => setMonster(event.target.value)}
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
              onChange={(event) => setMonster(event.target.value)}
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

        <label
          className="flex items-center gap-1.5 pb-2 text-sm text-gray-400"
          title="Remplace le stuff porté par la meilleure pièce de combat disponible en banque (niveau du personnage respecté)"
        >
          <input
            type="checkbox"
            checked={autoGear}
            onChange={(event) => setAutoGear(event.target.checked)}
          />
          Essayer de le stuffer
        </label>

        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-gray-100 px-4 py-1.5 text-sm font-medium text-gray-950 transition-colors hover:bg-white disabled:opacity-40"
        >
          {pending ? "Simulation…" : "Simuler"}
        </button>
      </form>

      {outcome && !outcome.ok && (
        <p className="text-sm text-red-400">{outcome.message}</p>
      )}
      {autoGear && usedGear.length > 0 && (
        <p className="text-xs text-gray-400">
          <span className="text-gray-500">Stuff appliqué :</span>{" "}
          {usedGear.map((entry) => `${entry.slot} → ${entry.name}`).join(" · ")}
        </p>
      )}
      {autoGear && outcome?.ok && usedGear.length === 0 && (
        <p className="text-xs text-gray-500">
          Rien de mieux en banque : le stuff porté est conservé.
        </p>
      )}
      {outcome?.view && <SimulationResult view={outcome.view} />}
    </div>
  );
}

const inputClass =
  "rounded-lg border border-gray-700 bg-gray-950 px-3 py-1.5 text-sm placeholder:text-gray-600 focus:border-gray-500 focus:outline-none";

function SimulationResult({ view }: { view: SimulationView }) {
  const drops = Object.entries(view.drops);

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
        {view.sampleBattle.log.length > 0 ? (
          <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap text-gray-400">
            {view.sampleBattle.log.join("\n")}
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
