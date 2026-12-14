import Link from "next/link";
import { ROLE_COLORS, ROLE_LABELS } from "@/types/character";
import { CharacterSummary } from "@/lib/character-view";
import { ArtifactsMap } from "@/types/map";
import { TileContentInfo } from "@/types/tile-content";
import { MiniMap } from "@/components/MiniMap";
import { CooldownTimer } from "@/components/CooldownTimer";

interface CharacterCardProps {
  character: CharacterSummary;
  /** Objectif courant du moteur (#23), absent quand rien n'est publié. */
  objective?: string;
  neighborhood: (ArtifactsMap | null)[];
  tileContents?: Record<string, TileContentInfo>;
}

function ProgressBar({ value, max, color = "bg-emerald-500" }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="w-full bg-gray-700 rounded-full h-2">
      <div
        className={`${color} h-2 rounded-full transition-all`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function StatBadge({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col items-center bg-gray-800 rounded px-2 py-1">
      <span className="text-xs text-gray-400">{label}</span>
      <span className="text-sm font-semibold text-white">{value}</span>
    </div>
  );
}

export function CharacterCard({ character, objective, neighborhood, tileContents }: CharacterCardProps) {
  const roleColor = ROLE_COLORS[character.role];
  const roleLabel = ROLE_LABELS[character.role];

  const hpPct = character.maxHp > 0 ? Math.round((character.hp / character.maxHp) * 100) : 0;
  const hasXp = character.xp !== null && character.maxXp !== null;
  const hasStats = character.haste !== null && character.criticalStrike !== null;

  return (
    <Link href={`/characters/${character.name}`}>
      <div className="bg-gray-900 border border-gray-700 rounded-xl p-5 hover:border-gray-500 transition-all cursor-pointer flex flex-col gap-4 h-full">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">{character.name}</h2>
            <span className={`inline-block mt-1 px-2 py-0.5 rounded text-xs font-medium text-white ${roleColor}`}>
              {roleLabel}
            </span>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold text-amber-400">Niv. {character.level}</div>
            <div className="text-xs text-gray-400">({character.gold} or)</div>
          </div>
        </div>

        {/* Objectif courant du moteur (#23) */}
        {objective && (
          <div className="flex items-start gap-1.5 text-xs text-gray-300 bg-gray-800/60 rounded px-2 py-1.5">
            <span aria-hidden>🎯</span>
            <span className="line-clamp-2">{objective}</span>
          </div>
        )}

        {/* HP */}
        <div>
          <div className="flex justify-between text-xs text-gray-400 mb-1">
            <span>HP</span>
            <span>{character.hp} / {character.maxHp} ({hpPct}%)</span>
          </div>
          <ProgressBar
            value={character.hp}
            max={character.maxHp}
            color={hpPct > 50 ? "bg-emerald-500" : hpPct > 25 ? "bg-yellow-500" : "bg-red-500"}
          />
        </div>

        {/* XP — seulement sur un snapshot complet */}
        {hasXp && (
          <div>
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>XP</span>
              <span>{character.xp} / {character.maxXp}</span>
            </div>
            <ProgressBar value={character.xp ?? 0} max={character.maxXp ?? 0} color="bg-blue-500" />
          </div>
        )}

        {/* Stats clés */}
        {hasStats && (
          <div className="grid grid-cols-3 gap-1.5">
            <StatBadge label="Haste" value={character.haste ?? 0} />
            <StatBadge label="Crit" value={character.criticalStrike ?? 0} />
            <StatBadge label="Wis" value={character.wisdom} />
          </div>
        )}

        {/* Position + mini-carte, cooldown juste en dessous */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3 text-xs text-gray-400">
            <MiniMap neighborhood={neighborhood} contents={tileContents} />
            <span className="whitespace-nowrap tabular-nums">
              📍 ({character.x}, {character.y})
            </span>
          </div>
          {/* Hauteur réservée : la tâche ne saute pas quand le cooldown disparaît. */}
          <div className="min-h-7">
            <CooldownTimer expiration={character.cooldownExpiration} />
          </div>
        </div>

        {/* Tâche */}
        {character.task && (
          <div className="bg-gray-800 rounded p-2">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span className="capitalize">{character.taskType}: {character.task}</span>
              <span>{character.taskProgress}/{character.taskTotal}</span>
            </div>
            <ProgressBar value={character.taskProgress} max={character.taskTotal} color="bg-violet-500" />
          </div>
        )}

        {/* Inventaire */}
        <div className="text-xs text-gray-500 text-right">
          Inventaire : {character.inventoryUsed}
          {character.inventoryMaxItems !== null && ` / ${character.inventoryMaxItems}`}
        </div>
      </div>
    </Link>
  );
}
