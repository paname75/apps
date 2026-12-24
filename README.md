# apps

Petites applications web personnelles, servies par GitHub Pages depuis la branche `main`.

Chaque application vit dans son propre dossier à la racine, avec un `index.html` autonome.
Les données de chaque app restent dans le navigateur de l'appareil (IndexedDB ou stockage local).

| App | Dossier | Adresse |
| --- | --- | --- |
| Today · Mon programme | `today/` | https://paname75.github.io/apps/today/ |
| Suivi Muscu · Haut / Bas | `suivi-muscu/` | https://paname75.github.io/apps/suivi-muscu/ |
| Recomp Tracker | `recomp/` | https://paname75.github.io/apps/recomp/ |
| Tempo PPL | `ppl/` | https://paname75.github.io/apps/ppl/ |

## Ajouter une app

1. Créer un dossier `nom-de-l-app/` avec `index.html`, `apple-touch-icon.png` (180 × 180) et `manifest.webmanifest`.
2. Ajouter une entrée dans `index.html` à la racine et une ligne dans ce tableau.

## Installer sur iPhone

Ouvrir l'adresse de l'app dans Safari, puis Partager → Sur l'écran d'accueil.

## Actualiser Today

Dans « Mon plan et mes données », exporte le plan et le journal séparément. Le plan JSON permet de restaurer ta routine. Le journal contient tes saisies et ne peut pas être réimporté dans Today. Conserve les deux fichiers en privé.

Compare les routines avant de valider si les prises ou les créneaux Suivi Muscu changent, ou si une alerte disparaît.

- **Conserver ma routine** actualise les séances, la nutrition et les cibles nutritionnelles. Today garde tes prises prévues et réunit les alertes et les créneaux des deux plans.
- **Remplacer ma routine** utilise le plan importé en entier.
- **Annuler** laisse le plan et le journal intacts.

Les prises enregistrées restent à leur date avec leur quantité et leur unité d’origine. Un avertissement signale les écarts avec le plan affiché. Vérifie les doublons avant toute nouvelle prise.

## Tester Today

Depuis la racine, avec Node 20+, `playwright-core` et Chromium installés, exécuter `node tests/today.cjs`. Définir `CHROMIUM_PATH` si Chromium se trouve en dehors du cache Playwright. Le test utilise des plans fictifs et intercepte les requêtes du navigateur pour servir uniquement les fichiers locaux.

## Publier sur GitHub Pages

GitHub Pages publie automatiquement la racine de `main`. Après une modification de `today/today.js`, reporter les 12 premiers caractères de `sha256sum today/today.js` dans le paramètre `?v=` du script dans `today/index.html`. Le test vérifie cette version pour éviter de réutiliser un ancien script en cache.

Après les tests et l’envoi sur `main`, vérifier que la publication a réussi et que les fichiers servis correspondent au commit publié.
