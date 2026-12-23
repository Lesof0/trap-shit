/* Trap-Shit : mini-jeux en ligne, chacun sur son téléphone, avec un code à 5 lettres.
   Une partie = un canal temps réel Supabase : des messages de passage, rien n'est écrit dans la base.
   Un seul navigateur, « le meneur », tient la partie : les autres lui envoient leurs actions, il renvoie l'état complet à tout le monde.
   S'il disparaît, le premier joueur encore là prend le relais (tout le monde a déjà l'état).
   Ce qui arrive du réseau n'est jamais cru sur parole : vérifié par propre(), et toujours affiché avec esc().
   Un jeu (js/jeux-multi.js) : { id, nom, regle, min, max, reglages, lire, debut, donnees, agit, attend, saute, expire, vue }. */
window.SALON = (function () {
'use strict';
const J = window.MJ, A = J.A, esc = J.esc;
const VERSION = 3; // à augmenter quand les règles changent : deux versions différentes ne jouent pas ensemble
const LETTRES = 'ABCDEFGHJKLMNPRSTUVWXYZ', CODE = /^[A-HJ-NPR-Z]{5}$/, ID = /^[a-z0-9]{10}$/;
const MAX = 8, POULS = 4000, PERDU = 12000, GARDE = 3 * 3600e3;
const JEUX = Object.create(null);

// ---- état ----
let code = '', moi = '', nom = '', S = null;       // S : l'état de la partie, le même chez tout le monde
let ch = null, etat = 'arret', depuis = 0, essai = 0; // etat : arret, connexion, ok, coupe, impossible
let file = [], pouls = {}, partis = new Set();     // file : mes actions pas encore reçues par le meneur ; pouls : dernier signe de vie de chacun
let limite = 0, cleChrono = '', tictac = 0, tic0 = 0, dernier = {}; // dernier : heure du dernier envoi de chaque sorte
let rates = 0, D = null, cleD = '', vuCle = '', vuPhase = '', message = '', occupe = false, bandeau = null, table = null;

const maintenant = () => Date.now();
const meneur = () => !!S && S.hote === moi;
const dedans = () => !!S && S.joueurs.some(j => j.id === moi);
const absent = id => id !== moi && (!S.joueurs.some(j => j.id === id) || maintenant() - (pouls[id] || 0) > PERDU);
const jeu = () => JEUX[S.jeu];
const tirerId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), x => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join('');
const tirerCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), x => LETTRES[x % LETTRES.length]).join('');
const nomPropre = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, A.MAX_NOM);
// mémoire de cet onglet : on retrouve sa place après un rechargement
const memo = {
  lire(c) { try { const g = JSON.parse(sessionStorage.getItem('apprap-salon-' + c)); return g && ID.test(g.id) && maintenant() - g.quand < GARDE ? g : null; } catch (e) { return null; } },
  ecrire() { try { sessionStorage.setItem('apprap-salon-' + code, JSON.stringify({ id: moi, nom, S, quand: maintenant() })); sessionStorage.setItem('apprap-salon', code); } catch (e) {} },
  oublier() { try { sessionStorage.removeItem('apprap-salon-' + code); sessionStorage.removeItem('apprap-salon'); } catch (e) {} },
  enCours() { try { const c = sessionStorage.getItem('apprap-salon') || ''; return CODE.test(c) && this.lire(c) ? c : ''; } catch (e) { return ''; } }
};

