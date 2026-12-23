# Trap-Shit

Classer tous les sons d'un artiste avec des duels « un son contre un autre ». Chaque joueur obtient son propre classement ; à plusieurs, un classement moyen en plus.

Partie rapide (par défaut, `cfg.top = 20`) : le top 20 est exact, la suite est rangée en groupes ex aequo. Partie complète (`cfg.top = 0`, et toutes les parties créées avant ce mode) : tout est départagé. On passe de l'une à l'autre dans Réglages sans perdre de choix.

Site statique : HTML, CSS et JavaScript classique. Aucune dépendance, aucune étape de build.

## Structure

```
index.html            accueil : un artiste par carte, lancement solo / à plusieurs, dernières parties
jouer.html            l'app de duels (jouer.html?p=<id de la partie>)
mes-classements.html  toutes les parties, en cours et terminées
comparer.html         le classement d'un pote (tout est dans le lien) face au tien
compte.html           connexion, création de compte, mot de passe oublié
css/site.css          tout le style (noir, jaune, rouge ; Big Shoulders Display + Archivo)
js/config.js          URL et clé publique Supabase (vides = site sans comptes)
js/commun.js          outils communs : stockage des parties, chargement des artistes
js/nuage.js           comptes et sauvegarde en ligne (Supabase, chargé depuis jsDelivr)
js/parties.js         liste des parties, suppression, import d'une sauvegarde
js/accueil.js         cartes artistes et fenêtre de lancement
js/compte.js          page Compte
js/moteur.js          calcul des classements (tri fusion + vérification finale), sans affichage
js/duels.js           page de jeu : vues Duel / Classements / Choix / Sons / Réglages
js/comparer.js        page Comparer
data/artistes.js      la liste des cartes de l'accueil
data/huntrill.js      les sons de Huntrill (un fichier par artiste ; format détaillé en haut de data/booba.js)
data/projets-2026.js  les albums, mixtapes et EP sortis en 2026 (« mot: projet », pochettes Apple Music)
supabase/schema.sql   la table « parties » et ses règles d'accès (RLS)
```

Les parties sont d'abord gardées dans le navigateur (localStorage). Connecté, chaque partie est aussi envoyée à Supabase ; la copie la plus récente (champ `rev`) gagne. Ouvrir une partie ne change pas `rev` : seul un choix ou un réglage le fait.

Une sélection de sons pas encore appliquée (onglet Sons) est gardée à part, dans ce navigateur seulement : `apprap-brouillon-<id>`.

## Solos et feats

Le type d'un son (4e case) décide s'il compte comme solo ou comme feat : `s` = l'artiste est seul à rapper ou chanter, tout le reste est un feat.
Un producteur, un DJ, un musicien ou un média crédité ne fait pas un feat ; un invité pas annoncé dans le titre, si.

## Ajouter un artiste

1. Copier `data/booba.js` en `data/<artiste>.js` et remplir les sons (le format est décrit en haut du fichier). Ne jamais changer un `id` une fois en ligne : les parties s'en servent.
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
`<script>` et `<link>` des 5 pages HTML (par exemple `?v=5` → `?v=6`) : sinon les navigateurs
peuvent garder l'ancienne version en mémoire.
