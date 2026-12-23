/* Trap-Shit : mini-jeux : top 5 à l'aveugle (sons, albums, rappeurs), blind test, émojis, 3 indices. */
(function () {
'use strict';
const J = window.MJ, esc = J.esc, vue = J.vue;

// ---- top 5 à l'aveugle ----
// « tirer » donne les 5 choses à placer : [{ t, s, img }]
function aveugle(items, rejouer) {
  const places = Array(5).fill(null);
  let i = 0;
  const ligne = x => `${x.img || ''}<span><b>${esc(x.t)}</b>${x.s ? `<small>${esc(x.s)}</small>` : ''}</span>`;
  function dessine() {
    const x = items[i];
    vue(`<div class="tirage carte" role="status"><small>${i + 1} sur 5</small>${x.img || ''}<b>${esc(x.t)}</b><span>${esc(x.s || '')}</span></div>
      <ol class="rangs">${places.map((p, n) => `<li>${p ? `<div class="rang pris">${ligne(p)}</div>` : `<button class="rang" data-a="place" data-v="${n}" aria-label="Mettre ${esc(x.t)} à la place ${n + 1}">Mettre ici</button>`}</li>`).join('')}</ol>`, {
      place(n) { places[+n] = x; i++; if (i < 5) dessine(); else termine(); } });
  }
  function termine() {
    J.fin({ titre: 'Ton top 5', corps: `<ol class="rangs finis">${places.map(p => `<li><div class="rang pris">${ligne(p)}</div></li>`).join('')}</ol><p class="note">Assumé ? Passe l’écran à un pote : il aura un autre tirage.</p>`, rejouer });
  }
  dessine();
}

let reglTop = { quoi: 'sons', qui: '' };
J.ajouter({ id: 'top5', nom: 'Top 5 à l’aveugle', deco: '1-5', infos: '5 sons ou 5 albums tombent un par un. Tu les places sans savoir ce qui arrive après.', meta: 'Seul ou à plusieurs · 1 min',
  regle: 'Cinq sons (ou albums) sortent un par un. Tu donnes une place à chacun avant de voir le suivant, sans retour en arrière.',
  ouvrir() {
    J.avec(J.charger('sons'), ([D]) => {
      const albumsDe = q => D.albums.filter(a => q === '' || a[3] === +q);
      const lancer = () => {
        const { quoi, qui } = reglTop;
        const l = quoi === 'sons' ? J.tirage(D, 5, qui).map(s => ({ t: s[0], s: s[1] + (s[2] ? ' · ' + s[2] : '') }))
          : J.melange(albumsDe(qui)).slice(0, 5).map(a => ({ t: a[0], s: a[1] + ' · ' + a[2] }));
        aveugle(l, lancer);
      };
      const reglages = () => {
        vue(`<form class="panel dl">${J.radios('quoi', 'Tu classes quoi ?', [['sons', '5 sons'], ['albums', '5 albums']], reglTop.quoi)}${J.menuArtistes(D, reglTop.qui)}<p class="err" role="alert"></p><div class="dact"><button class="primary">Jouer</button></div></form>`);
        J.scene().querySelector('form').addEventListener('submit', e => {
          e.preventDefault(); reglTop = { quoi: J.lu('quoi'), qui: J.lu('qui') };
          if (reglTop.quoi === 'albums' && albumsDe(reglTop.qui).length < 5) { J.scene().querySelector('.err').textContent = `${D.artistes[+reglTop.qui]} n’a pas 5 albums ici : prends « Tous les artistes » ou 5 sons.`; return; }
          lancer();
        });
      };
      reglages();
    }, this.ouvrir.bind(this));
  } });

let epoque = '0';
J.ajouter({ id: 'top5-rappeurs', nom: 'Top 5 rappeurs', deco: 'TOP', infos: 'Pareil avec 5 rappeurs : tu les classes un par un, à l’aveugle.', meta: 'Seul ou à plusieurs · 1 min',
  regle: 'Cinq rappeurs sortent un par un. Tu donnes une place à chacun avant de voir le suivant, sans retour en arrière.',
  ouvrir() {
    J.avec(J.charger('rappeurs'), ([R]) => {
      const lancer = () => aveugle(J.melange(R.filter(p => p[1] >= 200 && (epoque === '0' || p[3] === +epoque))).slice(0, 5).map(p => ({ t: p[0], s: p[5] || REGIONS[p[4]] || '', img: J.photo(p) })), lancer);
      vue(`<form class="panel dl">${J.radios('epoque', 'Quels rappeurs ?', [['0', 'Tous'], ['1', 'Les anciens'], ['2', 'Années 2010'], ['3', 'Nouvelle école']], epoque)}<div class="dact"><button class="primary">Jouer</button></div></form>`);
      J.scene().querySelector('form').addEventListener('submit', e => { e.preventDefault(); epoque = J.lu('epoque'); lancer(); });
    }, this.ouvrir.bind(this));
  } });

// ---- moteur de quiz : des questions à plusieurs essais, qui rapportent de moins en moins ----
// q : { corps(niveau) → html, juste(item), solution (html), texte (pour le bilan), choix(niveau) → 4 propositions ou rien, monte(), revele() }
function quiz({ cle, questions, points, liste, label, aide, passe, unite, rejouer }) {
  let i = 0, niv = 0, score = 0;
  const lignes = [], total = questions.length, max = total * points[0];
  function pose() {
    const q = questions[i]; niv = 0;
    vue(`<p class="round"><b>Question ${i + 1} sur ${total}</b><span>${J.pluriel(score, 'point')}</span></p><div id="q-corps"></div><p class="verdict" role="status"></p><div id="q-champ"></div><p class="tools" id="q-outils"></p>`, {
      passe() { suite(''); }, choix(n) { propose(q.props[+n]); }, ...(q.actions ? q.actions(() => niv) : {}) });
    montre(); champ();
    if (q.monte) q.monte();
  }
  const $ = s => J.scene().querySelector(s);
  function champ() {
    const q = questions[i], c = q.choix && q.choix(niv);
    if (c) { q.props = c; $('#q-champ').innerHTML = `<div class="props">${c.map((x, n) => `<button class="ghost" data-a="choix" data-v="${n}">${esc(x.t)}</button>`).join('')}</div>`; }
    else if (!$('#champ')) J.champ($('#q-champ'), liste, { label, aide, quand: propose });
  }
  function montre() {
    $('#q-corps').innerHTML = questions[i].corps(niv);
    $('#q-outils').innerHTML = `<button class="lien" data-a="passe">${esc(niv < points.length - 1 ? passe(niv + 1) : 'Donner la réponse')}</button><span class="note" style="margin:0">Bonne réponse maintenant : ${J.pluriel(points[niv], 'point')}</span>`;
  }
  function propose(x) { if (questions[i].juste(x)) resultat(points[niv]); else suite(`Non, ce n’est pas « ${x.t} ».`); }
  function suite(msg) {
    if (niv === points.length - 1) { resultat(0, msg); return; }
    niv++; montre(); champ(); $('.verdict').textContent = msg;
    if (questions[i].change) questions[i].change(niv);
  }
  function resultat(p, msg) {
    const q = questions[i]; score += p; lignes.push([p > 0, q.texte, p ? '+' + p : '0']); i++;
    vue(`<p class="round"><b>Question ${i} sur ${total}</b><span>${J.pluriel(score, 'point')}</span></p><p class="verdict ${p ? 'oui' : 'non'}" role="status">${p ? `Bien vu, +${p}` : `${msg ? esc(msg) + ' ' : ''}C’était :`}</p>${q.solution}
      <div class="actions"><button class="btn" data-a="suivant" data-focus>${i < total ? 'Suivant' : 'Voir mon score'}</button></div>`, {
      suivant() { J.silence(); if (i < total) pose(); else J.fin({ titre: `${score} sur ${max}`, texte: score >= max * .8 ? 'Très gros niveau.' : score >= max * .5 ? 'Solide.' : score >= max * .25 ? 'Peut mieux faire.' : 'Faut réviser tes classiques.', cle, score, unite, lignes, rejouer }); } });
    if (q.revele) q.revele();
  }
  pose();
}

// ---- blind test ----
const DUREES = [.1, .5, 1, 3, 5, 10], sec = n => String(DUREES[n]).replace('.', ',') + ' s';
// la barre : une case de même largeur par durée ; où en est-on (en %) après t secondes ?
const avancee = t => { const k = DUREES.findIndex(d => t <= d), n = k < 0 ? DUREES.length - 1 : k, d = n ? DUREES[n - 1] : 0; return Math.min(1, (n + (t - d) / (DUREES[n] - d)) / DUREES.length) * 100; };
let quiBlind = '';
J.ajouter({ id: 'blind', nom: 'Blind test', deco: '0,1 s', infos: 'Un dixième de seconde pour trouver le son. Tu bloques ? Tu en écoutes un peu plus, jusqu’à 10 secondes.', meta: '🎧 Avec le son · 10 sons · 5 min',
  regle: 'Écoute 0,1 seconde et trouve le titre. Tu bloques ? Écoute 0,5, 1, 3, 5 puis 10 secondes, mais ça rapporte moins.',
  ouvrir() {
    J.avec(J.charger('sons'), ([D]) => {
      const liste = D.sons.map((s, n) => ({ t: s[0], s: s[1], n }));
      const lancer = () => J.avec(J.extraits(J.tirage(D, 16, quiBlind, true)), l => {
        if (l.length < 5) return J.rate('Les extraits d’Apple Music ne répondent pas. Réessaie dans un instant.', lancer);
        quiz({ cle: 'blind', points: [6, 5, 4, 3, 2, 1], liste, label: 'C’est quel son ?', aide: 'Écris le titre', rejouer: lancer, passe: n => `Écouter ${sec(n)}`,
          questions: J.melange(l.slice(0, 10)).map(e => {
            const cherche = J.plat(e.s[0]), ecoute = n => {
              const b = J.scene().querySelector('.ecoute'), barre = J.scene().querySelector('.piste i'); if (!b) return;
              b.setAttribute('aria-pressed', 'true');
              J.joue(e.url, DUREES[n], t => { barre.style.width = avancee(t) + '%'; }, err => { b.setAttribute('aria-pressed', 'false'); barre.style.width = '0'; if (err) J.scene().querySelector('.verdict').textContent = 'Le son n’a pas démarré : touche « Écouter » une nouvelle fois.'; });
            };
            return { texte: `${e.s[0]} · ${e.s[1]}`, solution: J.fiche(e), juste: it => it.t === e.s[0] || J.plat(it.t) === cherche && D.sons[it.n][5].some(a => e.s[5].includes(a)),
              corps: n => `<div class="lecteur"><button class="btn ecoute" data-a="ecoute" aria-pressed="false">▶ Écouter ${sec(n)}</button><div class="piste" aria-hidden="true"><i></i>${DUREES.map((_, k) => `<span class="${k <= n ? 'on' : ''}" style="left:${k * 100 / DUREES.length}%;width:${100 / DUREES.length}%">${sec(k)}</span>`).join('')}</div></div>`,
              actions: niv => ({ ecoute() { ecoute(niv()); } }), monte() { J.prepare(e.url); }, change: ecoute, revele() { J.joue(e.url, 30); } };
          }) });
      }, lancer);
      vue(`<form class="panel dl">${J.menuArtistes(D, quiBlind)}<p class="note">Monte le son : 0,1 seconde, ça passe vite, mais tu peux réécouter autant que tu veux. Les extraits viennent d’Apple Music, sans compte à créer.</p><div class="dact"><button class="primary">Jouer</button></div></form>`);
      J.scene().querySelector('form').addEventListener('submit', e => { e.preventDefault(); quiBlind = J.lu('qui'); lancer(); });
    }, this.ouvrir.bind(this));
  } });

// ---- titres en émojis ----
J.ajouter({ id: 'emojis', nom: 'Quiz émojis', deco: '😎', infos: 'Un son ou un album écrit en émojis : retrouve le titre.', meta: '10 énigmes · 4 min',
  regle: 'Chaque suite d’émojis cache un titre de son ou d’album. Un indice te donne le rappeur, le suivant 4 propositions.',
  ouvrir() {
    J.avec(J.charger('emojis', 'sons'), ([E, D]) => {
      const vus = new Set(), liste = [];
      [...E.map(e => [e[1], e[2]]), ...D.sons, ...D.albums].forEach(s => { const k = J.plat(s[0]); if (k && !vus.has(k)) { vus.add(k); liste.push({ t: s[0] }); } });
      liste.sort((a, b) => a.t.localeCompare(b.t, 'fr')); // sinon les énigmes sortiraient en premier
      let faits = new Set();
      const lancer = () => {
        let l = E.filter(e => !faits.has(e[1])); if (l.length < 10) { faits = new Set(); l = E; }
        const choisis = J.melange(l).slice(0, 10); choisis.forEach(e => faits.add(e[1]));
        quiz({ cle: 'emojis', points: [3, 2, 1], liste, label: 'Quel titre ?', aide: 'Écris le titre', rejouer: lancer, passe: n => n === 1 ? 'Indice : le rappeur' : 'Voir 4 propositions',
          questions: choisis.map(e => {
            const props = J.melange([e, ...J.melange(E.filter(x => x !== e && x[3] === e[3])).slice(0, 3)]).map(x => ({ t: x[1] })), k = J.plat(e[1]);
            return { texte: `${e[0]}  ${e[1]}`, juste: x => J.plat(x.t) === k, choix: n => n === 2 ? props : null,
              solution: `<div class="fiche"><p class="emo petit" aria-hidden="true">${esc(e[0])}</p><div><b>${esc(e[1])}</b><span>${esc(e[2])}</span></div></div>`,
              corps: n => `<div class="tirage carte"><small>${e[3] ? 'Un album' : 'Un son'}</small><p class="emo" role="img" aria-label="Énigme en émojis : ${esc(e[0])}">${esc(e[0])}</p><span>${n ? 'De ' + esc(e[2]) : '&nbsp;'}</span></div>` };
          }) });
      };
      lancer();
    }, this.ouvrir.bind(this));
  } });

// ---- 3 indices ----
const EPOQUES = { 1: 'Percée avant 2010', 2: 'Percée dans les années 2010', 3: 'Percée vers 2020 ou après' };
const REGIONS = { P: 'Île-de-France', M: 'Sud de la France', R: 'Hors Île-de-France', B: 'Belgique ou Suisse' };
let niveau = 'connus';
J.ajouter({ id: 'indices', nom: 'Qui est-ce ?', deco: '???', infos: '3 indices pour trouver le rappeur : d’où il vient, avec qui il a posé, ses titres.', meta: '10 rappeurs · 4 min',
  regle: 'Trouve le rappeur, la rappeuse ou le groupe. Chaque indice de plus rapporte un point de moins.',
  ouvrir() {
    J.avec(J.charger('rappeurs', 'feats'), ([R, F]) => {
      const num = new Map(F.noms.map((n, i) => [J.plat(n), i])), connus = new Set(F.depart), voisins = {};
      for (let i = 0; i < F.liens.length; i += 3) { const [a, b] = [F.liens[i], F.liens[i + 1]]; (voisins[a] = voisins[a] || []).push(b); (voisins[b] = voisins[b] || []).push(a); }
      const feats = p => (voisins[num.get(J.plat(p[0]))] || []).filter(v => connus.has(v));
      const possibles = R.filter(p => p[6].length > 2 && feats(p).length > 2), liste = R.map(p => ({ t: p[0] })).sort((a, b) => a.t.localeCompare(b.t, 'fr'));
      const lancer = () => quiz({ cle: 'indices', points: [3, 2, 1], liste, label: 'C’est qui ?', aide: 'Écris un nom', rejouer: lancer, passe: n => n === 1 ? 'Deuxième indice' : 'Dernier indice',
        questions: J.melange(possibles.filter(p => niveau === 'tous' || p[1] >= 500)).slice(0, 10).map(p => {
          const avec = J.melange(feats(p)).slice(0, 3).map(v => F.noms[v]).join(', '), k = J.plat(p[0]);
          const ind = [['Son coin et son époque', `${p[5] || REGIONS[p[4]] || 'France'} · ${EPOQUES[p[3]].toLowerCase()}`], ['A fait un son avec', avec], ['Ses titres', p[6].slice(0, 3).join(', ')]];
          return { texte: p[0], juste: x => J.plat(x.t) === k, solution: `<div class="fiche">${J.photo(p)}<div><b>${esc(p[0])}</b><span>${esc(p[5] || REGIONS[p[4]] || '')}</span></div></div>`,
            corps: n => `<ol class="indices">${ind.map(([t, x], m) => m <= n ? `<li><small>${t}</small>${esc(x)}</li>` : `<li class="cache"><small>Indice ${m + 1}</small>…</li>`).join('')}</ol>` };
        }) });
      vue(`<form class="panel dl">${J.radios('niveau', 'Quel niveau ?', [['connus', 'Les plus connus'], ['tous', 'Tout le monde']], niveau)}<div class="dact"><button class="primary">Jouer</button></div></form>`);
      J.scene().querySelector('form').addEventListener('submit', e => { e.preventDefault(); niveau = J.lu('niveau'); lancer(); });
    }, this.ouvrir.bind(this));
  } });
})();
