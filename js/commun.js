/* Trap-Shit : outils communs (stockage, parties, artistes).
   JavaScript classique : aucun framework, aucune étape de build.
   Le stockage passe par APPRAP.store : c'est lui qu'on branchera sur Supabase pour les comptes. */
window.APPRAP = (function () {
'use strict';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COULEURS = ['#ff7a45', '#3cc8ff', '#ffd23f', '#b98cff', '#4ade80', '#ff6fb5'];
const MAX_JOUEURS = 6, MAX_NOM = 20;

const local = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};

// ---- parties ----
// Une partie : { id, artiste, joueurs:[{id:'j1', nom, couleur}], cfg, choix:{j1:{'a|b':[gagnant, horodatage]}}, creee, maj, resume }
const ID_OK = /^[a-z0-9-]{1,40}$/;
function nettoyer(p) {
  if (!p || typeof p !== 'object' || !ID_OK.test(p.id || '') || typeof p.artiste !== 'string' || !Array.isArray(p.joueurs)) return null;
  const vus = new Set(), joueurs = [];
  p.joueurs.slice(0, MAX_JOUEURS).forEach((j, i) => {
    if (!j || !/^j\d{1,2}$/.test(j.id) || vus.has(j.id)) return;
    vus.add(j.id);
    joueurs.push({ id: j.id, nom: String(j.nom || '').trim().slice(0, MAX_NOM) || 'Joueur ' + (i + 1),
      couleur: /^#[0-9a-f]{6}$/i.test(j.couleur) ? j.couleur : COULEURS[i % COULEURS.length] });
  });
  if (!joueurs.length) return null;
  const r = p.resume && typeof p.resume === 'object' ? p.resume : {};
  return { v: 1, id: p.id, artiste: p.artiste, joueurs,
    cfg: p.cfg && typeof p.cfg === 'object' ? p.cfg : null,
    choix: p.choix && typeof p.choix === 'object' ? p.choix : {},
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
function nouvellePartie(artiste, noms) {
  const t = Date.now(), c = compte();
  return { v: 1, id: t.toString(36) + '-' + Math.random().toString(36).slice(2, 8), artiste,
    joueurs: noms.slice(0, MAX_JOUEURS).map((n, i) => ({ id: 'j' + (i + 1), nom: String(n).trim().slice(0, MAX_NOM), couleur: COULEURS[i] })),
    cfg: null, choix: {}, creee: t, maj: t, rev: t, compte: c ? c.id : null, resume: { choix: 0, fini: false } };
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
const DONNEES = {}, attente = {};
function ajouterArtiste(def) {
  const yt = def.youtube || {};
  const sons = def.sons.map(r => Array.isArray(r)
    ? { id: r[0], t: r[1], c: r[2], k: r[3], p: r[4], d: String(r[5] || ''), am: r[6] || '', yt: r[7] || yt[r[0]] || '' }
    : { am: '', d: '', ...r, yt: r.yt || yt[r.id] || '' });
  const parId = {};
  sons.forEach(s => { if (parId[s.id]) console.warn('Trap-Shit : id de son en double', s.id); parId[s.id] = s; });
  DONNEES[def.id] = { ...def, sons, parId, types: def.types || {},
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
// Nombre de duels attendu pour n sons : tri fusion (~ n·log2(n) − 1,25n) + vérification finale (~ 1 par son)
const estimation = (n, verif = true) => n < 2 ? 0 : Math.max(1, Math.round(n * Math.log2(n) - 1.25 * n + (verif ? n * 1.05 : 0)));

const api = { esc, local, COULEURS, MAX_JOUEURS, MAX_NOM, store, nettoyer, nouvellePartie, compte, MAX_PSEUDO, verifierPseudo, ajouterArtiste, chargerArtiste, estimation, ARTISTES: [],
  apresSauvegarde: null };
return api;
})();
