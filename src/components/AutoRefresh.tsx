"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeStatus } from "@/lib/realtime";
import { useReportStreamStatus } from "@/lib/report-stream";

interface AutoRefreshProps {
  /** Intervalle de rafraîchissement en secondes. */
  intervalSeconds?: number;
}

/**
 * Redemande le rendu serveur à intervalle régulier (router.refresh) —
 * uniquement quand aucun canal temps réel n'est connecté : dès que les
 * personnages arrivent en push (SSE backend, ou WSS jeu en attendant),
 * le polling n'a plus de raison d'être.
 */
export function AutoRefresh({ intervalSeconds = 10 }: AutoRefreshProps) {
  const router = useRouter();
  const realtimeStatus = useRealtimeStatus();
  const streamStatus = useReportStreamStatus();

  useEffect(() => {
    if (streamStatus === "connected" || realtimeStatus === "connected") return;

    const id = setInterval(() => {
      if (!document.hidden) {
        router.refresh();
      }
    }, intervalSeconds * 1000);
    return () => clearInterval(id);
  }, [router, intervalSeconds, realtimeStatus, streamStatus]);

  return null;
}
