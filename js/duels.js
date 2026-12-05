/* Trap-Shit : l'app de duels (reprise de tournoi-huntrill.html, sans prénoms écrits en dur).
   Moteur : un tri fusion par joueur, puis une vérification finale. Tout est recalculé à partir des choix enregistrés
   (paire → gagnant + horodatage) : modifier un ancien choix recalcule proprement le classement. */
(function () {
'use strict';
const A = window.APPRAP, esc = A.esc, local = A.local, view = document.getElementById('view'), N = A.nuage || { actif: false };
const pid = new URLSearchParams(location.search).get('p') || '';
(async () => {
  let partie = A.store.get(pid);
  // connecté : prendre la version la plus récente du compte (partie jouée sur un autre appareil)
  if (N.actif && A.compte() && /^[a-z0-9-]{1,40}$/.test(pid) && (!partie || partie.compte)) {
    await Promise.race([N.tirerUne(pid), new Promise(r => setTimeout(r, 4000))]);
    partie = A.store.get(pid);
    if (N.enAttente()) N.envoyer();
  }
  if (!partie) { location.replace('mes-classements.html'); return; }
  let ART;
  try { ART = await A.chargerArtiste(partie.artiste); }
  catch (e) {
    console.error(e);
    document.getElementById('sync').lastChild.textContent = '';
    view.innerHTML = `<div class="empty"><h2>Impossible de charger les sons</h2><p><a class="play" href="index.html">Retour à l’accueil</a></p></div>`;
    return;
  }
  demarrer(ART, partie);
})();

function demarrer(ART, partie) {
const SONGS = ART.sons, BY = ART.parId, KIND = ART.types, POP = ART.popularite;
const J = partie.joueurs, IDS = J.map(j => j.id), SOLO = IDS.length === 1, NOM = {}, COL = {};
const majJoueurs = () => J.forEach(j => { NOM[j.id] = j.nom; COL[j.id] = j.couleur; });
majJoueurs();
const nm = p => esc(NOM[p]), cv = p => `--c:${COL[p]}`;
const DEF = { seeding: 'pop', rseed: 1, verif: true, excluded: ART.exclusParDefaut.slice(), present: IDS.slice() };
const FILE = location.protocol === 'file:';
let cfg = null, dec = {}, stamps = {}, curKey = null, draft = null, playing = null, who = null;
let me = local.get('apprap-ecran-' + partie.id, 'all'), rand = local.get('apprap-rand', false), src = local.get('apprap-src', 'yt');
if (me !== 'all' && !IDS.includes(me)) me = 'all';
const shown = new Set(SOLO ? IDS : []);
IDS.forEach(p => { dec[p] = {}; stamps[p] = {}; });
document.title = 'Tournoi ' + ART.nom + ' · Trap-Shit';
document.getElementById('artiste').textContent = ART.nom;

function cleanCfg(c) {
  c = c && typeof c === 'object' ? c : {};
  const o = { ...DEF, excluded: DEF.excluded.slice(), present: DEF.present.slice() };
  if (c.seeding === 'random') o.seeding = 'random';
  if (Number.isFinite(c.rseed)) o.rseed = c.rseed;
  if (c.verif === false) o.verif = false;
  if (Array.isArray(c.excluded)) o.excluded = c.excluded.filter(x => BY[x]);
  if (Array.isArray(c.present)) { const p = c.present.filter(x => IDS.includes(x)); if (p.length) o.present = p; }
  if (SONGS.length - o.excluded.length < 2) o.excluded = DEF.excluded.slice();
  return o;
}
function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function seeded() {
  const pool = SONGS.filter(s => !cfg.excluded.includes(s.id)).map(s => s.id);
  if (cfg.seeding === 'random') { const r = rng(cfg.rseed); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; } }
  else { const pi = id => { const i = POP.indexOf(id); return i < 0 ? 999 : i; }; pool.sort((a, b) => pi(a) - pi(b) || BY[b].d.localeCompare(BY[a].d)); }
  const o = []; for (let i = 0, j = pool.length - 1; i <= j; i++, j--) { o.push(pool[i]); if (i !== j) o.push(pool[j]); } // 1er contre dernier, 2e contre avant-dernier…
  return o;
}
const key = (a, b) => a < b ? a + '|' + b : b + '|' + a;

// ---- tri fusion par joueur : un choix à chaque duel, classement exact à la fin ----
function sortState(p, S) {
  const d = dec[p]; let lists = S.map(x => [x]), cmp = 0, level = 0;
  while (lists.length > 1) {
    const next = [], pend = [];
    for (let i = 0; i < lists.length; i += 2) {
      if (i + 1 >= lists.length) { next.push(lists[i]); continue; }
      const Al = lists[i], Bl = lists[i + 1], out = []; let a = 0, b = 0, stuck = false;
      while (a < Al.length && b < Bl.length) {
        const w = d[key(Al[a], Bl[b])];
        if (w !== Al[a] && w !== Bl[b]) { pend.push([Al[a], Bl[b]]); stuck = true; break; }
        cmp++; out.push(w === Al[a] ? Al[a++] : Bl[b++]);
      }
      next.push(stuck ? null : out.concat(Al.slice(a), Bl.slice(b)));
    }
    if (pend.length) return { done: false, pend, cmp, level };
    lists = next; level++;
  }
  return { done: true, pend: [], cmp, level, order: lists[0] || [] };
}
// ---- vérification finale ----
// Les voisins directs ont forcément déjà été opposés pendant le tri : on teste donc chaque son contre celui 2 places au-dessus.
// S'il gagne (choix « en cercle » : A bat B, B bat C, mais C bat A), il remonte et continue d'affronter le son du dessus tant qu'il gagne.
function fullState(p, S) {
  const ms = sortState(p, S), nd = Object.keys(dec[p]).length;
  ms.cmp = nd; ms.phase = 'tri';
  if (!ms.done || !cfg.verif) return ms;
  const o = ms.order.slice(), d = dec[p];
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
function compute() {
  const S = seeded(), n = S.length, est = Math.max(1, A.estimation(n, cfg.verif)), st = {};
  for (const p of IDS) st[p] = cfg.present.includes(p) ? fullState(p, S) : null;
  const cnt = new Map();
  for (const p of cfg.present) for (const pr of st[p].pend) { const k = key(pr[0], pr[1]); const c = cnt.get(k) || { pair: pr, who: [] }; c.who.push(p); cnt.set(k, c); }
  if (!curKey || !cnt.has(curKey)) {
    if (rand && cnt.size) { const ks = [...cnt.keys()]; curKey = ks[Math.floor(Math.random() * ks.length)]; }
    else { let best = null; for (const [k, c] of cnt) if (!best || c.who.length > best[1].who.length) best = [k, c]; curKey = best ? best[0] : null; }
  }
  return { S, n, est, st, cur: curKey ? cnt.get(curKey) : null, left: cnt.size, keys: [...cnt.keys()] };
}
// classement provisoire tant que le tri n'est pas fini : % de duels gagnés
function provisional(p, T) {
  if (T.st[p] && T.st[p].order) return T.st[p].order;
  const w = {}, g = {}; T.S.forEach(id => { w[id] = 0; g[id] = 0; });
  for (const [k, v] of Object.entries(dec[p])) { const [a, b] = k.split('|'); if (!(a in w) || !(b in w)) continue; g[a]++; g[b]++; w[v]++; }
  return T.S.slice().sort((a, b) => (g[b] ? w[b] / g[b] : .5) - (g[a] ? w[a] / g[a] : .5) || g[b] - g[a]);
}

// ---- sauvegarde : dans ce navigateur, et dans le compte si on est connecté (js/nuage.js) ----
let okLocal = true;
function majSync() {
  const el = document.getElementById('sync'), c = A.compte(), e = N.etat;
  let t, cls;
  if (!okLocal) { t = 'Échec de la sauvegarde (stockage plein ou bloqué)'; cls = 'ko'; }
  else if (N.actif && c && partie.compte === c.id) {
    if (e === 'ok') { t = 'Enregistré dans ton compte'; cls = 'ok'; }
    else if (e === 'erreur') { t = 'Pas encore envoyé au compte (connexion ?), gardé ici'; cls = 'wait'; }
    else { t = 'Envoi au compte…'; cls = 'ok'; }
  } else { t = 'Sauvegardé dans ce navigateur'; cls = 'ok'; }
  el.className = 'sync ' + cls; el.lastChild.textContent = t;
}
addEventListener('apprap-sync', majSync);
function setDecFrom(p, m) {
  dec[p] = {}; stamps[p] = {};
  if (!m || typeof m !== 'object') return;
  for (const [k, v] of Object.entries(m)) {
    const w = Array.isArray(v) ? v[0] : v, t = Array.isArray(v) ? +v[1] || 0 : 0, [a, b] = k.split('|');
    if (BY[a] && BY[b] && (w === a || w === b)) { dec[p][key(a, b)] = w; stamps[p][key(a, b)] = t; }
  }
}
function packed(p) { const o = {}; for (const k in dec[p]) o[k] = [dec[p][k], stamps[p][k] || 0]; return o; }
function save(touch = true) {
  const ch = {}; IDS.forEach(p => ch[p] = packed(p));
  const T = compute();
  partie.choix = ch; partie.cfg = cfg; partie.joueurs = J;
  partie.resume = { choix: IDS.reduce((n, p) => n + Object.keys(dec[p]).length, 0), fini: !T.cur };
  if (touch) partie.maj = Date.now();
  okLocal = A.store.save(partie);
  majSync();
}
function saveCfg(c, reset) { cfg = cleanCfg(c); curKey = null; if (reset) IDS.forEach(p => setDecFrom(p, null)); render(); save(); }

// ---- vues ----
function links(s) {
  const q = encodeURIComponent(s.t + ' ' + s.c.split(/ ft\.| x /)[0]);
  return { apple: s.am ? 'https://music.apple.com/fr/album/' + s.am : 'https://music.apple.com/fr/search?term=' + q,
    youtube: s.yt ? 'https://www.youtube.com/watch?v=' + s.yt : 'https://www.youtube.com/results?search_query=' + q + '%20clip',
    spotify: 'https://open.spotify.com/search/' + q, deezer: 'https://www.deezer.com/search/' + q };
}
const SVC = { apple: 'Apple Music', youtube: 'YouTube', spotify: 'Spotify', deezer: 'Deezer' };
const TGT = ' target="_blank" rel="noopener"';
function card(id) {
  const s = BY[id], L = links(s);
  return `<article class="card"><h2>${esc(s.t)}</h2><div class="cred">${esc(s.c)}<span class="tag">${esc(KIND[s.k] || '')}</span></div><div class="meta">${esc(s.p)} · ${esc(s.d.slice(0, 4))}</div>
  <div class="listen"><button class="play" data-play="${id}">▶ Lire ici</button><span class="alt">Ouvrir : ${Object.keys(SVC).map(k => `<a href="${L[k]}"${TGT}>${SVC[k]}</a>`).join(' · ')}</span></div></article>`;
}
// ---- lecteur intégré : ne doit pas être rechargé quand on vote ----
function screenH(a, b) {
  const s = playing && BY[playing];
  const hd = `<div class="scr-hd"><div class="seg">${[a, b].map(id => `<button data-play="${id}" class="${playing === id ? 'on' : ''}" aria-pressed="${playing === id}">▶ ${esc(BY[id].t)}</button>`).join('')}</div>
  <div class="seg">${[['yt', 'YouTube'], ['am', 'Apple Music']].map(([k, l]) => `<button data-src="${k}" class="${src === k ? 'on' : ''}" aria-pressed="${src === k}">${l}</button>`).join('')}</div></div>`;
  let body;
  if (!s) body = `<div class="vid"><div class="thumbs">${[a, b].map(id => { const x = BY[id]; return `<button class="thumb" data-play="${id}">${x.yt ? `<img src="https://i.ytimg.com/vi/${esc(x.yt)}/hqdefault.jpg" alt="" onerror="this.remove()">` : ''}<span><small>Clique pour lancer</small>▶ ${esc(x.t)}</span></button>`; }).join('')}</div></div>`;
  else if (src === 'am' && s.am) body = `<iframe class="amf" title="Apple Music : ${esc(s.t)}" src="https://embed.music.apple.com/fr/album/${esc(s.am)}" allow="autoplay *; encrypted-media *; clipboard-write" sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"></iframe><p class="note pad">Connecte-toi à Apple Music dans le lecteur pour avoir le son en entier (sinon extrait de 30 s).</p>`;
  else if (s.yt) body = `<div class="vid"><iframe title="YouTube : ${esc(s.t)}" src="https://www.youtube.com/embed/${esc(s.yt)}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>${src === 'am' ? '<p class="note pad">Pas de lien Apple Music pour ce son : lecture YouTube.</p>' : ''}`;
  else if (s.am) body = `<iframe class="amf" title="Apple Music : ${esc(s.t)}" src="https://embed.music.apple.com/fr/album/${esc(s.am)}" allow="autoplay *; encrypted-media *"></iframe><p class="note pad">Pas de vidéo YouTube trouvée pour ce son : lecteur Apple Music.</p>`;
  else body = `<p class="note pad">Pas de lecteur pour ce son. <a href="${links(s).youtube}"${TGT}>Le chercher sur YouTube</a></p>`;
  return hd + body;
}
function roundH(T) {
  const m = T.cur, vf = m.who.filter(p => T.st[p].phase === 'verif'), names = l => l.map(nm).join(', ');
  let t;
  if (SOLO) t = vf.length ? 'Vérification finale' : 'Duel';
  else t = vf.length === m.who.length ? 'Vérification finale pour ' + names(vf)
    : (vf.length ? 'Vérification pour ' + names(vf) + ' · ' : '') + 'Duel pour ' + (m.who.length === cfg.present.length ? 'tout le monde' : names(m.who));
  return `<p class="round" id="round">${t} · encore ${T.left} duel${T.left > 1 ? 's' : ''} ouvert${T.left > 1 ? 's' : ''} à ce tour</p>`;
}
function pupH(T) {
  const m = T.cur, [a, b] = m.pair, k = key(a, b), ps = me === 'all' ? IDS : [me];
  return `<section id="pupitres" class="pgrid${ps.length === 1 ? ' solo' : ''}">${ps.map(p => {
    const on = cfg.present.includes(p), v = on && dec[p][k], need = on && (m.who.includes(p) || v), st = T.st[p];
    let body;
    if (!on) body = '<p>Ne joue pas.</p>';
    else if (st.done && !v) body = '<p>Classement terminé ✓</p>';
    else if (!need) body = '<p>Pas concerné : ton classement n’a pas besoin de ce duel.</p>';
    else body = `<div class="ch">${[a, b].map(id => `<button data-vote="${p}|${id}" class="${v === id ? 'sel' : ''}">${esc(BY[id].t)}</button>`).join('')}</div>`;
    return `<div class="pl${need ? '' : ' off'}" style="${cv(p)}"><div class="hd"><span class="nm">${nm(p)}</span><span class="st">${v ? 'Choix fait (touche pour changer)' : need ? (SOLO ? 'Ton choix' : 'À toi de choisir') : ''}</span></div>${body}</div>`;
  }).join('')}</section>`;
}
function vDuel(T) {
  const m = T.cur;
  if (!m) return `<div class="done"><p class="round">C’est terminé${SOLO ? '' : ' pour tout le monde'}</p><h2>${SOLO ? 'Ton classement est prêt' : 'Les classements sont prêts'}</h2>
    <p><a class="play" href="#classements">Voir ${SOLO ? 'le classement' : 'les classements'}</a></p>
    ${N.actif && !A.compte() ? `<div class="panel" style="max-width:560px;margin:22px auto 0"><p style="margin:0 0 12px">Pour l’instant, ${SOLO ? 'ton classement est gardé' : 'ces classements sont gardés'} seulement dans ce navigateur. Crée un compte pour ${SOLO ? 'le' : 'les'} garder et ${SOLO ? 'le' : 'les'} retrouver sur tous tes appareils.</p>
      <a class="primary" href="compte.html?nouveau=1&amp;retour=${encodeURIComponent('jouer.html?p=' + partie.id)}">Sauvegarder dans un compte</a></div>` : ''}</div>`;
  const [a, b] = m.pair;
  const warn = FILE ? `<div class="warn"><b>Le lecteur vidéo ne marche pas quand le fichier est ouvert directement</b> (YouTube affiche « erreur 153 »). Sur le site en ligne, pas de souci. En local, lance un mini serveur : dans le dossier du site, tape <code>python -m http.server 8000</code> dans PowerShell, puis ouvre <code>http://localhost:8000</code>. Les liens « Ouvrir » marchent quand même.</div>` : '';
  const tools = `<div class="tools"><button class="ghost" data-undo="1">↶ Annuler le dernier choix</button><button class="ghost" data-shuffle="1"${T.left < 2 ? ' disabled' : ''}>🎲 Autre duel au hasard</button>
    <label class="opt"><input type="checkbox" name="rand" ${rand ? 'checked' : ''}>Toujours piocher le duel suivant au hasard</label>
    <span class="note">${SOLO ? '' : 'Le duel suivant arrive quand tous les concernés ont choisi. '}Le hasard change seulement l’ordre : à la fin, le classement est le même.</span></div>`;
  return roundH(T) + warn + `<section class="stage mini">${card(a)}<div class="vs">VS</div>${card(b)}</section>`
    + `<div class="arena"><section class="screen" id="screen" aria-label="Lecteur">${screenH(a, b)}</section>${pupH(T)}</div>` + tools;
}
function vClassements(T) {
  const sel = cfg.present.filter(p => shown.has(p));
  const chips = SOLO ? '' : `<div class="chips"><span class="note" style="margin:0">Afficher :</span>${cfg.present.map(p => `<button class="chip${shown.has(p) ? ' on' : ''}" style="${cv(p)}" data-show="${p}" aria-pressed="${shown.has(p)}">${nm(p)}</button>`).join('')}
    <button class="ghost" data-show="*all">Tout le monde</button><button class="ghost" data-show="*none">Personne</button></div>`;
  if (!sel.length) return chips + `<div class="empty"><h2>Rien d’affiché</h2><p>Touche un prénom pour voir son classement, ou plusieurs pour les comparer.</p></div>`;
  const R = {}; sel.forEach(p => R[p] = provisional(p, T));
  let html = chips + `<p class="note">${SOLO ? 'Ton classement, construit uniquement avec tes choix.' : 'Un classement par personne, construit uniquement avec ses propres choix.'} Tant qu’un classement n’est pas fini, il est provisoire (trié par % de duels gagnés).</p>`;
  if (sel.length > 1) {
    const pos = {}; for (const p in R) R[p].forEach((id, i) => { (pos[id] = pos[id] || {})[p] = i + 1; });
    const rows = T.S.map(id => { const r = sel.map(p => pos[id][p]), avg = r.reduce((x, y) => x + y, 0) / r.length; return { id, r, avg, gap: Math.max(...r) - Math.min(...r) }; }).sort((x, y) => x.avg - y.avg || x.gap - y.gap);
    const fin = sel.every(p => T.st[p].done);
    html += `<h2 style="font-size:30px;margin-top:22px">Classement moyen · ${sel.map(nm).join(', ')}</h2><p class="note">${fin ? '' : '⚠ Au moins un classement n’est pas fini : ce classement moyen est provisoire. '}Trié par place moyenne (à égalité, le son sur lequel vous êtes le plus d’accord passe devant). L’écart montre où vous n’êtes pas d’accord.</p>
    <div class="scroll"><table class="avg"><thead><tr><th>#</th><th>Son</th><th>Moyenne</th>${sel.map(p => `<th style="color:${COL[p]}">${nm(p)}</th>`).join('')}<th>Écart</th></tr></thead>
    <tbody>${rows.map((r, n) => `<tr><td class="rk">${n + 1}</td><td><b>${esc(BY[r.id].t)}</b> <span class="sub">${esc(BY[r.id].c)}</span></td><td class="mv">${r.avg.toFixed(1).replace('.', ',')}</td>${r.r.map(x => `<td>${x}</td>`).join('')}<td class="${r.gap >= Math.max(10, T.n * .4) ? 'gap' : ''}">${r.gap}</td></tr>`).join('')}</tbody></table></div>
    <h2 style="font-size:30px;margin-top:28px">Classements de chacun</h2>`;
  }
  html += `<div class="tops${sel.length === 1 ? ' one' : ''}">${sel.map(p => {
    const st = T.st[p];
    return `<div class="top" style="${cv(p)}"><h3>${nm(p)}</h3><p class="s">${st.done ? 'Classement définitif · ' + st.cmp + ' choix' : st.phase === 'verif' ? 'Tri fini, vérification en cours (' + st.pos + '/' + (T.n - 2) + ')' : 'Provisoire · ' + st.cmp + ' choix faits'}</p><ol>${R[p].map(id => `<li>${esc(BY[id].t)} <span class="sub">${esc(BY[id].c)}</span></li>`).join('')}</ol></div>`;
  }).join('')}</div>`;
  return html;
}
function vChoix(T) {
  if (!who || !cfg.present.includes(who)) who = cfg.present[0];
  const p = who, inS = new Set(T.S);
  const ks = Object.keys(dec[p]).filter(k => { const [a, b] = k.split('|'); return inS.has(a) && inS.has(b); }).sort((a, b) => (stamps[p][b] || 0) - (stamps[p][a] || 0)), N = ks.length;
  return `${SOLO ? '' : `<div class="chips"><span class="note" style="margin:0">Choix de :</span>${cfg.present.map(q => `<button class="chip${q === p ? ' on' : ''}" style="${cv(q)}" data-who="${q}" aria-pressed="${q === p}">${nm(q)}</button>`).join('')}</div>`}
  <p class="note">${SOLO ? 'Tous tes duels' : 'Tous les duels de ' + nm(p)}, du plus récent au plus ancien (${N} choix). Le son surligné est celui choisi : touche l’autre pour changer d’avis. Le classement se recalcule tout seul et peut redemander quelques duels.</p>
  ${N ? `<ol class="hist" reversed style="${cv(p)}">${ks.map(k => { const [a, b] = k.split('|'), w = dec[p][k]; return `<li><div class="ch">${[a, b].map(id => `<button data-fix="${p}|${k}|${id}" class="${w === id ? 'sel' : ''}" aria-pressed="${w === id}">${esc(BY[id].t)}</button>`).join('')}</div></li>`; }).join('')}</ol>`
    : `<div class="empty"><h2>Aucun choix pour l’instant</h2><p>Les duels ${SOLO ? '' : 'de ' + nm(p) + ' '}apparaîtront ici.</p></div>`}`;
}
function vSons() {
  if (!draft) draft = new Set(cfg.excluded);
  const groups = {}; for (const s of SONGS) (groups[s.p] = groups[s.p] || []).push(s);
  const n = SONGS.length - draft.size;
  return `<p class="note">${SONGS.length} sons depuis ${esc(ART.depuis || '')}${ART.sources ? ' (sources : ' + esc(ART.sources) + ')' : ''}. Décoche ce que vous ne voulez pas classer, puis applique. Sélection : <b>${n}</b> sons, environ ${A.estimation(n, cfg.verif)} choix par personne.</p>
  ${Object.entries(groups).map(([p, ss]) => `<div class="proj"><h3>${esc(p)} <span>· ${[...new Set(ss.map(x => x.d.slice(0, 4)))].join(', ')} · ${ss.length} son${ss.length > 1 ? 's' : ''}</span></h3>${ss.map(s => `<label class="song"><input type="checkbox" data-inc="${s.id}" ${draft.has(s.id) ? '' : 'checked'}><span><b>${esc(s.t)}</b> <span class="sub">${esc(s.c)} · ${esc(KIND[s.k] || '')}</span></span></label>`).join('')}</div>`).join('')}
  <div class="panel"><button class="primary" data-apply="1"${n < 2 ? ' disabled' : ''}>Appliquer cette sélection (${n} sons)</button>
  <p class="note">Les choix déjà faits sont gardés : un son retiré puis remis retrouve ses duels.${ART.noteExclus ? ' ' + esc(ART.noteExclus) : ''}</p></div>`;
}
function opt(name, val, cur, label, type = 'radio') { return `<label class="opt"><input type="${type}" name="${name}" value="${esc(val)}" ${cur ? 'checked' : ''}>${label}</label>`; }
function vReglages(T) {
  return `${SOLO ? '' : `<div class="panel"><h3>Cet écran</h3><div class="row">${opt('me', 'all', me === 'all', 'Tous les pupitres')}${IDS.map(p => opt('me', p, me === p, 'Seulement ' + nm(p))).join('')}</div><p class="note" style="margin:-4px 0 0">Ne concerne que cet appareil.</p></div>`}
  <div class="panel"><h3>Lecteur intégré</h3><div class="row">${opt('src', 'yt', src === 'yt', 'YouTube (clip ou son)')}${opt('src', 'am', src === 'am', 'Apple Music')}</div>
  <h3>Vérification finale</h3><div class="row">${opt('verif', 'on', cfg.verif, 'Oui : chaque son affronte son voisin du dessus à la fin')}${opt('verif', 'off', !cfg.verif, 'Non')}</div><p class="note" style="margin:-4px 0 12px">Rattrape les choix « pas logiques » (A bat B, B bat C, mais C bat A). Se change à tout moment sans perdre les choix.</p>
  ${SOLO ? '' : `<h3>Qui joue</h3><div class="row">${IDS.map(p => opt('present', p, cfg.present.includes(p), nm(p), 'checkbox')).join('')}</div><p class="note" style="margin:-4px 0 0">Un joueur décoché garde ses choix : recoche-le et il reprend où il en était.</p>`}</div>
  <div class="panel"><h3>${SOLO ? 'Ton prénom' : 'Prénoms'}</h3><div class="row">${J.map(j => `<label class="fld nmf" style="${cv(j.id)}"><input data-rename="${j.id}" maxlength="${A.MAX_NOM}" value="${esc(j.nom)}" aria-label="Prénom (${esc(j.nom)})"></label>`).join('')}</div></div>
  <div class="panel"><h3>Tout recommencer</h3><p class="note" style="margin:0 0 8px">Ordre des premiers duels :</p><div class="row">${opt('seeding', 'pop', cfg.seeding === 'pop', 'Le plus streamé contre le moins streamé')}${opt('seeding', 'random', cfg.seeding === 'random', 'Tirage au sort')}</div>
  <button class="primary" data-newrun="1">Tout recommencer</button><p class="note">Efface tous les choix de cette partie et repart de zéro avec ${T.n} sons.</p></div>
  <div class="panel"><h3>Sauvegarde</h3><p class="note" style="margin:0 0 10px">${partie.compte ? 'Les choix sont enregistrés dans ton compte : connecte-toi sur un autre appareil pour reprendre la partie.' : 'Les choix sont gardés dans ce navigateur. Pour changer d’appareil : exporte ici, puis « Importer une sauvegarde » sur l’accueil' + (N.actif ? ', ou crée un compte' : '') + '.'}</p>
  <div class="row"><button class="ghost" data-export="1">Exporter les choix (.json)</button></div></div>`;
}
function render() {
  const T = compute(), route = (location.hash || '#duel').slice(1);
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + route || (a.getAttribute('href') === '#duel' && !['classements', 'choix', 'sons', 'reglages'].includes(route))));
  document.getElementById('progs').innerHTML = cfg.present.map(p => {
    const st = T.st[p], pc = st.done ? 100 : Math.min(99, st.cmp / T.est * 100);
    return `<div class="pg" style="${cv(p)}"><b>${nm(p)}</b> · ${st.done ? 'terminé ✓' : st.cmp + ' / ~' + T.est + (st.phase === 'verif' ? ' · vérification ' + st.pos + '/' + (T.n - 2) : '')}<div class="bar"><div style="width:${pc}%"></div></div></div>`;
  }).join('');
  const isDuel = !['classements', 'choix', 'sons', 'reglages'].includes(route), pair = isDuel && T.cur ? curKey : '';
  // même duel : on ne touche qu'aux pupitres, pour ne pas couper la vidéo en cours
  if (pair && view.dataset.pair === pair && view.querySelector('#pupitres')) {
    view.querySelector('#round').outerHTML = roundH(T); view.querySelector('#pupitres').outerHTML = pupH(T);
    const sh = view.querySelector('[data-shuffle]'); if (sh) sh.disabled = T.left < 2;
    return;
  }
  if (view.dataset.pair !== pair) playing = null;
  view.dataset.pair = pair;
  const V = { classements: vClassements, choix: vChoix, sons: vSons, reglages: vReglages }[route] || vDuel;
  view.innerHTML = V(T);
}
function refreshScreen() { const el = document.getElementById('screen'), T = compute(); if (el && T.cur) el.innerHTML = screenH(...T.cur.pair); }

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.vote) {
    const [p, s] = d.vote.split('|'), T = compute(); if (!T.cur || !IDS.includes(p)) return;
    const [a, c] = T.cur.pair; if (s !== a && s !== c) return;
    const k = key(a, c); dec[p][k] = s; stamps[p][k] = Date.now(); render(); save();
  }
  else if (d.play) { playing = d.play; refreshScreen(); const el = document.getElementById('screen'); if (el && b.closest('.card')) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  else if (d.src) { src = d.src; local.set('apprap-src', src); refreshScreen(); }
  else if (d.shuffle) { const ks = compute().keys.filter(k => k !== curKey); if (ks.length) { curKey = ks[Math.floor(Math.random() * ks.length)]; render(); } }
  else if (d.who) { who = d.who; render(); }
  else if (d.fix) {
    const f = d.fix.split('|'), p = f[0], k = f[1] + '|' + f[2], w = f[3];
    if (dec[p] && dec[p][k] && dec[p][k] !== w && k.split('|').includes(w)) { dec[p][k] = w; curKey = null; render(); save(); }
  }
  else if (d.show) { const v = d.show; if (v === '*all') cfg.present.forEach(p => shown.add(p)); else if (v === '*none') shown.clear(); else shown.has(v) ? shown.delete(v) : shown.add(v); render(); }
  else if (d.export) {
    const ch = {}; IDS.forEach(p => ch[p] = packed(p));
    const u = URL.createObjectURL(new Blob([JSON.stringify({ app: 'apprap', v: 1, artiste: partie.artiste, joueurs: J, cfg, choix: ch })], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = u; a.download = `apprap-${partie.artiste}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
  }
  else if (d.undo) {
    const inS = new Set(compute().S); let best = null;
    for (const p of cfg.present) for (const k in stamps[p]) { const [x, y] = k.split('|'); if (inS.has(x) && inS.has(y) && (!best || stamps[p][k] > best[2])) best = [p, k, stamps[p][k]]; }
    if (best) { delete dec[best[0]][best[1]]; delete stamps[best[0]][best[1]]; curKey = best[1]; render(); save(); }
  }
  else if (d.apply) { saveCfg({ ...cfg, excluded: [...draft] }); draft = null; location.hash = '#duel'; }
  else if (d.newrun) {
    if (!confirm('Effacer tous les choix de cette partie et recommencer à zéro ?')) return;
    const s = document.querySelector('input[name=seeding]:checked');
    saveCfg({ ...cfg, seeding: s ? s.value : cfg.seeding, rseed: Math.floor(Math.random() * 1e9) }, true); location.hash = '#duel';
  }
});
document.addEventListener('change', e => {
  const i = e.target;
  if (i.dataset.inc) { i.checked ? draft.delete(i.dataset.inc) : draft.add(i.dataset.inc); render(); }
  else if (i.name === 'me') { me = i.value; local.set('apprap-ecran-' + partie.id, me); }
  else if (i.name === 'src') { src = i.value; local.set('apprap-src', src); }
  else if (i.name === 'verif') saveCfg({ ...cfg, verif: i.value === 'on' });
  else if (i.name === 'rand') { rand = i.checked; local.set('apprap-rand', rand); }
  else if (i.name === 'present') {
    const pres = [...document.querySelectorAll('input[name=present]:checked')].map(x => x.value);
    if (!pres.length) { i.checked = true; alert('Il faut au moins un joueur.'); return; }
    saveCfg({ ...cfg, present: pres });
  }
  else if (i.dataset.rename) {
    const j = J.find(x => x.id === i.dataset.rename), v = i.value.trim().slice(0, A.MAX_NOM);
    if (!j) return;
    if (!v || J.some(x => x !== j && x.nom.toLocaleLowerCase('fr') === v.toLocaleLowerCase('fr'))) { i.value = j.nom; alert(v ? 'Ce prénom est déjà pris.' : 'Le prénom ne peut pas être vide.'); return; }
    j.nom = v; majJoueurs(); save(false); render();
  }
});
addEventListener('hashchange', () => { draft = null; render(); });

// ---- démarrage ----
cfg = cleanCfg(partie.cfg);
IDS.forEach(p => setDecFrom(p, partie.choix[p]));
render();
save(false);
}
})();
