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
  const e = st = { artiste: id, nom: a.nom, mode: null, solo: A.local.get('apprap-prenom', '') || (A.compte() || {}).pseudo || '', noms: ['', ''], info: 'Chargement…', sels: [], sel: 0 };
  vDlg();
  dlg.showModal();
  A.chargerArtiste(id).then(ART => { e.ART = ART; e.sels = selections(ART); }, () => { e.info = 'Impossible de charger ce tournoi.'; })
    .then(() => { if (st === e) vSels(); });
}
// par quels sons commencer : la dernière sélection faite sur cet artiste, les plus écoutés, que les solos, que les feats
function selections(ART) {
  const l = [{ lib: ART.genres ? 'Solos et feats' : 'Sélection de départ', ex: ART.exclusParDefaut }];
  if (ART.genres) for (const g of ['solo', 'feat']) l.push({ lib: A.GENRES[g], genre: g, ex: A.exclusGenre(ART, g) });
  const jouables = l.filter(s => ART.sons.length - s.ex.length > 1), d = derniere(ART, jouables);
  return d ? [d, ...jouables] : jouables;
}
// la dernière sélection faite à la main sur cet artiste, appliquée à une partie ou encore en préparation
function derniere(ART, connues) {
  // déjà proposée ? (les sons ajoutés au site après coup, restés décochés dans les anciennes parties, ne comptent pas)
  const deja = ex => connues.some(k => { const b = new Set(k.ex); return ART.sons.every(s => ex.has(s.id) === b.has(s.id) || (s.v > 1 && ex.has(s.id))); });
  const l = A.store.liste().filter(p => p.artiste === ART.id).map(p => { const b = A.store.brouillon(p.id); return { c: b || p.cfg, quand: Math.max(p.maj, b ? b.maj : 0) }; })
    .filter(x => x.c && x.c.excluded).sort((x, y) => y.quand - x.quand);
  for (const { c } of l) { const ex = A.exclus(ART, c); if (ART.sons.length - ex.length > 1 && !deja(new Set(ex))) return { lib: 'Ma dernière sélection', ex }; }
  return null;
}
function info() {
  const s = st.sels[st.sel];
  if (!s) return st.info;
  const ART = st.ART, n = ART.sons.length - s.ex.length, tot = s.genre ? ART.sons.filter(x => A.genre(x) === s.genre).length : ART.sons.length, mots = ART.mot + 's', quoi = s.genre ? s.genre + 's' : mots;
  return `${n === tot ? 'Les ' + n + ' ' + quoi : `${n} ${quoi} sélectionnés sur ${tot}`}, environ ${A.estimation(n, true, A.TOP)} duels par personne.${A.estCourt(n, A.TOP) ? ` Ton top ${A.TOP} est exact, la suite est rangée en groupes ex aequo.` : ''} La sélection se change dans l’onglet ${mots[0].toUpperCase() + mots.slice(1)}.`;
}
function vSels() {
  const el = dlg.querySelector('#quels');
  if (el) el.innerHTML = (st.sels.length > 1 ? `<fieldset class="where"><legend>Quels ${st.ART.mot}s ?</legend><div class="row">${st.sels.map((s, i) => `<label class="opt"><input type="radio" name="sel" value="${i}"${i === st.sel ? ' checked' : ''}>${esc(s.lib)}</label>`).join('')}</div></fieldset>` : '')
    + `<p class="note dinfo" role="status">${esc(info())}</p>`;
}
function vDlg() {
  const m = st.mode;
  dlg.innerHTML = `<form class="dl" novalidate>
  <h2 id="lancer-titre">Tournoi ${esc(st.nom)}</h2>
  <fieldset class="modes"><legend>Comment jouer ?</legend>
    <label class="mode"><input type="radio" name="mode" value="solo"${m === 'solo' ? ' checked' : ''}><b>Solo</b><span>Ton classement à toi, rien qu’à toi.</span></label>
    <label class="mode"><input type="radio" name="mode" value="plusieurs"${m === 'plusieurs' ? ' checked' : ''}><b>À plusieurs</b><span>De 2 à 6 : chacun son classement, plus un classement moyen.</span></label>
  </fieldset>
  <div id="quels"></div>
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
  vSels();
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
  const s = st.sels[st.sel], p = A.nouvellePartie(st.artiste, noms, s && { excluded: s.ex, vu: st.ART.version });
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
  if (i.name === 'sel') { st.sel = +i.value; dlg.querySelector('.dinfo').textContent = info(); }
  if (i.name !== 'mode') return;
  st.mode = i.value; vDlg();
  dlg.querySelector(`input[name=mode][value="${st.mode}"]`).focus();
});
dlg.addEventListener('submit', e => { e.preventDefault(); lancer(); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); // clic sur le fond : fermer

vArtistes();
})();
