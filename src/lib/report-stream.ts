"use client";

import { useSyncExternalStore } from "react";
import { ArtifactsCharacter } from "@/types/character";

/**
 * Flux SSE du backend (`GET /report/stream`, roadmap backend #18) : le canal
 * pousse des snapshots COMPLETS de personnages, un événement `character` par
 * personnage. On remplace donc l'entrée telle quelle, sans merge ni diff.
 *
 * Le back → front est unidirectionnel : les commandes du front passent par les
 * endpoints REST classiques, jamais par ce flux.
 */
const STREAM_URL = "/api/report/stream";

export type ReportStreamStatus = "off" | "connecting" | "connected" | "error";

export interface ReportStreamState {
  status: ReportStreamStatus;
  /** Dernière erreur connue, null si tout va bien. */
  lastError: string | null;
  /** Derniers snapshots complets, par nom de personnage. */
  characters: Record<string, ArtifactsCharacter>;
}

const SERVER_STATE: ReportStreamState = { status: "off", lastError: null, characters: {} };

let state: ReportStreamState = { status: "off", lastError: null, characters: {} };
const listeners = new Set<() => void>();

let source: EventSource | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

function setState(partial: Partial<ReportStreamState>) {
  state = { ...state, ...partial };
  emit();
}

/**
 * Ouvre le flux si besoin. `EventSource` reconnecte seul (le backend envoie un
 * `retry:` et un snapshot initial à chaque connexion) : on ne réimplémente pas
 * de backoff, on expose seulement l'état à l'UI.
 */
export function connectReportStream() {
  if (typeof window === "undefined" || source) return;

  const stream = new EventSource(STREAM_URL);
  source = stream;
  setState({ status: "connecting", lastError: null });

  stream.onopen = () => setState({ status: "connected", lastError: null });

  stream.addEventListener("character", (event) => {
    if (!(event instanceof MessageEvent)) return;
    const character = parseCharacter(event.data);
    if (!character) return;
    // Snapshot complet : remplacement, jamais de fusion.
    setState({ characters: { ...state.characters, [character.name]: character } });
  });

  stream.onerror = () => {
    // CONNECTING = le navigateur retente ; CLOSED = abandon (4xx, CORS…).
    const closed = stream.readyState === EventSource.CLOSED;
    setState({
      status: closed ? "error" : "connecting",
      lastError: closed
        ? "Flux SSE fermé (4xx, CORS ou proxy qui bufferise la réponse)"
        : "Flux SSE interrompu, reconnexion en cours",
    });
  };
}

export function disconnectReportStream() {
  source?.close();
  source = null;
  setState({ status: "off" });
}

/**
 * Forme validée avant usage : un snapshot dégradé ne doit jamais empoisonner
 * le store (même règle que le WSS direct dans realtime.ts).
 */
function parseCharacter(raw: unknown): ArtifactsCharacter | null {
  if (typeof raw !== "string") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;

  const candidate = parsed as Record<string, unknown>;
  if (
    typeof candidate.name !== "string" ||
    typeof candidate.hp !== "number" ||
    typeof candidate.x !== "number" ||
    typeof candidate.y !== "number"
  ) {
    return null;
  }
  return parsed as ArtifactsCharacter;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useReportStreamStatus(): ReportStreamStatus {
  return useSyncExternalStore(
    subscribe,
    () => state.status,
    () => SERVER_STATE.status,
  );
}

/** Dernier snapshot SSE du personnage, ou null tant qu'aucun n'est arrivé. */
export function useStreamCharacter(name: string): ArtifactsCharacter | null {
  return useSyncExternalStore(
    subscribe,
    () => state.characters[name] ?? null,
    () => null,
  );
}

/** Tous les snapshots SSE connus (vide côté serveur). */
export function useStreamCharacters(): Record<string, ArtifactsCharacter> {
  return useSyncExternalStore(
    subscribe,
    () => state.characters,
    () => SERVER_STATE.characters,
  );
}

/** Dernière erreur du flux SSE, null si tout va bien. */
export function useReportStreamError(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => state.lastError,
    () => null,
  );
}
