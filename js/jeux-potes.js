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
// les duos sont choisis à la main (data/jeux-duos.js) : les mêmes mots doivent pouvoir marcher pour les deux
const duosVus = new Set(); // pas deux fois le même duo tant que les autres ne sont pas passés
let dernierDuo = [];       // ni le même rappeur deux manches de suite
J.duoImposteur = (R, duos, niv) => {
  const qui = n => R.find(p => p[0] === n), l = duos.map(d => [qui(d[0]), qui(d[1])]).filter(([a, b]) => a && b && (niv === 'tous' || Math.min(a[1], b[1]) >= 600));
  let reste = l.filter(([a, b]) => !duosVus.has(a[0] + b[0]));
  if (!reste.length) { l.forEach(([a, b]) => duosVus.delete(a[0] + b[0])); reste = l; }
  const neufs = reste.filter(d => !d.some(p => dernierDuo.includes(p))), choix = neufs.length ? neufs : reste;
  dernierDuo = choix[J.alea(choix.length)];
  duosVus.add(dernierDuo[0][0] + dernierDuo[1][0]);
  return J.melange(dernierDuo);
};
J.enCommun = (duos, a, b) => { const d = duos.find(x => x.includes(a[0]) && x.includes(b[0])); return d ? `<p class="commun"><b>Le quiproquo</b>${esc(d[2])}</p>` : ''; };
J.ajouter({ id: 'imposteur', nom: 'L’imposteur', deco: '?!', infos: 'Vous avez tous le même rappeur sur votre carte, sauf un. À vous de le trouver, mais attention aux quiproquos.', meta: '3 à 8 joueurs · en ligne · 5 min',
  regle: 'Chacun regarde sa carte en secret. Tout le monde a le même rappeur, sauf un : l’imposteur. Il a un autre rappeur, et il ne sait pas que c’est lui. Attention : le même mot peut marcher pour les deux.',
  ouvrir() {
    const ici = () => J.avec(J.charger('rappeurs', 'duos'), ([R, duos]) => {
      const scores = Object.create(null);
      const lancer = noms => {
        noms.forEach(n => { scores[n] = scores[n] || 0; });
        const [a, b] = J.duoImposteur(R, duos, nivImp);
        const imp = J.alea(noms.length), debut = J.alea(noms.length), carte = i => i === imp ? b : a;
        const passe = i => vue(`<div class="secret" style="--c:${J.couleur(i)}"><p>Passe le téléphone à</p><h2>${esc(noms[i])}</h2><button class="btn" data-a="voir" data-focus>Voir ma carte</button><p class="note">Les autres ne regardent pas.</p></div>`, { voir() { montre(i); } });
        const montre = i => { const p = carte(i); vue(`<div class="secret" style="--c:${J.couleur(i)}"><p>${esc(noms[i])}, ta carte :</p>${J.photo(p)}<h2 role="status">${esc(p[0])}</h2><button class="btn" data-a="cache" data-focus>Vu, je cache</button></div>`, { cache() { if (i < noms.length - 1) passe(i + 1); else discute(); } }); };
        const discute = () => vue(`<div class="panel"><h3>À vous</h3><ol class="etapes"><li><b>${esc(noms[debut])}</b> commence, puis on tourne : chacun dit un seul mot sur son rappeur, sans dire son nom.</li><li>Faites deux tours. Trop précis, tu aides l’imposteur. Trop vague, on te soupçonne.</li><li>Discutez, puis votez pour celui qui a l’air d’avoir un autre rappeur.</li></ol></div>
          <h2 class="sec small">Qui est l’imposteur ?</h2><div class="votes">${noms.map((n, i) => `<button class="ghost" data-a="accuse" data-v="${i}" style="--c:${J.couleur(i)}">${esc(n)}</button>`).join('')}</div>`, { accuse(n) { revele(+n); } });
        const revele = n => {
          const ok = n === imp; noms.forEach((x, i) => { if (ok ? i !== imp : i === imp) scores[x] += ok ? 1 : 2; });
          J.fin({ titre: ok ? 'Démasqué !' : 'Raté !', texte: ok ? `${noms[imp]} était l’imposteur. Un point pour tous les autres.` : `${noms[n]} n’y était pour rien : l’imposteur, c’était ${noms[imp]}. Deux points pour l’imposteur.`,
            corps: `<div class="faces deux"><article class="face oui">${J.photo(a)}<div><h2>${esc(a[0])}</h2><p>La carte de tout le monde</p></div></article><article class="face non">${J.photo(b)}<div><h2>${esc(b[0])}</h2><p>La carte de ${esc(noms[imp])}</p></div></article></div>${J.enCommun(duos, a, b)}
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
// règles communes aux deux versions : peu de temps pour répondre, un point pour le titre, un point pour l'artiste
J.REPONSE = 10; J.ENCORE = 6; // secondes pour répondre ; au moins ça pour la deuxième moitié
// « e » : { titre, artiste }, ce qui est déjà trouvé. Un titre proposé ne montre jamais son artiste : ce serait donner la réponse.
J.reponses = (D, e) => {
  const deja = new Set(), deux = !e.titre && !e.artiste;
  return [...(e.artiste ? [] : D.artistes.map((t, n) => ({ t, s: deux ? 'artiste' : '', rep: ['artiste', n] }))),
    ...(e.titre ? [] : D.sons.map((s, n) => ({ t: s[0], s: deux ? 'titre' : '', rep: ['titre', n] })).filter(x => { const k = J.plat(x.t); return k && !deja.has(k) && deja.add(k); }))];
};
J.juge = (D, s, [quoi, n], e) => { // s : le bon son
  if (!['titre', 'artiste'].includes(quoi) || e[quoi] || !Number.isInteger(n)) return null;
  const texte = quoi === 'titre' ? (D.sons[n] || [])[0] : D.artistes[n];
  return texte ? { quoi, texte, bon: quoi === 'titre' ? J.plat(texte) === J.plat(s[0]) : s[5].includes(n) } : null;
};
J.question = e => e.artiste ? 'Et le titre ?' : e.titre ? 'Et l’artiste ?' : 'Le titre ou l’artiste ?';
J.indice = e => e.artiste ? 'Écris le titre' : e.titre ? 'Écris l’artiste' : 'Écris l’un des deux';
J.moitie = e => e.artiste || e.titre ? `<p class="moitie">${e.artiste ? 'Artiste' : 'Titre'} trouvé : <b>${esc(e.artiste || e.titre)}</b>. Il reste ${e.artiste ? 'le titre' : 'l’artiste'}, 1 point.</p>` : '';
J.totaux = (gains, nom) => [...gains.reduce((m, [k, n]) => m.set(k, (m.get(k) || 0) + n), new Map())].map(([k, n]) => `${nom(k)} +${n}`).join(', ');
addEventListener('keydown', e => { if (touche && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && (e.target.type === 'range' || !/^(INPUT|SELECT)$/.test(e.target.tagName))) touche(e.key.toLowerCase(), e); });
addEventListener('hashchange', () => { touche = null; });
J.ajouter({ id: 'buzzer', volume: true, nom: 'Blind test en équipe', deco: 'BUZZ', infos: 'Le son démarre, la première équipe qui buzze a 10 secondes pour répondre.', meta: '🎧 Avec le son · 2 à 8 joueurs · en ligne · 10 min',
  regle: `La première équipe qui buzze arrête le son et a ${J.REPONSE} secondes pour répondre. Un point pour le titre, un point pour l’artiste. Si c’est faux ou s’il en manque un, le son repart.`,
  ouvrir() {
    const ici = () => J.avec(J.charger('sons'), ([D]) => {
      const lancer = noms => { touche = null; J.avec(J.extraits(J.tirage(D, +nbSons + 5, quiEquipe, true)), l => l.length < 5 ? J.rate('Les extraits d’Apple Music ne répondent pas. Réessaie dans un instant.', () => lancer(noms)) : partie(noms, J.melange(l).slice(0, +nbSons)), () => lancer(noms)); };
      function partie(noms, l) {
        const pts = noms.map(() => 0), lignes = [];
        let i = 0;
        const tableau = () => `<div class="scores">${noms.map((n, k) => `<span style="--c:${J.couleur(k)}">${esc(n)} <b>${pts[k]}</b></span>`).join('')}</div>`;
        const pose = () => {
          const e = l[i], bloques = new Set(), gains = []; let etat = 'pret', qui = -1, barre = 0, finit = 0, demi = false, champ = null; const trouve = { titre: '', artiste: '' }; // etat : pret, joue, fini
          J.prepare(e.url);
          const dessine = msg => {
            const joue = etat === 'joue', actes = { lance() { etat = 'joue'; dessine(msg); ecoute(); }, buzz: k => buzz(+k), reponse, rien };
            const tete = `<p class="round"><b>Son ${i + 1} sur ${l.length}</b>${qui >= 0 ? ` <b class="chrono">${J.REPONSE} s</b>` : ''}</p>${tableau()}`;
            if (qui >= 0) {
              vue(`${tete}<div class="buzze" style="--c:${J.couleur(qui)}" role="status"><b>${esc(noms[qui])}</b><span>à vous de répondre</span></div><div id="q-moitie">${J.moitie(trouve)}</div><div id="q-champ"></div><p class="tools"><button class="lien" data-a="rien">On ne sait pas</button></p>`, actes);
              champ = J.champ(J.scene().querySelector('#q-champ'), J.reponses(D, trouve), { label: J.question(trouve), aide: J.indice(trouve), quand: x => repond(x.rep) }); champ.focus();
              return;
            }
            vue(`${tete}<div class="lecteur"><button class="btn ecoute" data-a="lance"${joue ? ' disabled' : ''}>${joue ? '♪ Ça joue…' : etat === 'fini' ? '▶ Rejouer' : '▶ Lancer le son'}</button><div class="piste" aria-hidden="true"><i></i></div></div>
              <div class="buzzers">${noms.map((n, k) => `<button class="buzzer" style="--c:${J.couleur(k)}" data-a="buzz" data-v="${k}"${etat === 'pret' || bloques.has(k) ? ' disabled' : ''}>${esc(n)}<kbd aria-hidden="true">${TOUCHES[k].toUpperCase()}</kbd></button>`).join('')}</div>
              ${J.moitie(trouve)}<p class="verdict" role="status">${esc(msg || '')}</p>${etat !== 'pret' ? '<p class="tools"><button class="lien" data-a="reponse">Personne ne trouve, montrer la réponse</button></p>' : ''}`, actes);
          };
          const ecoute = () => { J.joue(e.url, 29.5, t => { barre = t; suis(); }, err => { etat = err ? 'pret' : 'fini'; if (qui < 0) dessine(err ? 'Le son n’a pas démarré : relance-le.' : 'Fin de l’extrait. Vous pouvez encore buzzer ou le rejouer.'); }); };
          const suis = () => { const b = J.scene().querySelector('.piste i'); if (b) b.style.width = barre / .3 + '%'; };
          const buzz = k => {
            if (etat === 'pret' || qui >= 0 || k >= noms.length || bloques.has(k)) return;
            qui = k; demi = false; finit = Date.now() + J.REPONSE * 1000; J.pause(); dessine();
            const c = J.scene().querySelector('.chrono'), t = setInterval(() => {
              if (!c.isConnected) return clearInterval(t); // ils ont répondu, ou quitté le jeu
              const s = Math.ceil((finit - Date.now()) / 1000);
              if (s <= 0) { clearInterval(t); rien(); } else { c.textContent = s + ' s'; c.classList.toggle('vite', s <= 5); }
            }, 200);
          };
          const repart = msg => { qui = -1; dessine(msg); suis(); if (etat === 'joue') J.reprendre(); };
          const rate = msg => { bloques.add(qui); if (bloques.size >= noms.length) reponse(); else repart(msg); };
          const rien = () => demi ? repart('') : rate(`${noms[qui]} : pas trouvé.`); // la moitié déjà trouvée compte : l'équipe n'est pas bloquée
          const repond = rep => {
            const r = J.juge(D, e.s, rep, trouve); if (!r) return;
            if (!r.bon) return rate(`${noms[qui]} : « ${r.texte} », non.`);
            pts[qui]++; gains.push([qui, 1]); trouve[r.quoi] = r.texte;
            if (trouve.titre && trouve.artiste) return reponse();
            demi = true; finit = Math.max(finit, Date.now() + J.ENCORE * 1000); // la même équipe enchaîne sur l'autre moitié
            J.scene().querySelector('.scores').outerHTML = tableau(); J.scene().querySelector('#q-moitie').innerHTML = J.moitie(trouve);
            champ.change(J.reponses(D, trouve), J.question(trouve), J.indice(trouve));
          };
          touche = (t, ev) => { const k = TOUCHES.indexOf(t); if (k >= 0 && k < noms.length) { ev.preventDefault(); buzz(k); } };
          const reponse = () => {
            touche = null; J.joue(e.url, 30);
            const g = J.totaux(gains, k => noms[k]); lignes.push([gains.length, `${e.s[0]} · ${e.s[1]}`, g || 'personne']);
            vue(`<p class="round"><b>Son ${i + 1} sur ${l.length}</b></p>${tableau()}${J.fiche(e)}<p class="verdict ${g ? 'oui' : ''}" role="status">${esc(g || 'Personne n’a trouvé')}.</p><div class="actions"><button class="btn" data-a="suivant" data-focus>${i + 1 < l.length ? 'Son suivant' : 'Voir le résultat'}</button></div>`, { suivant() { J.silence(); i++; if (i < l.length) pose(); else termine(); } });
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
    J.facons([['Même écran', 'Vous êtes ensemble autour de cet appareil.', ici], ['En ligne', 'Le son part chez chacun, et chacun a son buzzer.', () => SALON.creer('buzzer')]]);
  } });
})();
