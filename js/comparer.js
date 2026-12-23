/* Trap-Shit : page Comparer. Le classement d'un pote arrive entièrement dans le lien :
   comparer.html#a=<artiste>&n=<prénom>&r=<id1>.<id2>…&t=<places exactes, si partie rapide>  (rien n'est envoyé ni enregistré).
   On le compare à tes propres classements du même artiste, gardés dans ce navigateur ou dans ton compte. */
(function () {
'use strict';
const A = window.APPRAP, M = A.moteur, esc = A.esc, box = document.getElementById('comparer');
const SON_OK = /^[a-z0-9-]{1,40}$/;
let choisi = null; // « idPartie|idJoueur » du classement à comparer

// ---- lecture du lien (tout est vérifié : le lien peut avoir été modifié à la main) ----
function lire() {
  const h = location.hash.slice(1);
  if (!h || h.length > 15000) return {};
  let q; try { q = new URLSearchParams(h); } catch (e) { return {}; }
  const un = k => q.getAll(k).length === 1 ? q.get(k) : null;
  // prénom : sans caractères de contrôle ni d'inversion de sens d'écriture
  const n = String(un('n') || '').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, A.MAX_NOM);
  return { a: un('a') || '', n: n || 'Ton pote', r: String(un('r') || '').split('.').slice(0, 2000), t: /^\d{1,3}$/.test(un('t') || '') ? +un('t') : 0 };
}
function sonsDuLien(ART, ids) {
  const vus = new Set(), ok = [];
  for (const id of ids) if (SON_OK.test(id) && Object.prototype.hasOwnProperty.call(ART.parId, id) && !vus.has(id)) { vus.add(id); ok.push(id); }
  return ok.length >= 2 && ok.length >= ids.length / 2 ? ok : null;
}

// ---- calculs ----
// part des paires de sons rangées dans le même ordre par les deux (sur les sons classés par les deux, sans les ex aequo)
function accord(o1, r1, r2) {
  const c = o1.filter(id => r2.has(id));
  let ok = 0, tot = 0;
  for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const x = r1.get(c[j]).m - r1.get(c[i]).m, y = r2.get(c[j]).m - r2.get(c[i]).m; if (!x || !y) continue; tot++; if (x * y > 0) ok++; }
  return { pc: tot ? Math.round(ok / tot * 100) : 0, communs: c };
}
const lignes = (r1, r2, communs) => communs.map(id => { const x = r1.get(id), y = r2.get(id); return { id, a: x.m, b: y.m, la: A.libPlace(x), lb: A.libPlace(y), e: Math.round(Math.abs(x.m - y.m)) }; });
// tes classements de cet artiste qui ont au moins 2 sons en commun avec le lien : [{ cle, nom, order, done, quand, communs }], le plus comparable d'abord
function mesClassements(ART, ami) {
  const out = [], S = new Set(ami);
  A.store.liste().filter(p => p.artiste === ART.id).forEach(p => {
    M.classements(p, ART).forEach(c => { if (Object.keys(p.choix[c.joueur.id] || {}).length) out.push({ cle: p.id + '|' + c.joueur.id, nom: c.joueur.nom, couleur: c.joueur.couleur, order: c.order, top: c.top, done: c.done, quand: p.maj, partie: p.id, communs: c.order.filter(id => S.has(id)).length }); });
  });
  const poids = m => m.communs * (m.done ? 2 : 1); // à peu près autant de sons en commun : celui qui est fini passe devant
  return out.filter(m => m.communs > 1).sort((x, y) => poids(y) - poids(x) || y.quand - x.quand);
}

