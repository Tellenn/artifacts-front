"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OverflowSheet } from "@/components/OverflowSheet";
import { ToolsMenu } from "@/components/ToolsMenu";
import { useRealtimeError, useRealtimeStatus } from "@/lib/realtime";
import { useReportStreamError, useReportStreamStatus } from "@/lib/report-stream";
import {
  DESKTOP_PRIMARY,
  MOBILE_TABS,
  OVERFLOW_GROUPS,
  isDestinationActive,
} from "@/lib/navigation";

/** Pastille d'état du temps réel : le flux SSE backend prime, sinon le WSS jeu. */
function RealtimeIndicator() {
  const realtime = useRealtimeStatus();
  const realtimeError = useRealtimeError();
  const stream = useReportStreamStatus();
  const streamError = useReportStreamError();

  // Le flux SSE backend prime sur le WSS jeu, comme pour l'état affiché.
  const usingStream = stream !== "off";
  const status = usingStream ? stream : realtime;
  const error = usingStream ? streamError : realtimeError;
  const channel = usingStream ? "SSE backend" : "WSS jeu";

  if (status === "off") {
    return (
      <span className="hidden lg:block text-xs text-gray-400">
        Actualisé toutes les 10s
      </span>
    );
  }

  const style = {
    connected: { dot: "bg-emerald-500", label: "Temps réel" },
    connecting: { dot: "bg-amber-500 animate-pulse", label: "Connexion…" },
    error: { dot: "bg-red-500", label: `Erreur temps réel (${usingStream ? "SSE" : "WSS"})` },
  }[status];

  // Détail au survol : canal concerné, état et dernier message d'erreur.
  const stateLabel = { connected: "connecté", connecting: "connexion en cours", error: "erreur" }[status];
  const detail = `${channel} : ${stateLabel}${error ? ` — ${error}` : ""}`;

  return (
    <span
      title={detail}
      className="hidden lg:flex items-center gap-1.5 text-xs text-gray-400"
    >
      <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden />
      {style.label}
    </span>
  );
}

export function NavBar() {
  const pathname = usePathname();

  return (
    <>
      {/* Barre supérieure — brand toujours visible, liens sur desktop */}
      <header className="sticky top-0 z-40 border-b border-gray-800 bg-gray-950/90 backdrop-blur">
        <nav
          aria-label="Navigation principale"
          className="max-w-7xl mx-auto flex items-center justify-between px-4 sm:px-6 h-14"
        >
          <Link href="/" className="font-bold tracking-tight text-white">
            ⚔️ Artifacts MMO
          </Link>
          <div data-testid="desktop-nav" className="hidden md:flex items-center gap-1">
            {DESKTOP_PRIMARY.map((item) => {
              const active = isDestinationActive(item, pathname);
              return item.children ? (
                <ToolsMenu key={`${item.id}-${pathname}`} item={item} active={active} />
              ) : (
                <Link
                  key={item.id}
                  href={item.href ?? "/"}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-lg px-3 py-1.5 text-sm transition-colors ${
                    active
                      ? "bg-gray-800 text-white"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  <span className="mr-1.5" aria-hidden>
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </div>
          <RealtimeIndicator />
        </nav>
      </header>

      {/* Tab bar mobile — fixée en bas, jamais défilante horizontalement */}
      <nav
        aria-label="Navigation mobile"
        className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-gray-800 bg-gray-950/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex">
          {MOBILE_TABS.map((item) => {
            const active = isDestinationActive(item, pathname);
            return (
              <Link
                key={item.id}
                href={item.href ?? "/"}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 min-w-16 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs ${
                  active ? "text-white" : "text-gray-400"
                }`}
              >
                <span className="text-lg leading-none" aria-hidden>
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
          <OverflowSheet key={pathname} groups={OVERFLOW_GROUPS} />
        </div>
      </nav>
    </>
  );
}
