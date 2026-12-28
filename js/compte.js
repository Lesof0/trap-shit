/* Trap-Shit : page Compte (connexion, création de compte, mot de passe oublié, déconnexion) */
(function () {
'use strict';
// pas de page Compte dans un cadre d'un autre site (clic piégé)
if (window.top !== window.self) window.top.location = window.self.location.href;
const A = window.APPRAP, esc = A.esc, N = A.nuage, box = document.getElementById('compte');
const annoncer = t => { const el = document.getElementById('annonce'); if (el) { el.textContent = ''; setTimeout(() => { el.textContent = t; }, 50); } };
const q = new URLSearchParams(location.search);
// retour après connexion : seulement une page de ce site
const retour = /^(index|jouer|mes-classements)\.html(\?p=[a-z0-9-]{1,40})?$/.test(q.get('retour') || '') ? q.get('retour') : 'mes-classements.html';
let vue = q.get('recup') ? 'recup' : q.get('nouveau') ? 'inscription' : 'connexion', info = '', occupe = false;

const champPseudo = (val, titre) => `<label class="fld">${titre}<input name="pseudo" maxlength="${A.MAX_PSEUDO}" autocomplete="nickname" required value="${esc(val || '')}"></label>`;
const champs = (mdpAuto, avecPseudo) => `
  ${avecPseudo ? champPseudo('', 'Pseudo') + '<p class="note" style="margin:-8px 0 0">C’est ce qui s’affiche sur le site. Ton e-mail reste privé.</p>' : ''}
  <label class="fld">E-mail<input name="email" type="email" autocomplete="email" required maxlength="200"></label>
  <label class="fld">Mot de passe<input name="mdp" type="password" autocomplete="${mdpAuto}" required minlength="8" maxlength="72"></label>`;
function rendre() {
  const c = A.compte(), nb = A.store.liste().filter(p => p.compte === null).length;
  let h;
  if (!N.actif) h = `<h1>Mon <b>compte</b></h1><div class="panel"><p style="margin:0">Les comptes arrivent bientôt. En attendant, tes parties sont gardées dans ce navigateur.</p></div>`;
  else if (vue === 'recup' && c && N.recupVue) h = `<h1>Nouveau <b>mot de passe</b></h1>
    <form class="panel dl" data-f="recup" novalidate><label class="fld">Nouveau mot de passe<input name="mdp" type="password" autocomplete="new-password" required minlength="8" maxlength="72"></label>
    <p class="err" role="alert"></p><div><button class="primary" type="submit">Enregistrer</button></div></form>`;
  else if (vue === 'recup') h = `<h1>Nouveau <b>mot de passe</b></h1><div class="panel"><p style="margin:0">Ouverture du lien… Si rien ne se passe, le lien a peut-être expiré : <a class="linkish" href="compte.html" data-vue="oubli">redemande un e-mail</a>.</p></div>`;
  else if (c) h = `<h1>${c.pseudo ? 'Salut <b>' + esc(c.pseudo) + '</b>' : 'Mon <b>compte</b>'}</h1>
    <div class="panel"><p style="margin:0 0 12px">${c.pseudo ? 'Connecté' : 'Connecté avec <b>' + esc(c.email) + '</b>'}.</p>
    <p class="note" style="margin:0 0 14px">Tes parties sont enregistrées dans ton compte : tu les retrouves sur tous tes appareils en te connectant. Si tu te déconnectes, elles quittent ce navigateur mais restent dans ton compte.</p>
    <div class="row" style="margin:0"><a class="primary" href="mes-classements.html">Mes classements</a><button class="ghost" data-sortir="1">Se déconnecter</button></div></div>
    <form class="panel dl" data-f="pseudo" novalidate>${c.pseudo ? '' : '<p style="margin:0"><b>Choisis ton pseudo</b> : c’est lui qui s’affiche sur le site, à la place de ton e-mail.</p>'}
    ${champPseudo(c.pseudo, c.pseudo ? 'Ton pseudo' : 'Pseudo')}
    <p class="err" role="alert"></p>
    <div><button class="${c.pseudo ? 'ghost' : 'primary'}" type="submit">${c.pseudo ? 'Changer de pseudo' : 'Enregistrer mon pseudo'}</button></div>
    <p class="note" style="margin:0">E-mail du compte : ${esc(c.email)} (visible seulement par toi).</p></form>
    <p class="info">${esc(info)}</p>`;
  else if (vue === 'attente') h = `<h1>Vérifie tes <b>e-mails</b></h1><div class="panel"><p style="margin:0 0 10px">${esc(info)}</p>
    <p class="note" style="margin:0">Pas reçu ? Regarde dans les spams, ou <a class="linkish" href="compte.html" data-vue="inscription">recommence</a>.</p></div>`;
  else if (vue === 'oubli') h = `<h1>Mot de passe <b>oublié</b></h1>
    <form class="panel dl" data-f="oubli" novalidate><p class="note" style="margin:0">On t’envoie un lien pour choisir un nouveau mot de passe.</p>
    <label class="fld">E-mail<input name="email" type="email" autocomplete="email" required maxlength="200"></label>
    <p class="err" role="alert"></p><div class="row" style="margin:0"><button class="primary" type="submit">Envoyer le lien</button><button class="ghost" type="button" data-vue="connexion">Retour</button></div></form>`;
  else h = `<h1>${vue === 'inscription' ? 'Créer un <b>compte</b>' : 'Se <b>connecter</b>'}</h1>
    <p class="note">Garde tes classements et retrouve-les sur tous tes appareils. Tu peux aussi jouer sans compte.</p>
    <div class="bascule" role="group" aria-label="Type de formulaire"><button type="button" data-vue="connexion" aria-pressed="${vue === 'connexion'}">J’ai un compte</button><button type="button" data-vue="inscription" aria-pressed="${vue === 'inscription'}">Créer un compte</button></div>
    <form class="panel dl" data-f="${vue}" novalidate>${champs(vue === 'inscription' ? 'new-password' : 'current-password', vue === 'inscription')}
    ${vue === 'inscription' ? '<p class="note" style="margin:-8px 0 0">8 caractères minimum.</p>' : ''}
    ${nb ? `<label class="coche"><input type="checkbox" name="ajouter" checked>Ajouter à mon compte ${nb > 1 ? `les ${nb} parties jouées` : 'la partie jouée'} sur ce navigateur</label><p class="note" style="margin:-8px 0 0">Décoche si ${nb > 1 ? 'elles sont' : 'elle est'} à quelqu’un d’autre.</p>` : ''}
    <p class="err" role="alert"></p>
    <div class="row" style="margin:0"><button class="primary" type="submit">${vue === 'inscription' ? 'Créer mon compte' : 'Se connecter'}</button>${vue === 'connexion' ? '<button class="ghost" type="button" data-vue="oubli">Mot de passe oublié ?</button>' : ''}</div></form>`;
  box.innerHTML = h;
  const f = box.querySelector('input'); if (f && vue !== 'connexion' && vue !== 'inscription') f.focus();
}
// message d'erreur sous le formulaire ; « champ » : la case fautive, marquée et qui reçoit le focus
function erreur(f, t, champ) {
  const e = f.querySelector('.err'); if (e) e.textContent = t;
  f.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
  if (champ) { champ.setAttribute('aria-invalid', 'true'); champ.focus(); }
}
// attendre la fin de la récupération des parties après connexion, puis repartir
const apresConnexion = () => new Promise(ok => { const t = setTimeout(ok, 6000); addEventListener('apprap-parties', () => { clearTimeout(t); ok(); }, { once: true }); });

box.addEventListener('submit', async e => {
  e.preventDefault();
  // les cases du formulaire par « elements » : f.pseudo, lui, est une fonction du navigateur dans les Chrome récents
  const f = e.target, ch = f.elements, typ = f.dataset.f, email = (ch.email && ch.email.value.trim()) || '', mdp = (ch.mdp && ch.mdp.value) || '';
  if (occupe) return;
  let pseudo = '';
  if (ch.pseudo) { const v = A.verifierPseudo(ch.pseudo.value); if (v.erreur) return erreur(f, v.erreur, ch.pseudo); pseudo = v.pseudo; }
  if (typ === 'pseudo' && pseudo === (A.compte() || {}).pseudo) return erreur(f, 'C’est déjà ton pseudo.', ch.pseudo);
  if (ch.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erreur(f, 'Écris une adresse e-mail valide.', ch.email);
  if (ch.mdp && mdp.length < 8 && typ !== 'connexion') return erreur(f, 'Le mot de passe doit faire au moins 8 caractères.', ch.mdp);
  if (ch.mdp && !mdp) return erreur(f, 'Écris ton mot de passe.', ch.mdp);
  if (ch.ajouter) A.local.set('apprap-rattacher', ch.ajouter.checked); // lu à la connexion (js/nuage.js)
  occupe = true;
  const btn = f.querySelector('[type=submit]'), txt = btn.textContent; btn.disabled = true; btn.textContent = 'Un instant…';
  let r;
  if (typ === 'connexion') {
    r = await N.connecter(email, mdp);
    if (!r.erreur) { btn.textContent = 'Récupération des parties…'; await apresConnexion(); location.href = retour; return; }
  } else if (typ === 'inscription') {
    r = await N.inscrire(email, mdp, pseudo);
    if (!r.erreur && r.confirmer) { vue = 'attente'; info = `On t’a envoyé un e-mail à ${email}. Clique sur le lien dedans pour activer ton compte : tu reviendras ici, connecté.`; }
    else if (!r.erreur) { btn.textContent = 'Enregistrement des parties…'; await apresConnexion(); location.href = retour; return; }
  } else if (typ === 'oubli') {
    r = await N.oubli(email);
    if (!r.erreur) { vue = 'attente'; info = `Si un compte existe pour ${email}, un e-mail avec un lien vient de partir. Ouvre-le dans ce navigateur, sur cet appareil, pour choisir un nouveau mot de passe.`; }
  } else if (typ === 'pseudo') {
    r = await N.changerPseudo(pseudo);
    if (!r.erreur) info = 'Pseudo enregistré.';
  } else if (typ === 'recup') {
    r = await N.nouveauMdp(mdp);
    if (!r.erreur) { vue = 'compte'; info = 'Mot de passe changé.'; history.replaceState(null, '', 'compte.html'); }
  }
  occupe = false;
  if (r && r.erreur) { btn.disabled = false; btn.textContent = txt; return erreur(f, r.erreur); }
  rendre();
  if (info) annoncer(info);
  const h = box.querySelector('h1'); if (h && vue === 'attente') { h.tabIndex = -1; h.focus(); }
});
box.addEventListener('click', async e => {
  const b = e.target.closest('[data-vue],[data-sortir]');
  if (!b) return;
  e.preventDefault();
  if (b.dataset.vue) { vue = b.dataset.vue; info = ''; rendre(); const m = box.querySelector(`[data-vue="${vue}"][aria-pressed]`) || box.querySelector('input'); if (m) m.focus(); return; }
  const n = N.enAttente();
  if (n && !confirm(`${n} partie${n > 1 ? 's n’ont' : ' n’a'} pas encore pu être envoyée${n > 1 ? 's' : ''} au compte (pas de connexion ?). En te déconnectant, ${n > 1 ? 'elles seront perdues' : 'elle sera perdue'}. Continuer ?`)) return;
  b.disabled = true;
  await N.deconnecter();
  vue = 'connexion'; info = ''; rendre(); annoncer('Tu es déconnecté.');
});
addEventListener('apprap-compte', () => { if (vue !== 'recup') { if (vue === 'attente') vue = 'compte'; } rendre(); });
addEventListener('apprap-recup', () => { vue = 'recup'; rendre(); });

rendre();
if (N.actif) N.client(); // lit la session (et le lien reçu par e-mail, s'il y en a un)
})();
