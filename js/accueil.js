/* Trap-Shit : page d'accueil (cartes artistes et lancement d'une partie). La liste des parties est dans js/parties.js. */
(function () {
'use strict';
const A = window.APPRAP, esc = A.esc, $ = s => document.querySelector(s);
const dlg = $('#lancer');
let st = null; // état de la fenêtre de lancement

// ---- cartes artistes ----
function vArtistes() {
  $('#artists').innerHTML = A.ARTISTES.map(a => a.fichier
    ? `<button class="artist" data-art="${esc(a.id)}"><span class="an">${esc(a.nom)}</span><span class="ai">${esc(a.infos || '')}</span><span class="go">Lancer ▶</span></button>`
    : `<button class="artist" disabled><span class="an">${esc(a.nom)}</span><span class="ai">Bientôt</span></button>`).join('');
}

// ---- fenêtre de lancement ----
function ouvrir(id) {
  const a = A.ARTISTES.find(x => x.id === id);
  if (!a) return;
  st = { artiste: id, nom: a.nom, mode: null, solo: A.local.get('apprap-prenom', '') || (A.compte() || {}).pseudo || '', noms: ['', ''], info: 'Chargement des sons…' };
  vDlg();
  dlg.showModal();
  A.chargerArtiste(id).then(ART => {
    const n = ART.sons.length - ART.exclusParDefaut.length;
    st.info = `${n} sons sélectionnés sur ${ART.sons.length}, environ ${A.estimation(n)} duels par personne. La sélection se change dans l’onglet Sons.`;
  }, () => { st.info = 'Impossible de charger les sons de cet artiste.'; })
    .then(() => { const el = dlg.querySelector('.dinfo'); if (el) el.textContent = st.info; });
}
function vDlg() {
  const m = st.mode;
  dlg.innerHTML = `<form class="dl" novalidate>
  <div><h2 id="lancer-titre">Tournoi <b>${esc(st.nom)}</b></h2></div>
  <p class="note dinfo">${esc(st.info)}</p>
  <div class="modes" role="radiogroup" aria-label="Comment jouer">
    <button type="button" class="mode${m === 'solo' ? ' on' : ''}" data-mode="solo" role="radio" aria-checked="${m === 'solo'}"><b>Solo</b><span>Ton classement à toi, rien qu’à toi.</span></button>
    <button type="button" class="mode${m === 'plusieurs' ? ' on' : ''}" data-mode="plusieurs" role="radio" aria-checked="${m === 'plusieurs'}"><b>À plusieurs</b><span>De 2 à 6 : chacun son classement, plus un classement moyen.</span></button>
  </div>
  ${m === 'solo' ? `<label class="fld">Ton prénom <span class="sub">facultatif</span><input name="solo" maxlength="${A.MAX_NOM}" value="${esc(st.solo)}" autocomplete="given-name"></label>` : ''}
  ${m === 'plusieurs' ? `<fieldset class="where"><legend>Où jouez-vous ?</legend>
      <label class="opt"><input type="radio" name="ou" checked> Sur un seul écran <span class="sub">une personne clique pour tous, ou en partage d’écran</span></label>
      <label class="opt dis"><input type="radio" name="ou" disabled> En ligne, chacun sur son écran <span class="sub">bientôt</span></label></fieldset>
    <div class="plist">${st.noms.map((n, i) => `<div class="prow" style="--c:${A.COULEURS[i]}"><span class="dot" aria-hidden="true"></span>
      <input data-nom="${i}" maxlength="${A.MAX_NOM}" placeholder="Joueur ${i + 1}" value="${esc(n)}" aria-label="Prénom du joueur ${i + 1}">
      ${st.noms.length > 2 ? `<button type="button" class="ghost x" data-rm="${i}" aria-label="Retirer le joueur ${i + 1}">✕</button>` : ''}</div>`).join('')}</div>
    ${st.noms.length < A.MAX_JOUEURS ? '<div><button type="button" class="ghost" data-add="1">+ Ajouter un joueur</button></div>' : ''}` : ''}
  <p class="err" id="err" role="alert"></p>
  <div class="dact"><button type="button" class="ghost" data-close="1">Annuler</button><button type="submit" class="primary"${m ? '' : ' disabled'}>Lancer la partie</button></div>
  </form>`;
}
const erreur = t => { const e = dlg.querySelector('#err'); if (e) e.textContent = t; };
function lancer() {
  let noms;
  if (st.mode === 'solo') {
    const n = st.solo.trim();
    noms = [n || 'Moi'];
    if (n) A.local.set('apprap-prenom', n);
  } else if (st.mode === 'plusieurs') {
    noms = st.noms.map(s => s.trim());
    if (noms.some(n => !n)) return erreur('Écris le prénom de chaque joueur, ou retire la ligne vide.');
    const bas = noms.map(n => n.toLocaleLowerCase('fr'));
    if (new Set(bas).size !== bas.length) return erreur('Deux joueurs ont le même prénom : ajoute une initiale pour les distinguer.');
  } else return;
  const p = A.nouvellePartie(st.artiste, noms);
  if (!A.store.save(p)) return erreur('Impossible d’enregistrer la partie dans ce navigateur (stockage plein ou bloqué).');
  location.href = 'jouer.html?p=' + encodeURIComponent(p.id);
}

// ---- événements ----
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.art) ouvrir(b.dataset.art);
  else if (b.dataset.mode) {
    st.mode = b.dataset.mode; vDlg();
    const f = dlg.querySelector(st.mode === 'solo' ? 'input[name=solo]' : 'input[data-nom]'); if (f) f.focus();
  }
  else if (b.dataset.add) { st.noms.push(''); vDlg(); const l = dlg.querySelectorAll('input[data-nom]'); l[l.length - 1].focus(); }
  else if (b.dataset.rm) { st.noms.splice(+b.dataset.rm, 1); vDlg(); }
  else if (b.dataset.close) dlg.close();
});
dlg.addEventListener('input', e => {
  const i = e.target;
  if (i.dataset.nom) st.noms[+i.dataset.nom] = i.value;
  else if (i.name === 'solo') st.solo = i.value;
  erreur('');
});
dlg.addEventListener('submit', e => { e.preventDefault(); lancer(); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); // clic sur le fond : fermer

vArtistes();
})();
