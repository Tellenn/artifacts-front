import type { NextConfig } from "next";

// En dev, le navigateur (EventSource) appelle /api/... en même-origine : ce
// rewrite le route vers le backend Spring. En prod, le reverse proxy route
// déjà /api/... vers le backend, donc pas de rewrite (et pas d'API_URL figée
// au build dans la config Next).
const DEV_API_URL =
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8880";

const nextConfig: NextConfig = {
  // Génère un serveur autonome (.next/standalone) pour une image Docker minimale.
  output: "standalone",
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    return [{ source: "/api/:path*", destination: `${DEV_API_URL}/:path*` }];
  },
  images: {
    // Icônes d'items du jeu. Le CDN n'envoie pas de Cache-Control :
    // l'optimiseur Next les met en cache 31 jours (elles sont statiques).
    remotePatterns: [new URL("https://artifactsmmo.com/images/items/**")],
    minimumCacheTTL: 2678400,
  },
};

export default nextConfig;
