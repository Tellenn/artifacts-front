"use client";

import { useMemo, useSyncExternalStore } from "react";

interface CooldownTimerProps {
  /** Date ISO d'expiration du cooldown, ou null si aucun. */
  expiration: string | null;
}

// L'horloge est la source de données externe : notifie chaque seconde.
function subscribe(onTick: () => void): () => void {
  const id = setInterval(onTick, 1000);
  return () => clearInterval(id);
}

function secondsLeft(expiration: string): number {
  return Math.max(0, Math.ceil((new Date(expiration).getTime() - Date.now()) / 1000));
}

/**
 * Décompte de cooldown en direct, côté client. Le snapshot serveur est null :
 * le rendu serveur n'affiche rien, ce qui évite tout mismatch d'horloge
 * serveur/client ; le décompte apparaît dès l'hydratation puis se met à jour
 * chaque seconde.
 *
 * L'API ne fournit que la date d'expiration, pas la durée totale : pour une
 * expiration donnée, le temps restant à la première observation sert de
 * référence, et la barre se vide linéairement jusqu'à zéro. Une nouvelle
 * expiration (nouvelle action du personnage) repart d'une barre pleine.
 */
export function CooldownTimer({ expiration }: CooldownTimerProps) {
  const remaining = useSyncExternalStore(
    subscribe,
    () => (expiration === null ? null : secondsLeft(expiration)),
    () => null,
  );

  // Mémorisé par expiration : les ticks d'horloge ne réinitialisent pas la barre.
  const total = useMemo(
    () => (expiration === null ? null : secondsLeft(expiration)),
    [expiration],
  );

  // !(remaining > 0) couvre aussi NaN (date inanalysable) — rien n'est affiché.
  if (remaining === null || total === null || !(remaining > 0)) {
    return null;
  }

  const pct = Math.min(100, Math.round((remaining / Math.max(1, total)) * 100));

  return (
    <div className="ml-auto flex flex-col items-end gap-1">
      <span className="font-medium text-orange-400 tabular-nums">⏳ {remaining}s</span>
      <div
        className="h-1.5 w-20 overflow-hidden rounded-full bg-gray-700"
        role="progressbar"
        aria-label="Cooldown restant"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className="h-full rounded-full bg-orange-500 transition-[width] duration-1000 ease-linear"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
