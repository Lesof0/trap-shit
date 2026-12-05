/* Données : Huntrill (solos et featurings où il est invité, depuis janvier 2022)

   Format d'un son, dans « sons » :
   [id, titre, crédit, type, projet, date (AAAA-MM-JJ ou AAAA), chemin Apple Music (après /album/), id vidéo YouTube]
   - id : court et unique, sans espace ni « | ».
   - type : une des clés de « types ».
   - la vidéo YouTube peut aussi être donnée dans « youtube » (id du son → id de la vidéo).
     Priorité au clip officiel, sinon le son officiel de la chaîne de l'artiste. */
(function () {
const HL="Hologram Lo' & Huntrill",H='Huntrill',B='LE BRUIT DE LA MACHINE À BILLETS',D25='2025-11-28',BS='BigSTRaat',SK='SKIIPACK',R2='REPLICA 2',NT='Nouvelle Trap 2',FS='Freestyles 2025 (YouTube)';
const A1='1852622654?i=',A2='1779980149?i=',A3='1743991689?i=',A4='1628920166?i=',A5='1658129293?i=';

APPRAP.ajouterArtiste({
id: 'huntrill',
nom: 'Huntrill',
depuis: 'janvier 2022',
sources: 'Genius, Deezer, Apple Music',
types: { s: 'Solo', g: 'Huntrill + invités', d: "Duo Hologram Lo'", f: 'Feat / collab' },

sons: [
['brokebaby','BROKEBABY','Dills Van Der Laan ft. Huntrill','f','Single','2022-01-25','brokebaby-feat-huntrill/1600757606?i=1600757608'],['europe','Europe Tour','Golden Boy Muj ft. VOV, Huntrill & Moula','f','Single','2022-05-31','europe-tour-feat-vov-huntrill-moula/1623657152?i=1623657153'],
['longue','longueDistance.',H,'s',BS,'2022-06-24','longuedistance/'+A4+'1628920168'],['passommeil','pasSommeil.',H,'s',BS,'2022-06-24','passommeil/'+A4+'1628920517'],['distrokid','distrokid.',H,'s',BS,'2022-06-24','distrokid/'+A4+'1628920522'],['addict','addict.',H,'s',BS,'2022-06-24','addict/'+A4+'1628920629'],['zigzag','zigZag.','Huntrill ft. Ratu$','g',BS,'2022-06-24','zigzag/'+A4+'1628920631'],['sectaire','sectaire.',H,'s',BS,'2022-06-24','sectaire/'+A4+'1628920635'],['faux9','faux9.',H,'s',BS,'2022-06-24','faux9/'+A4+'1628920643'],['amiri','amiri.',H,'s',BS,'2022-06-24','amiri/'+A4+'1628920648'],['thug','thugFeelings.',H,'s',BS,'2022-06-24','thugfeelings-internudes/'+A4+'1628920897'],['marty','martyByrde.','Huntrill ft. Rounhaa','g',BS,'2022-06-24','martybyrde/'+A4+'1628920902'],['caj','caj.',H,'s',BS,'2022-06-24','caj/'+A4+'1628920907'],['terminal7','TERMINAL 7',H,'s',BS,'2022-06-24','terminal7/'+A4+'1628920908'],
['fljd','fuckLaJerseyDrill.',H,'s',SK,'2022-12-16','fucklajerseydrill/'+A5+'1658129726'],['pplein','phillipePlein. (Fuck La Drill 4)',H,'s',SK,'2022-12-16','phillipeplein-fuck-la-drill-4/'+A5+'1658129733'],['mrf','meilleurRappeurFrançais. (Fuck La Drill 5)',H,'s',SK,'2022-12-16','meilleurrappeurfran%C3%A7ais-fuck-la-drill-5/'+A5+'1658129737'],['beef','assezDeBeef.',H,'s',SK,'2022-12-16','assezdebeef/'+A5+'1658129740'],
['triste','JE PRÉFÈRE ÊTRE TRISTE',H,'s','Single','2023-05-26','je-pr%C3%A9f%C3%A8re-%C3%AAtre-triste/1689135844?i=1689135845'],['ticket','Ticket','Double Zulu & Pablaw ft. Huntrill','f','KAIJU 2 (Double Zulu)','2023-06-23','ticket/1689719289?i=1689719719'],
['strip','STRIP',HL,'d',R2,'2024-05-17','strip/'+A3+'1743992034'],['replic44','REPLIC44',HL,'d',R2,'2024-05-17','replic44/'+A3+'1743992050'],['biff','Le biff et moi',HL,'d',R2,'2024-05-17','le-biff-et-moi/'+A3+'1743992342'],['supplier','SUPPLIER',HL,'d',R2,'2024-05-17','supplier/'+A3+'1743992491'],['lvbolt','LV Dans le BOLT',HL,'d',R2,'2024-05-17','lv-dans-le-bolt/'+A3+'1743992500'],['tarif','tarif groupé',HL+' ft. Tedax Max','d',R2,'2024-05-17','tarif-group%C3%A9/'+A3+'1743992941'],['margi','a.k.a MARGI',HL,'d',R2,'2024-05-17','a-k-a-margi/'+A3+'1743993085'],['tristesse','TRISTESSE QUI COÛTE CHÈRE',HL,'d',R2,'2024-05-17','tristesse-qui-co%C3%BBte-ch%C3%A8re/'+A3+'1743993101'],
['rotschild','Rotschild Flow',HL,'d',R2,'2024-05-17','rotschild-flow-bonus-track/'+A3+'1743993380'],['bitcoin','Bitcoin',HL+' ft. Alpha Wann','d',R2,'2024-05-17','bitcoin-bonus-track/'+A3+'1743993398'],['signature','Le jour de la signature',HL,'d',R2,'2024-05-17','le-jour-de-la-signature-bonus-track/'+A3+'1743993571'],
['pullman','pullman&ritz (freestyle)',H,'s','Single','2024-11-13','pullman-ritz-freestyle/1779333128?i=1779333129'],
['plug','NOUVEAU PLUG',H,'s',NT,'2024-11-29','nouveau-plug/'+A2+'1779980150'],['dybala','DYBALA',H,'s',NT,'2024-11-29','dybala/'+A2+'1779980152'],['fredo','Rep FREDO SANTANA',H,'s',NT,'2024-11-29','rep-fredo-santana/'+A2+'1779980156'],['maastricht','MAASTRICHT',H,'s',NT,'2024-11-29','maastricht/'+A2+'1779980157'],['appuie','APPUIE-TÊTE',H,'s',NT,'2024-11-29','appuie-t%C3%AAte/'+A2+'1779980158'],['surledos','SUR LE DOS (FREESTYLE)',H,'s',NT,'2024-11-29','sur-le-dos-freestyle/'+A2+'1779980159'],['monogramme','MONOGRAMME',H,'s',NT,'2024-11-29','monogramme/'+A2+'1779980160'],['frrrscht','FRRRSCHT.bip',H,'s',NT,'2024-11-29','frrrscht-bip/'+A2+'1779980177'],['hohisse','HO HISSE!','Huntrill ft. EDGE','g',NT,'2024-11-29','ho-hisse-feat-edge/'+A2+'1779980178'],['recompte',"J'RECOMPTE",H,'s',NT,'2024-11-29','jrecompte/'+A2+'1779980331'],['wlr','WHOLE LOTTA RACKsss',H,'s',NT,'2024-11-29','whole-lotta-racksss/'+A2+'1779980334'],
['bigpokey','R.E.P. BIG POKEY',"Jungle Jack & Hologram Lo' ft. Huntrill",'f','Single','2025-06-26','r-e-p-big-pokey/1820900687?i=1820900701'],
['repfs','r.e.p freestyle',H,'s',FS,'2025',''],['chargefs','chargé freestyle',H,'s',FS,'2025',''],['dmtfs','dans ma tête freestyle',H,'s',FS,'2025',''],
['dior','DiOR & CÉLiNE',H,'s',B,D25,'dior-c%C3%A9line/'+A1+'1852622659'],['30j','30 jours après',H,'s',B,D25,'30-jours-apr%C3%A8s/'+A1+'1852622664'],['srt','SRT',H,'s',B,D25,'srt/'+A1+'1852622667'],['nobu','NOBU TRiP',H,'s',B,D25,'nobu-trip/'+A1+'1852622912'],['pietons','type de PiÉTONS',H,'s',B,D25,'type-de-pi%C3%A9tons/'+A1+'1852623011'],['4x4','4x4 NOIR',H,'s',B,D25,'4x4-noir/'+A1+'1852623016'],['racckks','RACCKKS DU COVID',H,'s',B,D25,'racckks-du-covid/'+A1+'1852623019'],['surleski','SUR LE SKi',H,'s',B,D25,'sur-le-ski/'+A1+'1852623020'],['riche','riche pas célèbre',H,'s',B,D25,'riche-pas-c%C3%A9l%C3%A8bre/'+A1+'1852623023'],['gucci','Gucci EN 2010',H,'s',B,D25,'gucci-en-2010/'+A1+'1852623028'],['soleils','TROIS SOLEILS','Huntrill ft. Alpha Wann & Veust','g',B,D25,'trois-soleils/'+A1+'1852623291'],['bresilien','BRÉSILIEN',H,'s',B,D25,'br%C3%A9silien/'+A1+'1852623293'],['anticap','ANTICAPITALISTE',H,'s',B,D25,'anticapitaliste/'+A1+'1852623476'],['fleuriste','Le fleuriste',H,'s',B,D25,'le-fleuriste/'+A1+'1852623479'],
['louvre','LES 2 VOLEURS DU LOUVRE','Skefre ft. Huntrill','f','CAPITALISTE 2 (Skefre)','2025-12-12','les-2-voleurs-du-louvres-feat-huntrill/1859093108?i=1859093121'],
['standdetir','14.02 AU STAND DE TIR','Alpha Wann x Huntrill','f','MOTA TV (YouTube)','2026-02-14','','VZbY9UiRjKM'],
['straatos','STRaatos',H,'s','Single','2026-04-24','straatos/1891400439?i=1891400442'],['v','V','Booba & Huntrill','f','BLANCO NEMESIS (Booba)','2026-05-28','v/6822884191?i=6822884200'],['bigstraatos','BIGSTRaatos',H,'s','Single','2026-07-03','bigstraatos/6783330440?i=6783330444'],['splinter','SPLINTER CELL','Alpha Wann, TH, Stavo & Huntrill','f','Single','2026-12-03','splinter-cell/6841465975?i=6841466213']
],

// Vidéos YouTube : clip officiel quand il existe, sinon le son officiel de la chaîne de l'artiste
youtube: {terminal7:'Re4VG1Ya21U',strip:'1RSpw-DKaPs',replic44:'C4abWZYrx-I',biff:'93uy5ysV6XA',supplier:'RhCNwpEcvj0',lvbolt:'cQot70kcp10',tarif:'U8-mwFYlcGA',margi:'vgkyVjQLrWU',tristesse:'1hU-7uziHT4',
  rotschild:'vq5DbreKgww',bitcoin:'dYH8z6w7kEQ',signature:'rU82POjeqxg',pullman:'uyGJRamqfs0',plug:'knyIx4hVTB8',dybala:'Jo3VDixTq3c',fredo:'Apg5BP8THYA',maastricht:'7Oa0S9u5CQY',appuie:'iROoXIhTNs8',
  surledos:'6NWrlOHM2fM',monogramme:'9HAf1P1dsi0',frrrscht:'lIwTsAfKcaY',hohisse:'r79ENmJF0V8',recompte:'GE5fHKY8WLo',wlr:'NfiQIW8lBYM',bigpokey:'KjRwEhcf9i4',repfs:'0pR4FpfUvDA',chargefs:'9Ef3pUXVQzo',
  dmtfs:'NUjb4Fcm25c',dior:'OXXYl0zLLB4','30j':'Xo9Dgtf10vs',srt:'LYwWvpu9Tck',nobu:'ZRPG1N7_XQY',pietons:'mcqTj7HQv6g','4x4':'mMw3KCFdYJA',racckks:'B6QmNL5HZO0',surleski:'fhqqZehAO0o',
  riche:'6qbGFiRooTs',gucci:'40v27EGnrEs',soleils:'xucUUrRHiKQ',bresilien:'VK1s65b5NWg',anticap:'_dRZGcnQKL0',fleuriste:'sOZL2plaNHA',louvre:'8_cmBHM2kag',standdetir:'VZbY9UiRjKM',
  straatos:'MV7lTQ8gDbM',v:'R_BQQZDucg8',bigstraatos:'RG_vv309b1c',splinter:'uNZQCISRPyI',fljd:'4Bne_IcjpTY',zigzag:'MaB-kxHzZuY',amiri:'XloC3NOC3RM'},

// Ordre de départ « popularité » : streams Spotify (artist.tools) puis vues Genius ; le reste suit, du plus récent au plus ancien
popularite: ['v','tristesse','biff','surleski','4x4','tarif','maastricht','bitcoin','soleils','bresilien','dior','replic44','gucci','bigpokey','margi','dybala','supplier','fredo','anticap','wlr','racckks','lvbolt','plug','30j','srt','nobu','riche','standdetir','bigstraatos','straatos','signature','appuie','pietons','recompte','repfs','fleuriste','strip','rotschild','frrrscht','chargefs','louvre','splinter'],

// Sélection par défaut : 48 sons (ces 19 sont décochés au départ, modifiable dans l'onglet Sons)
exclusParDefaut: ['brokebaby','europe','triste','longue','passommeil','distrokid','addict','zigzag','sectaire','faux9','amiri','thug','marty','caj','fljd','pplein','mrf','beef','ticket'],

noteExclus: 'Pas dans la liste : ZADDY (Pablaw ft. Huntrill, sorti en 2021), la compilation IK BIN VAN DE STRAAT (titres de 2019) et les doublons single/album ou bonus tracks.'
});
})();
