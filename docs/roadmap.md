# Roadmap front-end

Chantiers planifiés du front, qui consomme l'API du backend
`artifacts-client`. Un chantier par section, avec son statut :
`à faire → en cours → fait`.

Référence backend : roadmap #18 de `artifacts-client`
(`docs/roadmap.md`) — canal **SSE** `GET /report/stream`, événements
nommés `character` portant à chaque fois un **snapshot complet** d'un
personnage (même forme que le type `ArtifactsCharacter` déjà consommé ici).

## Contexte : le temps réel aujourd'hui

- `src/lib/realtime.ts` ouvre **directement** le websocket du jeu
  (`wss://realtime.artifactsmmo.com`) avec la clé API du cookie, et met à
  jour les personnages depuis les messages `account_log`.
- Les pages serveur fetchent le REST du backend ; `AutoRefresh` redemande
  un rendu toutes les 10 s tant que le WSS n'est pas connecté.
- Conséquence : deux sources pour le même état (REST + WSS direct), et le
  front parle directement à l'API du jeu.

Cible : le backend pousse les personnages en SSE ; le front n'ouvre plus
le WSS du jeu pour eux. Les autres usages du WSS direct (Grand Exchange,
raids, événements) restent tant que le flux backend ne les couvre pas.

## 1. Client SSE

**Statut :** fait

- `src/lib/report-stream.ts` ouvre un `EventSource` sur
  `/api/report/stream` et expose le store (`useSyncExternalStore`) :
  `status: "off" | "connecting" | "connected" | "error"`, `lastError`,
  `characters`.
- `EventSource` reconnecte seul : aucune reconnexion réimplémentée,
  `onerror` ne fait que mettre à jour le statut.
- En dev, front `:3000` et back `:8888` sont deux origines : un rewrite Next
  (`next.config.ts`, uniquement en développement) route `/api/...` vers
  `API_URL`. En prod, le reverse proxy s'en charge ; `API_URL` n'est pas
  figée au build dans la config.
- Pas d'exposition de `NEXT_PUBLIC_API_URL` pour ce chemin.

## 2. Store de snapshots personnages

**Statut :** fait

- `event: character` → remplacement de l'entrée : `characters[name] =
  snapshot`. Aucun merge, aucun diff, aucun ordre à gérer : un snapshot
  tardif écrase un ancien sans corruption possible.
- Payload typé `ArtifactsCharacter` (`src/types/character.ts`), validé
  minimalement avant usage (name/hp/x/y) : un snapshot dégradé n'empoisonne
  jamais le store.
- Hooks de lecture : `useStreamCharacter(name)`, `useStreamCharacters()`,
  plus l'état de connexion.

## 3. Branchement de l'UI

**Statut :** fait

- `LiveCharacterCard`, `CharacterDetail` et `MapCharacterMarkers` lisent le
  snapshot SSE en priorité, puis le WSS direct, puis les props serveur.
- L'indicateur de connexion (`NavBar`) affiche le statut du SSE quand il
  tourne, sinon celui du WSS.
- `AutoRefresh` : ne rafraîchit que si ni le SSE ni le WSS ne sont
  connectés.
- `ReportStreamBoot` (monté dans `layout.tsx`) ouvre le flux.

## 4. Nettoyage du WSS direct

**Statut :** partiel (après #3)

- Le SSE est désormais la source prioritaire des personnages, mais
  `realtime.ts` reste en place : il sert de fallback et alimente encore le
  Grand Exchange, les raids et les événements.
- Restera à retirer les abonnements `account_log`/`raid_*`/`event_*` quand
  le flux backend exposera leur équivalent, écran par écran.
- La clé API du cookie reste utile aux lectures de l'API publique du jeu
  (cartes, ressources, monstres).

## 5. Robustesse et validation

**Statut :** partiel

- Fallback polling conservé quand le SSE est coupé.
- `npm run build` et `npm run lint` passent.
- Reste à vérifier en live (backend SSE démarré) : reconnexion après
  redémarrage, double onglet, et rendu visuel des écrans branchés.
