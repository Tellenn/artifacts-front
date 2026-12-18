"use client";

import { useEffect, useReducer } from "react";
import type { ItemCatalogEntry } from "@/types/bank";
import type { ItemDetailState } from "@/types/merchant";

/**
 * Cache de visite partagé par toutes les fiches d'objet : une entrée par code,
 * `null` quand le code est inconnu ou que le catalogue a échoué (on ne martèle
 * pas le backend, un rechargement de page retente).
 */
const cache = new Map<string, ItemCatalogEntry | null>();
const inFlight = new Set<string>();

/** Le code est-il déjà résolu (ou en cours de résolution) ? */
function isResolved(code: string): boolean {
  return cache.has(code) || inFlight.has(code);
}

/**
 * Charge à la demande les entrées du catalogue pour `codes` auprès du relais
 * `/api/report/items`, après le rendu (jamais pendant le rendu serveur). Renvoie
 * un lecteur d'état par code : `loading`, `ready` (entrée) ou `unavailable`.
 */
export function useItemCatalog(
  codes: string[],
): (code: string) => ItemDetailState {
  const [, forceRender] = useReducer((count: number) => count + 1, 0);
  const key = [...new Set(codes)].sort().join(",");

  useEffect(() => {
    if (!key) return;
    const missing = key.split(",").filter((code) => !isResolved(code));
    if (missing.length === 0) return;

    for (const code of missing) inFlight.add(code);
    fetch(`/api/report/items?codes=${encodeURIComponent(missing.join(","))}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`Erreur ${response.status}`);
        return (await response.json()) as ItemCatalogEntry[];
      })
      .then((entries) => {
        const byCode = new Map(entries.map((entry) => [entry.code, entry]));
        for (const code of missing) cache.set(code, byCode.get(code) ?? null);
      })
      .catch(() => {
        for (const code of missing) cache.set(code, null);
      })
      .finally(() => {
        for (const code of missing) inFlight.delete(code);
        forceRender();
      });
  }, [key]);

  return (code: string): ItemDetailState => {
    if (!cache.has(code)) {
      return { status: "loading", entry: null, code };
    }
    const entry = cache.get(code) ?? null;
    return { status: entry ? "ready" : "unavailable", entry, code };
  };
}
