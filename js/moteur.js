/* Trap-Shit : le moteur des classements, sans aucun affichage.
   Un tri fusion par joueur, rejoué à partir des choix enregistrés (paire → gagnant), puis une vérification finale.
   Utilisé par la page de jeu (js/duels.js) et par la page Comparer (js/comparer.js). */
(function () {
'use strict';
const A = window.APPRAP;
const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;

// configuration d'une partie, nettoyée (valeurs par défaut pour tout ce qui manque)
function cfgPropre(c, ART, ids) {
  c = c && typeof c === 'object' ? c : {};
  const o = { seeding: 'pop', rseed: 1, verif: true, excluded: ART.exclusParDefaut.slice(), present: ids.slice(), vu: ART.version };
  if (c.seeding === 'random') o.seeding = 'random';
  if (Number.isFinite(c.rseed)) o.rseed = c.rseed;
  if (c.verif === false) o.verif = false;
  if (Array.isArray(c.excluded)) {
    // les sons ajoutés au site depuis le début de cette partie arrivent décochés : la partie en cours ne change pas
    const vu = c.vu || 1, ex = new Set(c.excluded.filter(x => ART.parId[x]));
    ART.sons.forEach(s => { if (s.v > vu) ex.add(s.id); });
    o.excluded = [...ex];
  }
  if (Array.isArray(c.present)) { const p = c.present.filter(x => ids.includes(x)); if (p.length) o.present = p; }
  if (ART.sons.length - o.excluded.length < 2) o.excluded = ART.exclusParDefaut.slice();
  return o;
}

function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// ordre de départ : le plus streamé contre le moins streamé (ou tirage au sort)
function ordreDepart(ART, cfg) {
  const ex = new Set(cfg.excluded), pool = ART.sons.filter(s => !ex.has(s.id)).map(s => s.id);
  if (cfg.seeding === 'random') { const r = rng(cfg.rseed); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } }
  else { const rang = Object.create(null); ART.popularite.forEach((id, i) => { rang[id] = i; }); const pi = id => id in rang ? rang[id] : 999;
    pool.sort((a, b) => pi(a) - pi(b) || ART.parId[b].d.localeCompare(ART.parId[a].d)); }
  const o = []; for (let i = 0, j = pool.length - 1; i <= j; i++, j--) { o.push(pool[i]); if (i !== j) o.push(pool[j]); }
  return o;
}

// tri fusion : s'arrête au premier niveau où il manque des choix, et renvoie les duels à jouer
function tri(d, S) {
  let lists = S.map(x => [x]), level = 0;
  while (lists.length > 1) {
    const next = [], pend = [];
    for (let i = 0; i < lists.length; i += 2) {
      if (i + 1 >= lists.length) { next.push(lists[i]); continue; }
      const Al = lists[i], Bl = lists[i + 1], out = []; let a = 0, b = 0, stuck = false;
      while (a < Al.length && b < Bl.length) {
        const w = d[key(Al[a], Bl[b])];
        if (w !== Al[a] && w !== Bl[b]) { pend.push([Al[a], Bl[b]]); stuck = true; break; }
        out.push(w === Al[a] ? Al[a++] : Bl[b++]);
      }
      next.push(stuck ? null : out.concat(Al.slice(a), Bl.slice(b)));
    }
    if (pend.length) return { done: false, pend, level };
    lists = next; level++;
  }
  return { done: true, pend: [], level, order: lists[0] || [] };
}
// Vérification finale : les voisins directs se sont forcément déjà affrontés pendant le tri, donc chaque son
// affronte celui 2 places au-dessus. S'il gagne (choix « en cercle » : A bat B, B bat C, mais C bat A),
// il remonte et continue d'affronter le son du dessus tant qu'il gagne.
function etat(d, S, verif) {
  const ms = tri(d, S), nd = Object.keys(d).length;
  ms.cmp = nd; ms.phase = 'tri';
  if (!ms.done || !verif) return ms;
  const o = ms.order.slice();
  for (let i = 2; i < o.length; i++) {
    const x = o[i], u = o[i - 2], w = d[key(u, x)];
    if (w === undefined) return { done: false, pend: [[u, x]], cmp: nd, phase: 'verif', order: o, pos: i - 1 };
    if (w === u) continue;
    o.splice(i, 1); o.splice(i - 2, 0, x);
    for (let j = i - 2; j > 0; j--) {
      const v = d[key(o[j - 1], x)];
      if (v === undefined) return { done: false, pend: [[o[j - 1], x]], cmp: nd, phase: 'verif', order: o, pos: i - 1 };
      if (v === o[j - 1]) break;
      [o[j - 1], o[j]] = [o[j], o[j - 1]];
    }
  }
  return { done: true, pend: [], cmp: nd, phase: 'fin', order: o };
}
// classement provisoire tant que le tri n'est pas fini : % de duels gagnés
function provisoire(d, S, st) {
  if (st && st.order) return st.order;
  const w = Object.create(null), g = Object.create(null); S.forEach(id => { w[id] = 0; g[id] = 0; });
  for (const [k, v] of Object.entries(d)) { const [a, b] = k.split('|'); if (!(a in w) || !(b in w)) continue; g[a]++; g[b]++; w[v]++; }
  return S.slice().sort((a, b) => (g[b] ? w[b] / g[b] : .5) - (g[a] ? w[a] / g[a] : .5) || g[b] - g[a]);
}

// choix enregistrés d'un joueur → { 'a|b': gagnant } (en ignorant ce qui ne correspond à aucun son)
function decisions(m, ART) {
  const d = {}, t = {};
  if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) {
    if (typeof k !== 'string' || k.split('|').length !== 2) continue;
    const w = Array.isArray(v) ? v[0] : v, [a, b] = k.split('|');
    if (ART.parId[a] && ART.parId[b] && (w === a || w === b)) { d[key(a, b)] = w; t[key(a, b)] = Array.isArray(v) ? +v[1] || 0 : 0; }
  }
  return { d, t };
}
// classement de chaque joueur d'une partie : [{ joueur, order, done }]
function classements(partie, ART) {
  const ids = partie.joueurs.map(j => j.id), cfg = cfgPropre(partie.cfg, ART, ids), S = ordreDepart(ART, cfg);
  return partie.joueurs.map(j => {
    const d = decisions(partie.choix[j.id], ART).d, st = etat(d, S, cfg.verif);
    return { joueur: j, order: provisoire(d, S, st), done: st.done };
  });
}

A.moteur = { key, cfgPropre, ordreDepart, etat, provisoire, decisions, classements };
})();
