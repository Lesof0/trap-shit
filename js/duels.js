/* Trap-Shit : la page de jeu (duels, classements, historique des choix, sélection des sons, réglages).
   Le calcul des classements est dans js/moteur.js ; ce fichier ne fait que l'affichage et les choix. */
(function () {
'use strict';
const A = window.APPRAP, M = A.moteur, esc = A.esc, local = A.local, view = document.getElementById('view'), N = A.nuage || { actif: false };
const pid = new URLSearchParams(location.search).get('p') || '';
const ID_OK = /^[a-z0-9-]{1,40}$/;

(async () => {
  let partie = A.store.get(pid);
  const compteEnLigne = N.actif && A.compte() && ID_OK.test(pid) && (!partie || partie.compte);
  // pas de copie ici (partie commencée sur un autre appareil) : on attend le compte, au plus 4 s
  if (!partie && compteEnLigne) {
    await Promise.race([N.tirerUne(pid), new Promise(r => setTimeout(r, 4000))]);
    partie = A.store.get(pid);
  }
  if (!partie) { location.replace('mes-classements.html'); return; }
  let ART;
  try { ART = await A.chargerArtiste(partie.artiste); }
  catch (e) {
    console.error(e);
    document.getElementById('sync').lastChild.textContent = '';
    view.innerHTML = `<div class="empty"><h2>Impossible de charger ce tournoi</h2><p><a class="btn" href="index.html">Retour à l’accueil</a></p></div>`;
    return;
  }
  partie = A.store.get(pid); // elle a pu avancer, ou être supprimée, pendant le chargement
  if (!partie) { location.replace('mes-classements.html'); return; }
  const relire = demarrer(ART, partie);
  // la partie a avancé ailleurs : autre onglet, ou autre appareil (js/nuage.js la reçoit quand on revient sur l'onglet)
  addEventListener('storage', e => { if (e.key === null || e.key === 'apprap-partie-' + pid) relire(); });
  addEventListener('apprap-parties', relire);
  // la copie d'ici s'affiche tout de suite ; le compte en a peut-être une plus récente
  if (compteEnLigne) N.tirerUne(pid).then(change => { if (change) relire(); if (N.enAttente()) N.envoyer(); });
})();

function demarrer(ART, partie) {
const BY = ART.parId, KIND = ART.types, SONGS = ART.sons;
// ce qu'on classe : « son » ou « projet »
const MOT = ART.mot, MOTS = MOT + 's', maj1 = s => s[0].toUpperCase() + s.slice(1);
const J = partie.joueurs, IDS = J.map(j => j.id), SOLO = IDS.length === 1, NOM = {}, COL = {};
const majJoueurs = () => J.forEach(j => { NOM[j.id] = j.nom; COL[j.id] = j.couleur; });
majJoueurs();
const nm = p => esc(NOM[p]), cv = p => `--c:${COL[p]}`, key = M.key;
const FILE = location.protocol === 'file:';
const ROUTES = ['classements', 'choix', 'sons', 'reglages'];
let cfg = null, S = [], dec = {}, stamps = {}, curKey = null, tour = {}, playing = null, who = null;
// draft : les sons décochés dans l'onglet Sons, pas encore appliqués (null : rien en préparation)
let draft = null, genreSons = '', genreTop = '';
let me = local.get('apprap-ecran-' + partie.id, 'all'), rand = local.get('apprap-rand', false), src = local.get('apprap-src', 'yt');
if (me !== 'all' && !IDS.includes(me)) me = 'all';
const shown = new Set(SOLO ? IDS : []);
IDS.forEach(p => { dec[p] = {}; stamps[p] = {}; });
// 'solo' ou 'feat' quand la partie ne porte que sur l'un des deux, sinon ''
// (la sélection de départ mélange les deux, même si elle n'a parfois que des solos)
const genreDe = () => {
  const ex = new Set(cfg.excluded), depart = ex.size === ART.exclusParDefaut.length && ART.exclusParDefaut.every(id => ex.has(id));
  const g = new Set(ART.genres && !depart ? S.map(id => A.genre(BY[id])) : []);
  return g.size === 1 ? [...g][0] : '';
};
// le nom de l'album quand la partie porte exactement sur un album (mini-tournoi), sinon ''
const albumDe = () => A.albumDe(ART, S, cfg.vu);
document.querySelector('#nav a[href="#sons"]').textContent = maj1(MOTS);
const annoncer = t => { const el = document.getElementById('annonce'); if (el) { el.textContent = ''; setTimeout(() => { el.textContent = t; }, 50); } };

function setCfg(c) {
  cfg = M.cfgPropre(c, ART, IDS); S = M.ordreDepart(ART, cfg);
  const al = albumDe(), g = al ? '' : genreDe(), t = al ? `${al} · ${ART.nom}` : 'Tournoi ' + ART.nom + (g ? ` · ${g}s` : '');
  document.title = t + ' · Trap-Shit'; document.getElementById('artiste').textContent = t;
}
function compute() {
  const n = S.length, est = Math.max(1, A.estimation(n, cfg.verif, cfg.top)), st = {};
  for (const p of IDS) st[p] = cfg.present.includes(p) ? M.etat(dec[p], S, cfg.verif, cfg.top) : null;
  const cnt = new Map();
  for (const p of cfg.present) for (const pr of st[p].pend) { const k = key(pr[0], pr[1]); const c = cnt.get(k) || { pair: pr, who: [] }; c.who.push(p); cnt.set(k, c); }
  if (!curKey || !cnt.has(curKey)) {
    // par tours de quelques duels ; si cet écran est réservé à un joueur, ses duels d'abord
    const dernier = {}, moi = me !== 'all' && cfg.present.includes(me) && st[me].pend.length ? [me] : cfg.present;
    for (const p of moi) dernier[p] = Object.values(stamps[p]).reduce((m, x) => Math.max(m, x || 0), 0);
    tour = M.prochain(cnt, moi, dernier, tour, rand); curKey = tour.k;
  }
  return { S, n, est, st, cur: curKey ? cnt.get(curKey) : null, left: cnt.size, keys: [...cnt.keys()] };
}
const ordre = (p, T) => M.provisoire(dec[p], S, T.st[p]);

// ---- sauvegarde : dans ce navigateur, et dans le compte si on est connecté (js/nuage.js) ----
let okLocal = true;
function majSync() {
  const el = document.getElementById('sync'), c = A.compte(), e = N.etat;
  let t, cls;
  if (!okLocal) { t = 'Échec de la sauvegarde (stockage plein ou bloqué)'; cls = 'ko'; }
  else if (N.actif && c && partie.compte === c.id) {
    if (!N.enAttente(partie.id)) { t = 'Enregistré dans ton compte'; cls = 'ok'; }
    else if (e === 'erreur') { t = 'Pas encore envoyé au compte, gardé ici'; cls = 'wait'; }
    else if (e === 'quota') { t = 'Compte plein (50 parties max) : supprime une ancienne partie. Celle-ci reste gardée ici'; cls = 'ko'; }
    else { t = 'Envoi au compte…'; cls = 'ok'; }
  } else { t = 'Sauvegardé dans ce navigateur'; cls = 'ok'; }
  el.className = 'sync ' + cls; el.lastChild.textContent = t;
}
addEventListener('apprap-sync', majSync);
function packed(p) { const o = {}; for (const k in dec[p]) o[k] = [dec[p][k], stamps[p][k] || 0]; return o; }
function remplir(T) {
  const ch = {}; IDS.forEach(p => { ch[p] = packed(p); });
  partie.choix = ch; partie.cfg = cfg; partie.joueurs = J;
  const album = albumDe();
  partie.resume = { choix: IDS.reduce((n, p) => n + Object.keys(dec[p]).length, 0), fini: !T.cur, genre: album ? '' : genreDe(), album: album.slice(0, 60) };
}
function save(T, touch = true) {
  remplir(T);
  if (touch) partie.maj = Date.now();
  okLocal = A.store.save(partie);
  majSync();
}
// lit les réglages et les choix enregistrés de la partie, et la sélection en préparation
function lire() {
  setCfg(partie.cfg);
  IDS.forEach(p => { const r = M.decisions(partie.choix[p], ART); dec[p] = r.d; stamps[p] = r.t; });
  const b = A.store.brouillon(partie.id); draft = b ? new Set(A.exclus(ART, b)) : null;
}
// la partie a avancé dans un autre onglet ou sur un autre appareil : on reprend cette version, sinon le prochain choix d'ici l'effacerait
function relire() {
  const p = A.store.get(partie.id);
  if (!p) { location.reload(); return; } // supprimée, ou compte déconnecté
  if (p.rev <= partie.rev) return;
  p.joueurs.forEach(j => { const x = J.find(y => y.id === j.id); if (x) Object.assign(x, j); });
  Object.assign(partie, p, { joueurs: J }); majJoueurs(); lire(); render(); majSync();
}
// laisser l'écran se mettre à jour avant d'écrire (le vote reste fluide sur téléphone)
const ensuite = f => setTimeout(f, 0);
function saveCfg(c, reset) { setCfg(c); curKey = null; if (reset) IDS.forEach(p => { dec[p] = {}; stamps[p] = {}; }); const T = render(); ensuite(() => save(T)); }

// ---- morceaux d'affichage ----
function links(s) {
  const q = encodeURIComponent(s.t + ' ' + (MOT === 'son' ? s.c.split(/ ft\.| x /)[0] : s.c));
  return { apple: s.am ? 'https://music.apple.com/fr/album/' + s.am : 'https://music.apple.com/fr/search?term=' + q,
    youtube: s.yt ? 'https://www.youtube.com/watch?v=' + s.yt : 'https://www.youtube.com/results?search_query=' + q + (MOT === 'son' ? '%20clip' : '%20album'),
    spotify: 'https://open.spotify.com/search/' + q, deezer: 'https://www.deezer.com/search/' + q };
}
const SVC = { apple: 'Apple Music', youtube: 'YouTube', spotify: 'Spotify', deezer: 'Deezer' };
const TGT = ' target="_blank" rel="noopener"';
// le lecteur de chaque son est dans sa carte : une vignette, remplacée par la vidéo quand on l'écoute
const AM_ALLOW = 'autoplay *; encrypted-media *; clipboard-write';
const AM_SANDBOX = 'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation';
function mediaH(id) {
  const s = BY[id], t = esc(s.t);
  if (playing === id) {
    const am = s.am && (src === 'am' || !s.yt);
    const lecteur = am
      ? `<iframe class="amf${s.am.includes('?i=') ? '' : ' album'}" title="Apple Music : ${t}" src="https://embed.music.apple.com/fr/album/${esc(s.am)}" allow="${AM_ALLOW}" sandbox="${AM_SANDBOX}"></iframe>`
      : `<div class="vid"><iframe title="YouTube : ${t}" src="https://www.youtube.com/embed/${esc(s.yt)}?autoplay=1&amp;rel=0&amp;playsinline=1" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
    return lecteur + `<button class="fermer" data-play="${esc(id)}" aria-label="Arrêter ${t}">■ Arrêter</button>`;
  }
  // projet sans pochette : un carré de couleur avec le titre et l'artiste
  if (MOT !== 'son' && !s.yt && !s.am) return `<div class="vignette carre" style="--h:${[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)}"><p aria-hidden="true"><b>${t}</b><span>${esc(s.c)}</span></p><a href="${links(s).youtube}"${TGT}>Chercher sur YouTube</a></div>`;
  if (!s.yt && !s.am) return `<div class="vignette sans"><a href="${links(s).youtube}"${TGT}>Chercher sur YouTube</a></div>`;
  if (s.img && !s.yt) return `<button class="vignette pochette" data-play="${esc(id)}" aria-label="Écouter ${t}"><img src="https://is1-ssl.mzstatic.com/image/thumb/${esc(s.img)}/500x500bb.jpg" alt="" width="500" height="500" decoding="async"><span class="pl" aria-hidden="true">▶</span></button>`;
  return `<button class="vignette${s.yt ? '' : ' sans'}" data-play="${esc(id)}" aria-label="Écouter ${t}">${s.yt ? `<img src="https://i.ytimg.com/vi/${esc(s.yt)}/mqdefault.jpg" alt="" width="320" height="180" loading="lazy" decoding="async">` : '<span class="src">Apple Music</span>'}<span class="pl" aria-hidden="true">▶</span></button>`;
}
const dateLongue = d => new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
// une carte du duel ; « votant » : le joueur qui vote en touchant « Je garde » (sinon, vote dans les pupitres)
function coin(id, cote, votant) {
  const s = BY[id], L = links(s);
  return `<article class="coin${playing === id ? ' joue' : ''}" aria-labelledby="t-${esc(id)}">
    <div class="media" data-media="${esc(id)}" data-etat="${playing === id ? 'on' : 'off'}">${mediaH(id)}</div>
    <div class="info"><h2 id="t-${esc(id)}">${esc(s.t)}</h2><p class="cred">${esc(s.c)}${KIND[s.k] ? `<span class="tag">${esc(KIND[s.k])}</span>` : ''}</p>
      <p class="meta">${MOT !== 'son' ? dateLongue(s.d) + (s.n ? ` · ${s.n} titre${s.n > 1 ? 's' : ''}` : '') : `${esc(s.p)} · ${esc(s.d.slice(0, 4))}`}</p>
      <details class="ailleurs"><summary>Écouter ailleurs</summary><p>${Object.keys(SVC).map(k => `<a href="${L[k]}"${TGT}>${SVC[k]}</a>`).join('')}</p></details></div>
    ${votant ? `<button class="garde" data-vote="${votant}|${esc(id)}" aria-keyshortcuts="${cote ? 'ArrowRight 2' : 'ArrowLeft 1'}" aria-label="Je garde ${esc(s.t)}">Je garde celui-là<kbd aria-hidden="true">${cote ? '→' : '←'}</kbd></button>` : ''}
  </article>`;
}
function roundH(T) {
  const m = T.cur, vf = m.who.filter(p => T.st[p].phase === 'verif'), names = l => l.map(nm).join(', ');
  let t;
  if (SOLO) t = vf.length ? 'Vérification finale' : 'Duel';
  else t = vf.length === m.who.length ? 'Vérification finale pour ' + names(vf)
    : (vf.length ? 'Vérification pour ' + names(vf) + ' · ' : '') + 'Duel pour ' + (m.who.length === cfg.present.length ? 'tout le monde' : names(m.who));
  // où en est le joueur dans son tour (sauf s'il ne reste que lui, ou si le duel est pour plusieurs)
  if (!SOLO && !tour.seul && m.who.length === 1 && m.who[0] === tour.p && tour.n <= M.TOUR) t += ` · ${tour.n} sur ${M.TOUR}`;
  return `<p class="round" id="round" tabindex="-1">${t}<span>encore ${T.left} duel${T.left > 1 ? 's' : ''} possible${T.left > 1 ? 's' : ''} maintenant</span></p>`;
}
// sur cet écran, une seule personne doit choisir ? alors on vote en touchant l'affiche
function votantUnique(T) {
  const ps = (me === 'all' ? IDS : [me]).filter(p => cfg.present.includes(p) && T.cur.who.includes(p));
  return ps.length === 1 && (me !== 'all' || SOLO || cfg.present.length === 1) ? ps[0] : null;
}
function juryH(T) {
  const m = T.cur, [a, b] = m.pair, k = key(a, b), ps = me === 'all' ? IDS : [me];
  return `<section id="pupitres" class="jury" aria-label="Votes des joueurs">${ps.map(p => {
    const on = cfg.present.includes(p), v = on && dec[p][k], need = on && (m.who.includes(p) || v), st = T.st[p];
    let body;
    if (!on) body = '<p>Ne joue pas.</p>';
    else if (st.done && !v) body = '<p>Classement terminé ✓</p>';
    else if (!need) body = '<p>Pas concerné : son classement n’a pas besoin de ce duel.</p>';
    else body = `<div class="ch">${[a, b].map(id => `<button data-vote="${p}|${id}" aria-pressed="${v === id}">${esc(BY[id].t)}</button>`).join('')}</div>`;
    return `<div class="juge${need ? '' : ' off'}" style="${cv(p)}" role="group" aria-labelledby="nm-${p}"><div class="hd"><span class="nm" id="nm-${p}">${nm(p)}</span><span class="st">${v ? 'Choix fait (touche l’autre pour changer)' : need ? 'À toi de choisir' : ''}</span></div>${body}</div>`;
  }).join('')}</section>`;
}
function podiumH(order) {
  return `<div class="podium">${order.slice(0, 3).map((id, i) => `<div><em>${i + 1}</em><b>${esc(BY[id].t)}</b><span>${esc(BY[id].c)}</span></div>`).join('')}</div>`;
}
// sélection en préparation, pas encore appliquée : rappelée dans l'onglet Duel
const enAttente = () => { if (!draft) return false; const ex = new Set(cfg.excluded); return draft.size !== ex.size || [...draft].some(id => !ex.has(id)); };
function attenteH() {
  if (!enAttente()) return '';
  const n = SONGS.length - draft.size;
  return `<div class="warn attente" id="attente"><p>Ta sélection de ${MOTS} t’attend : ${n} ${n > 1 ? MOTS + ' cochés' : MOT + ' coché'}, pas encore appliquée à cette partie.</p>
    <div class="row">${n > 1 ? '<button class="ghost" data-apply="1">Appliquer</button>' : ''}<a class="ghost" href="#sons">${n > 1 ? 'La revoir' : 'La continuer'}</a><button class="lien" data-annuler="1">L’annuler</button></div></div>`;
}
// oublie la sélection en préparation ; dans l'onglet Duel, retire seulement le rappel (la vidéo en cours n'est pas coupée) et renvoie true
function finAttente() {
  draft = null; A.store.oublierBrouillon(partie.id);
  const el = document.getElementById('attente'); if (el) el.remove();
  return !!el;
}
function vDuel(T) {
  const m = T.cur;
  if (!m) return attenteH() + vFin(T);
  const [a, b] = m.pair, votant = votantUnique(T);
  const warn = FILE ? `<div class="warn">Le lecteur vidéo ne marche pas quand le fichier est ouvert directement (YouTube affiche « erreur 153 »). En local, lance <code>python -m http.server 8000</code> dans le dossier du site, puis ouvre <code>http://localhost:8000</code>.</div>` : '';
  const tools = `<div class="tools"><button class="lien" data-undo="1"><span aria-hidden="true">↶</span> Annuler le dernier choix</button><button class="lien" data-shuffle="1"${T.left < 2 ? ' disabled' : ''}>Autre duel au hasard</button>
    <label class="coche"><input type="checkbox" name="rand" ${rand ? 'checked' : ''}>Toujours au hasard</label></div>
    <p class="note">${SOLO ? '' : `Quand vos choix divergent, chacun a ses propres duels, par tours de ${M.TOUR}. Le duel suivant arrive quand tous les concernés ont choisi. `}Le hasard ne change que l’ordre des duels : le classement final est le même.</p>`;
  return attenteH() + roundH(T) + warn + `<section class="ring${votant ? ' vote' : ''}" aria-label="Duel">${coin(a, 0, votant)}<div class="vs" aria-hidden="true">VS</div>${coin(b, 1, votant)}</section>`
    + (votant ? '' : juryH(T)) + tools;
}
function vFin(T) {
  const encore = albumDe() ? '<a class="ghost" href="index.html#mini">Tirer un autre album</a>' : '';
  const compteCta = N.actif && !A.compte() ? `<div class="warn">Pour l’instant, ${SOLO ? 'ton classement est gardé' : 'ces classements sont gardés'} seulement dans ce navigateur. <a class="linkish" href="compte.html?nouveau=1&amp;retour=${encodeURIComponent('jouer.html?p=' + partie.id)}">Crée un compte</a> pour ne pas ${SOLO ? 'le' : 'les'} perdre.</div>` : '';
  if (SOLO || cfg.present.length === 1) {
    const p = cfg.present[0];
    return `<div class="done"><h2>Ton top est tombé</h2>${podiumH(ordre(p, T))}
      <div class="actions"><button class="btn" data-partager="${p}">Comparer avec un pote</button><a class="ghost" href="#classements">Voir tout le classement</a>${encore}</div>${suiteH(T)}${compteCta}</div>`;
  }
  return `<div class="done"><h2>Les classements sont prêts</h2><p class="note">Le podium du classement moyen :</p>${podiumH(moyenne(cfg.present, T).map(r => r.id))}
    <div class="actions"><a class="btn" href="#classements">Voir les classements</a>${encore}</div>${suiteH(T)}${compteCta}</div>`;
}
// partie rapide terminée : proposer de départager aussi les ex aequo
function suiteH(T) {
  if (!A.estCourt(T.n, cfg.top)) return '';
  const fait = Math.max(...cfg.present.map(p => T.st[p].cmp)), encore = Math.max(10, A.estimation(T.n, cfg.verif) - fait);
  return `<p class="note">Les ${cfg.top} premières places sont exactes, la suite est rangée en groupes ex aequo. <button class="linkish" data-tout="1">Départager aussi la suite</button> (environ ${encore} duels de plus${cfg.present.length > 1 ? ' par personne' : ''}, tes choix sont gardés).</p>`;
}
function moyenne(sel, T, garde) {
  // à égalité (partie rapide), un son compte pour la place du milieu de son groupe
  const pos = sel.map(p => A.placesDe(ordre(p, T), cfg.top, garde));
  return T.S.filter(id => !garde || garde.has(id)).map(id => { const pp = pos.map(m => m.get(id)), r = pp.map(x => x.m), avg = r.reduce((x, y) => x + y, 0) / r.length; return { id, r, lib: pp.map(A.libPlace), avg, gap: Math.max(...r) - Math.min(...r) }; })
    .sort((x, y) => x.avg - y.avg || x.gap - y.gap);
}
function vClassements(T) {
  const sel = cfg.present.filter(p => shown.has(p));
  const chips = SOLO ? '' : `<div class="chips"><span class="note" style="margin:0">Afficher :</span>${cfg.present.map(p => `<button class="chip" style="${cv(p)}" data-show="${p}" aria-pressed="${shown.has(p)}">${nm(p)}</button>`).join('')}
    <button class="ghost" data-show="*all">Tout le monde</button><button class="ghost" data-show="*none">Personne</button></div>`;
  if (!sel.length) return chips + `<div class="empty"><h2>Rien d’affiché</h2><p>Touche un prénom pour voir son classement, ou plusieurs pour les comparer.</p></div>`;
  // séparer solos et feats (s'il y a au moins deux sons de chaque)
  const parGenre = g => S.filter(id => A.genre(BY[id]) === g), separer = ART.genres && parGenre('solo').length > 1 && parGenre('feat').length > 1;
  if (!separer) genreTop = '';
  const garde = genreTop ? new Set(parGenre(genreTop)) : null;
  let html = chips + (separer ? genresH('gtop', genreTop, 'Classement à afficher', { '': S.length, solo: parGenre('solo').length, feat: parGenre('feat').length }) : '') + `<p class="note">${SOLO ? 'Ton classement, construit uniquement avec tes choix.' : 'Un classement par personne, construit uniquement avec ses propres choix.'} Tant qu’il n’est pas fini, il est provisoire (trié par % de duels gagnés).${A.estCourt(T.n, cfg.top) ? ` Partie rapide : top ${cfg.top} exact, puis des groupes ex aequo rangés avec tes choix. Pour tout départager : onglet Réglages.` : ''}${garde ? ` Ici, seulement les ${genreTop}s, renumérotés entre eux.` : ''}</p>`;
  if (sel.length > 1) {
    const rows = moyenne(sel, T, garde), fin = sel.every(p => T.st[p].done), fort = Math.max(10, rows.length * .4);
    html += `<h2 class="sec small">Classement moyen</h2><p class="note">${fin ? '' : 'Au moins un classement n’est pas fini : celui-ci est provisoire. '}Trié par place moyenne ; à égalité, le ${MOT} sur lequel vous êtes le plus d’accord passe devant. L’écart surligné montre un gros désaccord.</p>
    <div class="scroll"><table><thead><tr><th scope="col">#</th><th scope="col" class="son">${maj1(MOT)}</th><th scope="col">Moyenne</th>${sel.map(p => `<th scope="col" style="color:${COL[p]}">${nm(p)}</th>`).join('')}<th scope="col">Écart</th></tr></thead>
    <tbody>${rows.map((r, n) => `<tr><td class="rk">${n + 1}</td><td class="son"><b>${esc(BY[r.id].t)}</b> <span class="sub">${esc(BY[r.id].c)}</span></td><td class="mv">${r.avg.toFixed(1).replace('.', ',')}</td>${r.lib.map(x => `<td>${x}</td>`).join('')}<td>${r.gap >= fort ? `<span class="gap">${Math.round(r.gap)}<span class="vh"> (gros désaccord)</span></span>` : Math.round(r.gap)}</td></tr>`).join('')}</tbody></table></div>
    <h2 class="sec small">Classements de chacun</h2>`;
  }
  html += `<div class="tops${sel.length === 1 ? ' one' : ''}">${sel.map(p => {
    const st = T.st[p];
    return `<section class="palm" style="${cv(p)}"><header><h3>${nm(p)}</h3><p class="s">${st.done ? 'Définitif · ' + st.cmp + ' choix' : st.phase === 'verif' ? 'Vérification en cours (' + st.pos + '/' + st.verifs + ')' : 'Provisoire · ' + st.cmp + ' choix'}</p></header>
      ${A.listeTop(BY, ordre(p, T), cfg.top, garde)}
      ${st.done ? `<div class="actions"><button class="btn" data-partager="${p}">Comparer avec un pote</button></div>` : ''}</section>`;
  }).join('')}</div>`;
  return html;
}
function vChoix(T) {
  if (!who || !cfg.present.includes(who)) who = cfg.present[0];
  const p = who, inS = new Set(T.S);
  const ks = Object.keys(dec[p]).filter(k => { const [a, b] = k.split('|'); return inS.has(a) && inS.has(b); }).sort((a, b) => (stamps[p][b] || 0) - (stamps[p][a] || 0)), n = ks.length;
  return `${SOLO ? '' : `<div class="chips"><span class="note" style="margin:0">Choix de :</span>${cfg.present.map(q => `<button class="chip" style="${cv(q)}" data-who="${q}" aria-pressed="${q === p}">${nm(q)}</button>`).join('')}</div>`}
  <p class="note">${SOLO ? 'Tous tes duels' : 'Tous les duels de ' + nm(p)}, du plus récent au plus ancien (${n} choix). Le ${MOT} en couleur est celui choisi : touche l’autre pour changer d’avis. Le classement se recalcule tout seul et peut redemander quelques duels.</p>
  ${n ? `<ol class="hist" reversed style="${cv(p)}">${ks.map(k => { const [a, b] = k.split('|'), w = dec[p][k]; return `<li><div class="ch">${[a, b].map(id => `<button data-fix="${p}|${k}|${id}" aria-pressed="${w === id}">${esc(BY[id].t)}</button>`).join('')}</div></li>`; }).join('')}</ol>`
    : `<div class="empty"><h2>Aucun choix pour l’instant</h2><p>Les duels ${SOLO ? '' : 'de ' + nm(p) + ' '}apparaîtront ici.</p></div>`}`;
}
// trois boutons : tout, solos, feats (« nom » : l'attribut data-… du bouton)
const genresH = (nom, actuel, titre, nb) => `<div class="bascule" role="group" aria-label="${titre}">${[['', 'Tout'], ['solo', 'Solos'], ['feat', 'Feats']].map(([g, lib]) => `<button type="button" data-${nom}="${g}" aria-pressed="${g === actuel}">${lib} <span>${nb[g]}</span></button>`).join('')}</div>`;
// filtre de l'onglet de sélection : solos ou feats, et pour les longues listes un texte (sans accents ni majuscules) ou les sons cochés
const simple = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function filtrer() {
  const ch = document.getElementById('cherche'), q = ch ? simple(ch.value.trim()) : '', seuls = !!ch && document.getElementById('coches').checked, filtre = !!(q || seuls || genreSons);
  let n = 0;
  view.querySelectorAll('.proj').forEach(g => {
    let vus = 0;
    g.querySelectorAll('.song').forEach(l => { const id = l.querySelector('input').dataset.inc, s = BY[id], ok = (!genreSons || A.genre(s) === genreSons) && (!q || simple(s.t + ' ' + s.c).includes(q)) && (!seuls || !draft.has(id)); l.hidden = !ok; if (ok) vus++; });
    g.hidden = !vus; n += vus;
  });
  document.getElementById('aucun').textContent = filtre ? `${n} ${n > 1 ? MOTS : MOT} dans la liste${genreSons === 'solo' ? ' (un producteur crédité ne compte pas comme un feat)' : ''}` : '';
  // avec un filtre, les deux boutons ne touchent que ce qui est affiché
  view.querySelectorAll('[data-tous]').forEach(b => { b.textContent = libTous(b.dataset.tous === '1', filtre); });
  view.querySelectorAll('[data-gsons]').forEach(b => b.setAttribute('aria-pressed', b.dataset.gsons === genreSons));
}
const libTous = (oui, filtre) => (oui ? 'Tout cocher' : 'Tout décocher') + (filtre ? ' dans cette liste' : '');
const resumeSons = n => (n < 2 ? `Coche au moins 2 ${MOTS}.` : `Sélection : <b>${n}</b> ${MOTS}, environ ${A.estimation(n, cfg.verif, cfg.top)} choix par personne.`) + (enAttente() ? ' Gardée même si tu quittes la page.' : '');
// après un changement de coches : on garde la sélection (même si on quitte la page), puis le bouton Appliquer et le résumé
function majSons() {
  const n = SONGS.length - draft.size, ap = view.querySelector('[data-apply]'), info = document.getElementById('compte-sons'), annuler = view.querySelector('[data-annuler]'), attend = enAttente();
  if (attend) A.store.garderBrouillon(partie.id, [...draft], ART.version); else A.store.oublierBrouillon(partie.id);
  if (annuler) annuler.hidden = !attend;
  if (ap) { ap.disabled = n < 2; ap.textContent = `Appliquer (${n} ${n > 1 ? MOTS : MOT})`; }
  if (info) info.innerHTML = resumeSons(n);
}
function cocherTous(oui) {
  view.querySelectorAll('.song:not([hidden]) input[data-inc]').forEach(c => { c.checked = oui; if (oui) draft.delete(c.dataset.inc); else draft.add(c.dataset.inc); });
  majSons(); filtrer();
  annoncer(`${SONGS.length - draft.size} ${MOTS} cochés`);
}
function vSons() {
  if (!draft) draft = new Set(cfg.excluded);
  const nbGenre = g => SONGS.filter(s => A.genre(s) === g).length;
  const groups = {}; for (const s of SONGS) (groups[s.p] = groups[s.p] || []).push(s);
  const n = SONGS.length - draft.size;
  return `<p class="note">${SONGS.length} ${MOTS} depuis ${esc(ART.depuis || '')}${ART.sources ? ' (sources : ' + esc(ART.sources) + ')' : ''}. Décoche ce que vous ne voulez pas classer, puis applique. Les choix déjà faits sont gardés : un ${MOT} retiré puis remis retrouve ses duels.${ART.noteExclus ? ' ' + esc(ART.noteExclus) : ''}</p>
  ${SONGS.length > 100 ? `<div class="filtre"><label class="fld">Chercher un titre ou un artiste<input type="search" id="cherche" autocomplete="off"></label><label class="coche"><input type="checkbox" id="coches">Voir seulement ce qui est coché</label></div>` : ''}
  ${ART.genres ? genresH('gsons', genreSons, 'Sons à afficher', { '': SONGS.length, solo: nbGenre('solo'), feat: nbGenre('feat') }) : ''}
  <p class="note" id="aucun" role="status"></p>
  <div class="tous"><button class="ghost" type="button" data-tous="1">${libTous(true)}</button><button class="ghost" type="button" data-tous="0">${libTous(false)}</button></div>
  ${Object.entries(groups).map(([p, ss]) => `<div class="proj"><h3>${esc(p)} <span>· ${MOT === 'son' ? [...new Set(ss.map(x => x.d.slice(0, 4)))].join(', ') + ' · ' : ''}${ss.length} ${ss.length > 1 ? MOTS : MOT}</span></h3>${ss.map(s => `<label class="song"><input type="checkbox" data-inc="${s.id}" ${draft.has(s.id) ? '' : 'checked'}><span><b>${esc(s.t)}</b> <span class="sub">${esc(s.c)}${KIND[s.k] ? ' · ' + esc(KIND[s.k]) : ''}</span></span></label>`).join('')}</div>`).join('')}
  <div class="stickybar"><button class="btn" data-apply="1"${n < 2 ? ' disabled' : ''}>Appliquer (${n} ${MOTS})</button><span class="note" id="compte-sons" style="margin:0">${resumeSons(n)}</span><button class="lien" type="button" data-annuler="1"${enAttente() ? '' : ' hidden'}>Annuler mes changements</button></div>`;
}
function opt(name, val, cur, label, type = 'radio') { return `<label class="opt"><input type="${type}" name="${name}" value="${esc(val)}" ${cur ? 'checked' : ''}>${label}</label>`; }
function vReglages(T) {
  const rapide = A.estCourt(T.n, cfg.top), top = rapide ? cfg.top : A.topRapide(T.n);
  return `${SOLO ? '' : `<div class="panel"><h3>Cet écran</h3><div class="row">${opt('me', 'all', me === 'all', 'Tous les joueurs')}${IDS.map(p => opt('me', p, me === p, 'Seulement ' + nm(p))).join('')}</div><p class="note" style="margin:-4px 0 0">Ne concerne que cet appareil. Avec « Seulement… », on vote en touchant directement l’affiche.</p></div>`}
  <div class="panel">${SONGS.some(s => s.yt) ? `<h3>Lecteur intégré</h3><div class="row">${opt('src', 'yt', src === 'yt', 'YouTube (clip ou son)')}${opt('src', 'am', src === 'am', 'Apple Music')}</div>` : ''}
  ${top ? `<h3>Longueur de la partie</h3><div class="row">${opt('top', 'non', rapide, `Rapide : top ${top} exact, puis des groupes ex aequo (environ ${A.estimation(T.n, cfg.verif, top)} duels)`)}${opt('top', 'oui', !rapide, `Complète : tout est départagé (environ ${A.estimation(T.n, cfg.verif)} duels)`)}</div><p class="note" style="margin:-4px 0 12px">Se change à tout moment sans perdre les choix.</p>` : ''}
  <h3>Vérification finale</h3><div class="row">${opt('verif', 'on', cfg.verif, 'Oui : chaque ' + MOT + ' affronte son voisin du dessus à la fin')}${opt('verif', 'off', !cfg.verif, 'Non')}</div><p class="note" style="margin:-4px 0 12px">Rattrape les choix « pas logiques » (A bat B, B bat C, mais C bat A). Se change à tout moment sans perdre les choix.</p>
  ${SOLO ? '' : `<h3>Qui joue</h3><div class="row">${IDS.map(p => opt('present', p, cfg.present.includes(p), nm(p), 'checkbox')).join('')}</div><p class="note" style="margin:-4px 0 0">Un joueur décoché garde ses choix : recoche-le et il reprend où il en était.</p>`}</div>
  <div class="panel"><h3>${SOLO ? 'Ton prénom' : 'Prénoms'}</h3><div class="row">${J.map((j, i) => `<label class="fld nmf" style="${cv(j.id)}">${SOLO ? 'Prénom' : 'Joueur ' + (i + 1)}<input data-rename="${j.id}" maxlength="${A.MAX_NOM}" value="${esc(j.nom)}"></label>`).join('')}</div></div>
  <div class="panel"><h3>Tout recommencer</h3><p class="note" style="margin:0 0 8px">Ordre des premiers duels :</p><div class="row">${opt('seeding', 'pop', cfg.seeding === 'pop', ART.popularite.length ? 'Le plus streamé contre le moins streamé' : 'Le plus récent contre le plus ancien')}${opt('seeding', 'random', cfg.seeding === 'random', 'Tirage au sort')}</div>
  <button class="btn" data-newrun="1">Tout recommencer</button><p class="note">Efface tous les choix de cette partie et repart de zéro avec ${T.n} ${MOTS}.</p></div>
  <div class="panel"><h3>Sauvegarde</h3><p class="note" style="margin:0 0 10px">${partie.compte ? 'Les choix sont enregistrés dans ton compte : connecte-toi sur un autre appareil pour reprendre la partie.' : 'Les choix sont gardés dans ce navigateur. Pour changer d’appareil : exporte ici, puis « Importer une sauvegarde » sur l’accueil' + (N.actif ? ', ou crée un compte' : '') + '.'}</p>
  <div class="row"><button class="ghost" data-export="1">Exporter les choix (.json)</button></div></div>`;
}

// ---- rendu ----
const route = () => { const r = (location.hash || '#duel').slice(1); return ROUTES.includes(r) ? r : 'duel'; };
function render(T) {
  T = T || compute();
  const r = route();
  document.querySelectorAll('#nav a').forEach(a => { const on = a.getAttribute('href') === '#' + r; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.getElementById('progs').innerHTML = cfg.present.map(p => {
    const st = T.st[p], pc = st.done ? 1 : Math.min(.99, st.cmp / T.est);
    return `<div class="pg" style="${cv(p)}"><b>${nm(p)}</b> · ${st.done ? 'terminé ✓' : st.cmp + ' / ~' + T.est + (st.phase === 'verif' ? ' · vérif ' + st.pos + '/' + st.verifs : '')}<div class="bar"><div style="--p:${pc}"></div></div></div>`;
  }).join('');
  const pair = r === 'duel' && T.cur ? curKey : '';
  // même duel : on ne touche qu'aux pupitres, pour ne pas couper la vidéo en cours
  if (pair && view.dataset.pair === pair && view.querySelector('#pupitres')) {
    const f = document.activeElement && document.activeElement.dataset.vote;
    view.querySelector('#round').outerHTML = roundH(T); view.querySelector('#pupitres').outerHTML = juryH(T);
    const sh = view.querySelector('[data-shuffle]'); if (sh) sh.disabled = T.left < 2;
    if (f) { const p = f.split('|')[0], suivant = view.querySelector(`.juge:not(.off) [data-vote]:not([data-vote^="${p}|"])`); (suivant || view.querySelector(`[data-vote="${f}"]`) || view.querySelector('#round')).focus(); }
    return T;
  }
  const nouveau = pair && view.dataset.pair !== pair, avaitFocus = view.contains(document.activeElement) && document.activeElement !== view;
  if (view.dataset.pair !== pair) playing = null;
  view.dataset.pair = pair;
  const V = { classements: vClassements, choix: vChoix, sons: vSons, reglages: vReglages }[r] || vDuel;
  view.innerHTML = V(T);
  if (r === 'sons' && genreSons) filtrer();
  if (nouveau) {
    annoncer('Nouveau duel : ' + BY[T.cur.pair[0]].t + ' contre ' + BY[T.cur.pair[1]].t);
    if (avaitFocus) (view.querySelector('.garde') || view.querySelector('#round')).focus({ preventScroll: true });
  } else if (r === 'duel' && !T.cur && avaitFocus) { const h = view.querySelector('.done h2'); if (h) { h.tabIndex = -1; h.focus(); } }
  return T;
}
// ne recharge que la carte qui change : la vidéo en cours n'est pas coupée
function majLecteurs() {
  view.querySelectorAll('.media[data-media]').forEach(el => {
    const id = el.dataset.media, etat = playing === id ? 'on' : 'off';
    el.closest('.coin').classList.toggle('joue', etat === 'on');
    if (el.dataset.etat === etat) return;
    el.dataset.etat = etat; el.innerHTML = mediaH(id);
  });
}
function voter(p, s) {
  const T0 = compute(); if (!T0.cur || !IDS.includes(p)) return;
  const [a, c] = T0.cur.pair; if (s !== a && s !== c) return;
  const k = key(a, c); dec[p][k] = s; stamps[p][k] = Date.now();
  const T = render(); ensuite(() => save(T));
}
function partager(p) {
  const T = compute(), st = T.st[p]; if (!st || !st.done) return;
  const url = A.lienComparer(partie.artiste, NOM[p], ordre(p, T), cfg.top);
  const titre = `Le top ${ART.nom} de ${NOM[p]}`;
  if (navigator.share) { navigator.share({ title: titre, text: titre + ' sur Trap-Shit : compare avec le tien.', url }).catch(() => {}); return; }
  const fin = ok => { annoncer(ok ? 'Lien copié : envoie-le à tes potes.' : ''); if (!ok) window.prompt('Copie ce lien et envoie-le à tes potes :', url);
    document.querySelectorAll(`[data-partager="${p}"]`).forEach(b => { if (ok) { b.textContent = 'Lien copié ✓'; setTimeout(() => { b.textContent = 'Comparer avec un pote'; }, 2500); } }); };
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => fin(true), () => fin(false)); else fin(false);
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.vote) { const [p, s] = d.vote.split('|'); voter(p, s); }
  else if (d.play) {
    const id = d.play; playing = playing === id ? null : id; majLecteurs();
    const f = view.querySelector(`.media[data-media="${CSS.escape(id)}"] button`); if (f) f.focus({ preventScroll: true });
  }
  else if (d.shuffle) { const ks = compute().keys.filter(k => k !== curKey); if (ks.length) { curKey = ks[Math.floor(Math.random() * ks.length)]; render(); } }
  else if (d.who) { who = d.who; render(); }
  else if (d.partager) partager(d.partager);
  else if (d.tout) { saveCfg({ ...cfg, top: 0 }); const r = view.querySelector('#round'); if (r) r.focus(); }
  else if (d.fix) {
    const f = d.fix.split('|'), p = f[0], k = f[1] + '|' + f[2], w = f[3];
    if (dec[p] && dec[p][k] && dec[p][k] !== w && k.split('|').includes(w)) {
      dec[p][k] = w; curKey = null;
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      const T = compute(); render(T); ensuite(() => save(T));
      const again = view.querySelector(`[data-fix="${d.fix}"]`); if (again) again.focus();
    }
  }
  else if (d.show) { const v = d.show; if (v === '*all') cfg.present.forEach(p => shown.add(p)); else if (v === '*none') shown.clear(); else if (shown.has(v)) shown.delete(v); else shown.add(v); render(); const again = view.querySelector(`[data-show="${v}"]`); if (again) again.focus(); }
  else if (d.export) {
    const ch = {}; IDS.forEach(p => { ch[p] = packed(p); });
    const u = URL.createObjectURL(new Blob([JSON.stringify({ app: 'apprap', v: 1, artiste: partie.artiste, joueurs: J, cfg, choix: ch })], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = u; a.download = `trap-shit-${partie.artiste}-${new Date().toLocaleDateString('sv')}.json`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000);
  }
  else if (d.undo) {
    const inS = new Set(S); let best = null;
    for (const p of cfg.present) for (const k in stamps[p]) { const [x, y] = k.split('|'); if (inS.has(x) && inS.has(y) && (!best || stamps[p][k] > best[2])) best = [p, k, stamps[p][k]]; }
    if (best) { delete dec[best[0]][best[1]]; delete stamps[best[0]][best[1]]; curKey = best[1]; tour = { ...tour, n: Math.max(0, (tour.n || 0) - 1) }; const T = render(); ensuite(() => save(T)); annoncer('Dernier choix annulé.'); }
  }
  else if (d.tous) cocherTous(d.tous === '1');
  else if (d.apply) { const ex = [...draft]; finAttente(); saveCfg({ ...cfg, excluded: ex }); location.hash = '#duel'; annoncer('Sélection appliquée.'); }
  else if (d.annuler) { if (!finAttente()) render(); annoncer('Changements annulés.'); }
  else if (d.gsons !== undefined) { genreSons = d.gsons; filtrer(); }
  else if (d.gtop !== undefined) { genreTop = d.gtop; render(); const again = view.querySelector(`[data-gtop="${genreTop}"]`); if (again) again.focus(); }
  else if (d.newrun) {
    if (!confirm('Effacer tous les choix de cette partie et recommencer à zéro ?')) return;
    const s = document.querySelector('input[name=seeding]:checked');
    saveCfg({ ...cfg, seeding: s ? s.value : cfg.seeding, rseed: Math.floor(Math.random() * 1e9) }, true); location.hash = '#duel';
  }
});
document.addEventListener('input', e => { if (e.target.id === 'cherche') filtrer(); });
document.addEventListener('change', e => {
  const i = e.target;
  if (i.id === 'coches') return filtrer();
  if (i.dataset.inc) {
    if (i.checked) draft.delete(i.dataset.inc); else draft.add(i.dataset.inc);
    majSons();
  }
  else if (i.name === 'me') { me = i.value; local.set('apprap-ecran-' + partie.id, me); }
  else if (i.name === 'src') { src = i.value; local.set('apprap-src', src); }
  else if (i.name === 'verif') { saveCfg({ ...cfg, verif: i.value === 'on' }); const again = view.querySelector(`input[name=verif][value=${i.value}]`); if (again) again.focus(); }
  else if (i.name === 'top') { saveCfg({ ...cfg, top: i.value === 'oui' ? 0 : A.topRapide(S.length) || A.TOP }); const again = view.querySelector(`input[name=top][value=${i.value}]`); if (again) again.focus(); }
  else if (i.name === 'rand') { rand = i.checked; local.set('apprap-rand', rand); }
  else if (i.name === 'present') {
    const pres = [...document.querySelectorAll('input[name=present]:checked')].map(x => x.value);
    if (!pres.length) { i.checked = true; alert('Il faut au moins un joueur.'); return; }
    saveCfg({ ...cfg, present: pres }); const again = view.querySelector(`input[name=present][value="${i.value}"]`); if (again) again.focus();
  }
  else if (i.dataset.rename) {
    const j = J.find(x => x.id === i.dataset.rename), v = i.value.trim().slice(0, A.MAX_NOM);
    if (!j) return;
    if (!v || J.some(x => x !== j && x.nom.toLocaleLowerCase('fr') === v.toLocaleLowerCase('fr'))) { i.value = j.nom; alert(v ? 'Ce prénom est déjà pris.' : 'Le prénom ne peut pas être vide.'); return; }
    j.nom = v; majJoueurs(); const T = render(); save(T, false);
  }
});
// clavier : ← / → (ou 1 / 2) pour voter quand une seule personne choisit sur cet écran
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || route() !== 'duel' || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
  const cote = { ArrowLeft: 0, 1: 0, ArrowRight: 1, 2: 1 }[e.key];
  if (cote === undefined) return;
  const btn = view.querySelectorAll('.garde')[cote];
  if (btn) { e.preventDefault(); const [p, s] = btn.dataset.vote.split('|'); voter(p, s); }
});
addEventListener('hashchange', () => render());

// ---- démarrage ----
lire(); remplir(render());
// ouvrir une partie n'est pas la modifier : pas de nouvelle révision, sinon une vieille copie remplacerait celle du compte
okLocal = A.store.ecrire(partie); majSync();
return relire;
}
})();
