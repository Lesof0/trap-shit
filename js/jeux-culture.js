/* Trap-Shit : mini-jeux : relier deux rappeurs par leurs feats, le plus de streams, le morpion. */
(function () {
'use strict';
const J = window.MJ, A = J.A, esc = J.esc, vue = J.vue;

// ---- relie deux rappeurs ----
let nivRelie = 'connus', memoGraphe = null;
// qui a fait un son avec qui, et les chemins les plus courts
function graphe(F, R) {
  const V = F.noms.map(() => new Map());
  for (let i = 0; i < F.liens.length; i += 3) { const [a, b, t] = F.liens.slice(i, i + 3); V[a].set(b, F.titres[t]); V[b].set(a, F.titres[t]); }
  const fiches = new Map(R.map(p => [J.plat(p[0]), p])), tete = (n, c) => J.photo(fiches.get(J.plat(F.noms[n])), c);
  // étapes jusqu'à « but » depuis chaque artiste
  const distances = but => { const d = Array(V.length).fill(-1); d[but] = 0; for (let f = [but]; f.length;) { const g = []; f.forEach(x => V[x].forEach((_, y) => { if (d[y] < 0) { d[y] = d[x] + 1; g.push(y); } })); f = g; } return d; };
  const court = (de, d) => { const c = [de]; while (d[c[c.length - 1]] > 0) { const x = c[c.length - 1]; c.push(J.melange([...V[x].keys()].filter(y => d[y] === d[x] - 1))[0]); } return c; };
  const chaineH = (c, but, fini) => `<ol class="chaine">${c.map((n, i) => `${i ? `<li class="lien-son">${esc(V[c[i - 1]].get(n))}</li>` : ''}<li class="maillon">${tete(n, 'mini-tete')}<b>${esc(F.noms[n])}</b></li>`).join('')}${fini ? '' : `<li class="lien-son vide">?</li><li class="maillon but">${tete(but, 'mini-tete')}<b>${esc(F.noms[but])}</b></li>`}</ol>`;
  // deux rappeurs à 2 ou 3 feats l'un de l'autre
  const paire = niv => { const choix = F.depart.slice(0, niv === 'connus' ? 40 : F.depart.length); let de, but, d; do { [de, but] = J.melange(choix); d = distances(but); } while (d[de] < 2 || d[de] > 3); return { de, but, d, min: d[de] }; }; // F.depart : du plus suivi au moins suivi
  return { V, noms: F.noms, distances, court, chaineH, paire, liste: F.noms.map((t, n) => ({ t, n })) };
}
J.graphe = () => J.charger('feats', 'rappeurs').then(([F, R]) => memoGraphe = memoGraphe || graphe(F, R));
// l'écran où on construit sa chaîne « c », avec « max » artistes au plus entre les deux ; fini(c) quand le but est atteint, abandon() si on laisse tomber
J.relier = (G, { c, but, min, max, fini, abandon, libelle, tete }) => {
  const dessine = msg => {
    vue(`${tete || ''}${G.chaineH(c, but)}<p class="verdict" role="status">${esc(msg || `Possible avec ${J.pluriel(min - 1, 'artiste')} entre les deux.`)}</p><div id="q-champ"></div>
      <p class="tools">${c.length > 1 ? '<button class="lien" data-a="retour">Enlever le dernier</button>' : ''}<button class="lien" data-a="abandon">${libelle}</button></p>`, { retour() { c.pop(); dessine(); }, abandon });
    const der = c[c.length - 1];
    J.champ(J.scene().querySelector('#q-champ'), G.liste, { label: `Qui a fait un son avec ${G.noms[der]} ?`, aide: 'Écris un nom', quand({ n }) {
      if (c.includes(n)) return dessine(`${G.noms[n]} est déjà dans la chaîne.`);
      if (!G.V[der].has(n)) return dessine(`Pas de son de ${G.noms[der]} avec ${G.noms[n]} dans notre liste. Essaie quelqu’un d’autre.`);
      if (max && n !== but && c.length > max) return dessine(`${J.pluriel(max, 'artiste')} au maximum : enlève le dernier et cherche plus court.`);
      c.push(n);
      if (n !== but && G.V[n].has(but)) c.push(but); // la dernière étape se fait toute seule
      if (c[c.length - 1] === but) fini(c); else dessine();
    } });
  };
  dessine();
};
J.ajouter({ id: 'relie', nom: 'Relie deux rappeurs', deco: '↔', infos: 'Deux rappeurs : relie-les en passant par le moins d’artistes possible.', meta: '1 à 8 joueurs · en ligne · 2 à 10 min',
  regle: 'Va du premier rappeur au second en passant par des gens qui ont fait un son ensemble. Le moins d’artistes possible entre les deux.',
  ouvrir() {
    const seul = () => J.avec(J.graphe(), G => {
      const lancer = () => {
        const { de, but, d, min } = G.paire(nivRelie);
        J.relier(G, { c: [de], but, min, libelle: 'Voir une solution', abandon() { J.fin({ titre: 'Le plus court', corps: G.chaineH(G.court(de, d), but, true), rejouer: lancer, libelle: 'Deux autres' }); },
          fini(c) { const e = c.length - 2, mieux = min - 1; J.fin({ titre: e === mieux ? 'Parfait' : 'Reliés !', texte: `${J.pluriel(e, 'artiste')} pour les relier${e === mieux ? ', impossible de faire plus court.' : `, le plus court en demande ${mieux}.`}`, corps: G.chaineH(c, but, true), rejouer: lancer, libelle: 'Deux autres' }); } });
      };
      vue(`<form class="panel dl">${J.radios('niv', 'Qui relier ?', [['connus', 'Les plus connus'], ['tous', 'Tout le monde']], nivRelie)}<div class="dact"><button class="primary">Jouer</button></div></form>`);
      J.scene().querySelector('form').addEventListener('submit', e => { e.preventDefault(); nivRelie = J.lu('niv'); lancer(); });
    }, seul);
    J.facons([['Seul', 'Deux rappeurs, autant d’essais que tu veux.', seul], ['En ligne', '5 manches, les deux mêmes rappeurs pour tout le monde. Le moins d’artistes au total gagne.', () => SALON.creer('relie')]]);
  } });

// ---- le plus de streams ----
const M = n => Math.round(n) + ' millions';
J.ajouter({ id: 'streams', nom: 'Qui a le plus de streams ?', deco: '+/−', infos: 'Deux sons : lequel a été le plus écouté sur Spotify ? Une erreur et c’est fini.', meta: '1 560 sons · 2 min',
  regle: 'Touche le son le plus écouté sur Spotify. Les écarts se resserrent à chaque bonne réponse.',
  ouvrir() {
    J.avec(J.charger('streams', 'rappeurs'), ([S, R]) => {
      const fiches = new Map(R.map(p => [p[0], p])), tete = x => J.photo(fiches.get(x[1].split(/,| & /)[0]) || null);
      const lancer = () => {
        let serie = 0, vus = new Set();
        const paire = () => {
          const large = Math.max(1.35, 3 - serie * .15), serre = Math.max(1.06, 1.5 - serie * .04);
          for (let k = 0; ; k++) {
            const a = S[J.alea(S.length)], b = S[J.alea(S.length)], r = Math.max(a[2], b[2]) / Math.min(a[2], b[2]);
            if (a !== b && r >= serre && (r <= large || k > 400) && (a[1] !== b[1] || k > 200) && (k > 300 || !vus.has(a) && !vus.has(b))) { vus.add(a).add(b); return [a, b]; }
          }
        };
        const face = (x, i, gagnant, choisi) => `<article class="face${gagnant === undefined ? '' : i === gagnant ? ' oui' : ' non'}">${tete(x)}<div><h2>${esc(x[0])}</h2><p>${esc(x[1])}</p>${gagnant === undefined ? `<button class="garde" data-a="choix" data-v="${i}">Celui-là</button>` : `<p class="streams">${M(x[2])}</p>${choisi === i ? '<p class="note" style="margin:0">Ton choix</p>' : ''}`}</div></article>`;
        const pose = () => {
          const [a, b] = paire(), g = a[2] > b[2] ? 0 : 1;
          vue(`<p class="round"><b>Lequel a le plus de streams ?</b><span>Série : ${serie}</span></p><div class="faces">${face(a, 0)}<span class="vs" aria-hidden="true">VS</span>${face(b, 1)}</div>`, { choix(n) {
            const ok = +n === g; if (ok) serie++;
            vue(`<p class="round"><b class="verdict ${ok ? 'oui' : 'non'}" role="status">${ok ? 'Oui' : 'Non, perdu'}</b><span>Série : ${serie}</span></p><div class="faces">${face(a, 0, g, +n)}<span class="vs" aria-hidden="true">VS</span>${face(b, 1, g, +n)}</div><div class="actions"><button class="btn" data-a="suite" data-focus>${ok ? 'Suivant' : 'Voir ma série'}</button></div><p class="note">Écoutes Spotify relevées en décembre 2026 (kworb.net).</p>`, {
              suite() { if (ok) pose(); else J.fin({ titre: `Série de ${serie}`, cle: 'streams', score: serie, texte: serie >= 15 ? 'Tu bosses chez Spotify ?' : serie >= 7 ? 'Belle série.' : 'Ça se joue à pas grand-chose.', rejouer: lancer }); } });
          } });
        };
        pose();
      };
      lancer();
    }, this.ouvrir.bind(this));
  } });

// ---- morpion (grille 3×3) ----
const mots = s => J.plat(s.t).split(' ').filter(Boolean), an = s => +s.d.slice(0, 4);
// invités d'un son : « Booba ft. Damso & Siboy » → damso, siboy
const invites = s => s.c.split(/ ft\.? | feat\.? | x |, | & /i).map(x => J.plat(x)).filter(Boolean);
function criteres(arts) {
  const l = [
    ['annee', 'Sorti avant 2019', s => an(s) > 0 && an(s) < 2019], ['annee', 'Sorti en 2019 ou 2020', s => an(s) === 2019 || an(s) === 2020], ['annee', 'Sorti en 2021 ou 2022', s => an(s) === 2021 || an(s) === 2022], ['annee', 'Sorti depuis 2023', s => an(s) >= 2023],
    ['genre', 'En solo', s => A.genre(s) === 'solo'], ['genre', 'En feat', s => A.genre(s) === 'feat'],
    ['titre', 'Un seul mot dans le titre', s => mots(s).length === 1], ['titre', 'Un chiffre dans le titre', s => /\d/.test(s.t)], ['titre', 'Titre de 3 mots ou plus', s => mots(s).length > 2]];
  'abcdefghijlmnoprstv'.split('').forEach(x => l.push(['lettre', `Commence par ${x.toUpperCase()}`, s => J.plat(s.t)[0] === x]));
  // l'invité que les trois ont le plus en commun
  const n = arts.map(a => { const m = {}; a.sons.forEach(s => { if (A.genre(s) === 'feat') new Set(invites(s)).forEach(x => { m[x] = (m[x] || 0) + 1; }); }); return m; }), eux = arts.map(a => J.plat(a.nom));
  const total = x => n.reduce((t, m) => t + m[x], 0);
  Object.keys(n[0]).filter(x => x.length > 2 && !eux.includes(x) && n.every(m => m[x]) && total(x) > 3).sort((x, y) => total(y) - total(x)).slice(0, 1).forEach(x => {
    const nom = arts[0].sons.flatMap(s => s.c.split(/ ft\.? | feat\.? | x |, | & /i)).find(y => J.plat(y) === x);
    l.push(['invite', `Avec ${nom.trim()}`, s => invites(s).includes(x)]);
  });
  return l;
}
const CARTES = A.ARTISTES.filter(a => a.fichier && a.albums !== false);
async function uneGrille() {
  for (let k = 0; k < 12; k++) {
    const arts = await Promise.all(J.melange(CARTES).slice(0, 3).map(a => A.chargerArtiste(a.id).then(D => ({ id: a.id, nom: a.nom, sons: D.sons }))));
    const familles = {}, vus = new Set();
    J.melange(criteres(arts)).filter(c => arts.every(a => new Set(a.sons.filter(c[2]).map(s => J.plat(s.t))).size >= (c[0] === 'invite' ? 1 : 4))).forEach(c => { if (!vus.has(c[0])) { vus.add(c[0]); familles[c[0]] = c; } });
    const cols = ['invite', ...J.melange(['annee', 'genre', 'titre', 'lettre'])].map(f => familles[f]).filter(Boolean).slice(0, 3);
    if (cols.length === 3) return { arts, cols: J.melange(cols) };
  }
  throw new Error('grille introuvable');
}
J.grille = uneGrille; J.criteres = criteres;
J.ajouter({ id: 'grille', nom: 'Morpion', deco: 'X O', infos: '9 cases : trouve un son qui colle à la fois au rappeur et à la colonne. Seul, ou à deux pour en aligner 3.', meta: '1 ou 2 joueurs · en ligne · 5 min',
  regle: 'Dans chaque case, un son du rappeur de la ligne qui respecte la colonne. Un son ne sert qu’une fois.',
  ouvrir() {
    const lancer = () => J.avec(uneGrille(), ({ arts, cols }) => {
      const cases = Array(9).fill(null), pris = new Set(), titres = new Map();
      let essais = 9;
      arts.forEach(a => a.sons.forEach(s => { const k = J.plat(s.t); if (k && !titres.has(k)) titres.set(k, { t: s.t, k }); }));
      const liste = [...titres.values()].sort((a, b) => a.t.localeCompare(b.t, 'fr'));
      const table = sol => `<div class="grille" role="group" aria-label="Grille de 9 cases"><span class="coin-vide" aria-hidden="true"></span>${cols.map(c => `<span class="col">${esc(c[1])}</span>`).join('')}${arts.map((a, y) => `<span class="lig">${esc(a.nom)}</span>${cols.map((c, x) => { const n = y * 3 + x, s = cases[n];
        return s ? `<span class="case oui">${esc(s)}</span>` : sol ? `<span class="case non">${esc(exemple(a, c))}</span>` : `<button class="case" data-a="case" data-v="${n}" aria-label="${esc(a.nom)}, ${esc(c[1])}">+</button>`; }).join('')}`).join('')}</div>`;
      const exemple = (a, c) => { const l = a.sons.filter(s => c[2](s) && !pris.has(J.plat(s.t))); return l.length ? l[0].t : '–'; };
      const dessine = (msg, bon) => vue(`<p class="round"><b>${J.pluriel(essais, 'essai')} restant${essais > 1 ? 's' : ''}</b><span>${cases.filter(Boolean).length} sur 9</span></p>${table()}<p class="verdict ${bon ? 'oui' : ''}" role="status">${esc(msg || 'Touche une case.')}</p><div id="q-champ"></div><p class="tools"><button class="lien" data-a="fini">J’abandonne, montre-moi</button></p>`, {
        case(n, b) {
          J.scene().querySelectorAll('.case').forEach(x => x.classList.toggle('ici', x === b));
          const a = arts[Math.floor(n / 3)], c = cols[n % 3], z = J.scene().querySelector('#q-champ');
          J.champ(z, liste, { label: `Un son de ${a.nom} · ${c[1][0].toLowerCase() + c[1].slice(1)}`, aide: 'Écris le titre', quand(it) {
            if (pris.has(it.k)) return dessine(`« ${it.t} » est déjà dans la grille.`);
            essais--;
            const s = a.sons.find(x => J.plat(x.t) === it.k && c[2](x));
            if (s) { cases[n] = s.t; pris.add(it.k); }
            if (!essais || cases.every(Boolean)) return termine();
            dessine(s ? `Oui, « ${s.t} ».` : `Non, « ${it.t} » ne va pas dans cette case.`, !!s);
          } });
          // au téléphone, le champ est sous la grille : on y va
          const inp = z.querySelector('input'); inp.focus(); inp.scrollIntoView({ block: 'center' });
        }, fini: () => termine() });
      function termine() {
        const n = cases.filter(Boolean).length;
        J.fin({ titre: `${n} sur 9`, cle: 'grille', score: n, texte: n === 9 ? 'Grille pleine. Respect.' : 'En clair : une réponse possible pour les cases vides.', corps: table(true), rejouer: lancer, libelle: 'Nouvelle grille' });
      }
      dessine();
    }, lancer);
    J.facons([['Seul', '9 essais pour remplir les 9 cases.', lancer],
      ['À deux, même écran', 'Chacun son tour. Le premier qui aligne 3 cases gagne.', () => J.joueurs({ min: 2, max: 2, mot: 'joueur', lancer(noms) { SALON.surPlace('grille', noms, {}); } })],
      ['En ligne', 'À deux, chacun sur son téléphone.', () => SALON.creer('grille')]]);
  } });
})();
