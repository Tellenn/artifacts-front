"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavDestination } from "@/lib/navigation";

interface OverflowGroup {
  label: string;
  items: NavDestination[];
}

/**
 * Feuille « Plus » de la barre mobile : toutes les destinations qui ne sont
 * pas des onglets primaires, groupées (aujourd'hui sous Outils).
 */
export function OverflowSheet({ groups }: { groups: OverflowGroup[] }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const firstLink = sheetRef.current?.querySelector<HTMLElement>("a, button");
    firstLink?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      requestAnimationFrame(() => buttonRef.current?.focus());
    }

    function handleResize() {
      if (window.matchMedia("(min-width: 768px)").matches) {
        setOpen(false);
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [open]);

  function close() {
    setOpen(false);
    requestAnimationFrame(() => buttonRef.current?.focus());
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="flex min-h-11 min-w-16 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs text-gray-400"
      >
        <span className="text-lg leading-none" aria-hidden>
          ⋯
        </span>
        Plus
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 md:hidden"
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <div
              ref={sheetRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="overflow-title"
              className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-gray-800 bg-gray-950 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id="overflow-title" className="text-sm font-semibold">
                  Toutes les destinations
                </h2>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Fermer"
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-800 hover:text-white"
                >
                  ✕
                </button>
              </div>

              {groups.map((group) => (
                <section key={group.label} className="mt-4 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                    {group.label}
                  </h3>
                  <ul className="grid grid-cols-2 gap-2">
                    {group.items.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href ?? "/"}
                          onClick={() => setOpen(false)}
                          className="flex min-h-11 items-center gap-2 rounded-xl border border-gray-800 bg-gray-900 px-3 text-sm text-gray-200 transition-colors hover:border-gray-600"
                        >
                          <span aria-hidden>{item.icon}</span>
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
