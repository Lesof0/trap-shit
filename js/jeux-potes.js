/* Trap-Shit : mini-jeux, autour du même écran : ton équipe, l'imposteur, blind test en équipe. */
(function () {
'use strict';
const J = window.MJ, esc = J.esc, vue = J.vue;

// ---- ton équipe (les règles sont dans js/jeux-multi.js) ----
let mode = 'prix', argent = '100', taille = '5';
J.ajouter({ id: 'equipe', nom: 'Ton équipe à 15 €', deco: '15€', infos: 'À prix fixes ou aux enchères entre potes : chacun monte son équipe de rappeurs avec le même budget.', meta: '1 à 6 joueurs · en ligne · 5 à 15 min',
  regle: 'Tout le monde a le même budget. À la fin, chacun défend son équipe.',
  ouvrir() {
    const carte = (v, t, d) => `<label class="mode"><input type="radio" name="mode" value="${v}"${mode === v ? ' checked' : ''}><b>${t}</b><span>${d}</span></label>`;
    const ici = () => J.joueurs({ min: 1, max: 6, mot: 'joueur', plus: () => `<fieldset class="modes"><legend>Comment on joue ?</legend>${carte('prix', 'Prix fixes', '15 € chacun, des rappeurs de 1 à 5 €. Seul ou à plusieurs.')}${carte('encheres', 'Enchères', 'Les rappeurs arrivent un par un, le plus offrant l’emporte. À partir de 2.')}</fieldset>
      <div class="si-encheres">${J.radios('argent', 'Combien chacun ?', [['50', '50 €'], ['100', '100 €'], ['200', '200 €']], argent)}${J.radios('taille', 'Combien de rappeurs par équipe ?', [['3', '3'], ['5', '5']], taille)}<p class="note">À 5 ou 6 joueurs, prenez 3 rappeurs pour que ça reste court.</p></div>`,
      lancer(noms) { mode = J.lu('mode') || mode; argent = J.lu('argent') || argent; taille = J.lu('taille') || taille; if (mode === 'encheres' && noms.length < 2) return 'Aux enchères, il faut être au moins 2 : ajoute un joueur.'; SALON.surPlace('equipe', noms, { mode, argent, taille }); } });
    J.facons([['Même écran', 'Seul, ou à plusieurs autour de cet appareil.', ici], ['En ligne', 'De 2 à 6, chacun sur son téléphone.', () => SALON.creer('equipe')]]);
  } });

// ---- l'imposteur ----
let nivImp = 'connus';
// deux rappeurs qui se ressemblent : même époque, et si possible même coin et même taille de public
J.duoImposteur = (R, niv) => {
  const l = R.filter(p => p[1] >= (niv === 'connus' ? 900 : 150)), a = l[J.alea(l.length)];
  const proche = J.melange(l.filter(p => p !== a && p[3] === a[3])).map(p => [(p[4] === a[4] ? 0 : 1) + Math.abs(Math.log(p[1] / a[1])), p]).sort((x, y) => x[0] - y[0]).slice(0, 6);
  return [a, proche[J.alea(proche.length)][1]];
};
J.ajouter({ id: 'imposteur', nom: 'L’imposteur', deco: '?!', infos: 'Vous avez tous le même rappeur sur votre carte, sauf un. À vous de le trouver.', meta: '3 à 8 joueurs · en ligne · 5 min',
  regle: 'Chacun regarde sa carte en secret. Tout le monde a le même rappeur, sauf un : l’imposteur, qui ne sait pas que c’est lui.',
  ouvrir() {
    const ici = () => J.avec(J.charger('rappeurs'), ([R]) => {
      const scores = Object.create(null);
      const lancer = noms => {
        noms.forEach(n => { scores[n] = scores[n] || 0; });
        const [a, b] = J.duoImposteur(R, nivImp);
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
    }, ici);
    J.facons([['Un seul téléphone', 'Vous êtes ensemble, le téléphone passe de main en main.', ici], ['En ligne', 'Chacun voit sa carte sur son téléphone et écrit ses mots.', () => SALON.creer('imposteur')]]);
  } });

// ---- blind test en équipe ----
const TOUCHES = ['a', 'p', 'v', 'm'];
let nbSons = '10', quiEquipe = '', touche = null;
addEventListener('keydown', e => { if (touche && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|SELECT)$/.test(e.target.tagName)) touche(e.key.toLowerCase(), e); });
addEventListener('hashchange', () => { touche = null; });
J.ajouter({ id: 'buzzer', nom: 'Blind test en équipe', deco: 'BUZZ', infos: 'Le son démarre, la première équipe qui buzze répond à voix haute.', meta: '🎧 Avec le son · 2 à 8 joueurs · en ligne · 10 min',
  regle: 'Le son part, la première équipe qui buzze l’arrête et répond à voix haute. 2 points pour le titre et l’artiste, 1 pour un seul des deux.',
  ouvrir() {
    const ici = () => J.avec(J.charger('sons'), ([D]) => {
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
    }, ici);
    J.facons([['Même écran', 'Vous êtes ensemble et vous répondez à voix haute.', ici], ['En ligne', 'Le son part chez chacun, et chacun a son buzzer.', () => SALON.creer('buzzer')]]);
  } });
})();
