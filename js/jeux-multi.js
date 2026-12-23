/* Trap-Shit : règles et écrans des mini-jeux à plusieurs. Le même code sert en ligne (js/salon.js) et sur un seul écran (SALON.surPlace).
   L'état « e » d'une partie est du JSON simple. agit(e, i, a) : le joueur n° i fait l'action a ; renvoie false si elle est refusée.
   attend(e) : les joueurs dont on attend quelque chose. saute(e, i) : jouer à la place d'un absent. expire(e) : le chrono est à zéro.
   e.chrono = [clé, durée en ms] : un nouveau compte à rebours démarre quand la clé change. c.moi = -1 : on regarde seulement. */
(function () {
'use strict';
const J = window.MJ, L = window.SALON, A = J.A, esc = J.esc, vue = J.vue;
const entier = (x, max) => Number.isInteger(x) && x >= 0 && x < max;
const parmi = (v, l) => l.includes(v) ? v : l[0]; // le premier choix par défaut
const etListe = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1];
const suite = n => Array.from({ length: n }, (_, i) => i);
const clair = t => Object.assign(new Error(t), { clair: true }); // une erreur à montrer telle quelle
const attendus = (l, c) => { const x = l.filter(i => i !== c.moi).map(i => c.noms[i]); return x.length ? `On attend ${esc(etListe(x))}. ${c.chrono}` : ''; };
const classement = (noms, pts, sens = -1) => `<ol class="bilan">${suite(noms.length).sort((a, b) => (pts[a] - pts[b]) * sens).map(i => `<li><span>${esc(noms[i])}</span><b>${esc(pts[i])}</b></li>`).join('')}</ol>`;
const gagnants = (noms, l) => l.length === 1 ? `${noms[l[0]]} gagne` : 'Égalité';

// ---------------- ton équipe : prix fixes ou enchères ----------------
const LIGNES = [['L’ancien', p => p[3] === 1], ['Années 2010', p => p[3] === 2], ['Nouvelle école', p => p[3] === 3], ['Marseille et le Sud', p => p[4] === 'M'], ['Belgique, Suisse et régions', p => p[4] === 'B' || p[4] === 'R']];
const BUDGET = 15, PRIX = [5, 4, 3, 2, 1], TOUR = 30000;
// ventes : [rappeur, joueur (-1 : refusé), prix, 1 si tiré au sort]
const achats = (e, i) => e.ventes.filter(v => v[1] === i), places = (e, i) => e.N - achats(e, i).length, argent = (e, i) => achats(e, i).reduce((n, v) => n - v[2], e.argent);
const plafond = (e, i) => argent(e, i) - places(e, i) + 1; // on garde toujours 1 € par place encore vide
const equipesDe = e => suite(e.nb).map(i => e.type === 'prix' ? (e.eq[i] || []).map((x, y) => [e.tirage[y][x], PRIX[x]]) : achats(e, i).map(v => [v[0], v[2]]));
const cout = c => c.reduce((n, x) => n + PRIX[x], 0);
// un nouveau rappeur : « depuis » parle en premier, ou le suivant qui a encore une place
function lot(e, depuis) {
  for (const k of suite(e.nb)) { const i = (depuis + k) % e.nb; if (places(e, i) > 0) { Object.assign(e, { premier: i, tour: i, m: null, dehors: Array(e.nb).fill(0), t: e.t + 1 }); e.chrono = [e.t, TOUR]; return; } }
  aVoter(e);
}
// au suivant qui peut encore monter ; s'il n'y en a plus, le rappeur est vendu, refusé ou tiré au sort
function suivant(e) {
  e.t++;
  for (let k = 1; k <= e.nb; k++) { const i = (e.tour + k) % e.nb; if (places(e, i) > 0 && !e.dehors[i] && !(e.m && e.m[0] === i) && plafond(e, i) > (e.m ? e.m[1] : 0)) { e.tour = i; e.chrono = [e.t, TOUR]; return; } }
  const p = e.file[e.ventes.length];
  if (e.m) e.ventes.push([p, e.m[0], e.m[1], 0]);
  else if (e.laisse > 0) { e.laisse--; e.ventes.push([p, -1, 0, 0]); }
  else { const l = suite(e.nb).filter(i => places(e, i) > 0); e.ventes.push([p, l[J.alea(l.length)], 1, 1]); }
  lot(e, e.premier + 1);
}
function aVoter(e) { e.phase = e.nb > 1 ? 'vote' : 'fin'; e.fini = e.nb < 2; e.gagnants = []; e.votes = Array(e.nb).fill(null); e.chrono = e.fini ? null : ['vote', 90000]; }
function compte(e) {
  const n = suite(e.nb).map(j => e.votes.filter(v => v === j).length), max = Math.max(...n);
  e.gagnants = max ? suite(e.nb).filter(j => n[j] === max) : []; e.voix = n; e.phase = 'fin'; e.fini = true; e.chrono = null;
}
L.ajouter({ id: 'equipe', nom: 'Ton équipe', regle: 'Tout le monde a le même budget. À la fin, chacun défend son équipe.', min: 2, max: 6, besoin: ['rappeurs'],
  reglages: r => `<fieldset class="modes"><legend>Comment on joue ?</legend>${[['encheres', 'Enchères', 'Les rappeurs arrivent un par un, le plus offrant l’emporte.'], ['prix', 'Prix fixes', `${BUDGET} € chacun, des rappeurs de 1 à 5 €.`]].map(([v, t, d]) => `<label class="mode"><input type="radio" name="mode" value="${v}"${parmi(r.mode, ['encheres', 'prix']) === v ? ' checked' : ''}><b>${t}</b><span>${d}</span></label>`).join('')}</fieldset>
    <div class="si-encheres">${J.radios('argent', 'Combien chacun ?', [['50', '50 €'], ['100', '100 €'], ['200', '200 €']], parmi(r.argent, ['100', '50', '200']))}${J.radios('taille', 'Combien de rappeurs par équipe ?', [['3', '3'], ['5', '5']], parmi(r.taille, ['5', '3']))}<p class="note">À 5 ou 6 joueurs, prenez 3 rappeurs pour que ça reste court.</p></div>`,
  lire: () => ({ mode: J.lu('mode'), argent: J.lu('argent'), taille: J.lu('taille') }),
  donnees: () => J.charger('rappeurs').then(([R]) => ({ R })),
  async debut(nb, r, avant) {
    const [R] = await J.charger('rappeurs'), num = l => l.map(p => R.indexOf(p));
    if (parmi(r.mode, ['encheres', 'prix']) === 'prix') {
      const deja = new Set();
      // dans chaque ligne, un rappeur par prix : les plus suivis sur Deezer à 5 €, les moins suivis à 1 €
      const tirage = LIGNES.map(([, ok]) => { const l = R.filter(p => ok(p) && !deja.has(p)); return num(PRIX.map((_, i) => { const m = l.slice(Math.floor(l.length * i / 5), Math.floor(l.length * (i + 1) / 5)), p = m[J.alea(m.length)]; deja.add(p); return p; })); });
      return { type: 'prix', nb, tirage, eq: Array(nb).fill(null), phase: 'compose', fini: false, chrono: ['compose', 240000] };
    }
    const N = +parmi(r.taille, ['5', '3']), laisse = nb + 2, total = N * nb + laisse, l = R.filter(p => p[1] >= 150);
    // autant de stars que de moins connus (R va du plus suivi au moins suivi), dans le désordre
    const file = num(J.melange([0, 1, 2].flatMap(k => J.melange(l.slice(Math.floor(l.length * k / 3), Math.floor(l.length * (k + 1) / 3))).slice(0, Math.ceil(total / 3)))).slice(0, total));
    const e = { type: 'encheres', nb, N, argent: +parmi(r.argent, ['100', '50', '200']), file, ventes: [], laisse, t: 0, phase: 'encheres', fini: false };
    lot(e, avant && avant.type === 'encheres' && avant.nb === nb ? avant.premier + 1 : J.alea(nb)); // le premier à parler : au sort, puis ça tourne à chaque rappeur
    return e;
  },
  attend: e => e.fini ? [] : e.phase === 'vote' ? suite(e.nb).filter(i => e.votes[i] === null) : e.type === 'prix' ? suite(e.nb).filter(i => !e.eq[i]) : [e.tour],
  agit(e, i, a, D, h) {
    if (e.phase === 'vote') {
      if (!entier(a.v, e.nb)) return false;
      if (h.local) { e.votes.fill(a.v); compte(e); e.voix = null; return true; } // autour du même écran, on décide ensemble
      if (e.votes[i] !== null || (e.nb > 2 && a.v === i)) return false;
      e.votes[i] = a.v; if (e.votes.every(v => v !== null)) compte(e);
      return true;
    }
    if (e.type === 'prix') {
      if (e.eq[i] || !Array.isArray(a.eq) || a.eq.length !== 5 || !a.eq.every(x => entier(x, 5)) || cout(a.eq) > BUDGET) return false;
      e.eq[i] = a.eq.slice(); if (e.eq.every(Boolean)) aVoter(e);
      return true;
    }
    if (i !== e.tour || a.t !== e.t) return false;
    if (a.laisse) e.dehors[i] = 1;
    else { const n = (e.m ? e.m[1] : 0) + a.x; if (![1, 5, 10].includes(a.x) || n > plafond(e, i)) return false; e.m = [i, n]; }
    suivant(e);
    return true;
  },
  saute(e, i) {
    if (e.phase === 'vote') { e.votes[i] = -1; if (e.votes.every(v => v !== null)) compte(e); }
    else if (e.type === 'prix') { e.eq[i] = [4, 4, 4, 4, 4]; if (e.eq.every(Boolean)) aVoter(e); }
    else if (i === e.tour) { e.dehors[i] = 1; suivant(e); }
  },
  expire(e) { if (e.phase === 'encheres') this.saute(e, e.tour); else this.attend(e).forEach(i => this.saute(e, i)); },
  haut: e => e.type === 'prix' || e.phase === 'vote',
  cle: (e, c) => e.type === 'prix' && e.phase === 'compose' && c.moi >= 0 && !e.eq[c.moi] ? 'compose ' + e.tirage[0] : JSON.stringify(e),
  vue(e, c) { if (e.phase === 'vote' || e.fini) lesEquipes(e, c); else if (e.type === 'encheres') encheres(e, c); else if (c.moi >= 0 && !e.eq[c.moi]) compose(e, c); else vue(`<div class="empty small"><h2>Équipe validée</h2><p role="status">${attendus(this.attend(e), c)}</p></div>`); }
});
function encheres(e, c) {
  const R = c.D.R, p = R[e.file[e.ventes.length]], m = e.m, v = e.ventes[e.ventes.length - 1], tous = suite(e.nb), encore = tous.reduce((n, i) => n + places(e, i), 0);
  const seul = tous.filter(i => places(e, i) > 0).length === 1, aMoi = c.moi === e.tour, nom = i => esc(c.noms[i]), toi = c.local ? `${nom(e.tour)}, à toi` : 'À toi', base = m ? m[1] : 0;
  vue(`<p class="round"><b>Rappeur ${e.ventes.length + 1}</b><span>encore ${J.pluriel(encore, 'place')} à remplir</span></p>
    <div class="lot" style="--c:${m ? J.couleur(m[0]) : 'var(--jaune)'}">${J.photo(p)}<div><h2 tabindex="-1">${esc(p[0])}</h2><p>${esc(p[5])}${p[6].length ? ' · ' + esc(p[6].slice(0, 2).map(t => `« ${t} »`).join(', ')) : ''}</p><p class="mise" role="status">${m ? `<strong>${esc(m[1])} €</strong> ${nom(m[0])}` : `${nom(e.premier)} commence`}</p></div></div>
    <div class="parole" style="--c:${J.couleur(e.tour)}"><p role="status"><b>${aMoi ? toi : `${nom(e.tour)} réfléchit`}</b> ${c.chrono}</p>
      ${aMoi ? `<div class="offrir">${seul ? '<button data-a="mise" data-v="1"><b>1 €</b><small>je le prends</small></button>' : [1, 5, 10].map(x => `<button data-a="mise" data-v="${x}"${base + x > plafond(e, e.tour) ? ' disabled' : ''}><b>${base + x} €</b><small>+${x}</small></button>`).join('')}${seul && !e.laisse ? '' : '<button class="laisse" data-a="laisse">Je laisse</button>'}</div>` : ''}</div>
    <p class="tools vendu"><span>${!v ? 'Personne ne sait qui arrive après.' : v[1] < 0 ? `Personne n’a voulu de ${esc(R[v[0]][0])}.` : `${esc(R[v[0]][0])} va à ${nom(v[1])} pour ${esc(v[2])} €${v[3] ? ', au sort' : ''}.`} ${e.laisse ? `Refus possibles : ${esc(e.laisse)}.` : 'Plus de refus : si tout le monde laisse, il part au sort pour 1 €.'}</span>${c.annulable ? '<button class="lien" data-a="annule">Annuler</button>' : ''}</p>
    <div class="mises">${tous.map(i => { const l = achats(e, i), plein = !places(e, i);
      return `<div class="parieur${m && m[0] === i ? ' mene' : ''}${plein || e.dehors[i] ? ' plein' : ''}" style="--c:${J.couleur(i)}"><b>${nom(i)}${i === c.moi && !c.local ? ' (toi)' : ''}</b><span><strong>${argent(e, i)} €</strong> ${plein ? 'complet' : `${l.length} sur ${e.N}`}</span><small>${e.dehors[i] && !plein ? 'Laisse celui-là. ' : ''}${l.map(x => `${esc(R[x[0]][0])} ${esc(x[2])} €`).join(', ')}</small></div>`; }).join('')}</div>`, {
    mise(x) { c.envoie({ x: +x, t: e.t }); }, laisse() { c.envoie({ laisse: 1, t: e.t }); }, annule: c.annule });
}
function compose(e, c) {
  const R = c.D.R, x = Array(5).fill(null), i = c.moi, seul = e.nb === 1;
  const dessine = () => {
    const pris = x.filter(v => v !== null), libre = BUDGET - cout(pris), vides = 5 - pris.length, apres = c.local ? suite(e.nb).find(j => j > i && !e.eq[j]) : undefined;
    vue(`<div class="caisse" style="--c:${J.couleur(i)}"><b>${seul ? 'Ton équipe' : esc(c.noms[i])}</b><span role="status">Reste <strong>${libre} €</strong> ${c.chrono}</span></div>
      ${e.tirage.map((l, y) => `<section class="ligne-prix"><h2>${esc(LIGNES[y][0])}</h2><div class="offres">${l.map((n, k) => { const ici = x[y] === k, trop = !ici && libre + (x[y] === null ? 0 : PRIX[x[y]]) - PRIX[k] < vides - (x[y] === null ? 1 : 0);
        return `<button class="offre" data-a="prend" data-v="${y}-${k}" aria-pressed="${ici}"${trop ? ' disabled' : ''}>${J.photo(R[n])}<b>${esc(R[n][0])}</b><span>${PRIX[k]} €</span></button>`; }).join('')}</div></section>`).join('')}
      <div class="stickybar"><button class="primary" data-a="ok"${vides ? ' disabled' : ''}>${vides ? `Encore ${J.pluriel(vides, 'place')}` : apres !== undefined ? `Valider, au tour de ${esc(c.noms[apres])}` : 'Valider'}</button><span class="note" style="margin:0">${BUDGET - libre} € dépensés</span></div>`, {
      prend(v) { const [y, k] = v.split('-').map(Number), h = scrollY; x[y] = x[y] === k ? null : k; dessine(); scrollTo(0, h); const b = J.scene().querySelector(`[data-v="${v}"]`); if (b) b.focus({ preventScroll: true }); },
      ok() { c.envoie({ eq: x.slice() }); } });
  };
  dessine();
}
// les équipes à la fin : à plusieurs, chacun vote (autour du même écran, on touche celle qui gagne)
function lesEquipes(e, c) {
  const l = equipesDe(e), vote = !e.fini && c.moi >= 0 && (c.local || e.votes[c.moi] === null), R = c.D.R;
  const corps = `<div class="equipes">${l.map((q, i) => { const ok = vote && (c.local || e.nb === 2 || i !== c.moi), h = `<span class="nm">${esc(e.nb > 1 ? c.noms[i] : 'Ton équipe')}${e.voix ? ` <small>${J.pluriel(e.voix[i], 'vote')}</small>` : ''}</span><span class="cinq">${q.map(([n, prix]) => `<span>${J.photo(R[n])}<b>${esc(R[n][0])}</b><small>${esc(prix)} €</small></span>`).join('')}</span>`;
    return ok ? `<button class="equipe" style="--c:${J.couleur(i)}" data-a="vote" data-v="${i}">${h}</button>` : `<div class="equipe${e.fini && e.gagnants.includes(i) ? ' gagne' : ''}" style="--c:${J.couleur(i)}">${h}</div>`; }).join('')}</div>`;
  if (e.fini) { c.fin({ titre: e.nb < 2 ? 'Ton équipe' : e.gagnants.length ? gagnants(c.noms, e.gagnants) : 'Les équipes', corps, libelle: 'Nouveau tirage' }); return; }
  vue(`<div class="done"><h2 tabindex="-1">Les équipes</h2><p class="gros" role="status">${vote ? `${c.local ? 'Défendez votre équipe, puis touchez celle qui gagne.' : e.nb > 2 ? 'Vote pour la meilleure équipe, sauf la tienne.' : 'Qui a la meilleure équipe ?'} ${c.chrono}` : attendus(suite(e.nb).filter(i => e.votes[i] === null), c)}</p>${corps}</div>`, { vote(i) { c.envoie({ v: +i }); } });
}

// ---------------- morpion : aligner 3 cases ----------------
const TROIS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
L.ajouter({ id: 'grille', nom: 'Morpion', regle: 'Chacun son tour : touche une case et donne un son du rappeur de la ligne qui respecte la colonne. Le premier qui aligne 3 cases gagne.', min: 2, max: 2,
  async debut(nb, r, avant) {
    const g = await J.grille(), depart = avant && avant.cols ? 1 - avant.depart : J.alea(2);
    return { arts: g.arts.map(a => a.id), cols: g.cols.map(x => x[1]), cases: Array(9).fill(null), pris: [], tour: depart, depart, t: 1, passes: 0, der: null, trio: null, gagnants: [], fini: false, chrono: [1, 60000] };
  },
  cleD: e => String(e.arts),
  async donnees(e) {
    if (!Array.isArray(e.arts) || e.arts.length !== 3 || !e.arts.every(id => A.ARTISTES.some(a => a.id === id && a.fichier))) throw new Error('grille inconnue');
    const arts = await Promise.all(e.arts.map(id => A.chargerArtiste(id).then(d => ({ nom: A.ARTISTES.find(a => a.id === id).nom, sons: d.sons })))), tous = J.criteres(arts), titres = new Map();
    arts.forEach(a => a.sons.forEach(s => { const k = J.plat(s.t); if (k && !titres.has(k)) titres.set(k, { t: s.t, k }); }));
    return { arts, cols: e.cols.map(t => tous.find(x => x[1] === t)), liste: [...titres.values()].sort((a, b) => a.t.localeCompare(b.t, 'fr')) };
  },
  attend: e => e.fini ? [] : [e.tour],
  agit(e, i, a, D) {
    if (i !== e.tour || a.t !== e.t) return false;
    if (a.passe) { e.passes++; e.der = { i, passe: 1 }; }
    else {
      if (!entier(a.n, 9) || e.cases[a.n] || typeof a.k !== 'string' || e.pris.includes(a.k)) return false;
      const x = D.liste.find(l => l.k === a.k), s = x && D.arts[Math.floor(a.n / 3)].sons.find(o => J.plat(o.t) === a.k && D.cols[a.n % 3][2](o));
      if (!x) return false;
      e.passes = 0; e.der = { i, n: a.n, titre: x.t, ok: s ? 1 : 0 };
      if (s) { e.cases[a.n] = [i, s.t]; e.pris.push(a.k); }
    }
    const trio = TROIS.find(l => l.every(n => e.cases[n] && e.cases[n][0] === i)), pose = j => e.cases.filter(x => x && x[0] === j).length;
    if (trio) { e.trio = trio; e.gagnants = [i]; }
    else if (e.cases.every(Boolean) || e.passes > 1) e.gagnants = pose(0) === pose(1) ? [0, 1] : [pose(0) > pose(1) ? 0 : 1];
    e.fini = e.gagnants.length > 0; e.t++; e.tour = 1 - i; e.chrono = e.fini ? null : [e.t, 60000];
    return true;
  },
  saute(e, i, D) { this.agit(e, i, { passe: 1, t: e.t }, D); },
  expire(e, D) { this.saute(e, e.tour, D); },
  vue(e, c) {
    const { arts, cols, liste } = c.D, aMoi = c.moi === e.tour, d = e.der, nom = i => c.noms[i], pose = j => e.cases.filter(x => x && x[0] === j).length;
    const exemple = n => { const s = arts[Math.floor(n / 3)].sons.find(o => cols[n % 3][2](o) && !e.pris.includes(J.plat(o.t))); return s ? s.t : '–'; };
    const table = `<div class="grille" role="group" aria-label="Grille de 9 cases"><span class="coin-vide" aria-hidden="true"></span>${cols.map(x => `<span class="col">${esc(x[1])}</span>`).join('')}${arts.map((a, y) => `<span class="lig">${esc(a.nom)}</span>${cols.map((x, k) => { const n = y * 3 + k, s = e.cases[n];
      return s ? `<span class="case prise${e.trio && e.trio.includes(n) ? ' trio' : ''}" style="--c:${J.couleur(s[0])}"><span class="vh">${esc(nom(s[0]))} : </span>${esc(s[1])}</span>` : e.fini ? `<span class="case non">${esc(exemple(n))}</span>` : aMoi ? `<button class="case" data-a="case" data-v="${n}" aria-label="${esc(a.nom)}, ${esc(x[1])}">+</button>` : '<span class="case"></span>'; }).join('')}`).join('')}</div>`;
    const scores = `<div class="scores">${[0, 1].map(i => `<span style="--c:${J.couleur(i)}">${esc(nom(i))} <b>${pose(i)}</b></span>`).join('')}</div>`;
    const dit = !d ? '' : d.passe ? `${nom(d.i)} passe.` + (e.fini ? '' : ' Si l’autre passe aussi, la partie s’arrête.') : d.ok ? `${nom(d.i)} prend la case avec « ${d.titre} ».` : `« ${d.titre} » de ${nom(d.i)} : non.`;
    if (e.fini) { c.fin({ titre: gagnants(c.noms, e.gagnants), texte: e.trio ? '3 cases alignées.' : 'Personne n’en aligne 3 : on compte les cases.', corps: scores + table, libelle: 'Nouvelle grille' }); return; }
    const pret = t => vue(`${scores}<p class="round" role="status"><b>${aMoi ? (c.local ? `${esc(nom(e.tour))}, à toi` : 'À toi') : `${esc(nom(e.tour))} cherche`}</b><span>${aMoi ? 'touche une case' : ''}</span> ${c.chrono}</p>${table}<p class="verdict ${d && d.ok ? 'oui' : ''}" role="status">${esc(t || dit)}</p><div id="q-champ"></div>${aMoi || c.annulable ? `<p class="tools">${aMoi ? '<button class="lien" data-a="passe">Je passe mon tour</button>' : ''}${c.annulable ? '<button class="lien" data-a="annule">Annuler le dernier coup</button>' : ''}</p>` : ''}`, {
      case(n, b) {
        J.scene().querySelectorAll('.case').forEach(x => x.classList.toggle('ici', x === b));
        const x = cols[n % 3][1], z = J.scene().querySelector('#q-champ');
        J.champ(z, liste, { label: `Un son de ${arts[Math.floor(n / 3)].nom} · ${x[0].toLowerCase() + x.slice(1)}`, aide: 'Écris le titre', quand(o) { if (e.pris.includes(o.k)) pret(`« ${o.t} » est déjà dans la grille : trouves-en un autre.`); else c.envoie({ n: +n, k: o.k, t: e.t }); } });
        const inp = z.querySelector('input'); inp.focus(); inp.scrollIntoView({ block: 'center' });
      }, passe() { c.envoie({ passe: 1, t: e.t }); }, annule: c.annule });
    pret();
  } });

// ---------------- relie deux rappeurs : les mêmes pour tous, un point par artiste entre les deux, le moins de points gagne ----------------
const PIRE = 5, MANCHE = 120000;
let chaine = { cle: '', c: [] }; // la chaîne que je construis (elle ne part qu'une fois finie)
L.ajouter({ id: 'relie', nom: 'Relie deux rappeurs', regle: `Les deux mêmes rappeurs pour tout le monde. Relie-les en passant par le moins d’artistes possible : chaque artiste compte 1 point. 2 minutes par manche, et ${PIRE} points si tu ne trouves pas. Le plus petit total gagne.`, min: 2, max: 8,
  reglages: r => J.radios('manches', 'Combien de manches ?', [['3', '3'], ['5', '5'], ['7', '7']], parmi(r.manches, ['5', '3', '7'])) + J.radios('niv', 'Qui relier ?', [['connus', 'Les plus connus'], ['tous', 'Tout le monde']], parmi(r.niv, ['connus', 'tous'])),
  lire: () => ({ manches: J.lu('manches'), niv: J.lu('niv') }),
  donnees: () => J.graphe(),
  async debut(nb, r) {
    const G = await J.graphe(), niv = parmi(r.niv, ['connus', 'tous']), deja = new Set();
    // toutes les manches d'avance, sans revoir deux fois le même rappeur
    const paires = suite(+parmi(r.manches, ['5', '3', '7'])).map(() => { let p; for (let k = 0; k < 60; k++) { p = G.paire(niv); if (!deja.has(p.de) && !deja.has(p.but)) break; } deja.add(p.de).add(p.but); return [p.de, p.but, p.min, G.court(p.de, p.d)]; });
    return { nb, paires, m: 0, phase: 'joue', res: Array(nb).fill(null), pts: Array(nb).fill(0), ms: Array(nb).fill(0), prets: [], fini: false, gagnants: [], chrono: ['m0', MANCHE] };
  },
  attend: e => e.fini ? [] : e.phase === 'joue' ? suite(e.nb).filter(i => !e.res[i]) : suite(e.nb).filter(i => !e.prets.includes(i)),
  agit(e, i, a, G, h) {
    if (a.m !== e.m) return false;
    if (e.phase === 'bilan') { if (!a.suite || e.prets.includes(i)) return false; e.prets.push(i); if (e.prets.length === e.nb) this.manche(e); return true; }
    if (e.res[i]) return false;
    if (a.abandon) e.res[i] = { c: null, p: PIRE };
    else {
      const c = a.c, [de, but] = e.paires[e.m];
      if (!Array.isArray(c) || c.length < 3 || c.length > PIRE + 2 || c[0] !== de || c[c.length - 1] !== but || new Set(c).size !== c.length || !c.every((n, k) => entier(n, G.noms.length) && (!k || G.V[c[k - 1]].has(n)))) return false;
      e.res[i] = { c: c.slice(), p: c.length - 2 };
    }
    e.ms[i] += a.abandon ? MANCHE : MANCHE - h.reste;
    if (e.res.every(Boolean)) this.compte(e);
    return true;
  },
  compte(e) { e.res.forEach((x, i) => { e.pts[i] += x.p; }); e.phase = 'bilan'; e.prets = []; e.chrono = ['b' + e.m, 40000]; },
  manche(e) {
    if (e.m + 1 < e.paires.length) { e.m++; e.phase = 'joue'; e.res = Array(e.nb).fill(null); e.chrono = ['m' + e.m, MANCHE]; return; }
    const min = Math.min(...e.pts), l = suite(e.nb).filter(i => e.pts[i] === min), vite = Math.min(...l.map(i => e.ms[i]));
    e.exaequo = l.length > 1; e.gagnants = l.filter(i => e.ms[i] === vite); e.fini = true; e.chrono = null;
  },
  saute(e, i) { if (e.phase === 'bilan') { if (!e.prets.includes(i)) e.prets.push(i); if (e.prets.length === e.nb) this.manche(e); } else if (!e.res[i]) { e.res[i] = { c: null, p: PIRE }; e.ms[i] += MANCHE; if (e.res.every(Boolean)) this.compte(e); } },
  expire(e) { if (e.phase === 'bilan') this.manche(e); else this.attend(e).forEach(i => this.saute(e, i)); },
  cle: (e, c) => e.phase === 'joue' && c.moi >= 0 && !e.res[c.moi] ? 'joue ' + e.m : JSON.stringify(e),
  touche(e, c) { const x = J.scene().querySelector('[data-finis]'); if (x) x.textContent = this.finis(e, c); },
  finis: (e, c) => { if (e.phase !== 'joue') return ''; const l = suite(e.nb).filter(i => e.res[i]).map(i => c.noms[i]); return l.length ? `${etListe(l)} ${l.length > 1 ? 'ont' : 'a'} fini` : ''; },
  vue(e, c) {
    const G = c.D, [de, but, min, court] = e.paires[e.m], n = e.paires.length, tete = `<p class="round"><b>Manche ${e.m + 1} sur ${n}</b> ${c.chrono}<span data-finis role="status">${esc(this.finis(e, c))}</span></p>`;
    const ligne = l => l.map(x => esc(G.noms[x])).join(' → ');
    const resultats = () => `<ol class="bilan">${suite(e.nb).sort((a, b) => e.res[a].p - e.res[b].p).map(i => `<li><span><b>${esc(c.noms[i])}</b> ${e.res[i].c ? ligne(e.res[i].c) : 'n’a pas trouvé'}</span><b>+${e.res[i].p}</b></li>`).join('')}</ol><p class="note">Le plus court : ${ligne(court)}</p>`;
    if (e.fini) { c.fin({ titre: gagnants(c.noms, e.gagnants), texte: e.exaequo && e.gagnants.length === 1 ? 'À égalité d’artistes, le plus rapide gagne.' : 'Le moins d’artistes au total.', corps: `${classement(c.noms, e.pts, 1)}<h2 class="sec small">Dernière manche</h2>${resultats()}` }); return; }
    if (e.phase === 'bilan') {
      const pret = e.prets.includes(c.moi);
      vue(`${tete}<h2 class="sec small">${esc(G.noms[de])} et ${esc(G.noms[but])}</h2>${resultats()}<h2 class="sec small">Total</h2>${classement(c.noms, e.pts, 1)}<div class="actions">${pret ? `<p class="note" role="status">${attendus(this.attend(e), { ...c, chrono: '' })}</p>` : `<button class="btn" data-a="suite">${e.m + 1 < n ? 'Manche suivante' : 'Voir le résultat'}</button>`}</div>`, { suite() { c.envoie({ suite: 1, m: e.m }); } });
      return;
    }
    if (e.res[c.moi]) { const r = e.res[c.moi]; vue(`${tete}<div class="empty small"><h2>${r.c ? J.pluriel(r.p, 'artiste') : 'Pas trouvé'}</h2><p role="status">${attendus(this.attend(e), { ...c, chrono: '' })}</p></div>${r.c ? G.chaineH(r.c, but, true) : ''}`); return; }
    const cle = `${e.paires[0]} ${e.m}`; if (chaine.cle !== cle) chaine = { cle, c: [de] };
    J.relier(G, { c: chaine.c, but, min, max: PIRE, tete, libelle: `J’abandonne (${PIRE} points)`, abandon() { c.envoie({ abandon: 1, m: e.m }); }, fini(l) { c.envoie({ c: l, m: e.m }); } });
  } });

// ---------------- l'imposteur ----------------
L.ajouter({ id: 'imposteur', nom: 'L’imposteur', regle: 'Tout le monde a le même rappeur, sauf un : l’imposteur. Il a un autre rappeur, et il ne sait pas que c’est lui. Attention, le même mot peut marcher pour les deux. Chacun écrit un mot sur son rappeur, deux fois, puis on vote.', min: 3, max: 8,
  reglages: r => J.radios('niv', 'Quels rappeurs ?', [['connus', 'Les plus connus'], ['tous', 'Tout le monde']], parmi(r.niv, ['connus', 'tous'])),
  lire: () => ({ niv: J.lu('niv') }),
  donnees: () => J.charger('rappeurs', 'duos').then(([R, duos]) => ({ R, duos })),
  async debut(nb, r, avant, qui) {
    const [R, duos] = await J.charger('rappeurs', 'duos'), [a, b] = J.duoImposteur(R, duos, parmi(r.niv, ['connus', 'tous'])), noms = qui.map(q => q.nom), garde = avant && avant.mots && String(avant.qui) === String(noms);
    return { nb, qui: noms, a: R.indexOf(a), b: R.indexOf(b), imp: J.alea(nb), debut: garde ? (avant.debut + 1) % nb : J.alea(nb), manche: garde ? avant.manche + 1 : 1, mots: [], votes: Array(nb).fill(null), scores: garde ? avant.scores : Array(nb).fill(0), phase: 'mots', fini: false, chrono: ['mot0', 60000] };
  },
  parle: e => (e.debut + e.mots.length) % e.nb,
  attend(e) { return e.fini ? [] : e.phase === 'mots' ? [this.parle(e)] : suite(e.nb).filter(i => e.votes[i] === null); },
  agit(e, i, a) {
    if (e.phase === 'mots') {
      const mot = String(a.mot || '').replace(/\s+/g, ' ').trim().slice(0, 24);
      if (i !== this.parle(e) || a.t !== e.mots.length || !mot) return false;
      e.mots.push([i, mot]);
      if (e.mots.length === e.nb * 2) { e.phase = 'vote'; e.chrono = ['vote', 120000]; } else e.chrono = ['mot' + e.mots.length, 60000];
      return true;
    }
    if (!entier(a.v, e.nb) || a.v === i || e.votes[i] !== null) return false;
    e.votes[i] = a.v; if (e.votes.every(v => v !== null)) this.compte(e);
    return true;
  },
  compte(e) {
    const n = suite(e.nb).map(j => e.votes.filter(v => v === j).length), max = Math.max(...n), l = suite(e.nb).filter(j => n[j] === max);
    e.accuse = max && l.length === 1 ? l[0] : -1; e.ok = e.accuse === e.imp; e.voix = n; e.fini = true; e.chrono = null;
    e.scores = e.scores.map((s, i) => s + (e.ok ? (i !== e.imp ? 1 : 0) : i === e.imp ? 2 : 0));
  },
  saute(e, i) { if (e.phase === 'mots') { if (i === this.parle(e)) this.agit(e, i, { mot: '…', t: e.mots.length }); } else { e.votes[i] = -1; if (e.votes.every(v => v !== null)) this.compte(e); } },
  expire(e) { this.attend(e).forEach(i => this.saute(e, i)); },
  vue(e, c) {
    const R = c.D.R, p = R[c.moi === e.imp ? e.b : e.a], a = R[e.a], b = R[e.b], nom = i => esc(c.noms[i]);
    const mots = `<ul class="mots">${suite(e.nb).map(k => { const i = (e.debut + k) % e.nb, l = e.mots.filter(m => m[0] === i); return `<li style="--c:${J.couleur(i)}"><b>${nom(i)}</b>${l.map(m => `<span>${esc(m[1])}</span>`).join('')}</li>`; }).join('')}</ul>`;
    if (e.fini) {
      c.fin({ titre: e.ok ? 'Démasqué !' : 'Raté !', texte: `L’imposteur, c’était ${c.noms[e.imp]}. ${e.ok ? 'Un point pour tous les autres.' : `${e.accuse < 0 ? 'Les votes sont partagés' : `Vous avez accusé ${c.noms[e.accuse]}`} : deux points pour l’imposteur.`}`, libelle: 'Manche suivante',
        corps: `<div class="faces deux"><article class="face oui">${J.photo(a)}<div><h2>${esc(a[0])}</h2><p>La carte de tout le monde</p></div></article><article class="face non">${J.photo(b)}<div><h2>${esc(b[0])}</h2><p>La carte de ${nom(e.imp)}</p></div></article></div>${J.enCommun(c.D.duos, a, b)}${mots}<h2 class="sec small">Points</h2>${classement(c.noms, e.scores)}` });
      return;
    }
    const carte = `<div class="macarte">${J.photo(p)}<div><small>Ta carte</small><b>${esc(p[0])}</b></div></div>`, tour = this.parle(e), aMoi = e.phase === 'mots' && tour === c.moi;
    if (e.phase === 'vote') {
      const vote = e.votes[c.moi] === null;
      vue(`${carte}${mots}<h2 class="sec small">Qui est l’imposteur ? ${c.chrono}</h2>${vote ? `<div class="votes">${suite(e.nb).filter(i => i !== c.moi).map(i => `<button class="ghost" data-a="vote" data-v="${i}" style="--c:${J.couleur(i)}">${nom(i)}</button>`).join('')}</div><p class="note">Discutez avant de voter, si vous pouvez vous parler.</p>` : `<p class="note" role="status">${attendus(this.attend(e), { ...c, chrono: '' })}</p>`}`, { vote(i) { c.envoie({ v: +i }); } });
      return;
    }
    vue(`${carte}${mots}<p class="round" role="status"><b>${aMoi ? 'À toi : un mot sur ton rappeur' : `${nom(tour)} cherche son mot`}</b> ${c.chrono}</p>${aMoi ? '<form class="motform" novalidate><label class="fld">Ton mot<input name="mot" maxlength="24" autocomplete="off"></label><button class="primary">Envoyer</button><p class="err" role="alert"></p></form><p class="note">Trop précis, tu aides l’imposteur. Trop vague, on te soupçonne.</p>' : ''}`);
    const f = J.scene().querySelector('form'); if (!f) return;
    if (matchMedia('(pointer: fine)').matches) f.elements.mot.focus({ preventScroll: true });
    f.addEventListener('submit', ev => {
      ev.preventDefault(); const mot = f.elements.mot.value.trim(), dit = ' ' + J.plat(mot) + ' ', err = f.querySelector('.err');
      if (!mot) { err.textContent = 'Écris un mot.'; return; }
      if (J.plat(p[0]).split(' ').some(x => x.length > 2 && dit.includes(' ' + x + ' '))) { err.textContent = 'Pas son nom, ce serait trop facile.'; return; }
      c.envoie({ mot, t: e.mots.length });
    });
  } });

// ---------------- blind test en équipe ----------------
const ECOUTE = 31000, SURSIS = 5000, REPONDU = 8000; // le son ; au moins ça pour buzzer après une erreur ; la réponse à l'écran avant le son suivant
let debloque = false, joueCle = '', refuseSon = false; // refuseSon : le téléphone a bloqué le son, il faut toucher l'écran
addEventListener('hashchange', () => { joueCle = ''; });
L.ajouter({ id: 'buzzer', volume: true, nom: 'Blind test en équipe', regle: `Le son part chez tout le monde. Le premier qui buzze a ${J.REPONSE} secondes pour répondre. Un point pour le titre, un point pour l’artiste. Si c’est faux ou s’il en manque un, le son repart.`, min: 2, max: 8, besoin: ['sons'], equipes: true, defaut: { eq: '2' },
  reglages: r => J.radios('eq', 'Comment on joue ?', [['2', '2 équipes'], ['3', '3 équipes'], ['4', '4 équipes'], ['0', 'Chacun pour soi']], parmi(r.eq, ['2', '3', '4', '0'])) + J.radios('nb', 'Combien de sons ?', [['10', '10'], ['15', '15'], ['20', '20']], parmi(r.nb, ['10', '15', '20'])) + J.menuArtistes(window.JEUX.sons, r.qui || ''),
  lire: () => ({ eq: J.lu('eq'), nb: J.lu('nb'), qui: J.lu('qui') }),
  donnees: () => J.charger('sons').then(([D]) => D),
  async debut(nb, r, avant, qui) {
    const [D] = await J.charger('sons'), n = +parmi(r.nb, ['10', '15', '20']), ne = +parmi(r.eq, ['2', '3', '4', '0']);
    const brut = qui.map((q, i) => ne ? q.eq % ne : i), eqs = [...new Set(brut)].sort((a, b) => a - b);
    if (eqs.length < 2) throw clair('Vous êtes tous dans la même équipe : change quelqu’un d’équipe.');
    const l = J.melange(await J.extraits(J.tirage(D, n + 5, /^\d+$/.test(r.qui) && D.artistes[+r.qui] ? r.qui : '', true))).slice(0, n).map(x => [D.sons.indexOf(x.s), x.url, x.img]);
    if (l.length < 5) throw clair('Les extraits d’Apple Music ne répondent pas. Réessaie dans un instant.');
    return { nb, l, i: 0, eqs: brut.map(x => eqs.indexOf(x)), teintes: eqs, pts: eqs.map(() => 0), phase: 'pret', prets: [], bloques: [], seche: [], buzz: [], qui: -1, reste: ECOUTE, coupe: 0, lignes: [], rep: null, titre: '', artiste: '', gains: [], fini: false, gagnants: [], chrono: ['pret0', 45000] };
  },
  attend: e => e.fini ? [] : e.phase === 'pret' || e.phase === 'fiche' ? suite(e.nb).filter(i => !e.prets.includes(i)) : [],
  // e.gains : [équipe, points] pour ce son ; e.titre, e.artiste : une fois trouvés ; e.demi : celui qui répond a déjà donné une moitié ; e.rep : [joueur, sa mauvaise réponse]
  ecoute(e) { // le son part, ou reprend là où il s'est arrêté : jamais depuis le début
    const debut = e.reste === ECOUTE; e.reste = Math.max(e.reste, SURSIS);
    Object.assign(e, { phase: 'joue', qui: -1, demi: false, buzz: [], debut }); e.coupe++; e.chrono = ['joue' + e.coupe, e.reste];
  },
  fiche(e) { e.phase = 'fiche'; e.prets = []; e.lignes.push([e.l[e.i][0], e.gains]); e.chrono = ['fiche' + e.i, REPONDU]; },
  apres(e) {
    if (e.i + 1 >= e.l.length) { const max = Math.max(...e.pts); e.gagnants = suite(e.pts.length).filter(k => e.pts[k] === max); e.fini = true; e.chrono = null; return; }
    Object.assign(e, { i: e.i + 1, phase: 'pret', prets: [], bloques: [], seche: [], buzz: [], qui: -1, reste: ECOUTE, rep: null, titre: '', artiste: '', gains: [] }); e.chrono = ['pret' + e.i, 5000];
  },
  rien(e) { if (e.demi) this.ecoute(e); else this.rate(e, ''); }, // la moitié déjà trouvée compte : l'équipe n'est pas bloquée
  rate(e, texte) { // faux ou trop tard : cette équipe est bloquée, le son repart pour les autres
    e.bloques.push(e.eqs[e.qui]); e.rep = [e.qui, texte];
    if (e.bloques.length >= e.pts.length) this.fiche(e); else this.ecoute(e);
  },
  agit(e, i, a, D, h) {
    if (a.i !== e.i) return false;
    if (e.phase === 'pret' || e.phase === 'fiche') {
      if (!a.pret || a.p !== e.phase || e.prets.includes(i)) return false;
      e.prets.push(i); if (e.prets.length === e.nb) { if (e.phase === 'pret') this.ecoute(e); else this.apres(e); }
      return true;
    }
    if ((e.phase === 'joue' || e.phase === 'buzz') && Number.isFinite(a.buzz)) {
      if (e.bloques.includes(e.eqs[i]) || e.buzz.some(b => b[0] === i)) return false;
      e.buzz.push([i, a.buzz]);
      if (e.phase === 'joue') { e.reste = h.reste; e.phase = 'buzz'; e.chrono = ['buzz' + e.i + '-' + e.coupe, 350]; } // un tiers de seconde pour les buzz presque en même temps : le plus tôt dans le son gagne
      return true;
    }
    if (e.phase === 'joue' && a.seche) {
      if (e.seche.includes(i)) return false;
      e.seche.push(i); if (suite(e.nb).every(k => e.seche.includes(k) || e.bloques.includes(e.eqs[k]))) this.fiche(e);
      return true;
    }
    if (e.phase === 'repond' && i === e.qui && a.passe) { this.rien(e); return true; }
    if (e.phase === 'repond' && i === e.qui && Array.isArray(a.rep)) {
      const r = J.juge(D, D.sons[e.l[e.i][0]], a.rep, e);
      if (!r) return false;
      if (!r.bon) { this.rate(e, r.texte); return true; }
      e.pts[e.eqs[i]]++; e.gains.push([e.eqs[i], 1]); e[r.quoi] = r.texte; e.rep = null; e.seche = [];
      if (e.titre && e.artiste) this.fiche(e);
      else { e.demi = true; e.chrono = ['rep' + e.i + '-' + e.coupe + 'b', Math.max(h.reste, J.ENCORE * 1000)]; } // il enchaîne sur l'autre moitié
      return true;
    }
    return false;
  },
  saute(e, i) { if ((e.phase === 'pret' || e.phase === 'fiche') && !e.prets.includes(i)) { e.prets.push(i); if (e.prets.length === e.nb) { if (e.phase === 'pret') this.ecoute(e); else this.apres(e); } } },
  expire(e) {
    if (e.phase === 'pret') this.ecoute(e);
    else if (e.phase === 'joue') { e.rep = null; this.fiche(e); }
    else if (e.phase === 'buzz') { e.qui = e.buzz.reduce((m, b) => b[1] < m[1] ? b : m)[0]; e.phase = 'repond'; e.rep = null; e.chrono = ['rep' + e.i + '-' + e.coupe, J.REPONSE * 1000]; }
    else if (e.phase === 'repond') this.rien(e);
    else this.apres(e);
  },
  cle: (e, c) => e.phase === 'repond' && e.qui === c.moi ? 'repond ' + e.i + ' ' + e.coupe : JSON.stringify(e),
  // je viens de trouver une moitié : même écran, seule la question change
  touche(e, c) {
    if (e.phase !== 'repond' || e.qui !== c.moi || this.demi === e.demi || !this.saisie) return;
    this.demi = e.demi; this.saisie.change(J.reponses(c.D, e), J.question(e), J.indice(e));
    J.scene().querySelector('#q-moitie').innerHTML = J.moitie(e); J.scene().querySelectorAll('.scores b').forEach((b, k) => { b.textContent = e.pts[k]; });
  },
  // le son de cet appareil suit la partie
  son(e, c, encore) {
    const cle = e.fini ? 'fin' : `${e.l[0][1]} ${e.i} ${e.phase === 'buzz' || e.phase === 'repond' ? 'pause' : e.phase} ${e.coupe}`, url = e.fini ? '' : String(e.l[e.i][1]);
    if (cle === joueCle && !encore) return;
    joueCle = cle; refuseSon = false;
    if (e.fini) return J.silence();
    if (!url.startsWith('https://audio-ssl.itunes.apple.com/')) return;
    const barre = t => { const b = J.scene().querySelector('.piste i'); if (b) b.style.width = t / .3 + '%'; }, bloque = err => { if (err && err.name === 'NotAllowedError') { refuseSon = true; const b = J.scene().querySelector('[data-a=entendre]'); if (b) b.hidden = false; } };
    if (e.phase === 'pret') { J.silence(); J.prepare(url); }
    else if (e.phase === 'joue') { if (e.debut) J.joue(url, 29.8, barre, bloque); else J.suite(url, 29.8, barre, bloque); }
    else if (e.phase === 'fiche') J.joue(url, 30, null, bloque);
    else J.pause();
  },
  vue(e, c) {
    const D = c.D, moi = c.moi, nomEq = k => etListe(suite(e.nb).filter(i => e.eqs[i] === k).map(i => c.noms[i])), teinte = k => J.couleur(e.teintes[k]), g = this;
    const tableau = `<div class="scores">${e.pts.map((p, k) => `<span style="--c:${teinte(k)}">${esc(nomEq(k))} <b>${esc(p)}</b></span>`).join('')}</div>`;
    if (e.fini) { g.son(e, c); c.fin({ titre: e.gagnants.length === 1 ? `${nomEq(e.gagnants[0])} ${/ et /.test(nomEq(e.gagnants[0])) ? 'gagnent' : 'gagne'}` : 'Égalité', corps: tableau, lignes: e.lignes.map(l => [l[1].length, `${D.sons[l[0]][0]} · ${D.sons[l[0]][1]}`, J.totaux(l[1], nomEq) || 'personne']), libelle: 'La revanche' }); return; }
    const pret = e.prets.includes(moi), tete = `<p class="round"><b>Son ${e.i + 1} sur ${e.l.length}</b> ${e.phase === 'buzz' ? '' : c.chrono}</p>${tableau}`, dit = !e.rep ? '' : e.rep[1] ? `${c.noms[e.rep[0]]} : « ${e.rep[1]} », non.` : `${c.noms[e.rep[0]]} n’a pas trouvé.`;
    const entendre = `<p><button class="btn" data-a="entendre"${refuseSon ? '' : ' hidden'}>Touche pour entendre</button></p>`;
    const actes = { entendre(v, b) { b.hidden = true; g.son(e, c, true); },
      buzz() { J.pause(); c.envoie({ buzz: Math.round(J.temps() * 1000), i: e.i }); }, seche() { c.envoie({ seche: 1, i: e.i }); }, passe() { c.envoie({ passe: 1, i: e.i }); }, pret() { c.envoie({ pret: 1, p: e.phase, i: e.i }); },
      async monte(v, b) { b.disabled = true; await J.debloque(); debloque = true; J.prepare(String(e.l[e.i][1])); c.envoie({ pret: 1, p: 'pret', i: e.i }); } };
    if (e.phase === 'pret') {
      const toucher = !debloque || e.i === 0;
      vue(`${tete}<div class="empty small"><h2>${pret || !toucher ? 'Ça arrive' : 'Monte le son'}</h2><p role="status">${pret ? attendus(g.attend(e), { ...c, chrono: '' }) : ''}</p>${pret || !toucher ? '' : '<p style="margin-top:12px"><button class="btn" data-a="monte">Je suis prêt</button></p>'}</div>`, actes);
      g.son(e, c);
      if (!pret && !toucher) { const i = e.i; J.quandPret(3500).then(() => { if (J.scene().isConnected) c.envoie({ pret: 1, p: 'pret', i }); }); } // le son est chargé : prêt tout seul
      return;
    }
    if (e.phase === 'fiche') {
      const s = D.sons[e.l[e.i][0]];
      vue(`${tete}${J.fiche({ s, img: /^https:\/\/is1-ssl\.mzstatic\.com\//.test(e.l[e.i][2]) ? e.l[e.i][2] : '' })}<p class="verdict ${e.gains.length ? 'oui' : ''}" role="status">${esc(J.totaux(e.gains, nomEq) || 'Personne n’a trouvé')}.${dit ? ' ' + esc(dit) : ''}</p>${entendre}<div class="actions">${pret ? `<p class="note">${attendus(g.attend(e), { ...c, chrono: '' })}</p>` : `<button class="btn" data-a="pret">${e.i + 1 < e.l.length ? 'Son suivant' : 'Voir le résultat'}</button>`}</div>`, actes);
      g.son(e, c); return;
    }
    if (e.phase === 'repond') {
      const toi = e.qui === moi;
      vue(`${tete}<div class="buzze" style="--c:${teinte(e.eqs[e.qui])}" role="status"><b>${esc(c.noms[e.qui])}</b><span>${toi ? 'à toi de répondre' : 'répond'}</span></div><div id="q-moitie">${J.moitie(e)}</div><div id="q-champ"></div>${toi ? '<p class="tools"><button class="lien" data-a="passe">Je ne sais pas</button></p>' : ''}`, actes);
      g.son(e, c);
      if (toi) { g.saisie = J.champ(J.scene().querySelector('#q-champ'), J.reponses(D, e), { label: J.question(e), aide: J.indice(e), quand(x) { c.envoie({ rep: x.rep, i: e.i }); } }); g.saisie.focus(); g.demi = e.demi; }
      return;
    }
    const bloque = e.bloques.includes(e.eqs[moi]), seche = e.seche.includes(moi), buzze = e.phase === 'buzz';
    vue(`${tete}<div class="lecteur"><div class="piste" aria-hidden="true"><i></i></div></div><div class="buzzers un"><button class="buzzer" style="--c:${teinte(e.eqs[moi])}" data-a="buzz"${bloque || buzze ? ' disabled' : ''}>${bloque ? 'Raté' : 'BUZZ'}</button></div>${J.moitie(e)}<p class="verdict non" role="status">${esc(dit)}</p>${entendre}${seche ? '<p class="note">Tu sèches.</p>' : bloque ? '' : '<p class="tools"><button class="lien" data-a="seche">Je sèche</button></p>'}`, actes);
    g.son(e, c);
  } });

J.demarrer();
})();
