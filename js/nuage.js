/* Trap-Shit : comptes et sauvegarde en ligne (Supabase).
   Le navigateur reste la sauvegarde principale (rapide, marche hors ligne) ; quand on est connecté,
   chaque partie est aussi envoyée au compte, et récupérée sur les autres appareils.
   Sans clés dans js/config.js, tout ce fichier se met en veille et le site marche sans comptes. */
(function () {
'use strict';
const A = window.APPRAP, C = window.APPRAP_CONFIG || {}, local = A.local;
const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
const SRI = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV';
const A_ENVOYER = 'apprap-a-envoyer', A_SUPPR = 'apprap-a-supprimer';

// garde-fou : refuser une clé secrète collée par erreur
function cleSecrete(k) {
  if (/^sb_secret_/.test(k)) return true;
  try { return /service_role/.test(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { return false; }
}
let actif = !!(C.supabaseUrl && C.supabaseCle);
if (actif && cleSecrete(C.supabaseCle)) {
  actif = false;
  console.error('Trap-Shit : la clé dans js/config.js est une clé SECRÈTE (service_role). Retire-la tout de suite et mets la clé « anon / publishable ».');
}

const liste = k => { const v = local.get(k, []); return Array.isArray(v) ? v : []; };
const emettre = (nom, detail) => window.dispatchEvent(new CustomEvent(nom, { detail }));
let etatSync = 'local', recupVue = false;
function etat(e) { etatSync = e; emettre('apprap-sync', e); }
function setCompte(u) {
  const avant = A.compte() || {}, m = (u && u.user_metadata) || {};
  // le pseudo stocké dans le compte peut être modifié hors du site : on le revérifie
  const pseudo = A.verifierPseudo(typeof m.pseudo === 'string' ? m.pseudo : '').pseudo || '';
  local.set('apprap-compte', u ? { id: u.id, email: u.email || '', pseudo } : null);
  if (avant.id !== (u && u.id) || (avant.pseudo || '') !== pseudo) emettre('apprap-compte', A.compte());
}

// ---- client Supabase, chargé à la demande ----
let pClient = null;
function client() {
  if (!actif) return Promise.resolve(null);
  return pClient || (pClient = new Promise(ok => {
    const s = document.createElement('script');
    s.src = LIB; s.integrity = SRI; s.crossOrigin = 'anonymous';
    s.onload = () => {
      try {
        // pkce : un lien de connexion ne marche que dans le navigateur qui l'a demandé, un lien piégé ne peut donc pas connecter au compte d'un autre
        const cl = window.supabase.createClient(C.supabaseUrl, C.supabaseCle, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
        // ne pas appeler Supabase directement dans ce rappel (recommandation Supabase) : setTimeout
        cl.auth.onAuthStateChange((ev, session) => setTimeout(() => surChangement(ev, session), 0));
        ok(cl);
      } catch (e) { console.error(e); ok(null); }
    };
    s.onerror = () => { console.error('Trap-Shit : impossible de charger Supabase'); pClient = null; ok(null); };
    document.head.appendChild(s);
  }));
}
// session encore enregistrée ici alors que Supabase ne répond pas (panne, projet en pause) : on reste connecté.
// Une session vraiment refusée est effacée par Supabase lui-même.
const CLE_SESSION = actif ? 'sb-' + new URL(C.supabaseUrl).hostname.split('.')[0] + '-auth-token' : '';
const sessionGardee = () => { const s = CLE_SESSION && local.get(CLE_SESSION, null); return s && s.user && typeof s.user.id === 'string' ? s.user : null; };
function surChangement(ev, session) {
  const u = session && session.user;
  if (ev === 'PASSWORD_RECOVERY') { recupVue = true; emettre('apprap-recup'); }
  if (u) {
    const nouveau = (A.compte() || {}).id !== u.id;
    setCompte(u);
    if (nouveau || ev === 'SIGNED_IN') rattacher();
  } else if (ev === 'INITIAL_SESSION' && sessionGardee()) {
    setCompte(sessionGardee()); etat('erreur'); emettre('apprap-parties');
  } else if (ev === 'SIGNED_OUT' || ev === 'INITIAL_SESSION') {
    if (A.compte()) setCompte(null);
    etat('local');
  }
}

// ---- conversion partie ↔ ligne de la table « parties » ----
const versLigne = p => ({ id: p.id, artiste: p.artiste, joueurs: p.joueurs, cfg: p.cfg, choix: p.choix, resume: p.resume, creee: p.creee, maj: p.maj, rev: p.rev || 0 });
const depuisLigne = r => A.nettoyer({ ...r, creee: +r.creee, maj: +r.maj, rev: +r.rev, compte: r.owner });

// ---- envoi ----
let minuterie = null;
function marquer(id) { const l = liste(A_ENVOYER); if (!l.includes(id)) { l.push(id); local.set(A_ENVOYER, l); } }
A.apresSauvegarde = p => {
  const c = A.compte();
  if (!actif || !c || p.compte !== c.id) return;
  marquer(p.id); etat('attente');
  clearTimeout(minuterie); minuterie = setTimeout(envoyer, 1200);
};
async function envoyer() {
  clearTimeout(minuterie);
  const c = A.compte(), cl = await client();
  if (!cl || !c) return etat('local');
  const sup = liste(A_SUPPR);
  if (sup.length) {
    const { error } = await cl.from('parties').delete().in('id', sup);
    if (error) { console.error(error); return etat('erreur'); }
    local.set(A_SUPPR, liste(A_SUPPR).filter(id => !sup.includes(id)));
  }
  const ids = liste(A_ENVOYER), parties = ids.map(id => A.store.brut(id)).filter(p => p && p.compte === c.id);
  if (!parties.length) { local.set(A_ENVOYER, []); return etat('ok'); }
  etat('envoi');
  const pousser = async l => (await cl.from('parties').upsert(l.map(versLigne))).error;
  let passees = parties, error = await pousser(parties);
  // une partie refusée par une règle de la base (erreurs 23…) ne doit pas bloquer les autres : on les envoie une par une
  if (error && /^23/.test(error.code || '') && parties.length > 1) {
    error = null; passees = [];
    for (const p of parties) { const e = await pousser([p]); if (e) error = e; else passees.push(p); }
  } else if (error) passees = [];
  // on ne retire que ce qui est bien parti et n'a pas changé pendant l'envoi
  const envoye = Object.fromEntries(passees.map(p => [p.id, p.rev]));
  const reste = liste(A_ENVOYER).filter(id => { const p = A.store.brut(id); return p && p.compte === c.id && envoye[id] !== p.rev; });
  local.set(A_ENVOYER, reste);
  // compte plein : 50 parties au plus (règle de la base, supabase/schema.sql)
  if (error) { console.error(error); etat(/quota/.test(error.message || '') ? 'quota' : 'erreur'); }
  else if (reste.length) { minuterie = setTimeout(envoyer, 1200); etat('attente'); } else etat('ok');
}
// essayer d'envoyer avant que l'onglet passe en arrière-plan ou se ferme
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && liste(A_ENVOYER).length) envoyer(); });
// connexion revenue : d'abord recevoir, pour ne pas écraser ce qui a été joué ailleurs entre-temps (tirer finit par un envoi)
addEventListener('online', () => { if (A.compte()) tirer().then(ok => { if (ok) emettre('apprap-parties'); }); });

// ---- réception : la copie la plus récente gagne ----
function fusionner(r) {
  const p = depuisLigne(r); if (!p || liste(A_SUPPR).includes(p.id)) return false; // supprimée ici, pas encore effacée du compte
  const loc = A.store.brut(p.id);
  if (loc && (loc.rev || 0) >= p.rev) return false;
  A.store.ecrire(p);
  local.set(A_ENVOYER, liste(A_ENVOYER).filter(id => id !== p.id));
  return true;
}
const revIci = id => { const p = A.store.brut(id); return p ? p.rev : -1; };
const echec = error => { console.error(error); etat('erreur'); return false; };
async function tirer() {
  const c = A.compte(), cl = await client();
  if (!cl || !c) return false;
  // d'abord la liste, puis seulement les parties plus récentes que celles d'ici
  const avant = liste(A_ENVOYER), { data, error } = await cl.from('parties').select('id,rev');
  if (error) return echec(error);
  const neuves = data.filter(r => +r.rev > revIci(r.id)).map(r => r.id);
  if (neuves.length) {
    const r = await cl.from('parties').select('*').in('id', neuves);
    if (r.error) return echec(r.error);
    r.data.forEach(fusionner);
  }
  // plus récentes ici mais pas notées « à envoyer » (jouées alors que la session avait expiré)
  data.forEach(r => { const p = A.store.brut(r.id); if (p && p.compte === c.id && p.rev > +r.rev) marquer(p.id); });
  const distants = new Set(data.map(r => r.id)), attente = new Set([...avant, ...liste(A_ENVOYER)]);
  // supprimées depuis un autre appareil
  A.store.tout().forEach(p => { if (p.compte === c.id && !distants.has(p.id) && !attente.has(p.id)) A.store.suppr(p.id); });
  await envoyer();
  return true;
}
async function tirerUne(id) {
  const c = A.compte(), cl = await client();
  if (!cl || !c) return false;
  const { data, error } = await cl.from('parties').select('*').eq('id', id).gt('rev', revIci(id)).maybeSingle();
  if (error) return echec(error);
  return data ? fusionner(data) : false;
}
// à la connexion : les parties jouées ici sans compte rejoignent le compte (sauf si la case a été décochée, js/compte.js)
async function rattacher() {
  const c = A.compte(); if (!c) return;
  if (local.get('apprap-rattacher', true)) A.store.tout().forEach(p => { if (p.compte === null) { p.compte = c.id; A.store.save(p); } });
  await tirer();
  emettre('apprap-parties');
}

// ---- comptes ----
const MSG = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  email_not_confirmed: 'Confirme d’abord ton adresse : clique sur le lien reçu par e-mail.',
  user_already_exists: 'Un compte existe déjà avec cet e-mail. Connecte-toi.',
  email_exists: 'Un compte existe déjà avec cet e-mail. Connecte-toi.',
  weak_password: 'Mot de passe trop faible : au moins 8 caractères, avec des lettres et des chiffres.',
  over_email_send_rate_limit: 'Trop d’e-mails envoyés pour le moment. Réessaie dans une heure.',
  over_request_rate_limit: 'Trop d’essais. Attends quelques minutes.',
  email_address_not_authorized: 'Le site ne peut pas encore envoyer d’e-mail à cette adresse. Demande de l’aide à la personne qui s’occupe du site.',
  email_address_invalid: 'Cette adresse e-mail n’est pas valide.',
  same_password: 'Choisis un mot de passe différent de l’ancien.',
  signup_disabled: 'Les inscriptions sont fermées pour le moment.'
};
const message = e => MSG[e && e.code] || (e && /fetch|network/i.test(e.message) ? 'Pas de connexion internet.' : 'Erreur : ' + ((e && e.message) || 'inconnue'));
const urlCompte = extra => new URL('compte.html' + (extra || ''), location.href).href;
async function appel(f) {
  const cl = await client();
  if (!cl) return { erreur: 'Les comptes ne sont pas encore disponibles.' };
  try { const { data, error } = await f(cl); return error ? { erreur: message(error) } : { data }; }
  catch (e) { return { erreur: message(e) }; }
}

A.nuage = {
  get actif() { return actif; },
  get etat() { return etatSync; },
  client, tirer, tirerUne, envoyer,
  // combien de parties attendent d'être envoyées au compte ; avec un id : celle-là ?
  enAttente: id => id ? liste(A_ENVOYER).includes(id) : liste(A_ENVOYER).length,
  async inscrire(email, mdp, pseudo) {
    const r = await appel(cl => cl.auth.signUp({ email, password: mdp, options: { emailRedirectTo: urlCompte(), data: { pseudo } } }));
    if (r.erreur) return r;
    const u = r.data.user;
    if (u && Array.isArray(u.identities) && !u.identities.length) return { erreur: MSG.user_already_exists };
    return { confirmer: !r.data.session };
  },
  connecter: (email, mdp) => appel(cl => cl.auth.signInWithPassword({ email, password: mdp })),
  oubli: email => appel(cl => cl.auth.resetPasswordForEmail(email, { redirectTo: urlCompte('?recup=1') })),
  // seulement après un lien « mot de passe oublié » ouvert sur cette page ; les autres appareils sont ensuite déconnectés
  get recupVue() { return recupVue; },
  async nouveauMdp(mdp) {
    if (!recupVue) return { erreur: 'Ouvre le lien reçu par e-mail pour changer ton mot de passe.' };
    const r = await appel(cl => cl.auth.updateUser({ password: mdp }));
    if (!r.erreur) { recupVue = false; await appel(cl => cl.auth.signOut({ scope: 'others' })); }
    return r;
  },
  async changerPseudo(pseudo) {
    const r = await appel(cl => cl.auth.updateUser({ data: { pseudo } }));
    if (!r.erreur && r.data && r.data.user) setCompte(r.data.user);
    return r;
  },
  async deconnecter() {
    const c = A.compte(), cl = await client();
    await envoyer();
    if (cl) { try { const { error } = await cl.auth.signOut({ scope: 'local' }); if (error) console.error(error); } catch (e) { console.error(e); } }
    // même hors ligne : on efface la session enregistrée, pour que la personne suivante ne soit pas connectée
    try { Object.keys(localStorage).filter(k => k.startsWith('sb-') || k === 'apprap-prenom' || k === 'apprap-rattacher').forEach(k => localStorage.removeItem(k)); } catch (e) {}
    // les parties du compte sont en ligne : on les retire de ce navigateur
    if (c) A.store.tout().forEach(p => { if (p.compte === c.id) A.store.suppr(p.id); });
    local.set(A_ENVOYER, []); local.set(A_SUPPR, []);
    setCompte(null); etat('local');
  },
  supprimer(p) {
    A.store.suppr(p.id);
    const c = A.compte();
    if (actif && c && p.compte === c.id) {
      local.set(A_ENVOYER, liste(A_ENVOYER).filter(id => id !== p.id));
      const l = liste(A_SUPPR); if (!l.includes(p.id)) l.push(p.id); local.set(A_SUPPR, l);
      envoyer();
    }
  }
};

// ---- en-tête : lien « Connexion » ou compte ----
function entete() {
  const el = document.getElementById('lien-compte');
  if (!el) return;
  const c = A.compte();
  el.hidden = !actif;
  el.textContent = c ? (c.pseudo || 'Mon compte') : 'Connexion';
  el.title = c ? 'Mon compte' : 'Se connecter ou créer un compte';
}
addEventListener('apprap-compte', entete);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', entete); else entete();

// au chargement : vérifier la session, et récupérer les parties du compte si on est connecté
if (actif && !A.compte() && sessionGardee()) setCompte(sessionGardee());
if (actif && (A.compte() || /access_token|code=|type=recovery/.test(location.hash + location.search))) client();
if (!actif && A.compte()) setCompte(null);
})();
