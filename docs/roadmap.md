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
- En dev, front `:3000` et back `:8880` sont deux origines : un rewrite Next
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

---

# Migration vers la nouvelle API backend

Comparaison complète et plan détaillé : [backend-api-migration.md](backend-api-migration.md).
Le backend `artifacts-client` n'expose plus `/characters`, `/bank`,
`/merchant`, `/grand-exchange` : lecture sur `/report/*`, écriture sur
`/commands/*`, simulation sur `/simulation/*`.

## 6. Lectures REST (`/report`)

**Statut :** fait (lint + build ; validation live à refaire backend démarré)

- `fetchCharacters` → `GET /report/characters` (`CharacterStatus[]`,
  camelCase : `maxHp`, `taskType`, `skills`…) : adapter le type et les écrans
  dashboard/détail (le SSE garde le snapshot complet).
- `fetchBankItems` → `GET /report/bank` (`{code, quantity}[]`) : joindre les
  métadonnées du catalogue d'items publiques pour la recherche/filtres.
- `fetchGatheringTasks` → `GET /report/queue` (`WorkChunkView[]`) : refonte de
  la page Tâches autour des chunks (`OPEN`/`LOCKED`, `banked`, `claimedBy`).
- `fetchMerchantOffers` → `GET /report/merchant-items` (paginé,
  `buyPrice`/`sellPrice`, plus de `currencyInBank`/`affordable` calculés).
- `fetchActivityHistory` : chemin inchangé (`GET /report/history`), vérifier
  la sérialisation d'`Instant`.
- `fetchObjectives` et `fetchBankDetails` : **aucun remplacement** backend →
  retirer les affichages, ou suivre l'ajout d'endpoints (objectifs, or/slots).

## 7. Écritures (`/commands`)

**Statut :** fait (lint + build ; validation live à refaire backend démarré)

- `POST /merchant/buy` → `POST /commands/merchant-buy {npc, code, quantity}`.
- `POST /grand-exchange/{buy,sell,cancel}` →
  `POST /commands/grand-exchange {action, ...}` :
  `CREATE_BUY` / `CREATE_SELL` / `CANCEL`, plus `BUY` / `FILL` branchés par
  ordre individuel (« Prendre » une vente, « Vendre » à une demande d'achat).
- Les réponses sont des `ManualTaskReport` (`id`, `state`,
  `QUEUED → RUNNING → DONE/FAILED`, `detail`) : conserver l'`id` et attendre
  le résultat via `GET /commands/manual/{id}?wait=true`.

## 8. Nouvelles surfaces backend

**Statut :** fait (lint + build ; validation live à refaire backend démarré)

- Page **`/ops`** : `/report/status` (boucles), `/report/raids` (raid en cours),
  `/report/events` (flux monde + événements actifs), `/report/errors`
  (diagnostic détaillé, stack traces incluses).
- Page **`/commands`** : panneau des ordres manuels (`/commands/manual`,
  annulation `DELETE /commands/manual/{id}`) et commandes manuelles
  gather/fight/group-up/grind/merchant-sell.
- Simulateur local (`POST /simulation/local`) intégré à `/commands` :
  personnage, monstre, runs, graine, journal de la bataille d'exemple.
- `NavBar` : entrées Ops et Ordres ; la tab bar mobile devient scrollable.

## 9. Décisions backend

**Statut :** fait

- **Détail personnage complet : oui** → `GET /report/characters/{name}` (même
  forme snake_case que le SSE) est consommé par la page détail.
- **Or de banque : oui** → `gold` est inclus dans `GET /report/bank`, affiché
  sur /bank et utilisé pour l'« Achetable » du marchand.
- **Catalogue d'items : oui** → `GET /report/items` sert le cache Mongo du
  backend ; le front ne passe plus par l'API publique pour les métadonnées de
  banque.
- **Objectifs de personnage : nouvel endpoint backend** → planifié dans
  `artifacts-client` (roadmap #23), voir §10.

## 10. Objectifs de personnages (en attente backend #23)

**Statut :** bloqué (backend)

- Le backend planifie un `ObjectiveTracker` + `GET /report/objectives` (et le
  label par boucle dans `/report/status`) pour remplacer l'ancien
  `GET /characters/objectives`.
- Au retour de l'endpoint : réintroduire la ligne objectif sur les cartes et le
  détail, via le même map `{name: label}` qu'avant.

## 11. Navigation compacte et mobile

**Statut :** fait (lint, build, 20 tests Playwright)

- Menu desktop réduit à cinq entrées : Personnages (Tâches empilées dessous),
  Carte, Banque, Échanges (Grand Exchange + Marchand), Outils
  (Ops, Ordres, Simulation, Réglages).
- Barre mobile : quatre onglets (Personnages, Carte, Banque, Échanges) plus
  une feuille « Plus » pour le reste. La tab bar n'est plus scrollable
  horizontalement (remplace la note de la §8).
- Historique : bouton sur la page Personnages ouvrant une modale native,
  chargée à la demande (`/api/report/history`) et sans requête au chargement.
- Anciennes adresses conservées en redirections 307 : `/tasks`,
  `/history`, `/grand-exchange`, `/merchant`.
- Spécification et plan : `artifacts-client/specs/002-compact-mobile-nav/`.

## 12. Fiche d'objet du marchand

**Statut :** fait (lint, build, 37 tests Playwright)

- Dans le Marchand (onglets Achat et Vente), chaque code d'item est un bouton
  « Détails de … » : popover au survol sur pointeur, feuille en bas de l'écran
  quand la largeur est < 768 px ou que l'ouverture vient d'un toucher.
- Contenu toujours servi par le catalogue du backend (relais same-origin
  `/api/report/items?codes=`) : jamais de stat inventée ni traduite ; effets et
  conditions affichés tels quels, états vides explicites, fabrication en
  résumé repliable, « Détails indisponibles » si le code est inconnu ou le
  catalogue en panne.
- Au clavier, Tab sur le déclencheur ouvre la fiche ; Échap la ferme et rend le
  focus. Une fiche ouverte au clavier survit à la sortie du pointeur, une fiche
  ouverte au survol se ferme.
- Aucun achat ni vente n'est déclenché par l'ouverture ou la fermeture d'une
  fiche.
- Spécification et plan : `artifacts-client/specs/006-merchant-item-tooltip/`.
