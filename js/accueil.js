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
  st = { artiste: id, nom: a.nom, mode: null, solo: A.local.get('apprap-prenom', '') || (A.compte() || {}).pseudo || '', noms: ['', ''], info: 'Chargement…' };
  vDlg();
  dlg.showModal();
  A.chargerArtiste(id).then(ART => {
    const n = ART.sons.length - ART.exclusParDefaut.length, mots = ART.mot + 's';
    st.info = `${n} ${mots} sélectionnés sur ${ART.sons.length}, environ ${A.estimation(n, true, A.TOP)} duels par personne.${A.estCourt(n, A.TOP) ? ` Ton top ${A.TOP} est exact, la suite est rangée en groupes ex aequo.` : ''} La sélection se change dans l’onglet ${mots[0].toUpperCase() + mots.slice(1)}.`;
  }, () => { st.info = 'Impossible de charger ce tournoi.'; })
    .then(() => { const el = dlg.querySelector('.dinfo'); if (el) el.textContent = st.info; });
}
function vDlg() {
  const m = st.mode;
  dlg.innerHTML = `<form class="dl" novalidate>
  <h2 id="lancer-titre">Tournoi ${esc(st.nom)}</h2>
  <p class="note dinfo">${esc(st.info)}</p>
  <fieldset class="modes"><legend>Comment jouer ?</legend>
    <label class="mode"><input type="radio" name="mode" value="solo"${m === 'solo' ? ' checked' : ''}><b>Solo</b><span>Ton classement à toi, rien qu’à toi.</span></label>
    <label class="mode"><input type="radio" name="mode" value="plusieurs"${m === 'plusieurs' ? ' checked' : ''}><b>À plusieurs</b><span>De 2 à 6 : chacun son classement, plus un classement moyen.</span></label>
  </fieldset>
  ${m === 'solo' ? `<label class="fld">Ton prénom <span class="sub">facultatif</span><input name="solo" maxlength="${A.MAX_NOM}" value="${esc(st.solo)}" autocomplete="given-name"></label>` : ''}
  ${m === 'plusieurs' ? `<fieldset class="where"><legend>Où jouez-vous ?</legend>
      <label class="opt"><input type="radio" name="ou" checked> Sur un seul écran <span class="sub">une personne touche pour tout le monde, ou en partage d’écran</span></label>
      <label class="opt"><input type="radio" name="ou" disabled> En ligne, chacun sur son écran <span class="sub">bientôt</span></label></fieldset>
    <div class="plist">${st.noms.map((n, i) => `<div class="prow" style="--c:${A.COULEURS[i]}"><label for="nom-${i}"><span class="dot" aria-hidden="true"></span>Joueur ${i + 1}</label>
      <input id="nom-${i}" data-nom="${i}" maxlength="${A.MAX_NOM}" value="${esc(n)}" autocomplete="off" aria-describedby="err">
      ${st.noms.length > 2 ? `<button type="button" class="ghost x" data-rm="${i}" aria-label="Retirer le joueur ${i + 1}">✕</button>` : ''}</div>`).join('')}</div>
    ${st.noms.length < A.MAX_JOUEURS ? '<div><button type="button" class="ghost" data-add="1">+ Ajouter un joueur</button></div>' : ''}` : ''}
  <p class="err" id="err" role="alert"></p>
  <div class="dact"><button type="button" class="ghost" data-close="1">Annuler</button><button type="submit" class="primary"${m ? '' : ' disabled'}>Lancer la partie</button></div>
  </form>`;
}
// message d'erreur ; « champs » : les cases fautives (marquées et la première reçoit le focus)
function erreur(t, champs) {
  const e = dlg.querySelector('#err'); if (e) e.textContent = t;
  dlg.querySelectorAll('[aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
  (champs || []).forEach(x => x.setAttribute('aria-invalid', 'true'));
  if (champs && champs[0]) champs[0].focus();
}
function lancer() {
  let noms;
  if (st.mode === 'solo') {
    const n = st.solo.trim();
    noms = [n || 'Moi'];
    if (n) A.local.set('apprap-prenom', n);
  } else if (st.mode === 'plusieurs') {
    noms = st.noms.map(s => s.trim());
    const champ = i => dlg.querySelector(`[data-nom="${i}"]`);
    const vides = noms.map((n, i) => n ? null : champ(i)).filter(Boolean);
    if (vides.length) return erreur('Écris le prénom de chaque joueur, ou retire la ligne vide.', vides);
    const bas = noms.map(n => n.toLocaleLowerCase('fr'));
    const doubles = bas.map((n, i) => bas.indexOf(n) !== i ? champ(i) : null).filter(Boolean);
    if (doubles.length) return erreur('Deux joueurs ont le même prénom : ajoute une initiale pour les distinguer.', doubles);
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
  else if (b.dataset.add) { st.noms.push(''); vDlg(); const l = dlg.querySelectorAll('input[data-nom]'); l[l.length - 1].focus(); }
  else if (b.dataset.rm) { const i = +b.dataset.rm; st.noms.splice(i, 1); vDlg(); const l = dlg.querySelectorAll('input[data-nom]'); l[Math.min(i, l.length - 1)].focus(); }
  else if (b.dataset.close) dlg.close();
});
dlg.addEventListener('input', e => {
  const i = e.target;
  if (i.dataset.nom) st.noms[+i.dataset.nom] = i.value;
  else if (i.name === 'solo') st.solo = i.value;
  if (i.getAttribute('aria-invalid')) erreur('');
});
dlg.addEventListener('change', e => {
  const i = e.target;
  if (i.name !== 'mode') return;
  st.mode = i.value; vDlg();
  dlg.querySelector(`input[name=mode][value="${st.mode}"]`).focus();
});
dlg.addEventListener('submit', e => { e.preventDefault(); lancer(); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); // clic sur le fond : fermer

vArtistes();
})();
