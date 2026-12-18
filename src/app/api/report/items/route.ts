import { fetchItemCatalog } from "@/lib/api";
import { BackendHttpError } from "@/lib/api";

// Le catalogue ne change qu'au boot du backend : jamais pré-rendu, mais
// longuement cachable côté navigateur.
export const dynamic = "force-dynamic";

/**
 * Relais du catalogue d'items (`GET /report/items`) pour les fiches d'objet du
 * marchand : le navigateur ne parle jamais directement à l'API du jeu.
 *
 * `?codes=a,b` filtre le catalogue sur ces codes (dédupliqués) ; absent, tout
 * le catalogue est renvoyé. Les codes inconnus sont simplement omis.
 */
export async function GET(request: Request): Promise<Response> {
  const raw = new URL(request.url).searchParams.get("codes");
  const codes = raw
    ? [...new Set(raw.split(",").map((code) => code.trim()).filter(Boolean))]
    : [];

  try {
    // revalidate 0 : le relais lit toujours le backend à jour (le cache de
    // visite est côté navigateur, le cache Mongo est côté serveur).
    const catalog = await fetchItemCatalog(0);
    const entries =
      codes.length === 0
        ? [...catalog.values()]
        : codes.flatMap((code) => {
            const entry = catalog.get(code);
            return entry ? [entry] : [];
          });

    return Response.json(entries, {
      headers: { "Cache-Control": "private, max-age=3600" },
    });
  } catch (cause) {
    const status = cause instanceof BackendHttpError ? cause.status : 502;
    return new Response(`Catalogue des items indisponible (${status})`, {
      status: 502,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