// ---- réseau ----
async function brancher() {
  const n = ++essai; etat = 'connexion'; depuis = maintenant();
  const cl = A.nuage ? await A.nuage.client() : null;
  if (n !== essai) return;
  if (!cl) { etat = 'impossible'; affiche(); return; }
  if (ch) { const vieux = ch; ch = null; try { await cl.removeChannel(vieux); } catch (e) {} if (n !== essai) return; }
  const c = cl.channel('trapshit-' + code, { config: { broadcast: { self: false, ack: true } } });
  ch = c;
  c.on('broadcast', { event: 'm' }, m => { if (c === ch) recoit(m.payload); }).subscribe(s => {
    if (c !== ch) return;
    etat = s === 'SUBSCRIBED' ? 'ok' : 'coupe'; depuis = maintenant();
    if (etat === 'ok') { envoi({ t: '?' }); if (meneur()) renvoie(true); }
    affiche();
  });
}
function envoi(o) {
  const c = ch;
  if (c && etat === 'ok') Promise.resolve(c.send({ type: 'broadcast', event: 'm', payload: { ...o, de: moi } })).catch(() => 'error').then(r => {
    if (c !== ch) return;
    rates = r === 'ok' ? 0 : rates + 1; // le serveur accuse réception : deux silences de suite, c'est notre connexion
    if (rates > 1 && etat === 'ok') { rates = 0; etat = 'coupe'; depuis = 0; affiche(); }
  });
}
// pas plus d'un envoi de cette sorte toutes les « ms »
const espace = (sorte, ms) => { const t = maintenant(); if (t - (dernier[sorte] || 0) < ms) return false; dernier[sorte] = t; return true; };
const reste = () => S && S.e && S.e.chrono && limite ? Math.max(0, limite - maintenant()) : 0;
const demande = () => { if (espace('?', 800)) envoi({ t: '?' }); };
const renvoie = force => { if (S && (force || espace('e', 800))) envoi({ t: 'e', S, reste: reste() }); };
// > 0 si l'état x est plus récent que y (terme : combien de fois le meneur a changé)
const avance = (x, y) => x.terme - y.terme || (x.hote !== y.hote ? (x.hote < y.hote ? 1 : -1) : x.n - y.n);

function recoit(m) {
  if (!m || typeof m !== 'object' || !ID.test(m.de) || m.de === moi) return;
  if (S && S.joueurs.some(j => j.id === m.de)) { pouls[m.de] = maintenant(); if (m.t !== 'x') { partis.delete(m.de); if (meneur() && S.sans.includes(m.de)) S.sans = S.sans.filter(x => x !== m.de); } }
  if (m.t === 'e') prend(m.S, m.reste);
  else if (!S) return;
  else if (m.t === 'p') { const x = avance(m, S); if (x > 0) demande(); else if (x < 0 && meneur()) renvoie(); }
  else if (m.t === '?') {
    if (meneur()) renvoie(true);
    else if (dedans()) { const n = S.n, rang = S.joueurs.findIndex(j => j.id === moi); setTimeout(() => { if (S && S.n === n && maintenant() - (dernier.vu || 0) > 700) renvoie(); }, 700 + rang * 250); } // le meneur ne répond pas : on répond à sa place
  }
  else if (m.t === 'j') { if (meneur()) accueille(m.de, m.nom); }
  else if (m.t === 'a') { if (meneur()) traite(m.de, m.k, m.a); }
  else if (m.t === 'non') { if (m.pour === moi && !dedans()) refuse(String(m.txt || '').slice(0, 120)); }
  else if (m.t === 'x') { pouls[m.de] = 0; partis.add(m.de); if (meneur()) { retire(m.de); diffuse(); } }
}
// une copie sans danger de ce qui vient du réseau : du JSON simple, de taille raisonnable, et jamais de balise possible
function sain(o, n = 0) {
  if (typeof o === 'string') return o.slice(0, 600).replace(/</g, '‹');
  if (typeof o === 'number') return Number.isFinite(o) ? o : 0;
  if (typeof o === 'boolean') return o;
  if (!o || typeof o !== 'object' || n > 5) return null;
  if (Array.isArray(o)) return o.slice(0, 200).map(x => sain(x, n + 1));
  return Object.fromEntries(Object.keys(o).slice(0, 60).filter(k => /^\w{1,20}$/.test(k) && k !== '__proto__').map(k => [k, sain(o[k], n + 1)]));
}
// remet en forme un état reçu ; null s'il ne ressemble à rien
function propre(X) {
  const ok = X && typeof X === 'object' && Number.isInteger(X.terme) && Number.isInteger(X.n) && ID.test(X.hote) && Array.isArray(X.joueurs) && X.joueurs.length > 0 && X.joueurs.length <= MAX && Array.isArray(X.qui) && X.qui.length <= MAX;
  if (!ok || ![...X.joueurs, ...X.qui].every(j => j && ID.test(j.id) && typeof j.nom === 'string')) return null;
  const objet = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, vus = {}, v0 = objet(X.vus);
  X.joueurs.forEach(j => { vus[j.id] = Number.isInteger(v0[j.id]) ? v0[j.id] : 0; });
  return { v: X.v, terme: X.terme, n: X.n, hote: X.hote, vus, sans: Array.isArray(X.sans) ? X.sans.filter(x => ID.test(x)).slice(0, MAX) : [], jeu: JEUX[X.jeu] ? X.jeu : 'equipe', regl: objet(sain(X.regl)), e: X.e && typeof X.e === 'object' ? objet(sain(X.e)) : null,
    joueurs: X.joueurs.map(j => ({ id: j.id, nom: nomPropre(j.nom) || 'Joueur', eq: [0, 1, 2, 3].includes(j.eq) ? j.eq : 0 })), qui: X.qui.map(j => ({ id: j.id, nom: nomPropre(j.nom) || 'Joueur' })) };
}
function prend(X, r) {
  X = propre(X); dernier.vu = maintenant();
  if (!X || (S && avance(X, S) <= 0)) return;
  const avant = S; S = X;
  if (avant) file.splice(0, Math.max(0, (S.vus[moi] || 0) - (avant.vus[moi] || 0))); // celles-là sont bien arrivées
  S.joueurs.forEach(j => { if (pouls[j.id] === undefined) pouls[j.id] = maintenant(); });
  cleChrono = S.e && S.e.chrono ? String(S.e.chrono[0]) : ''; limite = cleChrono ? maintenant() + Math.min(Math.max(+r || 0, 0), 600e3) : 0;
  if (dedans()) message = '';
  memo.ecrire(); affiche();
}

