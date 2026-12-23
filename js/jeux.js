/* Trap-Shit : mini-jeux, partie commune (menu, champ à suggestions, extraits audio, joueurs, écran de fin).
   Les jeux sont dans js/jeux-solo.js, js/jeux-culture.js et js/jeux-potes.js : chacun appelle MJ.ajouter({...}).
   Les parties en ligne : js/salon.js (la connexion) et js/jeux-multi.js (les règles). Le reste n'envoie rien :
   les records restent dans ce navigateur, et les parties classiques ne sont jamais touchées. */
window.MJ = (function () {
'use strict';
const A = window.APPRAP, esc = A.esc, main = document.getElementById('jeux');
const JEUX = [];

// ---- petits outils ----
// un texte sans accents, majuscules ni ponctuation, pour comparer des titres et des noms
const plat = s => String(s).replace(/\$/g, 's').replace(/€/g, 'e').replace(/œ/gi, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const alea = n => Math.floor(Math.random() * n);
const melange = l => { const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const j = alea(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// ---- données : data/jeux-<nom>.js remplit window.JEUX[nom], chargé seulement quand un jeu en a besoin ----
const VERSION = 3, attente = {};
function charger(...noms) {
  return Promise.all(noms.map(nom => (window.JEUX || {})[nom] || (attente[nom] = attente[nom] || new Promise((ok, ko) => {
    const s = document.createElement('script');
    s.src = `data/jeux-${nom}.js?v=${VERSION}`;
    s.onload = () => (window.JEUX || {})[nom] ? ok(window.JEUX[nom]) : ko(new Error('Données absentes : ' + nom));
    s.onerror = () => { delete attente[nom]; ko(new Error('Fichier introuvable : ' + nom)); };
    document.head.appendChild(s);
  }))));
}
// photo d'un rappeur (Deezer) ; « p » : une ligne de JEUX.rappeurs
const photo = (p, c = '') => p && /^[0-9a-f]{32}$/.test(p[2]) ? `<img class="tete ${c}" src="https://cdn-images.dzcdn.net/images/artist/${p[2]}/250x250-000000-80-0-0.jpg" alt="" width="250" height="250" decoding="async">` : `<span class="tete ${c}" aria-hidden="true">?</span>`;

// ---- écrans ----
let actions = {}, jeton = 0, scene = null;
// remplace le contenu du jeu ; « act » : ce que fait chaque bouton data-a="nom" data-v="valeur"
function vue(html, act) {
  scene.innerHTML = html; actions = act || {};
  const f = scene.querySelector('[data-focus]');
  if (f) f.focus({ preventScroll: true });
}
// dit si on est toujours dans le même jeu (après un chargement)
const garde = () => { const j = jeton; return () => j === jeton; };
const patiente = t => vue(`<p class="note" role="status">${esc(t || 'Chargement…')}</p>`);
const rate = (t, refaire) => vue(`<div class="empty small"><h2>Raté</h2><p>${esc(t)}</p><p style="margin-top:12px"><button class="btn" data-a="refaire" data-focus>Réessayer</button></p></div>`, { refaire });
// charge des données puis lance la suite, sauf si le jeu a été quitté entre-temps
async function avec(promesse, suite, refaire) {
  const la = garde(); patiente();
  let r;
  try { r = await promesse; } catch (e) { console.error(e); if (la()) rate('Le chargement n’a pas marché. Vérifie ta connexion.', refaire); return; }
  if (la()) suite(r);
}
// un choix entre quelques boutons ronds : « opts » [[valeur, texte]]
const radios = (nom, titre, opts, val) => `<fieldset class="where"><legend>${titre}</legend><div class="row">${opts.map(([v, t]) => `<label class="opt"><input type="radio" name="${nom}" value="${esc(v)}"${String(v) === String(val) ? ' checked' : ''}>${esc(t)}</label>`).join('')}</div></fieldset>`;
const lu = nom => { const i = scene.querySelector(`[name="${nom}"]:checked, select[name="${nom}"], input[name="${nom}"]:not([type=radio])`); return i ? i.value : ''; };

// premier écran d'un jeu qui se joue de plusieurs façons : « l » [[titre, explication, action]]
const facons = l => vue(`<div class="facons">${l.map((f, i) => `<button class="facon" data-a="facon" data-v="${i}"><b>${esc(f[0])}</b><span>${esc(f[1])}</span></button>`).join('')}</div>`, { facon(i) { l[i][2](); scrollTo(0, 0); } });

// ---- records de ce navigateur ----
const CLE = 'apprap-jeux';
const records = () => { const r = A.local.get(CLE, {}); return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; };
function record(cle, n) {
  const r = records(), avant = Number.isFinite(r[cle]) ? r[cle] : null;
  const nouveau = n > (avant || 0); // un zéro ne compte pas
  if (nouveau) { r[cle] = n; A.local.set(CLE, r); }
  return { avant, nouveau, zero: !nouveau && avant === null };
}
// écran de fin : « lignes » résume chaque question [bon ?, texte, points]
function fin({ titre, texte, cle, score, unite, lignes, rejouer, corps, libelle, boutons, actes }) {
  const x = cle ? record(cle, score) : null, r = x && !x.zero ? x : null;
  vue(`<div class="done"><h2 tabindex="-1" data-focus>${esc(titre)}</h2>${texte ? `<p class="gros">${esc(texte)}</p>` : ''}
    ${r ? `<p class="note">${r.nouveau ? (r.avant === null ? 'Premier score enregistré : à battre la prochaine fois.' : `Nouveau record ! L’ancien : ${esc(r.avant)}${esc(unite || '')}.`) : `Ton record : ${esc(Math.max(r.avant || 0, score))}${esc(unite || '')}.`}</p>` : ''}
    ${corps || ''}
    ${lignes ? `<ol class="bilan">${lignes.map(l => `<li class="${l[0] ? 'oui' : 'non'}"><span>${esc(l[1])}</span><b>${esc(l[2])}</b></li>`).join('')}</ol>` : ''}
    <div class="actions">${boutons || `<button class="btn" data-a="rejouer">${esc(libelle || 'Rejouer')}</button><a class="ghost" href="#">Un autre mini-jeu</a>`}</div></div>`, { rejouer, ...actes });
}

// ---- champ à suggestions ----
// « liste » : [{ t: texte, s: précision affichée à côté, ... }] ; quand(item) est appelé dès qu'on choisit une ligne
function champ(el, liste, { label, aide, quand, focus = true }) {
  const prepare = l => l.map(x => ({ x, k: plat(x.t) }));
  let L = prepare(liste);
  let vus = [], actif = 0;
  el.innerHTML = `<div class="fld cherche"><label for="champ">${esc(label)}</label><input id="champ" type="text" role="combobox" aria-expanded="false" aria-controls="sugg" aria-autocomplete="list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${esc(aide || '')}"><ul id="sugg" role="listbox" aria-label="Suggestions" hidden></ul></div>`;
  const inp = el.querySelector('input'), ul = el.querySelector('ul');
  const ferme = () => { ul.hidden = true; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
  function montre() {
    const q = plat(inp.value);
    if (!q) { vus = []; ferme(); return; }
    vus = L.map((o, i) => [o.k === q ? 0 : o.k.startsWith(q) ? 1 : (' ' + o.k).includes(' ' + q) ? 2 : q.length > 2 && o.k.includes(q) ? 3 : 9, i, o.x]).filter(r => r[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 7).map(r => r[2]);
    actif = 0;
    ul.innerHTML = vus.length ? vus.map((x, i) => `<li role="option" id="s-${i}" data-i="${i}" aria-selected="${i === 0}">${esc(x.t)}${x.s ? `<span>${esc(x.s)}</span>` : ''}</li>`).join('') : '<li class="rien">Rien ne correspond</li>';
    ul.hidden = false; inp.setAttribute('aria-expanded', 'true');
    if (vus.length) inp.setAttribute('aria-activedescendant', 's-0'); else inp.removeAttribute('aria-activedescendant');
  }
  function bouge(d) {
    if (!vus.length) return;
    actif = (actif + d + vus.length) % vus.length;
    ul.querySelectorAll('[role=option]').forEach((li, i) => li.setAttribute('aria-selected', i === actif));
    inp.setAttribute('aria-activedescendant', 's-' + actif);
  }
  const prend = i => { const x = vus[i]; if (!x) return; inp.value = ''; vus = []; ferme(); quand(x); };
  inp.addEventListener('input', montre);
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bouge(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!ul.hidden) prend(actif); }
    else if (e.key === 'Escape' && !ul.hidden) { e.preventDefault(); e.stopPropagation(); ferme(); }
  });
  inp.addEventListener('blur', () => setTimeout(ferme, 150));
  ul.addEventListener('pointerdown', e => e.preventDefault()); // le champ garde la main pendant qu'on touche une ligne
  ul.addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) prend(+li.dataset.i); });
  inp.change = (l, texte, indice) => { L = prepare(l); el.querySelector('label').textContent = texte; inp.placeholder = indice; inp.value = ''; montre(); }; // sans recréer le champ : le clavier du téléphone reste ouvert
  // sur téléphone, pas de clavier qui s'ouvre tout seul
  if (focus && matchMedia('(pointer: fine)').matches) inp.focus({ preventScroll: true });
  return inp;
}

// ---- extraits de 30 s d'Apple Music ----
const son = new Audio(); son.preload = 'auto';
let suivi = 0;
function silence() { clearInterval(suivi); suivi = 0; son.pause(); }
// joue l'extrait de 0 à « duree » secondes ; avance(s) suit la lecture, stop() à la fin
function joue(url, duree, avance, stop, suite) {
  silence();
  if (suite && son.src === url && (son.ended || son.currentTime >= duree)) { if (avance) avance(duree); if (stop) stop(); return Promise.resolve(); } // déjà fini : play() le ferait repartir du début
  if (son.src !== url) son.src = url; else if (!suite) son.currentTime = 0;
  suivi = setInterval(() => {
    if (avance) avance(Math.min(son.currentTime, duree));
    if (son.currentTime >= duree || son.ended) { silence(); if (stop) stop(); }
  }, 10);
  return son.play().catch(e => { if (e.name !== 'AbortError') { silence(); if (stop) stop(e); } });
}
const suite = (url, duree, avance, stop) => joue(url, duree, avance, stop, true); // reprend où on en était
const temps = () => son.currentTime;
const quandPret = ms => new Promise(ok => { if (son.readyState > 3) ok(); else { son.addEventListener('canplaythrough', ok, { once: true }); setTimeout(ok, ms); } });
const pause = () => son.pause(), reprendre = () => son.play().catch(() => {});
// sur téléphone, un son ne part tout seul que si on en a déjà lancé un en touchant l'écran : à appeler dans un clic
const debloque = () => { silence(); son.src = 'data/silence.wav'; return son.play().catch(() => {}); };
// volume de cet appareil, de 0 à 100, gardé pour la prochaine fois ; la barre est au-dessus du jeu, elle reste donc en place quand l'écran change
let volume = +A.local.get('apprap-volume', 100); if (!(volume >= 0 && volume <= 100)) volume = 100;
let bloque = false; // sur iPhone, seuls les boutons du téléphone changent le volume : il ne reste que « couper le son »
const appliqueVolume = () => { son.volume = (volume / 100) ** 2; }; // au carré : l'oreille entend mieux la différence
appliqueVolume();
{ const essai = new Audio(); essai.volume = .5; setTimeout(() => { bloque = essai.volume !== .5; montreVolume(); }, 0); }
function montreVolume() {
  const el = main.querySelector('.volume'); if (!el) return;
  const r = el.querySelector('input');
  el.querySelector('button').textContent = son.muted || (!volume && !bloque) ? 'Remettre le son' : 'Couper le son';
  r.value = volume; r.style.setProperty('--v', (son.muted ? 0 : volume) + '%');
  el.querySelector('label').hidden = bloque; el.querySelector('.note').hidden = !bloque;
}
main.addEventListener('input', e => { if (!e.target.matches('.volume input')) return; volume = +e.target.value; son.muted = false; appliqueVolume(); montreVolume(); });
main.addEventListener('change', e => { if (e.target.matches('.volume input')) A.local.set('apprap-volume', volume); });
main.addEventListener('click', e => {
  if (!e.target.closest('.volume button')) return;
  if (!son.muted && (volume || bloque)) son.muted = true;
  else { son.muted = false; if (!volume) { volume = 50; A.local.set('apprap-volume', volume); appliqueVolume(); } }
  montreVolume();
});
const prepare = url => { if (son.src !== url) { son.src = url; son.load(); } };
// retrouve les extraits de sons de JEUX.sons, dans le même ordre : [{ s, url, img }] (ceux qu'Apple ne donne plus sont laissés de côté)
async function extraits(l) {
  const id = s => (/\?i=(\d+)$/.exec(s[3]) || [])[1];
  const r = await fetch('https://itunes.apple.com/lookup?country=fr&id=' + l.map(id).filter(Boolean).join(','));
  if (!r.ok) throw new Error('Apple : ' + r.status);
  const parId = new Map(((await r.json()).results || []).map(t => [String(t.trackId), t]));
  return l.map(s => { const t = parId.get(id(s)) || {}, img = String(t.artworkUrl100 || ''); return { s, url: String(t.previewUrl || ''), img: img.startsWith('https://is1-ssl.mzstatic.com/') ? img.replace('100x100', '300x300') : '' }; })
    .filter(x => x.url.startsWith('https://audio-ssl.itunes.apple.com/'));
}
// des sons très écoutés, au hasard : un par artiste d'abord, pour varier ; « qui » : numéro d'un artiste ou '' ; « audio » : seulement ceux qui ont un extrait
function tirage(D, n, qui, audio) {
  const l = melange(D.sons.filter(s => s[4] && (!audio || s[3].includes('?i=')) && (qui === '' || s[5].includes(+qui))));
  if (qui !== '') return l.slice(0, n);
  const pris = [], reste = [], deja = {};
  l.forEach(s => { const a = s[5][0]; if (deja[a]) reste.push(s); else { deja[a] = 1; pris.push(s); } });
  return [...pris, ...reste].slice(0, n);
}
const fiche = x => `<div class="fiche">${x.img ? `<img src="${esc(x.img)}" alt="" width="300" height="300">` : ''}<div><b>${esc(x.s[0])}</b><span>${esc(x.s[1])}${x.s[2] ? ' · ' + esc(x.s[2]) : ''}</span><a href="https://music.apple.com/fr/album/${esc(x.s[3])}" target="_blank" rel="noopener">Écouter sur Apple Music</a></div></div>`;
const menuArtistes = (D, val) => `<label class="fld">Artiste<select name="qui"><option value="">Tous les artistes</option>${D.artistes.map((a, i) => `<option value="${i}"${String(i) === String(val) ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></label>`;

// ---- joueurs ou équipes autour d'un même écran ----
// affiche les prénoms et appelle lancer(noms) quand ils sont bons (s'il renvoie une phrase, elle s'affiche comme erreur) ; « plus » : réglages en plus, au-dessus du bouton
function joueurs({ min, max, mot, plus, bouton, lancer }) {
  const cle = 'apprap-noms-' + plat(mot), avant = A.local.get(cle, []);
  let noms = Array.isArray(avant) ? avant.filter(x => typeof x === 'string').slice(0, max) : [];
  while (noms.length < min) noms.push('');
  const M = mot[0].toUpperCase() + mot.slice(1);
  const lire = () => { scene.querySelectorAll('[data-nom]').forEach(i => { noms[+i.dataset.nom] = i.value; }); };
  function dessine(focus) {
    const choisis = focus === undefined ? [] : [...scene.querySelectorAll('input:checked, select')].map(i => [i.name, i.value]); // gardés quand on ajoute ou retire quelqu'un
    vue(`<form class="panel dl" novalidate><fieldset class="where"><legend>${M}s</legend><div class="plist">${noms.map((n, i) => `<div class="prow" style="--c:${couleur(i)}"><label for="nom-${i}"><span class="dot" aria-hidden="true"></span>${M} ${i + 1}</label>
      <input id="nom-${i}" data-nom="${i}" maxlength="${A.MAX_NOM}" value="${esc(n)}" placeholder="${M} ${i + 1}" autocomplete="off">
      ${noms.length > min ? `<button type="button" class="ghost x" data-a="retire" data-v="${i}" aria-label="Retirer : ${M} ${i + 1}">✕</button>` : ''}</div>`).join('')}</div></fieldset>
      ${noms.length < max ? `<div><button type="button" class="ghost" data-a="ajoute">+ Ajouter ${mot === 'équipe' ? 'une équipe' : 'un joueur'}</button></div>` : ''}
      ${plus ? plus() : ''}<p class="err" role="alert"></p><div class="dact"><button class="primary">${esc(bouton || 'Jouer')}</button></div></form>`, {
      ajoute() { lire(); noms.push(''); dessine(noms.length - 1); }, retire(i) { lire(); noms.splice(+i, 1); dessine(Math.min(+i, noms.length - 1)); } });
    choisis.forEach(([nom, v]) => scene.querySelectorAll(`[name="${nom}"]`).forEach(i => { if (i.type === 'radio') i.checked = i.value === v; else i.value = v; }));
    if (focus !== undefined) scene.querySelector(`[data-nom="${focus}"]`).focus();
    scene.querySelector('form').addEventListener('submit', e => {
      e.preventDefault(); lire();
      const l = noms.map((n, i) => n.trim().slice(0, A.MAX_NOM) || `${M} ${i + 1}`), bas = l.map(plat);
      if (bas.some((n, i) => bas.indexOf(n) !== i)) { scene.querySelector('.err').textContent = 'Deux noms sont pareils : ajoute une initiale pour les distinguer.'; return; }
      A.local.set(cle, noms.map(n => n.trim().slice(0, A.MAX_NOM)));
      const refus = lancer(l);
      if (typeof refus === 'string') scene.querySelector('.err').textContent = refus;
    });
  }
  dessine();
}
const PLUS = ['#00707a', '#5a5a00'], couleur = i => [...A.COULEURS, ...PLUS][i % 8];

// ---- menu et navigation (#nom-du-jeu) ----
function menu() {
  const r = records();
  main.innerHTML = `<p class="retour"><a class="linkish" href="index.html">← Accueil</a></p><h1 class="sec titre-page">Mini-jeux</h1><p class="note chapo">Des parties de 1 à 10 minutes, seul, sur le même écran ou en ligne avec tes potes.</p>
    <form class="rejoindre" novalidate>${SALON.champCode('On t’a donné un code ?')}<button class="primary">Rejoindre</button>${SALON.enCours() ? `<a class="linkish" href="#ligne-${SALON.enCours()}">Reprendre la partie ${SALON.enCours()}</a>` : ''}<p class="err" role="alert"></p></form>
    <div class="artists liste-jeux">${JEUX.map(j => `<a class="artist jeu" href="#${j.id}" data-d="${esc(j.deco)}"><span class="an">${esc(j.nom)}</span><span class="ai">${esc(j.infos)}</span><span class="am">${esc(j.meta)}${Number.isFinite(r[j.id]) && r[j.id] > 0 ? ` · record : ${esc(r[j.id])}` : ''}</span></a>`).join('')}</div>`;
  scene = main; actions = {};
  main.querySelector('form').addEventListener('submit', e => {
    e.preventDefault(); const c = e.target.elements.code.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (SALON.CODE.test(c)) location.hash = 'ligne-' + c; else e.target.querySelector('.err').textContent = 'Le code fait 5 lettres.';
  });
}
// titre et règle au-dessus du jeu (la partie en ligne change de jeu sans changer de page)
function entete(nom, regle, avecSon) {
  const t = main.querySelector('.jeu-titre'), r = main.querySelector('.regle');
  if (t.textContent !== nom) { t.textContent = nom; document.title = nom + ' · Mini-jeux · Trap-Shit'; }
  r.textContent = regle; r.hidden = !regle; main.querySelector('.volume').hidden = !avecSon;
}
function route() {
  jeton++; silence();
  const ligne = /^#ligne(?:-(.*))?$/.exec(location.hash);
  if (!ligne) SALON.ferme();
  const j = ligne ? { nom: 'Partie en ligne', regle: '', ouvrir() { SALON.ouvrir(ligne[1]); } } : JEUX.find(x => x.id === location.hash.slice(1));
  document.title = (j ? j.nom + ' · Mini-jeux' : 'Mini-jeux') + ' · Trap-Shit';
  if (!j) menu();
  else {
    main.innerHTML = `<p class="retour"><a class="linkish" href="#">← Tous les mini-jeux</a></p><h1 class="sec jeu-titre">${esc(j.nom)}</h1><p class="regle"${j.regle ? '' : ' hidden'}>${esc(j.regle)}</p>
      <div class="volume"${j.volume ? '' : ' hidden'}><label>Volume <input type="range" min="0" max="100" step="5"></label><span class="note" hidden>Volume : les boutons du téléphone</span><button type="button" class="lien"></button></div><div id="scene"></div>`;
    scene = main.querySelector('#scene'); montreVolume();
    j.ouvrir();
  }
  scrollTo(0, 0);
}
main.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled && actions[b.dataset.a]) actions[b.dataset.a](b.dataset.v, b);
});
addEventListener('hashchange', route);
addEventListener('pagehide', silence);

return { A, esc, plat, alea, melange, pluriel, charger, photo, vue, garde, patiente, rate, avec, facons, entete, radios, lu, fin, record, records, champ, joue, suite, temps, quandPret, silence, pause, reprendre, prepare, debloque, extraits, tirage, fiche, menuArtistes, joueurs, couleur,
  scene: () => scene, dans: el => { scene = el; }, ajouter: j => JEUX.push(j), demarrer: route };
})();
