# Trap-Shit

Classer tous les sons d'un artiste avec des duels « un son contre un autre ». Chaque joueur obtient son propre classement ; à plusieurs, un classement moyen en plus.

Partie rapide (par défaut, `cfg.top = 20`) : le top 20 est exact, la suite est rangée en groupes ex aequo. Partie complète (`cfg.top = 0`, et toutes les parties créées avant ce mode) : tout est départagé. On passe de l'une à l'autre dans Réglages sans perdre de choix.

Site statique : HTML, CSS et JavaScript classique. Aucune dépendance, aucune étape de build.

## Structure

```
index.html            accueil : deux grandes cartes (Tournois, Mini-jeux) et les dernières parties ;
                      index.html#tournois : les concepts, les artistes, lancement solo / à plusieurs
jouer.html            l'app de duels (jouer.html?p=<id de la partie>)
mes-classements.html  toutes les parties, en cours et terminées
jeux.html             les 11 mini-jeux (jeux.html#blind, #top5, #grille…) ; jeux.html#ligne-ABCDE : partie en ligne
comparer.html         le classement d'un pote (tout est dans le lien) face au tien
compte.html           connexion, création de compte, mot de passe oublié, et « Tes stats »
css/site.css          tout le style (noir, jaune, rouge ; Big Shoulders Display + Archivo)
js/config.js          URL et clé publique Supabase (vides = site sans comptes)
js/commun.js          outils communs : stockage des parties, chargement des artistes
js/nuage.js           comptes et sauvegarde en ligne (Supabase, chargé depuis jsDelivr)
js/parties.js         liste des parties, suppression, import d'une sauvegarde
js/accueil.js         accueil, liste des tournois et fenêtre de lancement
js/compte.js          page Compte
js/stats.js           « Tes stats », calculées à partir des parties (page Compte)
js/moteur.js          calcul des classements (tri fusion + vérification finale), sans affichage
js/duels.js           page de jeu : vues Duel / Classements / Choix / Sons / Réglages
js/comparer.js        page Comparer
js/jeux.js            mini-jeux : menu, écrans, son, recherche, records (objet MJ)
js/salon.js           parties en ligne : code à 5 lettres, joueurs, meneur, coupures (objet SALON)
js/jeux-solo.js       top 5 à l'aveugle (sons, albums, rappeurs), blind test, quiz émojis, qui est-ce
js/jeux-culture.js    relie deux rappeurs, qui a le plus de streams, morpion
js/jeux-potes.js      ton équipe à 15 €, l'imposteur, blind test en équipe : versions sur un seul écran
js/jeux-multi.js      règles et écrans des 5 jeux en ligne (équipe, morpion, relie, imposteur, blind test)
data/artistes.js      la liste des tournois (« concept: true » : rangé avec les concepts)
data/huntrill.js      les sons de Huntrill (un fichier par artiste ; format détaillé en haut de data/booba.js)
data/projets-2026.js  les albums, mixtapes et EP sortis en 2026 (« mot: projet », pochettes Apple Music)
data/jeux-*.js        données des mini-jeux (rappeurs, feats, streams, émojis, sons, duos de l'imposteur), relevées en décembre 2026
supabase/schema.sql   la table « parties » et ses règles d'accès (RLS)
```

Les parties sont d'abord gardées dans le navigateur (localStorage). Connecté, chaque partie est aussi envoyée à Supabase ; la copie la plus récente (champ `rev`) gagne. Ouvrir une partie ne change pas `rev` : seul un choix ou un réglage le fait.

Une sélection de sons pas encore appliquée (onglet Sons) est gardée à part, dans ce navigateur seulement : `apprap-brouillon-<id>`.

## Solos et feats

Le type d'un son (4e case) décide s'il compte comme solo ou comme feat : `s` = l'artiste est seul à rapper ou chanter, tout le reste est un feat.
Un producteur, un DJ, un musicien ou un média crédité ne fait pas un feat ; un invité pas annoncé dans le titre, si.

## Mini-tournoi et stats

Mini-tournoi : un album (ou mixtape, EP) de 8 à 25 sons est tiré au sort, et la partie porte sur ses sons seulement. C'est une partie normale : son nom d'album vient de la sélection (`albumDe` dans `js/commun.js`). `albums: false` dans `data/artistes.js` retire une carte du tirage.

Stats : un seul classement par artiste (fini d'abord, puis le plus long). La note d'un album ou d'une année est la place moyenne de ses sons ; il en faut au moins 3 pour un album, 5 pour une année.

## Mini-jeux

Ils ne touchent ni aux parties ni à la base. Records et prénoms restent dans le navigateur (`apprap-jeux`, `apprap-noms-*`). Les extraits de 30 s viennent d'Apple (itunes.apple.com), les photos de Deezer.
Après un changement dans `data/jeux-*.js`, augmenter `VERSION` en haut de `js/jeux.js`. `data/jeux-sons.js` est un résumé des fichiers artistes : à refaire quand un titre ou un crédit change.

## Parties en ligne

Un canal temps réel Supabase par partie (`trapshit-CODE`) : des messages de passage, rien n'est écrit dans la base, pas besoin de compte. Un navigateur, « le meneur », tient la partie et renvoie l'état complet à tous ; s'il disparaît 12 s, le premier joueur encore là prend le relais. 8 joueurs au maximum.
Quand une règle ou la forme de l'état change dans `js/jeux-multi.js`, augmenter `VERSION` en haut de `js/salon.js` : deux versions différentes ne jouent pas ensemble.
Tout ce qui arrive du réseau passe par `propre()` ou `sain()`, et s'affiche avec `esc()`. Un joueur curieux peut lire les cartes des autres dans les messages : c'est accepté, c'est un jeu entre potes.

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
`<script>` et `<link>` des 6 pages HTML (par exemple `?v=5` → `?v=6`) : sinon les navigateurs
peuvent garder l'ancienne version en mémoire.
