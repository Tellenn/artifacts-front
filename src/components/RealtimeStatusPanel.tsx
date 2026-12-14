"use client";

import {
  useRealtimeError,
  useRealtimeStatus,
  type RealtimeStatus,
} from "@/lib/realtime";
import {
  useReportStreamError,
  useReportStreamStatus,
  type ReportStreamStatus,
} from "@/lib/report-stream";

const STATUS_LABELS: Record<RealtimeStatus | ReportStreamStatus, string> = {
  off: "Inactif",
  connecting: "Connexion…",
  connected: "Connecté",
  error: "Erreur",
};

const STATUS_DOTS: Record<RealtimeStatus | ReportStreamStatus, string> = {
  off: "bg-gray-500",
  connecting: "bg-amber-500 animate-pulse",
  connected: "bg-emerald-500",
  error: "bg-red-500",
};

interface ChannelRowProps {
  label: string;
  hint: string;
  status: RealtimeStatus | ReportStreamStatus;
  error: string | null;
}

function ChannelRow({ label, hint, status, error }: ChannelRowProps) {
  return (
    <div className="flex items-start gap-2.5">
      <span
        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${STATUS_DOTS[status]}`}
        aria-hidden
      />
      <div className="space-y-0.5">
        <p className="text-sm">
          <span className="font-medium">{label}</span>
          <span className="text-gray-400"> : {STATUS_LABELS[status]}</span>
        </p>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <p className="text-xs text-gray-500">{hint}</p>
      </div>
    </div>
  );
}

/**
 * État des deux canaux temps réel, affiché dans Réglages pour diagnostiquer la
 * pastille « Erreur temps réel » : le SSE backend ne dépend pas de la clé,
 * contrairement au WSS jeu.
 */
export function RealtimeStatusPanel() {
  const streamStatus = useReportStreamStatus();
  const streamError = useReportStreamError();
  const wssStatus = useRealtimeStatus();
  const wssError = useRealtimeError();

  return (
    <section className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 sm:p-6 space-y-4 max-w-xl">
      <h2 className="font-semibold">Temps réel</h2>
      <ChannelRow
        label="Flux backend (SSE)"
        hint="Snapshots personnages via /report/stream — indépendant de la clé API."
        status={streamStatus}
        error={streamError}
      />
      <ChannelRow
        label="WebSocket du jeu (WSS)"
        hint="Nécessite la clé API ci-dessus et une connexion sortante vers realtime.artifactsmmo.com."
        status={wssStatus}
        error={wssError}
      />
    </section>
  );
}
