"use client";

import type { ItemDetailState } from "@/types/merchant";

/** Symbole d'un opérateur de condition connu ; l'opérateur brut sinon. */
function operatorSymbol(operator: string): string {
  switch (operator) {
    case "gt":
      return ">";
    case "gte":
      return "≥";
    case "lt":
      return "<";
    case "lte":
      return "≤";
    case "eq":
    case "equal":
      return "=";
    case "ne":
      return "≠";
    default:
      return operator;
  }
}

/**
 * Contenu partagé de la fiche d'objet : identité (nom, code, niveau, type),
 * description, effets, conditions et fabrication. Toutes les valeurs viennent
 * du catalogue du backend ; rien n'est calculé, estimé ni traduit ici.
 */
export function ItemDetailCard({
  item,
  titleId,
  summaryId,
  craftExpanded,
  onCraftExpandedChange,
}: {
  item: ItemDetailState;
  titleId: string;
  summaryId: string;
  craftExpanded: boolean;
  onCraftExpandedChange: (expanded: boolean) => void;
}) {
  const summary =
    item.status === "ready" && item.entry
      ? `${item.entry.name} · niveau ${item.entry.level} · ${item.entry.type.replaceAll("_", " ")}`
      : item.status === "loading"
        ? `${item.code} · chargement des détails`
        : `${item.code} · détails indisponibles`;

  if (item.status === "loading") {
    return (
      <div className="space-y-2">
        <p id={summaryId} className="sr-only">
          {summary}
        </p>
        <p className="font-mono text-xs text-gray-400">{item.code}</p>
        <p className="text-sm text-gray-400">Chargement des détails…</p>
      </div>
    );
  }

  if (item.status === "unavailable" || !item.entry) {
    return (
      <div className="space-y-1">
        <p id={summaryId} className="sr-only">
          {summary}
        </p>
        <p className="font-mono text-xs text-gray-400">{item.code}</p>
        <p className="text-sm text-gray-400">Détails indisponibles</p>
      </div>
    );
  }

  const entry = item.entry;
  const effects = entry.effects ?? [];
  const conditions = entry.conditions ?? [];

  return (
    <div className="space-y-3">
      <p id={summaryId} className="sr-only">
        {summary}
      </p>
      <header className="space-y-1">
        <h3 id={titleId} className="text-sm font-semibold text-gray-100">
          {entry.name}
        </h3>
        <p className="font-mono text-xs text-gray-400">{entry.code}</p>
        <p className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="rounded-full border border-gray-700 px-2 py-0.5 text-gray-300">
            Niveau {entry.level}
          </span>
          <span className="rounded-full border border-gray-700 px-2 py-0.5 text-gray-300">
            {entry.type.replaceAll("_", " ")}
            {entry.subtype ? ` · ${entry.subtype.replaceAll("_", " ")}` : ""}
          </span>
        </p>
      </header>

      {entry.description && (
        <p className="text-xs leading-relaxed text-gray-400">
          {entry.description}
        </p>
      )}

      <section className="space-y-1">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-400">
          Effets
        </h4>
        {effects.length === 0 ? (
          <p className="text-xs text-gray-400">Aucun effet.</p>
        ) : (
          <ul className="space-y-1">
            {effects.map((effect) => (
              <li
                key={effect.code}
                className="flex justify-between gap-3 text-xs"
              >
                <span className="text-gray-400">
                  {effect.description ?? effect.code}
                </span>
                <span className="font-mono text-gray-200">{effect.value}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-1">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-400">
          Conditions
        </h4>
        {conditions.length === 0 ? (
          <p className="text-xs text-gray-400">Aucune condition.</p>
        ) : (
          <ul className="space-y-1">
            {conditions.map((condition) => (
              <li
                key={`${condition.code}-${condition.operator}-${condition.value}`}
                className="flex justify-between gap-3 text-xs"
              >
                <span className="text-gray-400">{condition.code}</span>
                <span className="font-mono text-gray-200">
                  {operatorSymbol(condition.operator)} {condition.value}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {entry.craft && (
        <details
          open={craftExpanded}
          onToggle={(event) => onCraftExpandedChange(event.currentTarget.open)}
          className="text-xs"
        >
          <summary className="cursor-pointer text-gray-400 hover:text-gray-200">
            Fabrication
          </summary>
          <div className="mt-1 space-y-1 pl-3">
            <p className="text-gray-400">
              Métier : {entry.craft.skill || "?"} · niveau {entry.craft.level}
            </p>
            <ul className="space-y-0.5">
              {entry.craft.items.map((material) => (
                <li key={material.code} className="text-gray-300">
                  {material.code} × {material.quantity}
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
    </div>
  );
}
