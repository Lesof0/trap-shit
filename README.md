# Trap-Shit

Classer tous les sons d'un artiste avec des duels « un son contre un autre ». Chaque joueur obtient son propre classement ; à plusieurs, un classement moyen en plus.

Partie rapide (par défaut, `cfg.top = 20`) : le top 20 est exact, la suite est rangée en groupes ex aequo. Partie complète (`cfg.top = 0`, et toutes les parties créées avant ce mode) : tout est départagé. On passe de l'une à l'autre dans Réglages sans perdre de choix.

Site statique : HTML, CSS et JavaScript classique. Aucune dépendance, aucune étape de build.

## Structure

```
index.html            accueil : un artiste par carte, lancement solo / à plusieurs, dernières parties
jouer.html            l'app de duels (jouer.html?p=<id de la partie>)
mes-classements.html  toutes les parties, en cours et terminées
compte.html           connexion, création de compte, mot de passe oublié
css/site.css          tout le style (noir de scène, flamme, Anton + Manrope)
js/config.js          URL et clé publique Supabase (vides = site sans comptes)
js/commun.js          outils communs : stockage des parties, chargement des artistes
js/nuage.js           comptes et sauvegarde en ligne (Supabase, chargé depuis jsDelivr)
js/parties.js         liste des parties, suppression, import d'une sauvegarde
js/accueil.js         cartes artistes et fenêtre de lancement
js/compte.js          page Compte
js/duels.js           moteur (tri fusion + vérification finale) et vues Duel / Classements / Choix / Sons / Réglages
data/artistes.js      la liste des cartes de l'accueil
data/huntrill.js      les sons de Huntrill (un fichier par artiste)
data/projets-2026.js  les albums, mixtapes et EP sortis en 2026 (« mot: projet », pochettes Apple Music)
supabase/schema.sql   la table « parties » et ses règles d'accès (RLS)
```

Les parties sont d'abord gardées dans le navigateur (localStorage). Connecté, chaque partie est aussi envoyée à Supabase ; la copie la plus récente (champ `rev`) gagne.

## Ajouter un artiste

1. Copier `data/huntrill.js` en `data/<artiste>.js` et remplir les sons (le format est décrit en haut du fichier).
2. Dans `data/artistes.js`, ajouter `fichier: 'data/<artiste>.js'` à sa carte (sans fichier, la carte affiche « Bientôt »).

## Lancer en local

Le lecteur YouTube ne marche pas en ouvrant le fichier directement (erreur 153). Dans PowerShell, depuis ce dossier :

```powershell
python -m http.server 8000
```

puis ouvrir http://localhost:8000.

## Mise en ligne

Voir `GUIDE-mise-en-ligne.md`.

Après chaque modification d'un fichier `css/` ou `js/`, augmente le numéro `?v=` dans les balises
`<script>` et `<link>` des 4 pages HTML (par exemple `?v=5` → `?v=6`) : sinon les navigateurs
peuvent garder l'ancienne version en mémoire.
