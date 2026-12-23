/* Trap-Shit : page d'accueil (cartes Tournois / Mini-jeux), liste des tournois (index.html#tournois) et lancement d'une partie. La liste des parties est dans js/parties.js. */
(function () {
'use strict';
const A = window.APPRAP, esc = A.esc, $ = s => document.querySelector(s);
const dlg = $('#lancer');
let st = null; // état de la fenêtre de lancement

// ---- cartes des tournois : les concepts, puis les artistes ----
const cartes = l => l.map(a => a.fichier
    ? `<button class="artist" data-art="${esc(a.id)}"><span class="an">${esc(a.nom)}</span><span class="ai">${esc(a.infos || '')}</span><span class="go">Lancer ▶</span></button>`
    : `<button class="artist" disabled><span class="an">${esc(a.nom)}</span><span class="ai">Bientôt</span></button>`).join('');
$('#concepts').insertAdjacentHTML('beforeend', cartes(A.ARTISTES.filter(a => a.concept)));
$('#artists').innerHTML = cartes(A.ARTISTES.filter(a => !a.concept));

// ---- accueil ou liste des tournois, selon l'adresse ----
const TITRE = document.title;
function route() {
  const t = ['#tournois', '#artistes', '#mini'].includes(location.hash); // #artistes : ancienne adresse
  $('#accueil').hidden = t; $('#vue-tournois').hidden = !t;
  document.title = t ? 'Tournois · Trap-Shit' : TITRE;
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { if (dlg.open) dlg.close(); route(); });

// ---- fenêtre de lancement ----
const depart = plus => ({ mode: null, solo: A.local.get('apprap-prenom', '') || (A.compte() || {}).pseudo || '', noms: ['', ''], ...plus });
function ouvrir(id) {
  const a = A.ARTISTES.find(x => x.id === id);
  if (!a) return;
  const e = st = depart({ artiste: id, nom: a.nom, info: 'Chargement…', sels: [], sel: 0 });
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
  const l = A.store.liste().filter(p => p.artiste === ART.id).map(p => { const b = A.store.brouillon(p.id); return { c: b || (p.resume.album ? null : p.cfg), quand: Math.max(p.maj, b ? b.maj : 0) }; }) // un album tiré au sort n'est pas une sélection faite à la main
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
// ---- mini-tournoi : un album tiré au sort ----
const AVEC_ALBUMS = A.ARTISTES.filter(a => a.fichier && a.albums !== false);
function ouvrirMini() {
  st = depart({ mini: true, mode: 'solo', qui: '', tire: null, sortis: new Set(), tour: 0 });
  vDlg();
  dlg.showModal();
  tirer();
}
// un artiste au hasard, puis un de ses albums : si possible pas encore sorti ni déjà joué, sinon n'importe lequel sauf le dernier sorti
async function unAlbum(e, dernier) {
  const arts = AVEC_ALBUMS.filter(a => !e.qui || a.id === e.qui).map(a => [Math.random(), a]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const joues = A.store.liste().filter(p => p.resume.album).map(p => p.artiste + '|' + p.resume.album);
  for (const non of [[...joues, ...e.sortis], dernier ? [dernier.cle] : [], []]) for (const a of arts) {
    const ART = await A.chargerArtiste(a.id).catch(() => null), l = ART ? A.albums(ART).filter(x => !non.includes(a.id + '|' + x.nom)) : [];
    if (l.length) { const x = l[Math.floor(Math.random() * l.length)]; return { ...x, ART, artiste: a.nom, cle: a.id + '|' + x.nom }; }
  }
  return null;
}
async function tirer() {
  const e = st, tour = ++e.tour, dernier = e.tire, debut = Date.now();
  e.tire = null; e.rate = false; vTirage();
  // les noms défilent un instant, sauf si l'appareil demande moins d'animations
  const roue = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : setInterval(() => { const b = dlg.querySelector('.tirage i'); if (b) b.textContent = AVEC_ALBUMS[Math.floor(Math.random() * AVEC_ALBUMS.length)].nom; }, 80);
  const t = await unAlbum(e, dernier);
  if (roue) { await new Promise(r => setTimeout(r, 700 - (Date.now() - debut))); clearInterval(roue); }
  if (st !== e || e.tour !== tour) return; // fenêtre refermée ou tirage relancé entre-temps
  e.tire = t; e.rate = !t; if (t) e.sortis.add(t.cle);
  vTirage();
}
function vTirage() {
  const el = dlg.querySelector('.tirage'), t = st.tire, n = t ? t.ids.length : 0;
  if (!el) return;
  el.innerHTML = t ? `<small>${esc(t.artiste)}</small><b>${esc(t.nom)}</b><span>${esc(t.an)} · ${n} sons, environ ${A.estimation(n, true, A.topRapide(n))} duels${st.mode === 'plusieurs' ? ' par personne' : ''}</span>`
    : st.rate ? '<b>Tirage impossible</b><span>Vérifie ta connexion, puis relance le tirage.</span>'
    : '<small>Tirage au sort</small><i aria-hidden="true">…</i><span>&nbsp;</span>';
  dlg.querySelector('[type=submit]').disabled = !t || !st.mode;
}
function vDlg() {
  const m = st.mode;
  dlg.innerHTML = `<form class="dl" novalidate>
  <h2 id="lancer-titre">${st.mini ? 'Mini-tournoi' : 'Tournoi ' + esc(st.nom)}</h2>
  ${st.mini ? `<div class="tirage" role="status"></div>
  <div class="retirer"><button type="button" class="ghost" data-tirer="1">Tirer un autre album</button>
    <label class="fld">Artiste<select name="qui"><option value="">Au hasard</option>${AVEC_ALBUMS.map(a => `<option value="${esc(a.id)}"${a.id === st.qui ? ' selected' : ''}>${esc(a.nom)}</option>`).join('')}</select></label></div>` : ''}
  <fieldset class="modes"><legend>Comment jouer ?</legend>
    <label class="mode"><input type="radio" name="mode" value="solo"${m === 'solo' ? ' checked' : ''}><b>Solo</b><span>Ton classement à toi, rien qu’à toi.</span></label>
    <label class="mode"><input type="radio" name="mode" value="plusieurs"${m === 'plusieurs' ? ' checked' : ''}><b>À plusieurs</b><span>De 2 à 6 : chacun son classement, plus un classement moyen.</span></label>
  </fieldset>
  ${st.mini ? '' : '<div id="quels"></div>'}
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
  if (st.mini) vTirage(); else vSels();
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
  if (st.mini && !st.tire) return; // tirage pas encore tombé
  let p;
  if (st.mini) {
    const { ART, ids, nom } = st.tire, garde = new Set(ids);
    p = A.nouvellePartie(ART.id, noms, { excluded: ART.sons.filter(s => !garde.has(s.id)).map(s => s.id), vu: ART.version, top: A.topRapide(ids.length) });
    p.resume.album = nom;
  } else {
    const s = st.sels[st.sel];
    p = A.nouvellePartie(st.artiste, noms, s && { excluded: s.ex, vu: st.ART.version });
  }
  if (!A.store.save(p)) return erreur('Impossible d’enregistrer la partie dans ce navigateur (stockage plein ou bloqué).');
  location.href = 'jouer.html?p=' + encodeURIComponent(p.id);
}

// ---- événements ----
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.art) ouvrir(b.dataset.art);
  else if (b.dataset.mini) ouvrirMini();
  else if (b.dataset.tirer) tirer();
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
  if (i.name === 'qui') { st.qui = i.value; tirer(); }
  if (i.name === 'sel') { st.sel = +i.value; dlg.querySelector('.dinfo').textContent = info(); }
  if (i.name !== 'mode') return;
  st.mode = i.value; vDlg();
  dlg.querySelector(`input[name=mode][value="${st.mode}"]`).focus();
});
dlg.addEventListener('submit', e => { e.preventDefault(); lancer(); });
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); }); // clic sur le fond : fermer

route();
// « Tirer un autre album », à la fin d'un mini-tournoi (js/duels.js)
if (location.hash === '#mini') { history.replaceState(null, '', '#tournois'); ouvrirMini(); }
})();
