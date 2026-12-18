"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { NavDestination } from "@/lib/navigation";

/**
 * Entrée Outils du menu desktop : un disclosure accessible qui regroupe les
 * destinations secondaires. Pas de rôle menu : ce sont de simples liens.
 */
export function ToolsMenu({
  item,
  active,
}: {
  item: NavDestination;
  active: boolean;
}) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = "tools-menu-panel";

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (!wrapperRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="true"
        aria-current={active ? "true" : undefined}
        onClick={() => setOpen((current) => !current)}
        className={`flex min-h-11 items-center rounded-lg px-3 py-1.5 text-sm transition-colors ${
          active || open
            ? "bg-gray-800 text-white"
            : "text-gray-400 hover:text-white"
        }`}
      >
        <span className="mr-1.5" aria-hidden>
          {item.icon}
        </span>
        {item.label}
        <span className="ml-1 text-[10px] text-gray-500" aria-hidden>
          ▾
        </span>
      </button>

      {open && (
        <div
          id={panelId}
          className="absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-gray-800 bg-gray-950 p-1.5 shadow-2xl"
        >
          <ul>
            {(item.children ?? []).map((child) => (
              <li key={child.id}>
                <Link
                  href={child.href ?? "/"}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-gray-300 transition-colors hover:bg-gray-800 hover:text-white"
                >
                  <span aria-hidden>{child.icon}</span>
                  {child.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
