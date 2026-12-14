"use client";

import { useMemo } from "react";
import { ArtifactsCharacter } from "@/types/character";
import { useLiveCharacters } from "@/lib/realtime";
import { useStreamCharacters } from "@/lib/report-stream";
import { normalizeLayer } from "@/lib/maps";

/** Doit refléter la grille de la page carte : cases de 3.5rem, gap de 0.125rem. */
const CELL_SIZE_REM = 3.5;
const CELL_GAP_REM = 0.125;
const CELL_PITCH_REM = CELL_SIZE_REM + CELL_GAP_REM;

/** Champs strictement nécessaires au marqueur : `CharacterStatus` y satisfait. */
type MarkerCharacter = Pick<ArtifactsCharacter, "name" | "x" | "y" | "layer">;

interface MapCharacterMarkersProps {
  /** Snapshot serveur — écrasé par personnage dès qu'un canal temps réel fournit du plus frais. */
  initialCharacters: MarkerCharacter[];
  activeLayer: string;
  minX: number;
  minY: number;
}

/**
 * Calque de marqueurs positionné en absolu au-dessus de la grille de la carte,
 * pour que les personnages bougent en temps réel sans re-rendre les ~600 cases.
 */
export function MapCharacterMarkers({
  initialCharacters,
  activeLayer,
  minX,
  minY,
}: MapCharacterMarkersProps) {
  const liveCharacters = useLiveCharacters();
  const streamedCharacters = useStreamCharacters();

  const markers = useMemo(() => {
    const byName = new Map(initialCharacters.map((c) => [c.name, c]));
    for (const [name, character] of Object.entries(liveCharacters)) {
      byName.set(name, character);
    }
    // Le flux SSE du backend est la source la plus fraîche : il gagne.
    for (const [name, character] of Object.entries(streamedCharacters)) {
      byName.set(name, character);
    }

    const byCell = new Map<string, { x: number; y: number; names: string[] }>();
    for (const character of byName.values()) {
      if (normalizeLayer(character.layer) !== normalizeLayer(activeLayer)) continue;
      const key = `${character.x}:${character.y}`;
      const cell = byCell.get(key) ?? { x: character.x, y: character.y, names: [] };
      cell.names.push(character.name);
      byCell.set(key, cell);
    }
    return [...byCell.values()];
  }, [initialCharacters, liveCharacters, streamedCharacters, activeLayer]);

  return (
    <>
      {markers.map((cell) => (
        <div
          key={`${cell.x}:${cell.y}`}
          className="pointer-events-none absolute z-20 flex flex-col items-center gap-0.5 transition-all duration-500"
          style={{
            left: `${(cell.x - minX) * CELL_PITCH_REM}rem`,
            top: `calc(${(cell.y - minY) * CELL_PITCH_REM}rem - 0.375rem)`,
            width: `${CELL_SIZE_REM}rem`,
          }}
        >
          {cell.names.map((name) => (
            <span
              key={name}
              className="rounded-full bg-violet-600 px-1.5 py-px text-[9px] font-semibold text-white shadow"
            >
              {name}
            </span>
          ))}
        </div>
      ))}
    </>
  );
}
