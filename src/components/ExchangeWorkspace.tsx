"use client";

import {
  KeyboardEvent,
  ReactNode,
  useEffect,
  useState,
} from "react";

type ExchangeTab = "ge" | "merchant";

const TABS: { id: ExchangeTab; label: string }[] = [
  { id: "ge", label: "Grand Exchange" },
  { id: "merchant", label: "Marchand" },
];

function tabFromAddress(): ExchangeTab {
  const tab = new URLSearchParams(window.location.search).get("tab");
  return tab === "merchant" ? "merchant" : "ge";
}

/**
 * Bascule Grand Exchange / Marchand sans navigation serveur : les deux
 * panneaux restent montés après leur première ouverture, donc filtres et
 * recherches survivent au changement d'onglet. L'adresse suit via l'API
 * History du navigateur.
 */
export function ExchangeWorkspace({
  initialTab,
  ge,
  merchant,
}: {
  initialTab: ExchangeTab;
  ge: ReactNode;
  merchant: ReactNode;
}) {
  const [tab, setTab] = useState<ExchangeTab>(initialTab);
  const [mounted, setMounted] = useState<Record<ExchangeTab, boolean>>({
    ge: initialTab === "ge",
    merchant: initialTab === "merchant",
  });

  // Précédent / suivant du navigateur : resynchronise l'onglet visible.
  useEffect(() => {
    function handlePopState() {
      const next = tabFromAddress();
      setTab(next);
      setMounted((current) =>
        current[next] ? current : { ...current, [next]: true },
      );
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function select(next: ExchangeTab) {
    setTab(next);
    setMounted((current) =>
      current[next] ? current : { ...current, [next]: true },
    );
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.pushState({ tab: next }, "", url);
  }

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowLeft" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    const last = TABS.length - 1;
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? last
          : event.key === "ArrowRight"
            ? (index === last ? 0 : index + 1)
            : (index === 0 ? last : index - 1);
    select(TABS[next].id);
    document.getElementById(`exchange-tab-${TABS[next].id}`)?.focus();
  }

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Grand Exchange ou marchand"
        className="flex gap-1 rounded-xl border border-gray-800 bg-gray-900 p-1"
      >
        {TABS.map((entry, index) => (
          <button
            key={entry.id}
            id={`exchange-tab-${entry.id}`}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            aria-controls={`exchange-panel-${entry.id}`}
            tabIndex={tab === entry.id ? 0 : -1}
            onClick={() => select(entry.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`min-h-11 flex-1 rounded-lg px-3 text-sm transition-colors ${
              tab === entry.id
                ? "bg-gray-800 text-white"
                : "text-gray-400 hover:text-white"
            }`}
          >
            {entry.label}
          </button>
        ))}
      </div>

      <div
        id="exchange-panel-ge"
        role="tabpanel"
        aria-labelledby="exchange-tab-ge"
        hidden={tab !== "ge"}
      >
        {mounted.ge ? ge : null}
      </div>
      <div
        id="exchange-panel-merchant"
        role="tabpanel"
        aria-labelledby="exchange-tab-merchant"
        hidden={tab !== "merchant"}
      >
        {mounted.merchant ? merchant : null}
      </div>
    </div>
  );
}
