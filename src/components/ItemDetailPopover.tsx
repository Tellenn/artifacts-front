"use client";

import { ReactNode, useLayoutEffect, useRef, useState } from "react";

interface PopoverPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

/**
 * Popover ancré sur un déclencheur, hors du flux et en `position: fixed` pour
 * échapper aux conteneurs scrollables des tableaux. Placé sous le
 * déclencheur, basculé au-dessus quand la place manque, toujours borné à la
 * fenêtre (8px de marge) et repositionné au scroll / redimensionnement.
 */
export function ItemDetailPopover({
  anchor,
  cardId,
  titleId,
  children,
}: {
  anchor: HTMLElement;
  cardId: string;
  titleId: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<PopoverPosition | null>(null);

  useLayoutEffect(() => {
    const margin = 8;

    function update() {
      const rect = anchor.getBoundingClientRect();
      const width = Math.min(320, window.innerWidth - margin * 2);
      const maxHeight = Math.max(120, window.innerHeight - margin * 2);
      const height = Math.min(ref.current?.scrollHeight ?? 0, maxHeight);

      let top = rect.bottom + margin;
      if (top + height > window.innerHeight - margin) {
        top = Math.max(margin, rect.top - height - margin);
      }
      const left = Math.min(
        Math.max(margin, rect.left),
        window.innerWidth - width - margin,
      );

      setPosition((current) =>
        current &&
        current.top === top &&
        current.left === left &&
        current.width === width &&
        current.maxHeight === maxHeight
          ? current
          : { top, left, width, maxHeight },
      );
    }

    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [anchor]);

  return (
    <div
      ref={ref}
      id={cardId}
      role="dialog"
      aria-labelledby={titleId}
      className="fixed z-40 overflow-y-auto rounded-lg border border-gray-700 bg-gray-950 p-3 text-xs shadow-xl"
      style={{
        top: position?.top ?? 0,
        left: position?.left ?? 0,
        width: position?.width ?? 320,
        maxHeight: position?.maxHeight ?? 400,
        visibility: position ? "visible" : "hidden",
      }}
    >
      {children}
    </div>
  );
}
