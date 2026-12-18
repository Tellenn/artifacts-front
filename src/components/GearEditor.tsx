"use client";

import type { GearPlan } from "@/types/simulation";

export interface GearEditorProps {
  plan: GearPlan | null;
  pending: boolean;
  error: string | null;
  /** The what-if overlay: slot wire name → item code. */
  overlay: Record<string, string>;
  /** A character and a monster are chosen: the plan can be ranked. */
  canPlan: boolean;
  onSelect: (slot: string, code: string | null) => void;
  onResetAll: () => void;
  onBestGear: () => void;
  onRefresh: () => void;
}

const inputClass =
  "rounded-lg border border-gray-700 bg-gray-950 px-2 py-1 text-xs text-gray-200 placeholder:text-gray-600 focus:border-gray-500 focus:outline-none disabled:opacity-40";

const buttonClass =
  "rounded-lg border border-gray-700 px-2.5 py-1 text-xs text-gray-300 transition-colors hover:border-gray-500 hover:text-white disabled:opacity-40";

/**
 * The loadout editor fed by the backend gear plan: one select per slot (worn,
 * the bank's equippable options, the current overlay value), a reset, and the
 * one-click best set. No score is computed here.
 */
export function GearEditor({
  plan,
  pending,
  error,
  overlay,
  canPlan,
  onSelect,
  onResetAll,
  onBestGear,
  onRefresh,
}: GearEditorProps) {
  return (
    <div className="space-y-2 rounded-xl border border-gray-800 bg-gray-900/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRefresh}
          disabled={!canPlan || pending}
          className={buttonClass}
        >
          {pending ? "Lecture de la banque…" : "Rafraîchir depuis la banque"}
        </button>
        <button
          type="button"
          onClick={onBestGear}
          disabled={!canPlan || pending}
          className={buttonClass}
        >
          Meilleur stuff de la banque
        </button>
        <button
          type="button"
          onClick={onResetAll}
          disabled={Object.keys(overlay).length === 0}
          className={buttonClass}
        >
          Tout réinitialiser
        </button>
      </div>

      {!canPlan && (
        <p className="text-xs text-gray-500">
          Choisis un personnage et un monstre pour classer le stuff.
        </p>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {plan && !plan.bankKnown && (
        <p className="text-xs text-amber-400">
          Banque illisible : seul le stuff porté est affiché.
        </p>
      )}

      {plan && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {plan.slots.map((slot) => {
            const chosen = overlay[slot.slot];
            const known = slot.options.some((option) => option.code === chosen);
            return (
              <label key={slot.slot} className="flex items-center gap-2 text-xs">
                <span className="w-20 shrink-0 text-gray-500">{slot.slot}</span>
                <select
                  value={chosen ?? ""}
                  onChange={(event) =>
                    onSelect(slot.slot, event.target.value || null)
                  }
                  className={`${inputClass} min-w-0 flex-1`}
                >
                  <option value="">
                    {slot.worn ? `Porté : ${slot.worn.name}` : "Aucun"}
                  </option>
                  {slot.options.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.name} (niv. {option.level}, stock {option.stock})
                    </option>
                  ))}
                  {chosen && !known && (
                    <option value={chosen}>{chosen} (choisi)</option>
                  )}
                </select>
                {chosen && (
                  <button
                    type="button"
                    onClick={() => onSelect(slot.slot, null)}
                    aria-label={`Réinitialiser ${slot.slot}`}
                    className="rounded border border-gray-700 px-1.5 py-0.5 text-gray-400 hover:text-gray-200"
                  >
                    ↺
                  </button>
                )}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