// ---- le meneur ----
function diffuse() {
  S.n++;
  const c = S.e && S.e.chrono, cle = c ? String(c[0]) : '';
  if (cle !== cleChrono) { cleChrono = cle; limite = c ? maintenant() + c[1] : 0; }
  renvoie(true); memo.ecrire(); affiche();
}
function accueille(id, n) {
  n = nomPropre(n);
  if (!n) return;
  if (S.joueurs.some(j => j.id === id)) return renvoie();
  const meme = S.joueurs.find(j => J.plat(j.nom) === J.plat(n));
  if (meme && !absent(meme.id)) return envoi({ t: 'non', pour: id, txt: `${n} est déjà dans la partie : choisis un autre nom.` });
  if (meme) { const vieux = meme.id; [...S.joueurs, ...S.qui].forEach(j => { if (j.id === vieux) j.id = id; }); delete S.vus[vieux]; delete pouls[vieux]; } // il revient : il reprend sa place
  else {
    if (S.joueurs.length >= MAX) return envoi({ t: 'non', pour: id, txt: `La partie est pleine : ${MAX} joueurs au maximum.` });
    const nb = [0, 1, 2, 3].slice(0, +S.regl.eq || 2).map(e => S.joueurs.filter(j => j.eq === e).length);
    S.joueurs.push({ id, nom: n, eq: nb.indexOf(Math.min(...nb)) }); // dans l'équipe la moins remplie
    const q = S.qui.find(x => J.plat(x.nom) === J.plat(n) && !S.joueurs.some(j => j.id === x.id)); if (q) q.id = id; // il était parti en pleine partie
  }
  S.vus[id] = 0; pouls[id] = maintenant(); diffuse();
}
const retire = id => { S.joueurs = S.joueurs.filter(j => j.id !== id); delete S.vus[id]; };
function traite(de, k, a) {
  if (!S.joueurs.some(j => j.id === de) || !a || typeof a !== 'object' || (S.e && !a.s && !D)) return;
  const vu = S.vus[de] || 0;
  if (k !== vu + 1) { if (k <= vu) renvoie(); return; } // déjà fait, ou il en manque une avant : il la renverra
  S.vus[de] = k; agit(de, sain(a)); diffuse();
}
function agit(de, a) {
  const chef = de === S.hote, avant = JSON.stringify(S.e);
  try {
    if (a.s === 'eq') { const j = S.joueurs.find(x => x.id === (chef && a.id || de)); if (j && !S.e) j.eq = (j.eq + 1) % (+S.regl.eq || 2); }
    else if (a.s === 'saute') { if (S.e && D && !S.e.fini && S.qui[a.i] && absent(S.qui[a.i].id) && jeu().attend(S.e).includes(a.i)) { if (!S.sans.includes(S.qui[a.i].id)) S.sans.push(S.qui[a.i].id); sansEux(); } }
    else if (a.s) {
      if (!chef) return;
      if (a.s === 'jeu' && JEUX[a.jeu] && !S.e) { S.jeu = a.jeu; S.regl = { ...jeu().defaut }; }
      if (a.s === 'regl' && !S.e) S.regl = a.regl;
      if (a.s === 'salon') S.e = null;
      if (a.s === 'retire' && a.id !== moi) retire(a.id);
    } else if (S.e && !S.e.fini) { const i = S.qui.findIndex(q => q.id === de); if (i >= 0) jeu().agit(S.e, i, a, D, aide()); }
  } catch (e) { console.error(e); S.e = JSON.parse(avant); }
}
const aide = () => ({ reste: reste() });
// les absents dont on a dit de se passer (S.sans) : leur tour est sauté tout seul, jusqu'à leur retour
function sansEux() {
  let n = 0;
  for (; n < 60 && !S.e.fini; n++) { const i = jeu().attend(S.e).find(k => S.qui[k] && S.sans.includes(S.qui[k].id) && absent(S.qui[k].id)); if (i === undefined) break; jeu().saute(S.e, i, D, aide()); }
  return n > 0;
}
async function lancer() {
  if (occupe || !meneur()) return;
  const g = jeu(), la = S.joueurs.filter(j => !absent(j.id)), n = la.length, seul = g.min === g.max;
  if (n < g.min || n > g.max) { message = seul ? `Ce jeu se joue à ${g.min}, et vous êtes ${n}.` : n < g.min ? `Il faut être au moins ${g.min} pour ce jeu.` : `${g.max} joueurs au maximum pour ce jeu.`; vuCle = ''; affiche(); return; }
  occupe = true; message = ''; vuCle = ''; affiche();
  const c = code;
  try {
    const e = await g.debut(n, S.regl, S.e, la);
    if (c !== code || !meneur()) return;
    await charge(g, e);
    if (c !== code || !meneur()) return;
    S.e = e; S.sans = []; S.qui = la.map(j => ({ id: j.id, nom: j.nom })); occupe = false; diffuse();
  } catch (e) { if (!e.clair) console.error(e); message = e.clair ? e.message : 'Le chargement n’a pas marché. Vérifie ta connexion et relance.'; }
  finally { occupe = false; vuCle = ''; affiche(); }
}
function prendsLaMain() {
  const vieux = S.hote, f = file; file = [];
  S.terme++; S.hote = moi;
  if (partis.has(vieux)) retire(vieux);
  if (D || !S.e) f.forEach(a => agit(moi, sain(a)));
  diffuse();
}
// ce que fait chaque joueur
function envoie(a) {
  if (!S) return;
  if (meneur()) { agit(moi, sain(a)); diffuse(); return; }
  file.push(a); pousse();
}
function pousse() { dernier.a = maintenant(); const k = (S.vus[moi] || 0) + 1; file.forEach((a, i) => envoi({ t: 'a', k: k + i, a })); }

