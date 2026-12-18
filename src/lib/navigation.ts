/**
 * Source unique de la navigation : entrées desktop, onglets mobiles, groupe
 * Outils et action Historique. Les composants ne codent jamais un lien en dur.
 */
export type NavPlacement =
  | "desktop-primary"
  | "mobile-tab"
  | "overflow"
  | "tools-child"
  | "page-action";

export interface NavDestination {
  id: string;
  label: string;
  icon: string;
  /** Adresse canonique ; absente pour le groupe Outils (simple disclosure). */
  href?: string;
  placements: NavPlacement[];
  /** Préfixes d'adresses qui gardent l'entrée active ; "/" ne matche que l'exact. */
  matchPrefixes: string[];
  children?: NavDestination[];
}

export const NAV_DESTINATIONS: NavDestination[] = [
  {
    id: "personnages",
    label: "Personnages",
    icon: "⚔️",
    href: "/",
    placements: ["desktop-primary", "mobile-tab"],
    matchPrefixes: ["/", "/characters"],
  },
  {
    id: "carte",
    label: "Carte",
    icon: "🗺️",
    href: "/map",
    placements: ["desktop-primary", "mobile-tab"],
    matchPrefixes: ["/map"],
  },
  {
    id: "banque",
    label: "Banque",
    icon: "🏦",
    href: "/bank",
    placements: ["desktop-primary", "mobile-tab"],
    matchPrefixes: ["/bank"],
  },
  {
    id: "echanges",
    label: "Échanges",
    icon: "📈",
    href: "/exchange",
    placements: ["desktop-primary", "mobile-tab"],
    matchPrefixes: ["/exchange"],
  },
  {
    id: "outils",
    label: "Outils",
    icon: "🛠️",
    placements: ["desktop-primary"],
    matchPrefixes: [],
    children: [
      {
        id: "ops",
        label: "Ops",
        icon: "🛠️",
        href: "/ops",
        placements: ["tools-child", "overflow"],
        matchPrefixes: ["/ops"],
      },
      {
        id: "ordres",
        label: "Ordres",
        icon: "🎮",
        href: "/commands",
        placements: ["tools-child", "overflow"],
        matchPrefixes: ["/commands"],
      },
      {
        id: "simulation",
        label: "Simulation",
        icon: "🎲",
        href: "/simulation",
        placements: ["tools-child", "overflow"],
        matchPrefixes: ["/simulation"],
      },
      {
        id: "reglages",
        label: "Réglages",
        icon: "⚙️",
        href: "/settings",
        placements: ["tools-child", "overflow"],
        matchPrefixes: ["/settings"],
      },
    ],
  },
  {
    id: "historique",
    label: "Historique",
    icon: "📜",
    href: "/?history=1",
    placements: ["page-action"],
    matchPrefixes: [],
  },
];

export const DESKTOP_PRIMARY = NAV_DESTINATIONS.filter((destination) =>
  destination.placements.includes("desktop-primary"),
);

export const MOBILE_TABS = NAV_DESTINATIONS.filter((destination) =>
  destination.placements.includes("mobile-tab"),
);

/** Groupes de la feuille « Plus » : aujourd'hui les seuls enfants d'Outils. */
export const OVERFLOW_GROUPS = NAV_DESTINATIONS.filter(
  (destination) => (destination.children?.length ?? 0) > 0,
).map((destination) => ({
  label: destination.label,
  items: (destination.children ?? []).filter((child) =>
    child.placements.includes("overflow"),
  ),
}));

export const HISTORY_ACTION = NAV_DESTINATIONS.find(
  (destination) => destination.id === "historique",
);

function matchesPrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/";
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Une entrée est active si elle-même ou un de ses enfants matche l'adresse. */
export function isDestinationActive(
  destination: NavDestination,
  pathname: string,
): boolean {
  if (destination.matchPrefixes.some((prefix) => matchesPrefix(pathname, prefix))) {
    return true;
  }
  return (
    destination.children?.some((child) =>
      isDestinationActive(child, pathname),
    ) ?? false
  );
}
