/* Trap-Shit : outils communs (stockage, parties, artistes).
   JavaScript classique : aucun framework, aucune étape de build.
   Le stockage passe par APPRAP.store : c'est lui qu'on branchera sur Supabase pour les comptes. */
window.APPRAP = (function () {
'use strict';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// une couleur par joueur, lisible sur fond blanc (texte blanc dessus)
const COULEURS = ['#0050ff', '#e4002b', '#00843d', '#b84d00', '#7a2ee0', '#c4006a'];
// couleurs de la première version du site : remplacées à la lecture par celles de la même place
const ANCIENNES = ['#ff7a45', '#3cc8ff', '#ffd23f', '#b98cff', '#4ade80', '#ff6fb5'];
const MAX_JOUEURS = 6, MAX_NOM = 20;

const local = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

// ---- parties ----
// Une partie : { id, artiste, joueurs:[{id:'j1', nom, couleur}], cfg, choix:{j1:{'a|b':[gagnant, horodatage]}}, creee, maj, resume }
const ID_OK = /^[a-z0-9-]{1,40}$/, PAIRE_OK = /^([a-z0-9-]{1,40})\|([a-z0-9-]{1,40})$/, MAX_CHOIX = 5000;
// choix d'un joueur : seulement des paires de sons valides → [gagnant, horodatage]
function choixPropres(m) {
  const o = {};
  if (!m || typeof m !== 'object' || Array.isArray(m)) return o;
  let n = 0;
  for (const k of Object.keys(m)) {
    const r = PAIRE_OK.exec(k), v = m[k], w = Array.isArray(v) ? v[0] : v;
    if (!r || (w !== r[1] && w !== r[2])) continue;
    o[k] = [w, Array.isArray(v) && Number.isFinite(+v[1]) ? +v[1] : 0];
    if (++n >= MAX_CHOIX) break;
  }
  return o;
}
// réglages : seulement les clés connues (le reste est vérifié au chargement de l'artiste, js/moteur.js)
function cfgPropre(c) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return null;
  const liste = (v, re, max) => Array.isArray(v) ? v.filter(x => typeof x === 'string' && re.test(x)).slice(0, max) : undefined;
  return { seeding: c.seeding === 'random' ? 'random' : 'pop', rseed: Number.isFinite(c.rseed) ? c.rseed : 1, verif: c.verif !== false,
    excluded: liste(c.excluded, ID_OK, 2000), present: liste(c.present, /^j\d{1,2}$/, MAX_JOUEURS),
    top: Number.isInteger(c.top) && c.top >= 5 && c.top <= 100 ? c.top : 0,
    vu: Number.isInteger(c.vu) && c.vu > 0 ? c.vu : undefined };
}
function nettoyer(p) {
  if (!p || typeof p !== 'object' || !ID_OK.test(p.id || '') || typeof p.artiste !== 'string' || !Array.isArray(p.joueurs)) return null;
  const vus = new Set(), joueurs = [];
  p.joueurs.slice(0, MAX_JOUEURS).forEach((j, i) => {
    if (!j || !/^j\d{1,2}$/.test(j.id) || vus.has(j.id)) return;
    vus.add(j.id);
    const vieille = ANCIENNES.indexOf(String(j.couleur).toLowerCase());
    joueurs.push({ id: j.id, nom: String(j.nom || '').trim().slice(0, MAX_NOM) || 'Joueur ' + (i + 1),
      couleur: vieille >= 0 ? COULEURS[vieille] : /^#[0-9a-f]{6}$/i.test(j.couleur) ? j.couleur : COULEURS[i % COULEURS.length] });
  });
  if (!joueurs.length) return null;
  const r = p.resume && typeof p.resume === 'object' ? p.resume : {};
  const choix = {}, ch = p.choix && typeof p.choix === 'object' ? p.choix : {};
  joueurs.forEach(j => { if (Object.prototype.hasOwnProperty.call(ch, j.id)) choix[j.id] = choixPropres(ch[j.id]); });
  return { v: 1, id: p.id, artiste: ID_OK.test(p.artiste) ? p.artiste : '', joueurs,
    cfg: cfgPropre(p.cfg), choix,
    creee: +p.creee || Date.now(), maj: +p.maj || +p.creee || Date.now(), rev: +p.rev || 0,
    compte: typeof p.compte === 'string' && /^[0-9a-f-]{36}$/i.test(p.compte) ? p.compte : null,
    resume: { choix: +r.choix || 0, fini: !!r.fini } };
}
// Pseudo du compte : 2 à 20 caractères, lettres (accents compris), chiffres, espace, point, tiret, tiret bas.
// Renvoie { pseudo } nettoyé, ou { erreur }.
const MAX_PSEUDO = 20;
function verifierPseudo(s) {
  const p = String(s || '').replace(/\s+/g, ' ').trim();
  if (p.length < 2) return { erreur: 'Choisis un pseudo d’au moins 2 caractères.' };
  if (p.length > MAX_PSEUDO) return { erreur: 'Ton pseudo doit faire 20 caractères au maximum.' };
  if (!/^[\p{L}\p{N} ._-]+$/u.test(p)) return { erreur: 'Pour le pseudo : lettres, chiffres, espace, point, tiret ou tiret bas seulement.' };
  return { pseudo: p };
}
// Le compte connecté sur ce navigateur ({id, email, pseudo}) ou null. Tenu à jour par js/nuage.js.
const compte = () => { const c = local.get('apprap-compte', null); return c && typeof c.id === 'string' ? c : null; };
// Partie rapide (cfg.top) : les TOP premières places sont exactes, la suite est rangée en groupes ex aequo.
// Les parties d'avant (sans cfg.top) restent complètes.
const TOP = 20;
function nouvellePartie(artiste, noms) {
  const t = Date.now(), c = compte();
  return { v: 1, id: t.toString(36) + '-' + Math.random().toString(36).slice(2, 8), artiste,
    joueurs: noms.slice(0, MAX_JOUEURS).map((n, i) => ({ id: 'j' + (i + 1), nom: String(n).trim().slice(0, MAX_NOM), couleur: COULEURS[i] })),
    cfg: { top: TOP }, choix: {}, creee: t, maj: t, rev: t, compte: c ? c.id : null, resume: { choix: 0, fini: false } };
}
// Parties visibles ici : celles sans compte (jouées sans être connecté) et celles du compte connecté.
const visible = p => !!p && (p.compte === null || (compte() || {}).id === p.compte);
const CLE_LISTE = 'apprap-parties', cle = id => 'apprap-partie-' + id;
const ids = () => { const v = local.get(CLE_LISTE, []); return Array.isArray(v) ? v.filter(x => typeof x === 'string') : []; };
const store = {
  tout() { return ids().map(id => nettoyer(local.get(cle(id), null))).filter(Boolean); },
  liste() { return store.tout().filter(visible).sort((a, b) => b.maj - a.maj); },
  brut(id) { return ID_OK.test(id || '') ? nettoyer(local.get(cle(id), null)) : null; },
  get(id) { const p = store.brut(id); return visible(p) ? p : null; },
  // écrit sans toucher à la date de modification (copie reçue du compte en ligne)
  ecrire(p) {
    if (!local.set(cle(p.id), p)) return false;
    const l = ids();
    if (!l.includes(p.id)) { l.push(p.id); return local.set(CLE_LISTE, l); }
    return true;
  },
  // modification faite ici : nouvelle révision, puis envoi au compte en ligne si connecté
  save(p) {
    p.rev = Math.max(Date.now(), (p.rev || 0) + 1);
    const ok = store.ecrire(p);
    if (ok && api.apresSauvegarde) api.apresSauvegarde(p);
    return ok;
  },
  suppr(id) { local.del(cle(id)); local.set(CLE_LISTE, ids().filter(x => x !== id)); }
};

// ---- artistes ----
// data/artistes.js remplit APPRAP.ARTISTES (les cartes de l'accueil).
// Chaque fichier data/<artiste>.js appelle APPRAP.ajouterArtiste({...}).
// « v » d'un son (1 par défaut) : à augmenter pour ce qu'on ajoute après coup. Les parties déjà commencées ne changent pas :
// les ajouts y arrivent décochés (cfg.vu, js/moteur.js).
// « mot » : ce qu'on classe, au singulier (« son » par défaut, « projet » pour des albums ; un nom masculin, pluriel en -s).
const DONNEES = {}, attente = {};
function ajouterArtiste(def) {
  const yt = def.youtube || {};
  const brut = def.sons.map(r => Array.isArray(r)
    ? { id: r[0], t: r[1], c: r[2], k: r[3], p: r[4], d: r[5], am: r[6], yt: r[7] || yt[r[0]], v: r[8] }
    : { ...r, yt: r.yt || yt[r.id] });
  // les liens et identifiants vont dans des attributs HTML : on ne garde que des formats sûrs
  const parId = Object.create(null), sons = [];
  brut.forEach(s => {
    if (!s || !ID_OK.test(s.id) || parId[s.id]) return console.warn('Trap-Shit : son ignoré (id absent, invalide ou en double)', s && s.id);
    const o = { id: s.id, t: String(s.t || s.id), c: String(s.c || ''), k: String(s.k || ''), p: String(s.p || ''), d: String(s.d || ''),
      am: /^[\w%.-]+\/\d+(\?i=\d+)?$/.test(s.am || '') ? s.am : '', yt: /^[\w-]{11}$/.test(s.yt || '') ? s.yt : '',
      img: /^[\w-]+(\/[\w.-]+)+$/.test(s.img || '') ? s.img : '', n: Number.isInteger(s.n) && s.n > 0 ? s.n : 0,
      v: Number.isInteger(s.v) && s.v > 0 ? s.v : 1 };
    parId[o.id] = o; sons.push(o);
  });
  DONNEES[def.id] = { ...def, sons, parId, types: def.types || {}, mot: def.mot || 'son', version: sons.reduce((m, s) => Math.max(m, s.v), 1),
    popularite: def.popularite || [], exclusParDefaut: (def.exclusParDefaut || []).filter(id => parId[id]) };
}
function chargerArtiste(id) {
  const info = api.ARTISTES.find(a => a.id === id && a.fichier);
  if (!info) return Promise.reject(new Error('Artiste inconnu : ' + id));
  if (DONNEES[id]) return Promise.resolve(DONNEES[id]);
  return attente[id] || (attente[id] = new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = info.fichier;
    s.onload = () => DONNEES[id] ? ok(DONNEES[id]) : ko(new Error('Données absentes dans ' + info.fichier));
    s.onerror = () => { delete attente[id]; ko(new Error('Fichier introuvable : ' + info.fichier)); };
    document.head.appendChild(s);
  }));
}
// lien « Comparer avec un pote » : tout est dans le lien (#…), rien n'est envoyé à un serveur
function lienComparer(artiste, nom, ordre, top) {
  const q = new URLSearchParams({ a: artiste, n: String(nom || '').slice(0, MAX_NOM), r: ordre.join('.') });
  if (top) q.set('t', top);
  return new URL('comparer.html', location.href).href + '#' + q.toString();
}
// Place de chaque son d'un classement de n sons : [{ de, a, m }] (de la place « de » à la place « a », m = le milieu).
// Après les « top » places exactes : groupes ex aequo de 5 jusqu'à la 30e, puis de 10. top = 0 : tout est exact.
function places(n, top) {
  const exact = estCourt(n, top) ? top : n, out = [];
  for (let i = 0; i < exact; i++) out.push({ de: i + 1, a: i + 1, m: i + 1 });
  for (let i = exact; i < n;) {
    let t = i < 30 ? 5 : 10; if (n - i - t < 3) t = n - i; // pas de tout petit groupe à la fin
    for (let j = 0; j < t; j++) out.push({ de: i + 1, a: i + t, m: i + (t + 1) / 2 });
    i += t;
  }
  return out;
}
const estCourt = (n, top) => top > 0 && n >= top + 5;
const libPlace = p => p.de === p.a ? String(p.de) : p.de + '-' + p.a;
// un classement affiché en liste, avec un intertitre par groupe ex aequo
const listeTop = (parId, ordre, top) => { const pl = places(ordre.length, top); return `<ol class="tl">${ordre.map((id, i) => {
  const p = pl[i], eg = p.de !== p.a;
  return (eg && p.de === i + 1 ? `<li class="palier">Places ${p.de} à ${p.a}, ex aequo</li>` : '') + `<li${eg ? ' class="eg"' : ''}><span>${esc(parId[id].t)}<span class="sub">${esc(parId[id].c)}</span></span></li>`;
}).join('')}</ol>`; };
// Nombre de duels attendu pour n sons (mesuré par simulation). Complet : tri fusion (~ n·log2(n) − 1,25n) + vérification (~ 1 par son).
// Rapide : ~ 2,5 par son, plus de quoi départager le top.
function estimation(n, verif = true, top = 0) {
  if (n < 2) return 0;
  const complet = n * Math.log2(n) - 1.25 * n + (verif ? n * 1.05 : 0);
  return Math.max(1, Math.round(estCourt(n, top) ? Math.min(complet, 2.55 * n + 1.35 * top + (verif ? top * .9 : 0)) : complet));
}

const api = { esc, local, COULEURS, MAX_JOUEURS, MAX_NOM, store, nettoyer, nouvellePartie, compte, MAX_PSEUDO, verifierPseudo, ajouterArtiste, chargerArtiste, estimation, places, estCourt, libPlace, listeTop, TOP, lienComparer, ARTISTES: [],
  ajoutsDecoches: true, apresSauvegarde: null };
return api;
})();