// ---- quatre fois par seconde : signes de vie, reprises, chrono ----
function tic() {
  const t = maintenant();
  if (t - tic0 > 5000) { Object.keys(pouls).forEach(k => { if (!partis.has(k)) pouls[k] = t; }); dernier['?'] = 0; demande(); } // le téléphone dormait : on se remet à jour avant de juger les autres
  tic0 = t;
  if ((etat === 'coupe' || etat === 'connexion') && t - depuis > 8000) brancher();
  if (etat === 'ok') {
    if (!S) { attendEtat(t); return; }
    if (!dedans()) { if (nom && espace('j', 1500)) envoi({ t: 'j', nom }); return; }
    if (espace('p', POULS)) envoi({ t: 'p', terme: S.terme, n: S.n, hote: S.hote });
    if (file.length && t - (dernier.a || 0) > 1500) pousse();
    if (!meneur() && absent(S.hote)) { const p = S.joueurs.find(j => j.id !== S.hote && !absent(j.id)); if (p && p.id === moi) prendsLaMain(); }
  }
  if (meneur() && etat === 'ok' && S.e && D && !S.e.fini && S.sans.length && sansEux()) diffuse();
  if (meneur() && etat === 'ok' && S.e && D && !S.e.fini && S.e.chrono && limite && t >= limite) {
    const avant = JSON.stringify(S.e); limite = 0;
    try { jeu().expire(S.e, D, aide()); } catch (e) { console.error(e); S.e = JSON.parse(avant); }
    cleChrono = ''; diffuse();
  }
  if (S.e) petits(); else affiche(); // dans le salon : qui est encore là ?
}
// on cherche la partie : personne ne répond ? soit elle est à nous (on a rechargé tout seul), soit elle n'existe pas
function attendEtat(t) {
  if (t - depuis < 3000) { demande(); return; }
  const g = memo.lire(code), X = g && propre(g.S);
  if (X && X.v === VERSION && X.joueurs.some(j => j.id === moi)) { S = X; S.terme++; S.hote = moi; S.joueurs.forEach(j => { if (j.id !== moi) pouls[j.id] = 0; }); diffuse(); return; }
  if (t - depuis > 6000) refuse(`Aucune partie en cours avec le code ${code}.`, true);
}
function refuse(txt, inconnue) {
  const c = code; ferme(); J.dans(table);
  J.vue(`<div class="empty small"><h2>${inconnue ? 'Introuvable' : 'Pas possible'}</h2><p>${esc(txt)}</p><div class="actions" style="justify-content:center"><button class="btn" data-a="refaire" data-focus>${inconnue ? 'Réessayer' : 'Changer de nom'}</button><a class="ghost" href="#ligne">Un autre code</a></div></div>`, { refaire() { if (inconnue) ouvrir(c); else demandeNom(c); } });
}

