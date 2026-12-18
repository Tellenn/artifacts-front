"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { AdvisorItem } from "@/types/advisor";

/**
 * The "you could win if you got that" badge: its hover/tap window shows the
 * item's recipe with what the bank can pay. Hover opens it on pointer devices,
 * a tap toggles it on touch, Escape or a tap outside closes it.
 */
export function RecipeTooltip({ item }: { item: AdvisorItem }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrapper = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event: PointerEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const skill = item.craftSkill?.replace(/_?crafting$/, "");

  return (
    <span
      ref={wrapper}
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
        className="rounded-full border border-emerald-700/60 bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-300"
      >
        Tu pourrais gagner avec ça
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute bottom-full left-0 z-20 mb-1 block w-64 max-w-[calc(100vw-2rem)] rounded-lg border border-gray-700 bg-gray-950 p-2.5 text-xs shadow-xl"
        >
          <span className="mb-1 block font-medium text-gray-200">
            Recette de {item.name}
          </span>
          {item.recipe.length === 0 ? (
            <span className="block text-gray-500">Aucune recette connue.</span>
          ) : (
            <span className="block max-h-48 space-y-1 overflow-y-auto">
              {item.recipe.map((line) => (
                <span key={line.code} className="flex justify-between gap-2">
                  <span className="text-gray-300">
                    {line.name} ×{line.quantity}
                  </span>
                  <span
                    className={
                      line.missing > 0 ? "text-amber-400" : "text-emerald-400"
                    }
                  >
                    {line.missing > 0
                      ? `manque ${line.missing}`
                      : `en banque (${line.banked})`}
                  </span>
                </span>
              ))}
            </span>
          )}
          {skill && (
            <span className="mt-1 block text-gray-500">Métier : {skill}</span>
          )}
        </span>
      )}
    </span>
  );
}
