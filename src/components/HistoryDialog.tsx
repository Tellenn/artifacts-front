"use client";

import { useEffect, useRef, useState } from "react";
import {
  ACTIVITY_FALLBACK_ICON,
  ACTIVITY_ICONS,
  ActivityEntry,
} from "@/types/activity";
import { CHARACTER_META, ROLE_COLORS } from "@/types/character";

type HistoryStatus = "idle" | "loading" | "ready" | "empty" | "error";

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

/**
 * Bouton Historique de la page Personnages + modale native. Les entrées sont
 * chargées à la première ouverture (jamais au chargement de la page), puis
 * gardées pour la visite. `?history=1` ouvre la modale directement.
 */
export function HistoryDialog({ initialOpen = false }: { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const [status, setStatus] = useState<HistoryStatus>("idle");
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const loadedRef = useRef(false);

  // Ouvre / ferme le dialogue natif en phase avec l'état React.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Premier chargement seulement : jamais de requête avant l'ouverture.
  useEffect(() => {
    if (!open || loadedRef.current) return;
    loadedRef.current = true;
    setStatus("loading");
    setError(null);

    fetch("/api/report/history?limit=200")
      .then(async (response) => {
        if (!response.ok) throw new Error(`Erreur ${response.status}`);
        return (await response.json()) as ActivityEntry[];
      })
      .then((data) => {
        setEntries(data);
        setStatus(data.length === 0 ? "empty" : "ready");
      })
      .catch((cause) => {
        setError(cause instanceof Error ? cause.message : "Erreur inconnue");
        setStatus("error");
        // Autorise une nouvelle tentative.
        loadedRef.current = false;
      });
  }, [open, attempt]);

  function openDialog() {
    setOpen(true);
    const url = new URL(window.location.href);
    url.searchParams.set("history", "1");
    window.history.replaceState({}, "", url);
  }

  function requestClose() {
    dialogRef.current?.close();
  }

  // Toujours déclenché par le navigateur (bouton, Échap, backdrop).
  function handleClose() {
    setOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("history");
    window.history.replaceState({}, "", url);
    triggerRef.current?.focus();
  }

  function retry() {
    loadedRef.current = false;
    setAttempt((current) => current + 1);
  }

  // Regroupement par personnage, en préservant l'ordre du flux.
  const byCharacter = new Map<string, ActivityEntry[]>();
  for (const entry of entries) {
    const list = byCharacter.get(entry.character) ?? [];
    list.push(entry);
    byCharacter.set(entry.character, list);
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-testid="history-trigger"
        onClick={openDialog}
        className="flex min-h-11 items-center rounded-lg border border-gray-700 px-3 text-sm text-gray-300 transition-colors hover:border-gray-500 hover:text-white"
      >
        📜 Historique
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="history-title"
        onClose={handleClose}
        onCancel={(event) => {
          event.preventDefault();
          requestClose();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) requestClose();
        }}
        className="m-auto w-[calc(100vw-2rem)] max-w-3xl rounded-2xl border border-gray-800 bg-gray-950 p-0 text-white max-md:m-0 max-md:h-dvh max-md:max-h-none max-md:w-full max-md:max-w-none max-md:rounded-none"
      >
        <div className="flex max-h-[85vh] flex-col max-md:h-full max-md:max-h-none">
          <header className="flex items-center justify-between gap-3 border-b border-gray-800 px-4 py-3">
            <div>
              <h2 id="history-title" className="font-semibold">
                📜 Historique
              </h2>
              <p className="text-xs text-gray-400">
                Activité récente de l&apos;équipage, captée en temps réel
                {entries.length > 0 && ` (${entries.length} entrées)`}
              </p>
            </div>
            <button
              type="button"
              onClick={requestClose}
              aria-label="Fermer l'historique"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-800 hover:text-white"
            >
              ✕
            </button>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {status === "loading" && (
              <p role="status" className="text-sm text-gray-400">
                Chargement de l&apos;historique…
              </p>
            )}

            {status === "error" && (
              <div
                role="alert"
                className="rounded-xl border border-red-700 bg-red-900/40 p-4 text-sm"
              >
                <p className="font-medium text-red-300">
                  Impossible de charger l&apos;historique
                </p>
                <p className="mt-1 text-gray-400">{error}</p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-3 min-h-11 rounded-lg border border-red-700 px-3 text-red-200 transition-colors hover:bg-red-900/60"
                >
                  Réessayer
                </button>
              </div>
            )}

            {status === "empty" && (
              <p className="rounded-xl border border-gray-800 bg-gray-900 px-4 py-6 text-center text-sm text-gray-400">
                Aucune activité enregistrée pour l&apos;instant.
              </p>
            )}

            {status === "ready" &&
              [...byCharacter.entries()].map(([character, activities]) => (
                <section key={character} className="space-y-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-gray-300">
                    <span
                      className={`h-2 w-2 rounded-full ${roleColorFor(character)}`}
                      aria-hidden
                    />
                    {character}
                    <span className="text-xs font-normal text-gray-400">
                      {activities.length}
                    </span>
                  </h3>
                  <ul className="divide-y divide-gray-800 overflow-hidden rounded-xl border border-gray-800 bg-gray-900">
                    {activities.map((entry, index) => (
                      <li
                        key={`${entry.receivedAt}-${index}`}
                        className="flex items-start gap-3 px-4 py-2 text-sm"
                      >
                        <span className="shrink-0" aria-hidden>
                          {ACTIVITY_ICONS[entry.type] ?? ACTIVITY_FALLBACK_ICON}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="text-gray-200">
                            {entry.description}
                          </span>
                          <span className="ml-2 text-xs text-gray-400">
                            {entry.type.replaceAll("_", " ")}
                          </span>
                        </span>
                        <time
                          className="shrink-0 font-mono text-xs tabular-nums text-gray-400"
                          dateTime={entry.createdAt}
                        >
                          {timeOf(entry.createdAt)}
                        </time>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
          </div>
        </div>
      </dialog>
    </>
  );
}