// ---- données du jeu en cours (rappeurs, sons...) ----
async function charge(g, e) {
  const cle = g.id + ' ' + (g.cleD ? g.cleD(e) : '');
  if (cle !== cleD || !D) { const d = await g.donnees(e); D = d; cleD = cle; }
}

// ---- écrans ----
const clic = {
  copie(v, b) { navigator.clipboard.writeText(lien()).then(() => { b.textContent = 'Lien copié'; }, () => { b.textContent = lien(); }); },
  partage() { navigator.share({ title: 'Trap-Shit', text: `Rejoins ma partie, code ${code}`, url: lien() }).catch(() => {}); },
  eq(id) { envoie({ s: 'eq', id }); }, retire(id) { envoie({ s: 'retire', id }); }, lance: lancer
};
const lien = () => location.href.split('#')[0] + '#ligne-' + code;
function affiche() {
  if (!table || !table.isConnected || !code) return;
  J.dans(table);
  if (etat === 'impossible') { J.vue('<div class="empty small"><h2>Pas de connexion</h2><p>Les parties en ligne ne répondent pas. Vérifie ta connexion, puis recharge la page.</p></div>'); return; }
  if (S && S.v !== VERSION) { J.vue('<div class="empty small"><h2>Recharge la page</h2><p>Vous n’avez pas tous la même version du site. Rechargez tous la page, puis recommencez.</p></div>'); return; }
  if (!dedans()) { const t = etat === 'ok' && S ? 'On te fait entrer…' : `On cherche la partie ${code}…`; if (vuCle !== t) { vuCle = t; J.patiente(t); } return; }
  petits();
  const g = jeu(), phase = S.e ? (S.e.fini ? 'fin' : 'jeu') : 'salon';
  J.entete(S.e ? g.nom : 'Partie en ligne', S.e && !S.e.fini ? g.regle : '', g.volume);
  if (!S.e) lobby();
  else {
    const e = S.e, cle0 = g.id + ' ' + (g.cleD ? g.cleD(e) : '');
    if (!D || cleD !== cle0) { vuCle = ''; J.patiente(); charge(g, e).then(affiche, er => { console.error(er); if (table.isConnected) J.rate('Le chargement n’a pas marché. Vérifie ta connexion.', affiche); }); return; }
    const c = { moi: S.qui.findIndex(q => q.id === moi), noms: S.qui.map(q => q.nom), D, envoie, meneur: meneur(), chrono: '<b class="chrono" data-chrono aria-hidden="true"></b>',
      fin: o => J.fin({ ...o, boutons: meneur() ? `<button class="btn" data-a="encore">${esc(o.libelle || 'Rejouer')}</button><button class="ghost" data-a="change">Changer de jeu</button>` : `<p class="note">${esc((S.joueurs.find(j => j.id === S.hote) || {}).nom || 'Le meneur')} peut relancer.</p>`, actes: { encore: lancer, change() { envoie({ s: 'salon' }); } } }) };
    const cle = [cle0, c.moi, c.meneur, occupe, message, e.fini || !g.cle ? JSON.stringify(e) : g.cle(e, c)].join('|');
    if (cle !== vuCle) {
      vuCle = cle;
      dessine(() => {
        if (c.moi < 0 && !e.fini) J.vue('<div class="empty small"><h2>Partie en cours</h2><p>Tu joues à la prochaine.</p></div>');
        else g.vue(e, c);
        if (message) table.insertAdjacentHTML('beforeend', `<p class="err" role="alert">${esc(message)}</p>`);
      });
    } else if (g.touche) g.touche(e, c);
  }
  if (phase !== vuPhase) { vuPhase = phase; scrollTo(0, 0); }
  chrono();
}
// redessine sans perdre la place dans la page ni le bouton choisi au clavier
function dessine(f) {
  const h = scrollY, a = document.activeElement, d = a && table.contains(a) ? a : null;
  const sel = d && (d.dataset.a ? `[data-a="${d.dataset.a}"]${d.dataset.v !== undefined ? `[data-v="${CSS.escape(d.dataset.v)}"]` : ''}` : d.name && d.type === 'radio' ? `[name="${d.name}"][value="${CSS.escape(d.value)}"]` : d.name ? `[name="${d.name}"]` : '');
  try { f(); } catch (e) { console.error(e); J.vue('<div class="empty small"><h2>Oups</h2><p>Cette partie a un souci. Rechargez la page, ou lancez-en une autre.</p></div>'); }
  scrollTo(0, h);
  const b = sel && !table.contains(document.activeElement) && table.querySelector(sel); if (b) b.focus({ preventScroll: true });
}
function lobby() {
  const g = jeu(), chef = meneur(), eq = +S.regl.eq || 0, equipes = g.equipes && eq > 0, pretes = !g.besoin || g.besoin.every(b => (window.JEUX || {})[b]);
  if (chef && !pretes) J.charger(...g.besoin).then(() => { vuCle = ''; affiche(); }, () => {});
  const html = `<section class="codebox"><p>Code de la partie</p><b>${code}</b><div class="row"><button class="ghost" data-a="copie">Copier le lien</button>${navigator.share ? '<button class="ghost" data-a="partage">Envoyer</button>' : ''}</div></section>
    <h2 class="sec small">${J.pluriel(S.joueurs.length, 'joueur')}</h2><ul class="gens">${S.joueurs.map((j, i) => { const e = j.eq % (eq || 1), parti = absent(j.id);
      return `<li style="--c:${J.couleur(equipes ? e : i)}"${parti ? ' class="parti"' : ''}><b>${esc(j.nom)}${j.id === moi ? ' (toi)' : ''}</b>${parti ? '<span>déconnecté</span>' : ''}${equipes ? (j.id === moi || chef ? `<button class="ghost" data-a="eq" data-v="${j.id}" aria-label="Changer ${esc(j.nom)} d’équipe">Équipe ${e + 1} ⇄</button>` : `<span>Équipe ${e + 1}</span>`) : ''}${chef && j.id !== moi ? `<button class="ghost x" data-a="retire" data-v="${j.id}" aria-label="Retirer ${esc(j.nom)}">✕</button>` : ''}</li>`; }).join('')}</ul>
    ${chef ? `<form class="panel dl"><fieldset class="modes jeux-ligne"><legend>À quoi on joue ?</legend>${Object.values(JEUX).map(x => `<label class="mode"><input type="radio" name="jeu" value="${x.id}"${x.id === g.id ? ' checked' : ''}><b>${esc(x.nom)}</b><span>${x.min === x.max ? `${x.min} joueurs` : `${x.min} à ${x.max} joueurs`}</span></label>`).join('')}</fieldset>${pretes && g.reglages ? g.reglages(S.regl) : ''}
      <p class="err" role="alert">${esc(message)}</p><div class="dact"><button class="primary"${occupe ? ' disabled' : ''}>${occupe ? 'Ça arrive…' : 'Lancer'}</button></div></form>`
    : `<div class="panel"><h3>${esc(g.nom)}</h3><p class="regle">${esc(g.regle)}</p><p class="note" role="status">${esc((S.joueurs.find(j => j.id === S.hote) || {}).nom || 'Le meneur')} lance la partie quand tout le monde est là.</p></div>`}`;
  if (html === vuCle) return;
  vuCle = html;
  dessine(() => {
    J.vue(html, clic);
    const f = table.querySelector('form'); if (!f) return;
    f.addEventListener('submit', e => { e.preventDefault(); lancer(); });
    f.addEventListener('change', e => { message = ''; envoie(e.target.name === 'jeu' ? { s: 'jeu', jeu: e.target.value } : { s: 'regl', regl: jeu().lire() }); });
  });
}
// bandeau du haut : code, coupure, joueur qui ne répond plus
function petits() {
  if (!bandeau || !bandeau.isConnected || !dedans()) return;
  const muets = etat === 'ok' && S.e && !S.e.fini && D ? jeu().attend(S.e).filter(i => S.qui[i] && absent(S.qui[i].id) && !S.sans.includes(S.qui[i].id)) : [];
  const h = `<p class="tools partie"><span>${S.e ? `Partie <b>${code}</b>` : ''}</span><button class="lien" data-b="quitte">Quitter</button></p>${etat !== 'ok' ? '<p class="alerte" role="status">Connexion coupée, on réessaie…</p>' : ''}${muets.map(i => `<p class="alerte" role="status"><span><b>${esc(S.qui[i].nom)}</b> ne répond plus.</span><button class="ghost" data-b="saute" data-v="${i}">Jouer sans attendre</button></p>`).join('')}`;
  if (bandeau.dataset.h !== h) { bandeau.dataset.h = h; bandeau.innerHTML = h; }
  chrono();
}
function chrono() { const s = Math.ceil(reste() / 1000); if (table) table.querySelectorAll('[data-chrono]').forEach(x => { const t = limite ? s + ' s' : ''; if (x.textContent !== t) { x.textContent = t; x.classList.toggle('vite', s <= 5); } }); }

