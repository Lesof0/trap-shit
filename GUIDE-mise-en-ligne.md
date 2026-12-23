# Mettre Trap-Shit en ligne, pas à pas

Tout est gratuit. Compte environ 20 minutes la première fois.

**Ce qu'il faut :**

| Quoi | Pourquoi |
|---|---|
| **Git pour Windows** | envoyer le code depuis ton PC vers GitHub |
| **Un compte GitHub** | stocker le code et publier le site (GitHub Pages) |
| **Un compte Supabase** | *étape suivante* : les comptes utilisateurs et « Mes classements » |

Le site n'a pas d'étape de build : GitHub Pages publie les fichiers tels quels. Pas besoin de Netlify ou Vercel pour l'instant.

---

## Étape 0 (conseillée) : sortir le projet de OneDrive

OneDrive synchronise chaque fichier en permanence, y compris le dossier caché `.git` que Git va créer. Ça peut verrouiller des fichiers pendant un envoi ou créer des copies en conflit (`fichier-PC.js`).

Le plus simple : déplacer le dossier `APP RAP` vers, par exemple, un dossier `Projets` dans ton dossier utilisateur. Le code sera de toute façon sauvegardé sur GitHub.

Si tu préfères le laisser dans OneDrive, ça marche en général. En cas d'erreur bizarre de Git (« permission denied », « unable to unlink »), mets OneDrive en pause (icône nuage → Paramètres → Suspendre la synchronisation) et recommence.

Les commandes ci-dessous utilisent le chemin actuel. Si tu déplaces le dossier, remplace-le par le nouveau.

---

## Étape 1 : installer Git pour Windows

1. Ouvre PowerShell (touche Windows, tape « PowerShell », Entrée).
2. Tape :
   ```powershell
   winget install --id Git.Git -e
   ```
   Sans `winget` : va sur **git-scm.com**, clique **Download for Windows**, installe en laissant toutes les options par défaut.
3. **Ferme PowerShell et rouvre-le**, puis vérifie :
   ```powershell
   git --version
   ```
   Tu dois voir quelque chose comme `git version 2.x`.

---

## Étape 2 : créer le compte GitHub

1. Va sur **github.com/signup**.
2. Saisis ton e-mail, un mot de passe, un nom d'utilisateur. **Le nom d'utilisateur apparaîtra dans l'adresse du site** : `https://<nom>.github.io/trap-shit/`.
3. Valide le code reçu par e-mail.
4. Choisis le plan **Free**.

Ensuite, dis à Git qui tu es (une seule fois). Pour ne pas publier ton vrai e-mail, utilise l'adresse « noreply » de GitHub : sur github.com, photo de profil en haut à droite → **Settings** → **Emails**. Elle ressemble à `12345678+nom@users.noreply.github.com`.

```powershell
git config --global user.name "ton-nom-github"
```
```powershell
git config --global user.email "12345678+nom@users.noreply.github.com"
```

---

## Étape 3 : créer le dépôt sur GitHub

1. Sur github.com, bouton **+** en haut à droite → **New repository**.
2. **Repository name** : `trap-shit`.
3. Coche **Public**. GitHub Pages gratuit demande un dépôt public : le code sera visible par tous, ce qui ne pose pas de problème, il n'y a aucun secret dedans.
4. **Ne coche rien d'autre** (pas de README, pas de .gitignore, pas de licence).
5. **Create repository**. Laisse la page ouverte : elle affiche l'adresse du dépôt, `https://github.com/<nom>/trap-shit.git`.

---

## Étape 4 : envoyer le code

Le dépôt local est déjà créé (`git init`) : il reste à enregistrer et envoyer. Dans PowerShell, une commande après l'autre :

```powershell
cd "$HOME\OneDrive\Bureau\Claude\APP RAP"
```
```powershell
git add .
```
```powershell
git commit -m "Première version du site"
```
```powershell
git remote add origin https://github.com/<nom>/trap-shit.git
```
```powershell
git push -u origin main
```

Au premier `git push`, une fenêtre s'ouvre pour te connecter à GitHub : clique **Sign in with your browser** et autorise. C'est la seule fois.

Le fichier `.gitignore` garde sur ton PC, sans les publier : le brief, l'ancien `tournoi-huntrill.html` et le dossier `.claude`.

---

## Étape 5 : activer GitHub Pages

