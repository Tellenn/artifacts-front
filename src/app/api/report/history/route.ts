import { API_BASE } from "@/lib/backend";

// Un historique temps réel n'est jamais pré-rendu ni mis en cache.
export const dynamic = "force-dynamic";

/**
 * Relais de l'historique d'activité vers le backend Spring, appelé à la
 * demande par la modale Historique (jamais au chargement de la page).
 */
export async function GET(request: Request): Promise<Response> {
  const requested = Number.parseInt(
    new URL(request.url).searchParams.get("limit") ?? "200",
    10,
  );
  const limit = Number.isNaN(requested)
    ? 200
    : Math.min(Math.max(requested, 1), 500);

  const upstream = await fetch(`${API_BASE}/report/history?limit=${limit}`, {
    cache: "no-store",
    signal: request.signal,
  });

  if (!upstream.ok || !upstream.body) {
    return new Response(`Historique indisponible (${upstream.status})`, {
      status: 502,
    });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