// ---- entrer, sortir ----
function ferme() {
  essai++; clearInterval(tictac); tictac = 0;
  const vieux = ch; ch = null; etat = 'arret';
  if (vieux && A.nuage) A.nuage.client().then(cl => cl && cl.removeChannel(vieux)).catch(() => {});
  code = ''; S = null; file = []; pouls = {}; partis = new Set(); limite = 0; cleChrono = ''; dernier = {}; vuCle = vuPhase = message = ''; occupe = false; D = null; cleD = '';
  if (bandeau) { bandeau.innerHTML = ''; delete bandeau.dataset.h; }
}
function quitte() {
  envoi({ t: 'x' }); memo.oublier();
  setTimeout(() => { ferme(); location.hash = ''; }, 150); // le temps que le message parte
}
function demarre() { memo.ecrire(); tic0 = maintenant(); rates = 0; clearInterval(tictac); tictac = setInterval(tic, 250); vuCle = vuPhase = ''; brancher(); affiche(); }
const nomConnu = () => nomPropre(A.local.get('apprap-nom-ligne', '') || (A.compte() || {}).pseudo);
const champNom = () => `<label class="fld">Ton nom<input name="nom" maxlength="${A.MAX_NOM}" value="${esc(nomConnu())}" autocomplete="off" placeholder="Ton prénom ou ton blaze"></label>`;
function formulaire(html, suite) {
  J.dans(table); J.vue(`<form class="panel dl" novalidate>${html}</form>`);
  const f = table.querySelector('form'), err = f.querySelector('.err');
  f.addEventListener('submit', e => {
    e.preventDefault(); const n = nomPropre(f.elements.nom.value);
    if (!n) { err.textContent = 'Écris ton nom pour que les autres te reconnaissent.'; f.elements.nom.focus(); return; }
    A.local.set('apprap-nom-ligne', n); const r = suite(n, f); if (r) err.textContent = r;
  });
}
const zones = () => { const s = document.getElementById('scene'); s.innerHTML = '<div class="bandeau"></div><div class="table"></div>'; [bandeau, table] = s.children;
  bandeau.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; if (b.dataset.b === 'quitte') quitte(); else envoie({ s: 'saute', i: +b.dataset.v }); }); };
