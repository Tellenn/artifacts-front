import { API_BASE } from "@/lib/backend";

// Un flux SSE n'est jamais pré-rendu ni mis en cache.
export const dynamic = "force-dynamic";

/**
 * Relais SSE vers le backend Spring (`GET /report/stream`).
 *
 * En production, le rewrite `/api/*` de next.config n'existe pas : sans cette
 * route, `/api/report/stream` tombe sur un 404 de Next et l'EventSource se
 * ferme aussitôt. Ici le front sert lui-même le flux, donc aucun reverse proxy
 * dédié à `/api` n'est nécessaire.
 *
 * `Cache-Control: no-transform` empêche la compression Next de bufferiser le
 * flux, `X-Accel-Buffering: no` fait de même pour un nginx devant le front.
 */
export async function GET(request: Request): Promise<Response> {
  const upstream = await fetch(`${API_BASE}/report/stream`, {
    headers: { Accept: "text/event-stream" },
    cache: "no-store",
    // Le client qui se déconnecte libère aussi la connexion amont.
    signal: request.signal,
  });

  if (!upstream.ok || !upstream.body) {
    return new Response(`Flux temps réel indisponible (${upstream.status})`, {
      status: 502,
    });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
