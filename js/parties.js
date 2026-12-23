/* Trap-Shit : liste des parties (accueil et « Mes classements »), suppression, import d'une sauvegarde.
   <div id="parties" data-limite="3"> : n'affiche que les 3 plus récentes, avec un lien « Tout voir ». */
(function () {
'use strict';
const A = window.APPRAP, esc = A.esc, N = () => A.nuage || { actif: false };
const box = document.getElementById('parties');
if (!box) return;
const limite = +box.dataset.limite || 0;

const quand = t => { const d = new Date(t), now = new Date();
  return d.toLocaleDateString('fr-FR', d.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }); };
const nomArtiste = id => (A.ARTISTES.find(x => x.id === id) || { nom: id }).nom;
function ligne(p) {
  const r = p.resume;
  return `<article class="party"><div><h3>${esc(r.album || nomArtiste(p.artiste))}<span>${p.joueurs.length > 1 ? 'À plusieurs' : 'Solo'}</span></h3>
    <div class="who">${p.joueurs.map(j => `<span style="--c:${j.couleur}">${esc(j.nom)}</span>`).join('')}</div>
    <p class="sub">${r.album ? 'Album de ' + esc(nomArtiste(p.artiste)) + ' · ' : r.genre ? A.GENRES[r.genre] + ' · ' : ''}${r.fini ? 'Terminée' : 'En cours'} · ${r.choix} choix · ${r.fini ? 'finie' : r.choix ? 'dernier choix' : 'créée'} le ${quand(p.maj)}${A.store.brouillon(p.id) ? ' · sélection en préparation' : ''}</p></div>
    <div class="pa"><a class="primary" href="jouer.html?p=${encodeURIComponent(p.id)}">${r.fini ? 'Voir les classements' : 'Reprendre'}</a>
    <button class="ghost" data-del="${esc(p.id)}">Supprimer</button></div></article>`;
}
function rendre() {
  const L = A.store.liste(), c = A.compte(), actif = N().actif;
  const montre = limite ? L.slice(0, limite) : L;
  let html = '';
  if (actif && !c && L.length) html += `<div class="warn">Ces parties ne sont que dans ce navigateur. <a class="linkish" href="compte.html?nouveau=1">Crée un compte</a> pour les garder et les retrouver sur tous tes appareils.</div>`;
  if (!L.length) html += `<div class="empty small"><p>Aucune partie pour l’instant. <a class="linkish" href="index.html#tournois">Choisis un tournoi</a> pour commencer.</p></div>`;
  else if (limite) html += montre.map(ligne).join('');
  else {
    const enCours = L.filter(p => !p.resume.fini), finies = L.filter(p => p.resume.fini);
    if (enCours.length) html += `<h2 class="sec small">En cours <span>${enCours.length}</span></h2>` + enCours.map(ligne).join('');
    if (finies.length) html += `<h2 class="sec small">Terminées <span>${finies.length}</span></h2>` + finies.map(ligne).join('');
  }
  if (limite && L.length > limite) html += `<p><a class="linkish" href="mes-classements.html">Tout voir (${L.length} parties)</a></p>`;
  if (!limite && L.length) html += '<p><a class="linkish" href="compte.html#stats">Voir mes stats</a></p>';
  html += `<p class="note">${c ? 'Enregistrées dans ton compte et dans ce navigateur.' : 'Gardées dans ce navigateur.'}
    <label class="linkish">Importer une sauvegarde (.json)<input type="file" accept=".json,application/json" id="import" class="vh"></label></p>`;
  box.innerHTML = html;
}

// ---- import d'une sauvegarde (.json) : crée une nouvelle partie ----
function depuisFichier(o) {
  if (o && o.app === 'apprap') {
    const art = A.ARTISTES.find(a => a.id === o.artiste && a.fichier);
    if (!art || !Array.isArray(o.joueurs)) throw new Error('format');
    const p = A.nouvellePartie(art.id, o.joueurs.map(j => j && j.nom || ''));
    // on garde les identifiants j1, j2… du fichier pour que les choix restent rattachés au bon joueur
    p.joueurs = p.joueurs.map((j, i) => ({ ...j, id: o.joueurs[i] && /^j\d{1,2}$/.test(o.joueurs[i].id) ? o.joueurs[i].id : j.id, nom: j.nom || 'Joueur ' + (i + 1) }));
    p.cfg = o.cfg; p.choix = o.choix;
    return A.nettoyer(p); // ne garde que des choix et réglages valides
  }
  if (o && o.app === 'tournoi-huntrill' && o.choix && typeof o.choix === 'object') {
    // ancienne app (un seul fichier HTML) : les choix sont rangés par prénom
    const c = o.cfg || {}, present = Array.isArray(c.present) ? c.present : [];
    const noms = Object.keys(o.choix).filter(n => present.includes(n) || Object.keys(o.choix[n] || {}).length).slice(0, A.MAX_JOUEURS);
    if (!noms.length) throw new Error('vide');
    const p = A.nouvellePartie('huntrill', noms), id = {};
    p.joueurs.forEach((j, i) => { id[noms[i]] = j.id; p.choix[j.id] = o.choix[noms[i]]; });
    p.cfg = { seeding: c.seeding, rseed: c.rseed, verif: c.verif, excluded: c.excluded, present: present.map(n => id[n]).filter(Boolean) };
    return A.nettoyer(p);
  }
  throw new Error('format');
}

document.addEventListener('click', e => {
  const b = e.target.closest('button[data-del]');
  if (!b) return;
  const p = A.store.get(b.dataset.del);
  if (!p) return;
  if (!confirm(`Supprimer la partie ${p.resume.album || nomArtiste(p.artiste)} de ${p.joueurs.map(j => j.nom).join(', ')} ? Ses choix seront perdus${p.compte ? ', aussi dans ton compte' : ''}.`)) return;
  if (A.nuage) A.nuage.supprimer(p); else A.store.suppr(p.id);
  rendre();
});
document.addEventListener('change', e => {
  const i = e.target;
  if (i.id !== 'import' || !i.files || !i.files[0]) return;
  if (i.files[0].size > 1e6) { alert('Ce fichier est trop gros pour être une sauvegarde Trap-Shit.'); i.value = ''; return; }
  i.files[0].text().then(t => {
    const p = depuisFichier(JSON.parse(t));
    if (!p) throw new Error('format');
    if (!A.store.save(p)) throw new Error('stockage');
    location.href = 'jouer.html?p=' + encodeURIComponent(p.id);
  }).catch(err => alert(err && err.message === 'stockage'
    ? 'Impossible d’enregistrer la partie dans ce navigateur (stockage plein ou bloqué).'
    : 'Ce fichier n’est pas une sauvegarde Trap-Shit.'));
  i.value = '';
});

rendre();
addEventListener('apprap-compte', rendre);
addEventListener('apprap-parties', rendre);
addEventListener('pageshow', e => { if (e.persisted) rendre(); }); // retour arrière depuis une partie
if (N().actif && A.compte()) A.nuage.tirer().then(ok => { if (ok) rendre(); });
})();