// « Créer une partie », depuis la page d'un jeu
function creer(id) {
  ferme(); zones();
  formulaire(`${champNom()}<p class="err" role="alert"></p><p class="note">Tu auras un code à envoyer à tes potes. Chacun joue sur son téléphone, sans compte.</p><div class="dact"><button class="primary">Créer la partie</button></div>`, n => {
    code = tirerCode(); moi = tirerId(); nom = n;
    S = { v: VERSION, terme: 1, n: 0, hote: moi, vus: {}, sans: [], jeu: id, regl: { ...JEUX[id].defaut }, e: null, joueurs: [{ id: moi, nom, eq: 0 }], qui: [] };
    location.hash = 'ligne-' + code; // la page s'ouvre alors avec ouvrir(code)
  });
}
function demandeNom(c) {
  formulaire(`<h3 class="sec small" style="margin:0">Partie ${c}</h3>${champNom()}<p class="err" role="alert"></p><div class="dact"><button class="primary">Rejoindre</button></div>`, n => { code = c; moi = tirerId(); nom = n; demarre(); });
}
// page « Partie en ligne » : #ligne (un code à écrire) ou #ligne-ABCDE
function ouvrir(c) {
  zones(); c = String(c || '').toUpperCase();
  if (code && code === c && S) return demarre();
  ferme();
  if (!CODE.test(c)) {
    return formulaire(`${champCode()}${champNom()}<p class="err" role="alert"></p><div class="dact"><button class="primary">Rejoindre</button></div>`, (n, f) => {
      const x = f.elements.code.value.toUpperCase().replace(/[^A-Z]/g, ''); if (!CODE.test(x)) return 'Le code fait 5 lettres.';
      code = ''; location.hash = 'ligne-' + x;
    });
  }
  const g = memo.lire(c);
  if (g && g.nom) { code = c; moi = g.id; nom = nomPropre(g.nom); demarre(); } else demandeNom(c);
}
const champCode = t => `<label class="fld">${t || 'Code de la partie'}<input name="code" class="code" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="5 lettres"></label>`;
addEventListener('visibilitychange', () => { if (!document.hidden && code && etat !== 'arret') tic(); });
addEventListener('online', () => { if (code && etat === 'coupe') brancher(); });