1. Sur la page du dépôt : onglet **Settings** (roue dentée, en haut).
2. Menu de gauche : **Pages**.
3. **Source** : *Deploy from a branch*.
4. **Branch** : `main`, dossier `/ (root)` → **Save**.
5. Attends 1 à 2 minutes, recharge la page : l'adresse du site s'affiche en haut, `https://<nom>.github.io/trap-shit/`.

Le lecteur YouTube marche directement en ligne (pas d'erreur 153).

---

## Mettre à jour le site ensuite

Après chaque modification :

```powershell
git add .
```
```powershell
git commit -m "Ce que j'ai changé"
```
```powershell
git push
```

Le site se met à jour tout seul en 1 à 2 minutes.

**À savoir :** les parties sont pour l'instant gardées dans le navigateur, **par adresse**. Une partie lancée sur `localhost:8000` n'apparaît pas sur `github.io`, et inversement. Pour la passer de l'un à l'autre : **Réglages → Exporter les choix**, puis **Importer une sauvegarde** sur l'accueil de l'autre. L'import accepte aussi les sauvegardes de l'ancien `tournoi-huntrill.html`. Les comptes Supabase régleront ça.

---

## Étape 6 : Supabase (comptes et « Mes classements » en ligne)

Le code des comptes est déjà dans le site. Il reste en veille tant que `js/config.js` est vide. Il manque juste le projet Supabase.

1. Va sur **supabase.com** → **Start your project** → **Continue with GitHub** (le plus simple : même compte).
2. **New project** :
   - **Name** : `app-rap` (seulement visible par toi)
   - **Database Password** : clique **Generate a password** et garde-le dans ton gestionnaire de mots de passe. **Ne me le donne pas**, je n'en ai pas besoin.
   - **Region** : *West EU (Paris)* ou la plus proche.
   - Plan **Free** → **Create new project** (2 minutes d'attente).
3. Une fois prêt : **Project Settings** (roue dentée en bas à gauche) → **API** (ou **API Keys**). Note deux choses :
   - **Project URL** : `https://xxxx.supabase.co`
   - la clé **anon** / **publishable** (`sb_publishable_…` ou un long texte qui commence par `eyJ`).

   Ces deux-là peuvent être dans le code du site et tu peux me les donner : elles sont faites pour être publiques, ce sont les règles d'accès (RLS) qui protègent les données.

   ⚠ La clé **service_role** / **secret** ne doit **jamais** être dans le site, ni m'être envoyée, ni être collée nulle part. (Le site refuse de démarrer les comptes s'il en détecte une.)

4. **Créer la table** : menu de gauche **SQL Editor** → **New query**. Ouvre le fichier `supabase/schema.sql` du projet, copie tout, colle-le, clique **Run**. Tu dois voir « Success. No rows returned ».

5. **Adresses du site** : menu de gauche **Authentication** → **URL Configuration** :
   - **Site URL** : `https://<nom>.github.io/trap-shit/`
   - **Redirect URLs** → **Add URL** : `https://<nom>.github.io/trap-shit/**` puis `http://localhost:8000/**` (pour tester sur le PC).

   C'est là que renvoient les liens des e-mails (confirmation du compte, mot de passe oublié).

6. **E-mails de confirmation** : par défaut, Supabase demande de confirmer son adresse par e-mail. Son envoi gratuit est limité à quelques e-mails par heure. Entre potes, tu peux le couper : **Authentication** → **Sign In / Providers** → **Email** → décoche **Confirm email** → **Save**. Le compte est alors actif tout de suite. Les deux cas marchent avec le site.

7. **Brancher le site** : donne-moi la **Project URL** et la clé **anon / publishable**, je les mets dans `js/config.js`. Tu peux aussi les coller toi-même entre les guillemets de ce fichier. Puis `git add .`, `git commit -m "Comptes"`, `git push`.

**Comment ça marche ensuite :**
- On peut toujours jouer sans compte. Les parties restent alors dans le navigateur, et le site propose de créer un compte (en fin de partie et sur « Mes classements »).
- À la connexion, les parties jouées sur ce navigateur sont ajoutées au compte. Chaque choix est envoyé au compte une seconde après, et récupéré sur les autres appareils.
- Si internet coupe, rien n'est perdu : c'est envoyé dès que ça revient.
- À la déconnexion, les parties du compte sont retirées de ce navigateur (elles restent dans le compte).
- Un robot GitHub réveille la base chaque jour, sinon Supabase la met en pause au bout d'une semaine sans visite. **Après 60 jours sans aucune modification du site, GitHub arrête ce robot** et envoie un e-mail : sur la page du dépôt, onglet **Actions** → **Réveil de la base** → **Enable workflow**.