// ---- affichage ----
const titreSon = (BY, id) => `<b>${esc(BY[id].t)}</b> <span class="sub">${esc(BY[id].c)}</span>`;
const liste = A.listeTop;
const date = t => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
function phrase(pc, mot) {
  if (pc >= 85) return `Mêmes goûts, presque au ${mot} près.`;
  if (pc >= 70) return 'Vous êtes plutôt d’accord.';
  if (pc >= 55) return 'Quelques gros débats en vue.';
  if (pc >= 45) return 'Autant d’accords que de désaccords.';
  return mot === 'son' ? 'Vous n’écoutez pas le même artiste.' : 'Vous n’avez pas les mêmes oreilles.';
}
// « Ipséité (Damso) » quand le lien porte exactement sur un album, sinon l'artiste
const titreTop = (ART, ids) => { const al = A.albumDe(ART, ids); return al ? `${al} (${ART.nom})` : ART.nom; };
function rendre(ART, L) {
  const BY = ART.parId, nom = L.n, ami = L.r, mots = ART.mot + 's', mien = mesClassements(ART, ami), titre = titreTop(ART, ami);
  const tete = `<h1 class="sec">Le top ${esc(titre)} de ${esc(nom)}</h1>
    <p class="note">Classement reçu par lien (${ami.length} ${mots}). N’importe qui peut fabriquer un lien : rien ne prouve qu’il vient vraiment de ${esc(nom)}.</p>`;
  const podium = `<div class="podium">${ami.slice(0, 3).map((id, i) => `<div><em>${i + 1}</em><b>${esc(BY[id].t)}</b><span>${esc(BY[id].c)}</span></div>`).join('')}</div>`;
  if (!mien.length) {
    box.innerHTML = tete + podium + `<div class="panel" style="margin-top:20px"><h2 class="sec small" style="margin-top:0">Et toi ?</h2>
      <p class="note" style="margin:0 0 12px">Fais ton propre classement (des duels entre deux ${mots}, tu gardes ton préféré), puis reviens sur ce lien : tu verras à quel point vous êtes d’accord.</p>
      <button class="btn" data-jouer="1">Faire mon classement ${esc(titre)}</button></div>
      <h2 class="sec small">Tout le classement de ${esc(nom)}</h2><div class="tops one"><section class="palm" style="--c:var(--ink)">${liste(BY, ami, L.t)}</section></div>`;
    return;
  }
  const moi = mien.find(m => m.cle === choisi) || mien[0];
  choisi = moi.cle;
  const les2 = new Set(ami.filter(id => moi.order.includes(id))), r1 = A.placesDe(ami, L.t, les2), r2 = A.placesDe(moi.order, moi.top, les2); // places parmi les sons communs
  const { pc, communs } = accord(ami, r1, r2), L2 = lignes(r1, r2, communs);
  const desaccords = L2.filter(r => r.e > 0).sort((x, y) => y.e - x.e).slice(0, 5);
  const fort = Math.max(5, Math.round(communs.length * .3));
  const top5 = L2.filter(r => r.a <= 5 && r.b <= 5).sort((x, y) => x.a + x.b - y.a - y.b);
  const choix = mien.length > 1 ? `<div class="chips"><span class="note" style="margin:0">Comparer avec :</span>${mien.map(m => `<button class="chip" style="--c:${m.couleur}" data-moi="${esc(m.cle)}" aria-pressed="${m.cle === choisi}">${esc(m.nom)} <span class="sub" style="display:inline;font:600 13px Archivo,sans-serif">${m.done ? '' : 'en cours · '}${date(m.quand)}</span></button>`).join('')}</div>` : '';
  box.innerHTML = tete + choix + `
    <div class="duo"><div><span class="sub">Le top de</span><b>${esc(nom)}</b></div><div class="vs" aria-hidden="true">VS</div><div><span class="sub">Le top de</span><b>${esc(moi.nom)}</b></div></div>
    <p class="score">${pc} %<small>d’accord sur l’ordre des ${mots}. ${phrase(pc, ART.mot)}${moi.done ? '' : ' (ton classement n’est pas fini : résultat provisoire)'}${communs.length < ami.length || communs.length < moi.order.length ? ` Comparé sur les ${communs.length} ${mots} que vous avez classés tous les deux.` : ''}</small></p>
    ${top5.length ? `<h2 class="sec small">Dans vos deux tops 5</h2><p>${top5.map(r => titreSon(BY, r.id)).join(' · ')}</p>` : ''}
    <h2 class="sec small">Vos plus gros désaccords</h2>
    ${desaccords.length ? `<div class="scroll"><table><thead><tr><th scope="col" class="son">${esc(ART.mot[0].toUpperCase() + ART.mot.slice(1))}</th><th scope="col">${esc(nom)}</th><th scope="col">${esc(moi.nom)}</th><th scope="col">Écart</th></tr></thead>
      <tbody>${desaccords.map(r => `<tr><td class="son">${titreSon(BY, r.id)}</td><td>${r.la}</td><td>${r.lb}</td><td><span class="ecart${r.e >= fort ? ' fort' : ''}">${r.e}</span>${r.e >= fort ? '<span class="vh"> (gros désaccord)</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`
      : '<p>Aucun : vous avez exactement le même classement.</p>'}
    <h2 class="sec small">Les deux classements</h2>
    <div class="tops"><section class="palm" style="--c:var(--ink)"><header><h3>${esc(nom)}</h3><p class="s">reçu par lien</p></header>${liste(BY, ami, L.t)}</section>
      <section class="palm" style="--c:${moi.couleur}"><header><h3>${esc(moi.nom)}</h3><p class="s">${moi.done ? 'définitif' : 'provisoire'}</p></header>${liste(BY, moi.order, moi.top)}
      <div class="actions"><a class="ghost" href="jouer.html?p=${encodeURIComponent(moi.partie)}${moi.done ? '#classements' : ''}">${moi.done ? 'Voir ma partie' : 'Finir mon classement'}</a></div></section></div>`;
}

function erreur() {
  document.title = 'Comparer · Trap-Shit';
  box.innerHTML = `<div class="empty"><h2>Lien incomplet</h2><p>Ce lien de comparaison est abîmé ou ne correspond à aucun tournoi du site. Demande à ton pote de te le renvoyer.</p><p style="margin-top:14px"><a class="btn" href="index.html">Retour à l’accueil</a></p></div>`;
}
async function demarrer() {
  const L = lire(), art = (A.ARTISTES || []).find(x => x.fichier && x.id === L.a);
  if (!art) return erreur();
  let ART;
  try { ART = await A.chargerArtiste(art.id); } catch (e) { console.error(e); return erreur(); }
  const r = sonsDuLien(ART, L.r);
  if (!r) return erreur();
  document.title = `Le top ${titreTop(ART, r)} de ${L.n} · Trap-Shit`;
  rendre(ART, { n: L.n, r, t: L.t });
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.moi) { choisi = b.dataset.moi; rendre(ART, { n: L.n, r, t: L.t }); const again = box.querySelector(`[data-moi="${CSS.escape(choisi)}"]`); if (again) again.focus(); }
    else if (b.dataset.jouer) {
      const nomJ = A.local.get('apprap-prenom', '') || (A.compte() || {}).pseudo || 'Moi';
      // les mêmes sons que lui, sinon il y aurait peu à comparer (au-delà de 100 : la sélection de départ, pour que la partie reste courte)
      const memes = r.length <= 100;
      const p = A.nouvellePartie(ART.id, [nomJ], memes ? { excluded: ART.sons.filter(s => !r.includes(s.id)).map(s => s.id), vu: ART.version, top: A.topRapide(r.length) } : null);
      if (memes) p.resume.album = A.albumDe(ART, r);
      if (!A.store.save(p)) return alert('Impossible d’enregistrer la partie dans ce navigateur (stockage plein ou bloqué).');
      location.href = 'jouer.html?p=' + encodeURIComponent(p.id);
    }
  };
}
addEventListener('hashchange', () => { choisi = null; demarrer(); });
// les classements du compte arrivent peut-être d'un autre appareil
addEventListener('apprap-parties', demarrer);
demarrer();
if (A.nuage && A.nuage.actif && A.compte()) A.nuage.tirer().then(ok => { if (ok) demarrer(); });
})();
