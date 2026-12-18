import http from "node:http";

/**
 * Faux backend pour les tests Playwright : réponses déterministes de tous les
 * endpoints consommés par les pages couvertes, plus un endpoint de contrôle
 * pour piloter les états d'erreur sans redémarrer le serveur.
 */
const PORT = Number(process.env.MOCK_BACKEND_PORT ?? 8899);

let historyMode = "ok";
let simulationMode = "ok";
let catalogMode = "ok";

const ACTIVITY = [
  {
    character: "Renoir",
    type: "gathering",
    description: "Récolte de cuivre",
    createdAt: "2026-12-18T10:00:00Z",
    receivedAt: "2026-12-18T10:00:01Z",
  },
  {
    character: "Renoir",
    type: "deposit_item",
    description: "Dépôt au coffre",
    createdAt: "2026-12-18T10:01:00Z",
    receivedAt: "2026-12-18T10:01:01Z",
  },
  {
    character: "Cloud",
    type: "fight",
    description: "Combat contre un poulet",
    createdAt: "2026-12-18T10:02:00Z",
    receivedAt: "2026-12-18T10:02:01Z",
  },
];

const CHARACTERS = [
  {
    name: "Renoir",
    role: "CRAFTER",
    level: 12,
    hp: 120,
    maxHp: 120,
    x: 0,
    y: 0,
    layer: "overworld",
    gold: 500,
    wisdom: 0,
    task: "gather",
    taskType: "resource",
    taskProgress: 2,
    taskTotal: 10,
    inventory: [],
    skills: {},
  },
];

const QUEUE = Array.from({ length: 6 }, (_, index) => ({
  id: index + 1,
  requester: "Renoir",
  itemCode: index % 2 === 0 ? "copper_ore" : "iron_ore",
  quantity: 100,
  goal: "copper_bar",
  banked: index * 5,
  state: index === 0 ? "LOCKED" : "OPEN",
  claimedBy: index === 0 ? "Kepo" : null,
}));

const PROGRESS = [
  {
    requester: "Renoir",
    itemCode: "copper_ore",
    goal: "copper_bar",
    delivered: 25,
    remaining: 275,
    total: 300,
    updatedAt: "2026-12-18T10:00:00Z",
  },
  {
    requester: "Renoir",
    itemCode: "iron_ore",
    goal: "iron_bar",
    delivered: 10,
    remaining: 290,
    total: 300,
    updatedAt: "2026-12-18T10:00:00Z",
  },
];

const MERCHANT_ITEMS = [
  { code: "copper_ore", npc: "forge", currency: "gold", buyPrice: 10, sellPrice: 5 },
  { code: "copper_helmet", npc: "forge", currency: "gold", buyPrice: 50, sellPrice: 25 },
  { code: "iron_ore", npc: "mine", currency: "gold", buyPrice: 20, sellPrice: 12 },
  { code: "coal", npc: "forge", currency: "gold", buyPrice: null, sellPrice: 3 },
  { code: "mystery_relic", npc: "wandering_merchant", currency: "gold", buyPrice: 999, sellPrice: 1 },
];

/**
 * Catalogue d'items (`GET /report/items`) : un objet d'équipement complet
 * (effets, conditions, recette), des matériaux sans effet, et volontairement
 * aucun `mystery_relic` pour l'état « détails indisponibles ».
 */
const ITEM_CATALOG = [
  {
    name: "Copper ore",
    code: "copper_ore",
    level: 1,
    type: "resource",
    subtype: "",
    description: "Minerai de cuivre brut.",
    conditions: [],
    effects: [],
    craft: null,
    tradeable: true,
    recyclable: false,
  },
  {
    name: "Copper helmet",
    code: "copper_helmet",
    level: 5,
    type: "armor",
    subtype: "helmet",
    description: "Un casque de cuivre simple.",
    conditions: [{ code: "level", operator: "gte", value: 5 }],
    effects: [
      { code: "attack", value: 5, description: "Attack" },
      { code: "earth_resistance", value: 3, description: null },
    ],
    craft: {
      skill: "gearcrafting",
      level: 3,
      items: [{ code: "copper_ore", quantity: 6 }],
      quantity: 1,
    },
    tradeable: true,
    recyclable: false,
  },
  {
    name: "Iron ore",
    code: "iron_ore",
    level: 2,
    type: "resource",
    subtype: "",
    description: "Minerai de fer.",
    conditions: [],
    effects: [],
    craft: null,
    tradeable: true,
    recyclable: false,
  },
  {
    name: "Coal",
    code: "coal",
    level: 1,
    type: "resource",
    subtype: "",
    description: "Charbon.",
    conditions: [],
    effects: [],
    craft: null,
    tradeable: true,
    recyclable: false,
  },
];

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

