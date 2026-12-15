# Migration des appels backend

Comparaison complète entre les appels que le front fait aujourd'hui à
`artifacts-client` et la surface réelle du nouveau backend
(`/report`, `/commands`, `/simulation`), avec le plan d'implémentation.

Référence backend : `artifacts-client/src/main/kotlin/com/tellenn/artifacts`
(`report/ReportController`, `command/CommandController`,
`simulation/SimulationController`).

## 1. Résumé

- Le nouveau backend n'expose plus `/characters`, `/bank`, `/merchant`,
  `/grand-exchange` : tout passe par `/report/*` (lecture) et `/commands/*`
  (écriture).
- Presque aucun chemin n'est identique ; les **corps de réponse changent
  aussi** (DTO dédiés côté backend, pas les modèles du jeu).
- Deux appels n'ont **aucun remplacement** : `GET /characters/objectives` et
  `GET /bank/details`.
- Un appel est déjà migré : `GET /report/stream` (SSE, roadmap front #1–#5).
- `GET /report/history` garde son chemin ; seule la forme d'`ActivityView`
  est à vérifier (identique en pratique).
- Le backend expose en plus des endpoints que le front n'utilise pas encore
  (`/report/status`, `/report/raids`, `/report/events`, `/report/errors`,
  `/commands/manual`, `/simulation/local`, commandes gather/fight/grind…).

## 2. Tableau de correspondance

| # | Consommateur front | Appel actuel | Nouvel appel | État |
|---|---|---|---|---|
| 1 | `lib/api.ts` `fetchCharacters` | `GET /characters` | `GET /report/characters` | chemin + forme |
| 2 | `lib/api.ts` `fetchObjectives` | `GET /characters/objectives` | `GET /report/objectives` (planifié backend #23) | en attente backend |
| 3 | `lib/api.ts` `fetchBankItems` | `GET /bank/items` | `GET /report/bank` | chemin + forme |
| 4 | `lib/api.ts` `fetchBankDetails` | `GET /bank/details` | `GET /report/bank` (`gold`) | remplacé (slots/expansions retirés) |
| 5 | `lib/api.ts` `fetchGatheringTasks` | `GET /gathering-tasks` | `GET /report/queue` | chemin + forme + sémantique |
| 6 | `lib/api.ts` `fetchMerchantOffers` | `GET /merchant/offers` | `GET /report/merchant-items` | chemin + forme + pagination |
| 7 | `lib/api.ts` `fetchActivityHistory` | `GET /report/history` | `GET /report/history` | chemin identique, forme à vérifier |
| 8 | `app/merchant/actions.ts` `submitMerchantBuy` | `POST /merchant/buy` `{code, quantity}` | `POST /commands/merchant-buy` `{npc, code, quantity}` | chemin + corps + réponse |
| 9 | `app/grand-exchange/actions.ts` `submitBuy` | `POST /grand-exchange/buy` `{code, quantity, maxUnitPrice}` | `POST /commands/grand-exchange` `{action: "CREATE_BUY", code, quantity, price}` | chemin + corps + réponse |
| 10 | `app/grand-exchange/actions.ts` `submitSell` | `POST /grand-exchange/sell` `{code, quantity, unitPrice}` | `POST /commands/grand-exchange` `{action: "CREATE_SELL", code, quantity, price}` | chemin + corps + réponse |
| 11 | `app/grand-exchange/actions.ts` `submitCancel` | `POST /grand-exchange/cancel` `{orderId}` | `POST /commands/grand-exchange` `{action: "CANCEL", orderId}` | chemin + corps + réponse |
| 12 | `lib/report-stream.ts` | `GET /api/report/stream` → `GET /report/stream` | `GET /report/stream` | **déjà migré** |

## 3. Détail par appel

### 3.1 `GET /characters` → `GET /report/characters`

- **Nouveau type** : `CharacterStatus[]` (camelCase Jackson) :
  `{name, role, level, hp, maxHp, x, y, layer, gold, wisdom, task, taskType,
  taskProgress, taskTotal, inventory: [{slot, code, quantity}],
  skills: {mining, woodcutting, fishing, alchemy, weaponcrafting, ...}}`.
- **Ancien type** : `ArtifactsCharacter[]` (modèle du jeu, snake_case,
  ~80 champs).
- **Champs perdus** utilisés par `CharacterDetail` : `xp`, `max_xp`, tous les
  `*_xp`/`*_max_xp`, `attack_*`, `dmg_*`, `res_*`, tous les `*_slot`,
  `utility*_slot_quantity`, `inventory_max_items`, `cooldown`,
  `cooldown_expiration`, `effects`, `speed`, `haste`, `initiative`, `threat`,
  `dmg`, `prospecting`, `critical_strike`, `skin`, `account`, `map_id`.
- **Champs ajoutés** : `role` (le mapping `CHARACTER_META` côté front devient
  redondant) et `skills` (map au lieu des niveaux individuels).
- Le flux SSE (`/report/stream`) continue d'envoyer le `Character` complet :
  seulement l'état initial serveur est appauvri.
- **Plan** :
  - nouveau type `CharacterStatus` dans `types/character.ts`, et un
    adaptateur `toArtifactsCharacter()` si un composant a besoin de l'ancienne
    forme ;
  - dashboard et cartes : consommer `CharacterStatus` (nom, rôle, niveau,
    HP, position, or, tâche, inventaire) ;
  - page détail : n'afficher que les champs disponibles + la mise à jour SSE ;
  - **suivi backend** : exposer le `Character` complet (déjà lu par
    `ReportService.characters()`) sur `/report/characters/{name}` si le détail
    doit rester complet côté SSR.

### 3.2 `GET /characters/objectives` → aucun remplacement

- Aucun endpoint équivalent dans `/report` ; le champ `objective` des cartes
  et du détail restera vide.
- **Décidé** : nouvel endpoint backend `GET /report/objectives`, planifié dans
  `artifacts-client` (roadmap #23) ; côté front, suppression des props
  `objective` en attendant.

### 3.3 `GET /bank/items` → `GET /report/bank`

- **Nouveau type** : `BankItemView[]` = `{code, quantity}[]`, triés par
  quantité décroissante.
- **Ancien type** : `BankItem[]` avec tout le catalogue (nom, description,
  type, subtype, level, effects, craft, conditions, quantity) : c'est ce qui
  alimente la recherche par nom, les filtres par type et les icônes de
  `BankBrowser`.
- **Plan** :
  - `fetchBankItems()` pointe sur `/report/bank` ;
  - joindre les métadonnées item côté front via l'API publique
    `GET /items?size=100&page=n` (catalogue quasi statique, cache 24 h, même
    pattern que `fetchAllMaps`) : `types/bank.ts` garde `BankItem` comme
    forme jointe ;
  - fallback : afficher `code` + `quantity` si le catalogue public est
    injoignable ;
  - alternative backend : exposer le catalogue d'items déjà en cache côté
    serveur (`CatalogCache`) sur `/report/items`.

### 3.4 `GET /bank/details` → aucun remplacement

- L'ancien endpoint donnait `{gold, next_expansion_cost, expansions, slots}`.
- `BankService.gold()` existe côté backend mais n'est pas exposé ;
  expansions/slots ne sont pas dans l'état de banque local.
- **Décidé** : `gold` est ajouté à `GET /report/bank` (implémenté) ;
  slots/expansions sont abandonnés (non exposés).

### 3.5 `GET /gathering-tasks` → `GET /report/queue`

- **Nouveau type** : `WorkChunkView[]` =
  `{id, requester, itemCode, quantity, banked, state: "OPEN"|"LOCKED", claimedBy}`
  (`recipient` retiré le 2026-12-15 : le pool est libre, `claimedBy` dit qui l'a pris).
- **Ancien type** : `GatheringTaskStatus[]` =
  `{materialCode, skill, targetQuantity, producedQuantity, remaining,
  reserved, progressPercent, bankQuantityAtPost?, reservations[], createdAt}`.
- Changement de sémantique : le « pool de récolte » agrégé par matériau est
  devenu un **pool libre de chunks**, pris (verrouillés) par le membre
  d'équipage qui peut les servir.
- **Plan** :
  - regrouper les chunks par `itemCode` dans la page Tâches ;
  - `producedQuantity` ≈ somme des `banked`, `targetQuantity` ≈ somme des
    `quantity`, `reserved` ≈ somme des `quantity` des chunks `LOCKED` ;
  - `progressPercent` = `banked / quantity` par chunk ;
  - badge `OPEN`/`LOCKED` + `claimedBy`/`requester` à la place des
    réservations ;
  - `skill` : dériver du catalogue public (`/resources/{code}` expose le
    skill) ou d'une map statique code → skill ;
  - `bankQuantityAtPost` et `createdAt` n'existent plus : retirer ces
    affichages ;
  - option : bouton d'annulation par chunk plus tard (pas d'endpoint dédié
    aujourd'hui).

### 3.6 `GET /merchant/offers` → `GET /report/merchant-items`

- **Nouveau type** : `MerchantItemsView` =
  `{items: [{code, npc, currency, buyPrice?, sellPrice?}], total, page, size, pages}`.
- **Ancien type** : `MerchantOffer[]` =
  `{code, npc, currency, price, currencyInBank, affordable}`.
- **Champs perdus** : `currencyInBank` et `affordable` (calculés par
  l'ancien backend). `price` devient `buyPrice`.
- **Plan** :
  - adapter `types/merchant.ts` ;
  - charger les pages (`?page=&size=`) ;
  - recalculer `affordable = floor(currencyInBank / buyPrice)` quand
    `currencyInBank` est connu : or (si exposé par `/report/bank`) ou item
    devise via `/report/bank` ;
  - tant que l'or n'est pas exposé, afficher le prix et désactiver le champ
    « Achetable » (ou l'afficher « ? »).

### 3.7 `GET /report/history`

- Le chemin ne change pas. `ActivityView` =
  `{character, type, description, createdAt, receivedAt: Instant}` ;
  `ActivityEntry` côté front attend déjà des chaînes ISO.
- Spring Boot sérialise `Instant` en ISO-8601 (pas de timestamp numérique
  par défaut).
- **Plan** : vérifier en live que `receivedAt` est bien une chaîne ISO ; sinon
  adapter `ActivityEntry` (`number` → `new Date(...)`).

### 3.8 `POST /merchant/buy` → `POST /commands/merchant-buy`

- **Ancien corps** : `{code, quantity}` ; **nouveau** :
  `{npc, code, quantity}` (l'`npc` est fourni par chaque ligne du catalogue).
- **Ancienne réponse** : 202/409/400 `{status, reason}`.
- **Nouvelle réponse** : 202 `ManualTaskReport` =
  `{id, order: "MERCHANT_BUY", command, runner, state: "QUEUED"|"RUNNING"|"DONE"|"FAILED"|"CANCELLED", submittedAt, finishedAt?, detail?}` ;
  400 si commande invalide.
- **Plan** : envoyer `npc`, conserver l'`id`, puis attendre le résultat via
  `GET /commands/manual/{id}?wait=true&timeoutSeconds=...` et afficher
  `detail` (succès ou cause d'échec).

### 3.9–3.11 Grand Exchange → `POST /commands/grand-exchange`

Nouveau corps : `{action, orderId?, code?, quantity?, price?, character?}`,
`action ∈ BUY | FILL | CREATE_BUY | CREATE_SELL | CANCEL` (`GeAction`).

Correspondance des formulaires actuels :

| Formulaire front | Ancien appel | Nouvelle action |
|---|---|---|
| Acheter (prix max) | `POST /grand-exchange/buy {code, quantity, maxUnitPrice}` | `CREATE_BUY {code, quantity, price}` |
| Vendre | `POST /grand-exchange/sell {code, quantity, unitPrice}` | `CREATE_SELL {code, quantity, price}` |
| Annuler | `POST /grand-exchange/cancel {orderId}` | `CANCEL {orderId}` |

Nouvelles actions possibles à ajouter dans l'UI : `BUY {orderId, quantity}`
(prendre une vente existante) et `FILL {orderId, quantity}` (vendre à une
demande d'achat existante).

- **Réponse** : `ManualTaskReport` 202 (même pipeline que 3.8), plus de
  `{status, reason}`.
- **Plan** : factoriser un client `src/lib/commands.ts`
  (`submitCommand(kind, body)` + `waitForReport(id)`), puis brancher les
  actions marchand et GE dessus.

## 4. Endpoints backend (au-delà des appels migrés)

Consommés par §8 :

- `GET /report/status`, `/report/raids`, `/report/events`, `/report/errors` →
  page `/ops` ;
- `GET /commands/manual`, `DELETE /commands/manual/{id}` → page `/commands` ;
- `POST /commands/gather|fight|group-up|grind|merchant-sell` → formulaires de
  `/commands` ;
- `POST /simulation/local` → simulateur de `/commands` ;
- `GET /commands/grand-exchange` / `GET /commands/merchant-buy` → panneaux
  « ordres récents » des pages GE et marchand ;
- `POST /commands/grand-exchange` actions `BUY` / `FILL` → boutons
  « Prendre » / « Vendre » par ordre individuel du Grand Exchange.

Tout l'API backend exposé au front est désormais branché (`/report/*`,
`/commands/*`, `/simulation/local`).

## 5. Décisions (tranchées)

1. **Détail personnage** : endpoint backend dédié `GET /report/characters/{name}`
   (forme complète snake_case identique au SSE) — implémenté.
2. **Objectifs** : nouvel endpoint backend `GET /report/objectives` à créer,
   planifié dans `artifacts-client` (roadmap #23) ; l'affichage front revient
   quand il existe.
3. **Or et détails de banque** : `gold` ajouté à `GET /report/bank` ;
   slots/expansions abandonnés (non exposés) — implémenté.
4. **Métadonnées d'items** : `GET /report/items` servi par le cache Mongo du
   backend (plus d'appel à l'API publique côté front) — implémenté.
5. **Écritures** : la server action attend le rapport borné (30 s) via
   `GET /commands/manual/{id}?wait=true` ; le panneau « ordres récents » reste
   un chantier de §8.

## 6. Plan d'implémentation

### Phase 0 — socle

- `src/lib/backend.ts` : `API_BASE`, `backendFetch<T>()` (gestion d'erreur
  commune), constantes de chemins.
- `src/lib/commands.ts` : `submitCommand()`, `waitForReport()`.
- Nouveaux types backend dans `src/types/` (`character-status.ts`,
  `work-chunk.ts`, `merchant-item.ts`, `manual-task.ts`).

### Phase 1 — lectures (sans risque d'écriture)

1. `fetchActivityHistory` : vérifier la forme (`receivedAt`).
2. `fetchCharacters` → `/report/characters` + adaptation dashboard/détail.
3. `fetchBankItems` → `/report/bank` + jointure catalogue items.
4. `fetchGatheringTasks` → `/report/queue` + refonte de la page Tâches.
5. `fetchMerchantOffers` → `/report/merchant-items` + pagination.
6. Retirer `fetchObjectives` et `fetchBankDetails` (ou bandeau réduit).

Validation : `npm run lint`, `npm run build`, et vérification de chaque page
contre un backend local démarré.

### Phase 2 — écritures

7. Marchand : `npc` + `ManualTaskReport` + attente du résultat.
8. GE : mapping `CREATE_BUY` / `CREATE_SELL` / `CANCEL`, puis `BUY` / `FILL`.
9. Feedback UI : état de l'ordre (`QUEUED → RUNNING → DONE/FAILED`) et
   `detail` affiché.

### Phase 3 — nouvelles surfaces (optionnel)

10. `/report/status`, `/report/raids`, `/report/events`, `/report/errors`.
11. Panneau des ordres manuels (`/commands/manual`, annulation).
12. Simulateur (`/simulation/local`) et commandes gather/fight/grind.

## 7. Checklist de validation

- [ ] Aucune référence à `/characters`, `/bank`, `/merchant`, `/grand-exchange`
      hors de la doc.
- [ ] Chaque page lit un endpoint existant du backend (aucun 404).
- [ ] Les écritures affichent l'état final de l'ordre (DONE/FAILED + detail).
- [ ] `npm run lint` et `npm run build` passent.
- [ ] SSE toujours fonctionnel (`/report/stream`).
