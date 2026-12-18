"use client";

import type { CommandOutcome } from "@/lib/commands";
import type {
  AdvisorItem,
  AdvisorRecommendation,
  AdvisorReport,
} from "@/types/advisor";
import { RecipeTooltip } from "@/components/RecipeTooltip";

export interface AdvisorPanelProps {
  report: AdvisorReport | null;
  pending: boolean;
  error: string | null;
  /** Latest craft order state per item code (the manual lane's report). */
  crafts: Record<string, CommandOutcome>;
  onCraft: (item: AdvisorItem) => void;
  onCancel: (id: number) => void;
  onRefresh: (id: number) => void;
}

/**
 * The advisor's answer under a losing simulation: ranked craftable winners with
 * their recipe window and a "Faire fabriquer" order per item, or the explicit
 * no-winner / unsupported / already-winnable verdict.
 */
export function AdvisorPanel({
  report,
  pending,
  error,
  crafts,
  onCraft,
  onCancel,
  onRefresh,
}: AdvisorPanelProps) {
  if (pending) {
    return (
      <p className="text-sm text-gray-400" aria-live="polite">
        Recherche d&apos;un équipement gagnant…
      </p>
    );
  }
  if (error) {
    return (
      <p className="text-sm text-red-400" aria-live="polite">
        {error}
      </p>
    );
  }
  if (!report) return null;

  return (
    <div
      className="space-y-2 rounded-xl border border-gray-800 bg-gray-900/60 p-3 text-sm"
      aria-live="polite"
    >
      {report.unsupported && <p className="text-amber-400">{report.unsupported}</p>}
      {report.baselineWinnable && (
        <p className="text-emerald-400">
          Déjà gagnable avec ce stuff : seules les améliorations plus rapides
          sont listées.
        </p>
      )}
      {report.recommendations.length === 0 &&
        !report.unsupported &&
        !report.baselineWinnable && (
          <p className="text-amber-400">
            Aucune option craftable ne gagne ce combat.
          </p>
        )}

      {report.recommendations.map((recommendation) => (
        <RecommendationCard
          key={recommendation.rank}
          recommendation={recommendation}
          crafts={crafts}
          onCraft={onCraft}
          onCancel={onCancel}
          onRefresh={onRefresh}
        />
      ))}

      {report.bestAttempt && report.recommendations.length === 0 && (
        <p className="text-xs text-gray-400">
          Meilleure tentative : {describe(report.bestAttempt)}
        </p>
      )}

      {report.notes.length > 0 && (
        <ul className="space-y-0.5 text-xs text-gray-500">
          {report.notes.map((note) => (
            <li key={note}>• {note}</li>
          ))}
        </ul>
      )}

      <p className="text-xs text-gray-600">
        Bornes : {report.bounds.candidates} candidats,{" "}
        {report.bounds.loadoutsSimulated} loadouts simulés
        {report.bounds.truncated ? " (recherche tronquée)" : ""}.
      </p>
    </div>
  );
}

function RecommendationCard({
  recommendation,
  crafts,
  onCraft,
  onCancel,
  onRefresh,
}: {
  recommendation: AdvisorRecommendation;
  crafts: Record<string, CommandOutcome>;
  onCraft: (item: AdvisorItem) => void;
  onCancel: (id: number) => void;
  onRefresh: (id: number) => void;
}) {
  return (
    <div className="rounded-lg border border-gray-800 bg-gray-950 p-2.5">
      <p className="text-xs text-gray-400">
        #{recommendation.rank} · set de {recommendation.setSize} ·{" "}
        <span className="text-gray-200">
          {recommendation.winRate.toFixed(0)}%
        </span>{" "}
        ({recommendation.wins}/{recommendation.battles}) ·{" "}
        {recommendation.meanTurns.toFixed(1)} tours
      </p>
      <ul className="mt-1.5 space-y-2">
        {recommendation.items.map((item) => (
          <li key={`${item.code}@${item.slot}`} className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-gray-200">
              {item.name}
              {item.quantity > 1 ? ` ×${item.quantity}` : ""}
            </span>
            <span className="text-xs text-gray-500">{item.slot}</span>
            <span
              className={`text-xs ${
                item.craftableNow ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              {item.craftableNow ? "craftable maintenant" : "matériaux manquants"}
            </span>
            <RecipeTooltip item={item} />
            <CraftControl
              item={item}
              entry={crafts[item.code]}
              onCraft={onCraft}
              onCancel={onCancel}
              onRefresh={onRefresh}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function CraftControl({
  item,
  entry,
  onCraft,
  onCancel,
  onRefresh,
}: {
  item: AdvisorItem;
  entry: CommandOutcome | undefined;
  onCraft: (item: AdvisorItem) => void;
  onCancel: (id: number) => void;
  onRefresh: (id: number) => void;
}) {
  if (!entry) {
    return (
      <button
        type="button"
        onClick={() => onCraft(item)}
        className="rounded-lg border border-gray-700 px-2.5 py-0.5 text-xs text-gray-300 transition-colors hover:border-emerald-500 hover:text-emerald-300"
      >
        Faire fabriquer
      </button>
    );
  }

  const id = entry.taskId;
  const over = entry.state === "DONE" || entry.state === "FAILED" || entry.state === "CANCELLED";

  return (
    <span className="flex flex-wrap items-center gap-1.5 text-xs">
      {id != null && <span className="font-mono text-gray-500">#{id}</span>}
      <span className={entry.ok ? "text-gray-300" : "text-red-400"}>
        {entry.state ?? entry.message}
      </span>
      {id != null && !over && (
        <>
          <button
            type="button"
            onClick={() => onRefresh(id)}
            className="rounded border border-gray-700 px-1.5 py-0.5 text-gray-400 hover:text-gray-200"
          >
            Rafraîchir
          </button>
          <button
            type="button"
            onClick={() => onCancel(id)}
            className="rounded border border-gray-700 px-1.5 py-0.5 text-gray-400 hover:border-red-500 hover:text-red-300"
          >
            Annuler
          </button>
        </>
      )}
      {entry.message && (
        <span className="text-gray-500">{entry.message}</span>
      )}
    </span>
  );
}

function describe(recommendation: AdvisorRecommendation): string {
  const items = recommendation.items
    .map((item) => `${item.name}${item.quantity > 1 ? ` ×${item.quantity}` : ""}`)
    .join(" + ");
  return `${items} (${recommendation.winRate.toFixed(0)}%, ${recommendation.meanTurns.toFixed(1)} tours)`;
}