const LOADOUT_SLOTS = [
  "weapon",
  "rune",
  "shield",
  "helmet",
  "body_armor",
  "leg_armor",
  "boots",
  "ring1",
  "ring2",
  "amulet",
  "artifact1",
  "artifact2",
  "artifact3",
];

/** Le `SimulationView` post-spec 003 (ou sa forme d'avant quand `legacy`). */
function simulationView(runs) {
  const battles = Number.isInteger(runs) && runs > 0 ? runs : 100;
  const wins = Math.min(60, battles);
  const view = {
    characterName: "Renoir",
    monsterName: "Chicken",
    battles,
    wins,
    losses: battles - wins,
    winRate: (wins / battles) * 100,
    hpLeftLowest: 0,
    hpLeftMean: 4.2,
    hpLeftHighest: 11,
    turnsToWinMean: 4.5,
    consumablesTaken: 0,
    executionMillis: 12,
    xpMean: 1.5,
    goldMean: 0.2,
    drops: { feather: 3 },
    sampleBattle: {
      won: false,
      turns: 5,
      hpLeft: 0,
      consumablesTaken: 0,
      xp: 0,
      gold: 0,
      drops: {},
      log: [],
    },
  };
  // "legacy" : la réponse d'un backend d'avant le loadout echo.
  if (simulationMode !== "legacy") {
    view.loadout = {
      slots: LOADOUT_SLOTS.map((slot) => ({
        slot,
        code: slot === "weapon" ? "wooden_stick" : null,
        name: slot === "weapon" ? "Wooden Stick" : null,
        source: "WORN",
      })),
      potions: [],
    };
  }
  return view;
}

function readBody(request) {
  return new Promise((resolve) => {
    let raw = "";
    request.on("data", (chunk) => {
      raw += chunk;
    });
    request.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://${request.headers.host}`);
  const path = url.pathname;

  // Pilotage des états d'erreur depuis les tests.
  if (request.method === "POST" && path === "/__control") {
    const body = await readBody(request);
    if (typeof body.history === "string") historyMode = body.history;
    if (typeof body.simulation === "string") simulationMode = body.simulation;
    if (typeof body.catalog === "string") catalogMode = body.catalog;
    response.writeHead(204);
    response.end();
    return;
  }

  if (path === "/report/history") {
    if (historyMode === "error") return json(response, 500, { error: "boom" });
    if (historyMode === "empty") return json(response, 200, []);
    return json(response, 200, ACTIVITY);
  }

  if (path === "/report/characters") return json(response, 200, CHARACTERS);
  if (path === "/report/objectives") return json(response, 200, []);
  if (path === "/report/queue") return json(response, 200, QUEUE);
  if (path === "/report/queue/progress") return json(response, 200, PROGRESS);
  if (path === "/report/items") {
    if (catalogMode === "error") return json(response, 500, { error: "boom" });
    const code = url.searchParams.get("code");
    const type = url.searchParams.get("type");
    const items = ITEM_CATALOG.filter(
      (item) =>
        (code === null || item.code === code) &&
        (type === null || item.type === type),
    );
    return json(response, 200, items);
  }
  if (path === "/report/bank") return json(response, 200, { gold: 1000, items: [] });
  if (path === "/report/merchant-items") {
    return json(response, 200, {
      items: MERCHANT_ITEMS,
      total: MERCHANT_ITEMS.length,
      page: 1,
      size: 100,
      pages: 1,
    });
  }

  if (path === "/simulation/local") {
    const body = await readBody(request);
    return json(response, 200, simulationView(Number(body.runs)));
  }

  if (path.startsWith("/commands/")) return json(response, 200, []);

  // Surcharge de l'API publique Artifacts (cartographie, ressources).
  if (path === "/public/maps") return json(response, 200, { data: [], pages: 1 });
  if (path.startsWith("/public/resources/")) {
    return json(response, 200, {
      data: { code: path.split("/").pop(), skill: "mining" },
    });
  }
  if (path === "/public/monsters") return json(response, 200, { data: [], pages: 1 });

  json(response, 404, { error: `unknown mock endpoint: ${path}` });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`mock backend listening on http://127.0.0.1:${PORT}`);
});
