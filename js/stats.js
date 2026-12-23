/* Trap-Shit : « Tes stats », sous le compte (page Compte). Tout est calculé ici à partir des parties, rien n'est enregistré.
   Une partie solo compte pour toi, quel que soit le prénom écrit ; à plusieurs, c'est le prénom (ou le pseudo) qui dit qui est qui. */
(function () {
'use strict';
const A = window.APPRAP, M = A.moteur, esc = A.esc, box = document.getElementById('stats');
if (!box) return;
const MOI = '*moi', bas = s => String(s || '').trim().toLocaleLowerCase('fr');
let qui = MOI, passage = 0;

// qui est derrière chaque joueur : MOI, ou le prénom en minuscules
function mesNoms(L) {
  const n = new Set(['moi', bas((A.compte() || {}).pseudo), bas(A.local.get('apprap-prenom', ''))]);
  L.forEach(p => { if (p.joueurs.length === 1) n.add(bas(p.joueurs[0].nom)); });
  return n;
}
// tous les classements : [{ qui, nom, ART, artiste, album, order, top, done, choix, sons, quand }]
async function classements(L) {
  const noms = mesNoms(L), out = [];
  for (const p of L) {
    const ART = await A.chargerArtiste(p.artiste).catch(() => null);
    if (!ART) continue;
    M.classements(p, ART).forEach(c => {
      const paires = Object.keys(p.choix[c.joueur.id] || {}), nom = c.joueur.nom;
      if (paires.length) out.push({ qui: p.joueurs.length === 1 || noms.has(bas(nom)) ? MOI : bas(nom), nom, ART, artiste: ART.nom, album: p.resume.album, order: c.order, top: c.top, done: c.done,
        choix: paires.length, sons: new Set(paires.flatMap(k => k.split('|'))), quand: p.maj });
    });
  }
  return out;
}
// assez avancé pour en tirer quelque chose : fini, ou au moins un duel par son
const lisible = c => c.done || c.choix >= c.order.length;
// Note d'un groupe de sons (un album, une année) : de 1 (tous en haut du classement) à 0 (tous en bas).
// Deux notes moyennes fictives évitent qu'un groupe de 3 sons gagne sur un coup de chance.
const note = l => (l.reduce((s, x) => s + x.note, 0) + 1) / (l.length + 2);
// les sons d'un classement avec leur place et leur note
function places(c) {
  const n = c.order.length;
  return [...A.placesDe(c.order, c.top)].map(([id, p]) => ({ s: c.ART.parId[id], place: p.m, note: n > 1 ? 1 - (p.m - 1) / (n - 1) : .5 }));
}
function groupes(l, cle, min) {
  const m = new Map();
  l.forEach(x => { const k = cle(x.s); if (k) { if (!m.has(k)) m.set(k, []); m.get(k).push(x); } });
  return [...m].filter(([, g]) => g.length >= min).map(([nom, g]) => ({ nom, l: g, note: note(g) })).sort((x, y) => y.note - x.note);
}
function calculer(C) {
  const utiles = C.filter(c => lisible(c) && c.ART.mot === 'son');
  // par artiste, un seul classement : fini d'abord, puis celui qui a le plus de sons, puis le plus récent (sans les mini-tournois d'un seul album)
  const parArtiste = new Map();
  utiles.filter(c => !c.album).sort((x, y) => y.done - x.done || y.order.length - x.order.length || y.quand - x.quand).forEach(c => { if (!parArtiste.has(c.ART.id)) parArtiste.set(c.ART.id, c); });
  const tout = [], artistes = [...parArtiste.values()].sort((x, y) => y.quand - x.quand).map(c => {
    const l = places(c), al = groupes(l, s => A.estAlbum(s.p) ? s.p : '', 3);
    tout.push(...l);
    return { c, prem: l[0].s, album: al.length > 1 ? al[0] : null };
  });
  const annees = groupes(tout, s => s.d.slice(0, 4), 5), vus = new Set(), minis = [];
  utiles.filter(c => c.album && c.done).sort((x, y) => y.quand - x.quand).forEach(c => { const k = c.ART.id + '|' + c.album; if (!vus.has(k)) { vus.add(k); minis.push(c); } });
  const sons = new Set(); C.forEach(c => c.sons.forEach(id => sons.add(c.ART.id + '|' + id)));
  return { duels: C.reduce((n, c) => n + c.choix, 0), sons: sons.size, finis: C.filter(c => c.done).length, artistes, annees: annees.length > 1 ? annees : [], minis };
}

// ---- affichage ----
const nb = n => n.toLocaleString('fr-FR'), s = n => n > 1 ? 's' : '';
const enCours = c => c.done ? '' : ' <span class="tag">provisoire</span>';
const moyenne = l => Math.round(l.reduce((t, x) => t + x.place, 0) / l.length);
function rendre(C) {
  const gens = new Map(); C.forEach(c => { if (c.qui !== MOI && !gens.has(c.qui)) gens.set(c.qui, c.nom); });
  if (qui !== MOI && !gens.has(qui)) qui = MOI;
  if (qui === MOI && !C.some(c => c.qui === MOI) && gens.size) qui = [...gens.keys()][0];
  const moi = C.some(c => c.qui === MOI), S = calculer(C.filter(c => c.qui === qui)), an = S.annees;
  const choix = gens.size + moi > 1 ? `<div class="chips"><span class="note" style="margin:0">Stats de :</span>${[...(moi ? [[MOI, 'Moi']] : []), ...gens].map(([k, n]) => `<button class="chip" style="--c:var(--ink)" data-qui="${esc(k)}" aria-pressed="${k === qui}">${esc(n)}</button>`).join('')}</div>` : '';
  box.innerHTML = `<h2 class="sec" id="stats-titre">${qui === MOI ? 'Tes stats' : 'Les stats de ' + esc(gens.get(qui))}</h2>${choix}
    <dl class="chiffres"><div><dt>duel${s(S.duels)} joué${s(S.duels)}</dt><dd>${nb(S.duels)}</dd></div><div><dt>${S.sons > 1 ? 'titres passés' : 'titre passé'} en duel</dt><dd>${nb(S.sons)}</dd></div><div><dt>classement${s(S.finis)} fini${s(S.finis)}</dt><dd>${nb(S.finis)}</dd></div></dl>
    ${an.length ? `<h3>${qui === MOI ? 'Ton' : 'Son'} année préférée</h3><div class="annee"><b>${esc(an[0].nom)}</b><p>${an[0].l.length} sons classés, tous artistes confondus. ${an.length > 2 ? `Derrière : ${esc(an[1].nom)} et ${esc(an[2].nom)}.` : `Derrière : ${esc(an[1].nom)}.`}</p></div>` : ''}
    ${S.artistes.length ? `<h3>Album préféré par artiste</h3><ul class="fav">${S.artistes.map(({ c, prem, album }) => `<li><span class="qui">${esc(c.artiste)}${enCours(c)}</span><b>${album ? esc(album.nom) : 'Pas assez d’albums classés'}</b>
      <span class="sub">${album ? `${esc(A.anAlbum(album.l.map(x => x.s)))} · place moyenne ${moyenne(album.l)} sur ${c.order.length} (${album.l.length} sons) · ` : ''}n° 1 : ${esc(prem.t)}</span></li>`).join('')}</ul>` : ''}
    ${S.minis.length ? `<h3>Mini-tournois</h3><ul class="fav">${S.minis.map(c => `<li><span class="qui">${esc(c.artiste)}</span><b>${esc(c.album)}</b><span class="sub">n° 1 : ${esc(c.ART.parId[c.order[0]].t)}</span></li>`).join('')}</ul>` : ''}
    <p class="note">${S.artistes.length ? 'L’album et l’année gagnants sont ceux dont les sons sont les mieux placés dans les classements, pas ceux qui ont le plus de sons.' : 'Avance dans un tournoi d’artiste (au moins un duel par son) pour voir apparaître l’album et l’année préférés.'}</p>`;
}
async function maj() {
  const L = A.store.liste().filter(p => p.resume.choix), n = ++passage;
  if (!L.length) { box.innerHTML = ''; return; }
  if (!box.innerHTML) box.innerHTML = '<h2 class="sec">Tes stats</h2><p class="note">Calcul en cours…</p>';
  const C = await classements(L);
  if (n !== passage) return; // un calcul plus récent a pris la suite
  if (!C.length) { box.innerHTML = ''; return; }
  box.onclick = e => { const b = e.target.closest('[data-qui]'); if (!b) return; qui = b.dataset.qui; rendre(C); const again = box.querySelector(`[data-qui="${CSS.escape(qui)}"]`); if (again) again.focus(); };
  rendre(C);
  if (location.hash === '#stats' && !maj.vu) box.scrollIntoView(); // lien « Voir mes stats » : la section était vide à l'ouverture de la page
  maj.vu = true;
}
addEventListener('apprap-parties', maj);
addEventListener('apprap-compte', maj);
maj();
if (A.nuage && A.nuage.actif && A.compte()) A.nuage.tirer().then(ok => { if (ok) maj(); });
})();