// ---- le même jeu à plusieurs sur un seul écran : pas de réseau, pas de chrono, et un bouton Annuler ----
function surPlace(id, noms, regl) {
  const g = JEUX[id]; let avant = null;
  const lance = () => J.avec(g.debut(noms.length, regl, avant, noms.map((n, i) => ({ nom: n, eq: i }))).then(async e => [e, await g.donnees(e)]), ([e, d]) => {
    const passe = [], montre = () => {
      const c = { moi: e.fini ? -1 : g.attend(e)[0], noms, D: d, local: true, meneur: true, chrono: '', annulable: passe.length > 0,
        envoie(a) { const s = JSON.stringify(e), h = scrollY, i = c.moi; if (g.agit(e, i, a, d, { reste: 0, local: true }) === false) { e = JSON.parse(s); return; } passe.push(s); montre(); scrollTo(0, e.fini || (g.haut && g.haut(e)) ? 0 : h); },
        annule() { const h = scrollY; e = JSON.parse(passe.pop()); montre(); scrollTo(0, h); },
        fin: o => J.fin({ ...o, rejouer() { avant = e; lance(); } }) };
      g.vue(e, c);
    };
    montre();
  }, lance);
  lance();
}

return { ajouter(g) { JEUX[g.id] = g; }, creer, ouvrir, ferme, surPlace, champCode, enCours: () => memo.enCours(), CODE };
})();
