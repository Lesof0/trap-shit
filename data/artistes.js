/* Les cartes de l'accueil, dans l'ordre d'affichage.
   « fichier » : le fichier de données de l'artiste. Sans fichier, la carte s'affiche « Bientôt ».
   « concept: true » : carte rangée avec les concepts, au-dessus des artistes.
   « albums: false » : pas d'album à tirer au sort pour le mini-tournoi.
   Pour ajouter un artiste : copier data/huntrill.js (ou data/projets-2026.js pour classer des albums), le remplir, puis l'ajouter ici. */
APPRAP.ARTISTES = [
  { id: 'huntrill', nom: 'Huntrill', infos: '67 sons depuis 2022 · solos et feats', fichier: 'data/huntrill.js?v=9' },
  { id: 'projets-2026', nom: 'Projets 2026', infos: '862 albums, mixtapes et EP sortis cette année', fichier: 'data/projets-2026.js?v=2', albums: false, concept: true },
  { id: 'booba', nom: 'Booba', infos: '321 sons de 1996 à 2026 · solos, feats et Lunatic', fichier: 'data/booba.js?v=5' },
  { id: 'damso', nom: 'Damso', infos: '166 sons de 2012 à 2025 · solos et feats', fichier: 'data/damso.js?v=5' },
  { id: 'luv-resval', nom: 'Luv Resval', infos: '141 sons de 2014 à 2026 · solos et feats', fichier: 'data/luv-resval.js?v=5' },
  { id: 'jolagreen23', nom: 'Jolagreen23', infos: '145 sons de 2021 à 2026 · solos et feats', fichier: 'data/jolagreen23.js?v=5' },
  { id: 'deen-burbigo', nom: 'Deen Burbigo', infos: '113 sons de 2011 à 2025 · solos et feats', fichier: 'data/deen-burbigo.js?v=5' },
  { id: 'hamza', nom: 'Hamza', infos: '243 sons de 2015 à 2026 · solos et feats', fichier: 'data/hamza.js?v=3' },
  { id: 'freeze-corleone', nom: 'Freeze Corleone', infos: '195 sons de 2014 à 2026 · solos et feats', fichier: 'data/freeze-corleone.js?v=4' },
  { id: 'josman', nom: 'Josman', infos: '190 sons de 2014 à 2026 · solos et feats', fichier: 'data/josman.js?v=4' },
  { id: 'vald', nom: 'Vald', infos: '261 sons de 2012 à 2026 · solos et feats', fichier: 'data/vald.js?v=5' },
  { id: 'tiakola', nom: 'Tiakola', infos: '149 sons de 2019 à 2026 · solos et feats', fichier: 'data/tiakola.js?v=3' },
  { id: 'green-montana', nom: 'Green Montana', infos: '100 sons de 2018 à 2026 · solos et feats', fichier: 'data/green-montana.js?v=2' },
  { id: 'la-feve', nom: 'La Fève', infos: '259 sons de 2019 à 2026 · solos et feats', fichier: 'data/la-feve.js?v=5' },
  { id: 'dinos', nom: 'Dinos', infos: '214 sons de 2013 à 2026 · solos et feats', fichier: 'data/dinos.js?v=5' },
  { id: 'niska', nom: 'Niska', infos: '219 sons de 2012 à 2026 · solos et feats', fichier: 'data/niska.js?v=4' },
  { id: 'sch', nom: 'SCH', infos: '224 sons de 2015 à 2026 · solos et feats', fichier: 'data/sch.js?v=3' },
  { id: 'alpha-wann', nom: 'Alpha Wann', infos: '160 sons de 2011 à 2026 · solos et feats', fichier: 'data/alpha-wann.js?v=4' },
  { id: 'kaaris', nom: 'Kaaris', infos: '272 sons de 2009 à 2026 · solos et feats', fichier: 'data/kaaris.js?v=3' },
  { id: 'pnl', nom: 'PNL', infos: '73 sons de 2015 à 2023 · solos et feats', fichier: 'data/pnl.js?v=2' },
  { id: 'zola', nom: 'Zola', infos: '96 sons de 2017 à 2026 · solos et feats', fichier: 'data/zola.js?v=4' }
];
