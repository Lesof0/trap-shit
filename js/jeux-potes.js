/* Trap-Shit : mini-jeux, autour du même écran : ton équipe (prix fixes ou enchères), l'imposteur, blind test en équipe. */
(function () {
'use strict';
const J = window.MJ, esc = J.esc, vue = J.vue;

// ---- ton équipe ----
const LIGNES = [['L’ancien', p => p[3] === 1], ['Années 2010', p => p[3] === 2], ['Nouvelle école', p => p[3] === 3], ['Marseille et le Sud', p => p[4] === 'M'], ['Belgique, Suisse et régions', p => p[4] === 'B' || p[4] === 'R']];
const BUDGET = 15;
let mode = 'prix', argent = '100', taille = '5';
// les équipes à la fin : « equipes » [[{ p, prix }]] ; à plusieurs, on touche celle qui gagne
function bilan(noms, equipes, autre, gagnant) {
  const vote = noms.length > 1 && gagnant === undefined;
  J.fin({ titre: gagnant !== undefined ? `${noms[gagnant]} gagne` : noms.length > 1 ? 'Les équipes' : 'Ton équipe', texte: vote ? 'Défendez votre équipe, puis touchez celle qui gagne.' : '',
    corps: `<div class="equipes">${equipes.map((e, i) => { const h = `<span class="nm">${esc(noms.length > 1 ? noms[i] : 'Ton équipe')}</span><span class="cinq">${e.map(o => `<span>${J.photo(o.p)}<b>${esc(o.p[0])}</b><small>${o.prix} €</small></span>`).join('')}</span>`;
      return vote ? `<button class="equipe" style="--c:${J.couleur(i)}" data-gagne="${i}">${h}</button>` : `<div class="equipe${gagnant === i ? ' gagne' : ''}" style="--c:${J.couleur(i)}">${h}</div>`; }).join('')}</div>`, rejouer: autre, libelle: 'Nouveau tirage' });
  J.scene().querySelectorAll('[data-gagne]').forEach(b => b.addEventListener('click', () => { bilan(noms, equipes, autre, +b.dataset.gagne); scrollTo(0, 0); }));
}
// les enchères : un rappeur à la fois, le plus offrant l'emporte, jusqu'à ce que toutes les équipes soient complètes
function encheres(R, noms, autre) {
  const N = +taille, passes = noms.length + 2, nb = N * noms.length + passes, l = R.filter(p => p[1] >= 150);
  // autant de stars que de moins connus (R va du plus suivi au moins suivi), dans le désordre
  const file = J.melange([0, 1, 2].flatMap(k => J.melange(l.slice(Math.floor(l.length * k / 3), Math.floor(l.length * (k + 1) / 3))).slice(0, Math.ceil(nb / 3)))).slice(0, nb);
  const ventes = []; // { p, qui, prix, sort } ; qui = -1 : personne n'en a voulu, sort : attribué au hasard
  let mises = []; // enchères sur le rappeur du moment : [joueur, montant]
  const equipe = i => ventes.filter(v => v.qui === i), places = i => N - equipe(i).length, reste = i => equipe(i).reduce((n, v) => n - v.prix, +argent);
  const plafond = i => reste(i) - places(i) + 1; // on garde toujours 1 € par place encore vide
  const vend = (qui, prix, sort) => { ventes.push({ p: file[ventes.length], qui, prix, sort }); mises = []; dessine(); };
  function dessine(foyer) {
    const dedans = noms.map((_, i) => i).filter(i => places(i) > 0);
    if (!dedans.length) { scrollTo(0, 0); bilan(noms, noms.map((_, i) => equipe(i)), autre); return; }
    const p = file[ventes.length], m = mises[mises.length - 1], v = ventes[ventes.length - 1], laisse = passes - ventes.filter(x => x.qui < 0).length, seul = dedans.length === 1, haut = scrollY;
    const passe = laisse > 0 ? `<button class="${seul ? 'ghost' : 'primary'}" data-a="passe">Personne n’en veut</button><span class="note" style="margin:0">Encore ${laisse} fois</span>` : seul ? '' : '<button class="primary" data-a="hasard">Personne n’en veut : au sort, pour 1 €</button>';
    vue(`<p class="round"><b>Rappeur ${ventes.length + 1}</b><span>encore ${J.pluriel(dedans.reduce((n, i) => n + places(i), 0), 'place')} à remplir</span></p>
      <div class="lot" style="--c:${m ? J.couleur(m[0]) : 'var(--jaune)'}">${J.photo(p)}<div><h2 tabindex="-1">${esc(p[0])}</h2><p>${esc(p[5])}${p[6].length ? ' · ' + esc(p[6].slice(0, 2).map(t => `« ${t} »`).join(', ')) : ''}</p><p class="mise" role="status">${m ? `<strong>${m[1]} €</strong> ${esc(noms[m[0]])}` : 'Qui commence ?'}</p></div></div>
      <p class="tools vendu"><span role="status">${!v ? 'Personne ne sait qui arrive après.' : v.qui < 0 ? `Personne n’a voulu de ${esc(v.p[0])}.` : `${esc(v.p[0])} va à ${esc(noms[v.qui])} pour ${v.prix} €${v.sort ? ', au sort' : ''}.`}</span>${v ? `<button class="lien" data-a="revient"${m ? ' style="visibility:hidden"' : ''}>Annuler</button>` : ''}</p>
      <div class="mises">${noms.map((n, i) => { const e = equipe(i), plein = !places(i);
        return `<div class="parieur${m && m[0] === i ? ' mene' : ''}${plein ? ' plein' : ''}" style="--c:${J.couleur(i)}"><div><b>${esc(n)}</b><span>${plein ? 'Équipe complète' : `<strong>${reste(i)} €</strong> ${e.length} sur ${N}`}</span></div>${plein ? '' : [1, 5, 10].map(x => `<button data-a="mise" data-v="${i}-${x}" aria-label="${esc(n)} : ${x} € de plus"${(m ? m[1] : 0) + x > plafond(i) ? ' disabled' : ''}>+${x}</button>`).join('')}${e.length ? `<small>${e.map(x => `${esc(x.p[0])} ${x.prix} €`).join(', ')}</small>` : ''}</div>`; }).join('')}</div>
      <div class="stickybar">${m ? `<button class="primary" data-a="adjuge">Adjugé à ${esc(noms[m[0]])} pour ${m[1]} €</button><button class="lien" data-a="recule">Annuler</button>` : `${seul ? `<button class="primary" data-a="prend">${esc(noms[dedans[0]])} le prend pour 1 €</button>` : ''}${passe}`}</div>`, {
      mise(x) { const [i, n] = x.split('-').map(Number); mises.push([i, (m ? m[1] : 0) + n]); dessine(`[data-v="${x}"]`); },
      recule() { mises.pop(); dessine('[data-a=recule]'); }, adjuge() { vend(m[0], m[1]); }, prend() { vend(dedans[0], 1); }, passe() { vend(-1, 0); }, hasard() { vend(dedans[J.alea(dedans.length)], 1, true); },
      revient() { ventes.pop(); mises = v.qui < 0 || v.sort ? [] : [[v.qui, v.prix]]; dessine(); } });
    scrollTo(0, haut);
    const b = (foyer && J.scene().querySelector(foyer + ':not(:disabled)')) || J.scene().querySelector('.lot h2');
    b.focus({ preventScroll: true });
  }
  dessine();
  J.scene().scrollIntoView();
}
J.ajouter({ id: 'equipe', nom: 'Ton équipe à 15 €', deco: '15€', infos: 'À prix fixes ou aux enchères entre potes : chacun monte son équipe de rappeurs avec le même budget.', meta: '1 à 6 joueurs · 5 à 15 min',
  regle: 'Tout le monde a le même budget. À la fin, chacun défend son équipe.',
  ouvrir() {
    J.avec(J.charger('rappeurs'), ([R]) => {
      const lancer = noms => {
        if (mode === 'encheres') { encheres(R, noms, () => lancer(noms)); return; }
        const deja = new Set();
        // dans chaque ligne, un rappeur par prix : les plus suivis sur Deezer à 5 €, les moins suivis à 1 €
        const tirage = LIGNES.map(([nom, ok]) => {
          const l = R.filter(p => ok(p) && !deja.has(p)), t = [5, 4, 3, 2, 1].map((prix, i) => { const m = l.slice(Math.floor(l.length * i / 5), Math.floor(l.length * (i + 1) / 5)), p = m[J.alea(m.length)]; deja.add(p); return { prix, p }; });
          return { nom, t };
        });
        const equipes = [];
        const cout = e => e.reduce((n, x) => n + (x ? x.prix : 0), 0);
        const tour = i => {
          const e = Array(5).fill(null), seul = noms.length === 1;
          const dessine = () => {
            const reste = BUDGET - cout(e), vides = e.filter(x => !x).length;
            vue(`<div class="caisse" style="--c:${J.couleur(i)}"><b>${seul ? 'Ton équipe' : esc(noms[i])}</b><span role="status">Reste <strong>${reste} €</strong></span></div>
              ${tirage.map((L, y) => `<section class="ligne-prix"><h2>${esc(L.nom)}</h2><div class="offres">${L.t.map((o, x) => { const pris = e[y] === o, trop = !pris && reste + (e[y] ? e[y].prix : 0) - o.prix < vides - (e[y] ? 0 : 1);
                return `<button class="offre" data-a="prend" data-v="${y}-${x}" aria-pressed="${pris}"${trop ? ' disabled' : ''}>${J.photo(o.p)}<b>${esc(o.p[0])}</b><span>${o.prix} €</span></button>`; }).join('')}</div></section>`).join('')}
              <div class="stickybar"><button class="primary" data-a="ok"${vides ? ' disabled' : ''}>${vides ? `Encore ${J.pluriel(vides, 'place')}` : i < noms.length - 1 ? `Valider, au tour de ${esc(noms[i + 1])}` : 'Valider'}</button><span class="note" style="margin:0">${BUDGET - reste} € dépensés</span></div>`, {
              prend(v) { const [y, x] = v.split('-').map(Number), o = tirage[y].t[x], haut = scrollY; e[y] = e[y] === o ? null : o; dessine(); scrollTo(0, haut); const b = J.scene().querySelector(`[data-v="${v}"]`); if (b) b.focus({ preventScroll: true }); },
              ok() { equipes.push(e); scrollTo(0, 0); if (i < noms.length - 1) tour(i + 1); else bilan(noms, equipes, () => lancer(noms)); } });
          };
          dessine();
        };
        tour(0);
      };
      const carte = (v, t, d) => `<label class="mode"><input type="radio" name="mode" value="${v}"${mode === v ? ' checked' : ''}><b>${t}</b><span>${d}</span></label>`;
      J.joueurs({ min: 1, max: 6, mot: 'joueur', plus: () => `<fieldset class="modes"><legend>Comment on joue ?</legend>${carte('prix', 'Prix fixes', `${BUDGET} € chacun, des rappeurs de 1 à 5 €. Seul ou à plusieurs.`)}${carte('encheres', 'Enchères', 'Les rappeurs arrivent un par un, le plus offrant l’emporte. À partir de 2.')}</fieldset>
        <div class="si-encheres">${J.radios('argent', 'Combien chacun ?', [['50', '50 €'], ['100', '100 €'], ['200', '200 €']], argent)}${J.radios('taille', 'Combien de rappeurs par équipe ?', [['3', '3'], ['5', '5']], taille)}<p class="note">À 5 ou 6 joueurs, prenez 3 rappeurs pour que ça reste court.</p></div>`,
        lancer(noms) { mode = J.lu('mode') || mode; argent = J.lu('argent') || argent; taille = J.lu('taille') || taille; if (mode === 'encheres' && noms.length < 2) return 'Aux enchères, il faut être au moins 2 : ajoute un joueur.'; lancer(noms); } });
    }, this.ouvrir.bind(this));
  } });

// ---- l'imposteur ----
let nivImp = 'connus';
J.ajouter({ id: 'imposteur', nom: 'L’imposteur', deco: '?!', infos: 'Vous avez tous le même rappeur sur votre carte, sauf un. À vous de le trouver.', meta: '3 à 8 joueurs · 1 téléphone · 5 min',
  regle: 'Chacun regarde sa carte en secret. Tout le monde a le même rappeur, sauf un : l’imposteur, qui ne sait pas que c’est lui.',
  ouvrir() {
    J.avec(J.charger('rappeurs'), ([R]) => {
      const scores = Object.create(null);
      const lancer = noms => {
        noms.forEach(n => { scores[n] = scores[n] || 0; });
        const l = R.filter(p => p[1] >= (nivImp === 'connus' ? 900 : 150));
        // deux rappeurs qui se ressemblent : même époque, et si possible même coin et même taille de public
        const a = l[J.alea(l.length)], proche = J.melange(l.filter(p => p !== a && p[3] === a[3])).map(p => [(p[4] === a[4] ? 0 : 1) + Math.abs(Math.log(p[1] / a[1])), p]).sort((x, y) => x[0] - y[0]).slice(0, 6), b = proche[J.alea(proche.length)][1];
        const imp = J.alea(noms.length), debut = J.alea(noms.length), carte = i => i === imp ? b : a;
        const passe = i => vue(`<div class="secret" style="--c:${J.couleur(i)}"><p>Passe le téléphone à</p><h2>${esc(noms[i])}</h2><button class="btn" data-a="voir" data-focus>Voir ma carte</button><p class="note">Les autres ne regardent pas.</p></div>`, { voir() { montre(i); } });
        const montre = i => { const p = carte(i); vue(`<div class="secret" style="--c:${J.couleur(i)}"><p>${esc(noms[i])}, ta carte :</p>${J.photo(p)}<h2 role="status">${esc(p[0])}</h2><button class="btn" data-a="cache" data-focus>Vu, je cache</button></div>`, { cache() { if (i < noms.length - 1) passe(i + 1); else discute(); } }); };
        const discute = () => vue(`<div class="panel"><h3>À vous</h3><ol class="etapes"><li><b>${esc(noms[debut])}</b> commence, puis on tourne : chacun dit un seul mot sur son rappeur, sans dire son nom.</li><li>Faites deux tours. Trop précis, tu aides l’imposteur. Trop vague, on te soupçonne.</li><li>Discutez, puis votez pour celui qui a l’air d’avoir un autre rappeur.</li></ol></div>
          <h2 class="sec small">Qui est l’imposteur ?</h2><div class="votes">${noms.map((n, i) => `<button class="ghost" data-a="accuse" data-v="${i}" style="--c:${J.couleur(i)}">${esc(n)}</button>`).join('')}</div>`, { accuse(n) { revele(+n); } });
        const revele = n => {
          const ok = n === imp; noms.forEach((x, i) => { if (ok ? i !== imp : i === imp) scores[x] += ok ? 1 : 2; });
          J.fin({ titre: ok ? 'Démasqué !' : 'Raté !', texte: ok ? `${noms[imp]} était l’imposteur. Un point pour tous les autres.` : `${noms[n]} n’y était pour rien : l’imposteur, c’était ${noms[imp]}. Deux points pour l’imposteur.`,
            corps: `<div class="faces deux"><article class="face oui">${J.photo(a)}<div><h2>${esc(a[0])}</h2><p>La carte de tout le monde</p></div></article><article class="face non">${J.photo(b)}<div><h2>${esc(b[0])}</h2><p>La carte de ${esc(noms[imp])}</p></div></article></div>
              <ol class="bilan">${noms.slice().sort((x, y) => scores[y] - scores[x]).map(x => `<li><span>${esc(x)}</span><b>${scores[x]}</b></li>`).join('')}</ol>`, rejouer: () => lancer(noms), libelle: 'Manche suivante' });
        };
        passe(0);
      };
      J.joueurs({ min: 3, max: 8, mot: 'joueur', plus: () => J.radios('niv', 'Quels rappeurs ?', [['connus', 'Les plus connus'], ['tous', 'Tout le monde']], nivImp), lancer(noms) { nivImp = J.lu('niv') || nivImp; lancer(noms); } });
    }, this.ouvrir.bind(this));
  } });

// ---- blind test en équipe ----
const TOUCHES = ['a', 'p', 'v', 'm'];
let nbSons = '10', quiEquipe = '', touche = null;
addEventListener('keydown', e => { if (touche && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|SELECT)$/.test(e.target.tagName)) touche(e.key.toLowerCase(), e); });
addEventListener('hashchange', () => { touche = null; });
J.ajouter({ id: 'buzzer', nom: 'Blind test en équipe', deco: 'BUZZ', infos: 'Le son démarre, la première équipe qui buzze répond à voix haute.', meta: '🎧 Avec le son · 2 à 4 équipes · 10 min',
  regle: 'Le son part, la première équipe qui buzze l’arrête et répond à voix haute. 2 points pour le titre et l’artiste, 1 pour un seul des deux.',
  ouvrir() {
    J.avec(J.charger('sons'), ([D]) => {
      const lancer = noms => { touche = null; J.avec(J.extraits(J.tirage(D, +nbSons + 5, quiEquipe, true)), l => l.length < 5 ? J.rate('Les extraits d’Apple Music ne répondent pas. Réessaie dans un instant.', () => lancer(noms)) : partie(noms, J.melange(l).slice(0, +nbSons)), () => lancer(noms)); };
      function partie(noms, l) {
        const pts = noms.map(() => 0), lignes = [];
        let i = 0;
        const tableau = () => `<div class="scores">${noms.map((n, k) => `<span style="--c:${J.couleur(k)}">${esc(n)} <b>${pts[k]}</b></span>`).join('')}</div>`;
        const pose = () => {
          const e = l[i], bloques = new Set(); let etat = 'pret', qui = -1, barre = 0; // etat : pret, joue, fini
          J.prepare(e.url);
          const dessine = msg => {
            const joue = etat === 'joue';
            vue(`<p class="round"><b>Son ${i + 1} sur ${l.length}</b></p>${tableau()}
              ${qui >= 0 ? `<div class="buzze" style="--c:${J.couleur(qui)}" role="status"><b>${esc(noms[qui])}</b><span>répond à voix haute</span></div><div class="actions"><button class="btn" data-a="reponse" data-focus>Montrer la réponse</button>${bloques.size < noms.length - 1 ? '<button class="ghost" data-a="relance">Ne sait pas, on relance</button>' : ''}</div>`
              : `<div class="lecteur"><button class="btn ecoute" data-a="lance"${joue ? ' disabled' : ''}>${joue ? '♪ Ça joue…' : etat === 'fini' ? '▶ Rejouer' : '▶ Lancer le son'}</button><div class="piste" aria-hidden="true"><i></i></div></div>
                <div class="buzzers">${noms.map((n, k) => `<button class="buzzer" style="--c:${J.couleur(k)}" data-a="buzz" data-v="${k}"${etat === 'pret' || bloques.has(k) ? ' disabled' : ''}>${esc(n)}<kbd aria-hidden="true">${TOUCHES[k].toUpperCase()}</kbd></button>`).join('')}</div>
                <p class="verdict" role="status">${esc(msg || '')}</p>${etat !== 'pret' ? '<p class="tools"><button class="lien" data-a="reponse">Personne ne trouve, montrer la réponse</button></p>' : ''}`}`, {
              lance() { etat = 'joue'; dessine(); ecoute(); }, buzz: k => buzz(+k), reponse, relance() { bloques.add(qui); qui = -1; dessine('Les autres peuvent encore buzzer.'); suis(); if (etat === 'joue') J.reprendre(); } });
          };
          const ecoute = () => { J.joue(e.url, 29.5, t => { barre = t; suis(); }, err => { etat = err ? 'pret' : 'fini'; if (qui < 0) dessine(err ? 'Le son n’a pas démarré : relance-le.' : 'Fin de l’extrait. Vous pouvez encore buzzer ou le rejouer.'); }); };
          const suis = () => { const b = J.scene().querySelector('.piste i'); if (b) b.style.width = barre / .3 + '%'; };
          const buzz = k => { if (etat === 'pret' || qui >= 0 || k >= noms.length || bloques.has(k)) return; qui = k; J.pause(); dessine(); };
          touche = (t, ev) => { const k = TOUCHES.indexOf(t); if (k >= 0 && k < noms.length) { ev.preventDefault(); buzz(k); } };
          const reponse = () => {
            touche = null; J.joue(e.url, 30);
            const donne = n => { if (qui >= 0) pts[qui] += n; lignes.push([n > 0, `${e.s[0]} · ${e.s[1]}`, n > 0 ? `${noms[qui]} +${n}` : 'personne']); J.silence(); i++; if (i < l.length) pose(); else termine(); };
            vue(`<p class="round"><b>Son ${i + 1} sur ${l.length}</b></p>${tableau()}${J.fiche(e)}${qui >= 0 ? `<h2 class="sec small">${esc(noms[qui])} avait trouvé…</h2><div class="actions"><button class="btn" data-a="donne" data-v="2">Titre et artiste (+2)</button><button class="ghost" data-a="donne" data-v="1">Un seul des deux (+1)</button><button class="ghost" data-a="donne" data-v="0">Rien</button></div>` : `<div class="actions"><button class="btn" data-a="donne" data-v="0" data-focus>Suivant</button></div>`}`, { donne: n => donne(+n) });
          };
          dessine();
        };
        const termine = () => {
          const max = Math.max(...pts), g = noms.filter((_, k) => pts[k] === max);
          J.fin({ titre: g.length === 1 ? `${g[0]} gagne` : 'Égalité', corps: tableau(), lignes, rejouer: () => lancer(noms), libelle: 'La revanche' });
        };
        pose();
      }
      J.joueurs({ min: 2, max: 4, mot: 'équipe', plus: () => J.radios('nb', 'Combien de sons ?', [['10', '10'], ['15', '15'], ['20', '20']], nbSons) + J.menuArtistes(D, quiEquipe) + '<p class="note">Au clavier, les buzzers sont A, P, V et M. Au téléphone, touchez la couleur de votre équipe.</p>',
        lancer(noms) { nbSons = J.lu('nb') || nbSons; quiEquipe = J.lu('qui'); lancer(noms); } });
    }, this.ouvrir.bind(this));
  } });

J.demarrer();
})();
