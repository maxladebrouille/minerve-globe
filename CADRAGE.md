# Minerve VC Globe — Dossier de cadrage (Phase 0)

Date : 2026-12-09 · Source : *Cahier des charges – Minerve VC Globe (reverse engineering de YCGlobe)*.
Ce fichier est le livrable nommé par le CDC §9.1 (Phase 0 : « dossier de cadrage validé ») : il fige
les décisions qui commandent tout le build, pour que les phases 1+ ne se rouvrent pas.

## 1. Décisions arrêtées

| # | Question (CDC §9.3) | Décision (fondateur, 2026-12-09) |
|---|---|---|
| 1 | Nature du produit | **Outil interne d'abord**, vitrine publique ensuite. *(non tranché au formulaire — position retenue par défaut, à confirmer)* |
| 2 | Périmètre pilote | **Monde entier** (pas de restriction France/Europe ni de stade) |
| 3 | Sources de données | **100 % ouvertes et propres** — aucun abonnement commercial (Dealroom/Crunchbase/PitchBook). Zéro risque licence |
| 4 | Socle technique | **On garde le globe existant** (Vite + MapLibre) comme socle et on lui branche données + backend. Pas de reconstruction React+TS |

## 2. Conséquences qui en découlent

- **Licences (§8.3)** : plus de fourcheur « affichage/export autorisé ? ». Les deux jeux actuels sont
  CC BY 4.0 (attribution obligatoire → ligne de crédits conservée). Toute nouvelle donnée doit passer
  le même filtre avant d'entrer.
- **RGPD (§8.2)** : un pilote *monde* à sources ouvertes reste léger tant qu'on n'affiche **pas** de
  fiches nominatives de partners/fondateurs sur la version publique. D'où : interne d'abord ; les
  personnes restent des **statistiques agrégées** tant qu'un avis juridique (AIPD) n'a pas tranché.
- **Couverture vs vérification** : « monde entier » est déjà la couverture du globe (13 525 fonds,
  1 417 investisseurs). La *vérification* fiche par fiche, elle, sera plus dense là où la donnée
  ouverte existe (US/Europe) et plus mince ailleurs — la date « verified » (voir §3) rend cet écart
  visible au lieu de le masquer. Critère de recette §9.4 (« ≥ 90 % des champs clés remplis ») sera
  mesuré **par région**, pas globalement.
- **Socle = globe actuel** : le CDC §4.2 recommande React+TS ; on s'en écarte sciemment. Le globe
  déployé délivre déjà §3.2/§3.3/§3.6 (globe 3D, filtres, fiches, DA) en vanilla JS + Vite. Brancher
  un backend (§5) sous une UI qui marche est moins cher que reconstruire l'UI pour rien.

## 3. Phase 0 — état des livrables

| Livrable | État |
|---|---|
| Dossier de cadrage (ce fichier) | ✅ |
| Socle en ligne | ✅ `https://minerve-globe.vercel.app` |
| **Date de vérification + source sur chaque fiche** (CDC §1, §3.1) | ✅ fermé sur le socle |
| **Export CSV de la vue courante** (CDC §4.3, recette §9.4) | ✅ fermé sur le socle |

## 4. Reste à faire (phases 1+ — cf. CDC §9.1)

1. **Phase 1 — Données socle.** Modèle Postgres/PostGIS (§5.2), pipeline d'enrichissement (§6),
   contrôles qualité, snapshot daté. *C'est la phase qui porte la valeur (§6 : « la partie la plus
   lourde du projet »).*
   **Démarré (2026-12-09)** — premier snapshot de tours, sur sources ouvertes (voir §5) :
   `scripts/build-rounds.py` ingère **funding.tech.eu** (EU, CC BY) et **fundraisingfox rounds.csv**
   (monde, CC BY) → `startups.json` (**22 040 startups EU géocodées**, dernier tour + investisseurs),
   `coinvest.json` (300 paires) et `rounds-stats.json` (145 784 tours monde). Le globe expose une
   couche **Startups** + le filtre **« levée < 12 mois »**. *Quota API tech.eu atteint (~385 pages/heure
   par IP) : 38 500 des ~52 755 tours EU ingérés ; le run reprend ses pages manquantes au prochain
   passage (cache).*
   Reste : Postgres/PostGIS, dédoublonnage multi-sources, contrôle qualité, snapshot quotidien.
2. **Phase 2 — MVP interne.** Backend + snapshot CDN + facettes serveur, fiches enrichies, SSO.
3. **Phase 3 — Intelligence.** Chat NL→filtres (§5.4), insights VC (§3.4), classements, graphe de
   co-investissement (§7.2).
4. **Phase 4 — Intégrations.** Liaison Attio (§7.3), alertes de filtre, listes de travail.
5. **Phase 5 — Public (option).** Anonymisation, anti-aspiration, SEO — **subordonnée à la décision
   #1** et à un avis juridique.

## 5. Questions encore ouvertes côté fondateur

- #1 (nature interne/public) : à confirmer ou infirmer en un mot.
- Sources ouvertes *au-delà* du globe actuel : quels registres ouverts viser en priorité (Pappers FR,
  registres locaux, presse) ? Le monde entier en sources ouvertes **pures** plafonne vite hors
  US/Europe — à mesurer avant d'investir la Phase 1.
