/**
 * Base URL du backend Spring (`artifacts-client`), lue à l'exécution pour que
 * l'image Docker reste configurable via `API_URL`. `NEXT_PUBLIC_API_URL` reste
 * un fallback de compatibilité (valeur figée au build).
 */
export const API_BASE =
  process.env.API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8888";
