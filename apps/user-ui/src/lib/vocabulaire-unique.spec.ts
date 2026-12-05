/**
 * vocabulaire-unique.spec.ts — un mot par concept, sur les deux fronts (D190)
 * ===========================================================================
 * **LE LIVRABLE DU LOT EST CETTE FICHE, PAS LES SIX LIBELLÉS.** Six chaînes
 * changent ; ce qui empêche la rechute est un balayage qui compare les deux
 * fronts *concept par concept*, dans les deux langues. D177 avait renommé un
 * front sur deux avec une intention parfaite — *une bonne intention ne tient
 * pas un vocabulaire*, et rien ne gardait l'autre moitié.
 *
 * Six gardes, et chacune répond à un défaut MESURÉ pendant le lot :
 *
 * ① **LE MÊME MOT DES DEUX CÔTÉS.** Douze concepts, quatre chaînes chacun
 *    (deux fronts × deux langues). Le téléphone est lu avec `readFileSync` et
 *    jamais importé : *un import à travers une frontière de projet est une
 *    dépendance de build* (D93) — `test.dependsOn: ["^build"]` ferait
 *    construire l'autre front pour lire un JSON.
 *
 * ② **AUCUNE COLLISION INTERNE.** Le pire défaut du lot n'était pas l'écart
 *    entre les fronts : c'était `groups.settingsGroup = "Settings"` ET
 *    `sections.settings = "Settings"` — le même mot pour un groupe et pour une
 *    section qu'il CONTIENT. En français la collision était voilée
 *    (« Réglages » / « Paramètres »), en anglais elle était frontale. *Un écart
 *    entre deux fronts se voit en les comparant ; une collision dans un front
 *    ne se voit qu'en comptant les mots d'une même table.*
 *
 * ③ **UN TITRE DE SECTION N'A QU'UN DOMICILE.** `SectionHeader` n'accepte plus
 *    de `title` : il prend une `SectionKey` et résout lui-même. Sans cela, les
 *    renommages du lot auraient fait dire DEUX mots différents au même écran —
 *    la barre latérale lisait le dictionnaire, le titre de page lisait
 *    `dashboard.copy.ts`. *Une charte ne se défait pas par malveillance, elle
 *    se défait par une prop de trop* (D105, le `BackButton` sans `size`).
 *
 * ④ **CE QUI EST DUPLIQUÉ POUR UNE RAISON EST GARDÉ ÉGAL.** Quatre sections
 *    tirent aussi leur titre de leur espace de noms propre, parce que des pages
 *    HORS tableau de bord le lisent (`MyTripsList`, `StripeCallbackPage`). On ne
 *    force pas la fusion, on épingle l'égalité — précédent `pricing-example.ts`.
 *
 * ⑤ **« E-MAIL » S'ÉCRIT AVEC UN TRAIT D'UNION, EN FRANÇAIS.** Les deux fronts
 *    étaient mélangés (téléphone 6/21, site 24/14). Un mot écrit de deux façons
 *    est deux mots pour le lecteur.
 *
 * ⑥ **CE QUI DIVERGE ENCORE EST RECENSÉ, AVEC SA RAISON.** *Ce qui ne se corrige
 *    pas s'explique* (D186). Une raison trop courte est une omission déguisée,
 *    et une exception qui nomme un concept devenu identique ROUGIT — sinon elle
 *    survit à son objet et devient un mensonge silencieux (A224 lot 5).
 *
 * ──────────────────────────────────────────────────────────────────────────
 * **CE QUE CETTE FICHE NE GARDE PAS, PARCE QU'UNE AUTRE LE GARDE DÉJÀ.**
 * `un-seul-nom-par-concept.spec.ts` (D177, côté téléphone) épingle les VALEURS
 * littérales du concept « alerte » : « Alertes » / `Alerts` pour le libellé de
 * navigation des deux fronts, « Mes alertes trajet » / `My trip alerts` pour le
 * TITRE de l'écran — deux surfaces, deux longueurs, et c'est délibéré.
 *
 * Ce lot a tenté de renommer ce libellé **deux fois** (« Alertes de route »,
 * puis « Mes alertes trajet »), au motif d'une collision avec les notifications
 * qui n'existait pas : « Notifications » est le libellé de la barre, « Alertes
 * et mises à jour » n'est qu'un sous-titre de page. *Avant de renommer, on lit
 * la fiche qui garde le nom* — ici c'est elle qui a arrêté la main, après que le
 * code eut été écrit. La présente fiche se contente donc de COMPARER les deux
 * fronts sur ce concept ; elle n'y épingle aucun littéral, pour que le jour où
 * le mot changera, il n'y ait qu'un seul endroit à modifier.
 *
 * ──────────────────────────────────────────────────────────────────────────
 * ⚠️ **EN LOCAL, CHANGE LE TÉLÉPHONE ET RELANCE AVEC `--skip-nx-cache`.**
 *
 * Trouvé en jouant les mutations de ce lot, et c'est une dette NOMMÉE qui
 * dépasse cette fiche : le greffon `@nx/jest` construit les entrées d'une cible
 * à partir des **imports statiques**, et *un fichier lu à l'exécution est
 * invisible pour un graphe de dépendances bâti sur les imports*. Les fichiers
 * du téléphone ne figurent donc pas dans l'empreinte de `user-ui:test` : une
 * mutation faite dans `apps/mobile/messages/` a rendu cette fiche **verte
 * depuis le cache**, alors que `--skip-nx-cache` la rend rouge.
 *
 * Portée réelle : **37 fiches** du dépôt lisent l'autre front de cette façon
 * (29 côté téléphone, 8 côté site). La CI, elle, est honnête — il n'y a pas de
 * cache distant (`nx.json` ne déclare ni `nxCloudId` ni jeton), donc chaque
 * exécution part à froid. Le faux vert n'existe qu'en local, et c'est déjà
 * assez pour conclure à tort qu'une garde ne garde rien.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SITE = resolve(__dirname, '../..');
const MOBILE = resolve(SITE, '../mobile');

const lire = (racine: string, chemin: string): string => readFileSync(join(racine, chemin), 'utf8');
const dico = (racine: string, langue: string, espace: string): Record<string, unknown> =>
  JSON.parse(lire(racine, `messages/${langue}/${espace}.json`)) as Record<string, unknown>;

/** `a.b.c` dans un objet déjà analysé. Rend `undefined` plutôt que de jeter. */
function au(objet: unknown, chemin: string): string | undefined {
  let courant: unknown = objet;
  for (const cle of chemin.split('.')) {
    if (typeof courant !== 'object' || courant === null) return undefined;
    courant = (courant as Record<string, unknown>)[cle];
  }
  return typeof courant === 'string' ? courant : undefined;
}

/**
 * Le téléphone, par `espace:chemin` — la plupart des concepts vivent dans
 * `tabs.json`, certains ailleurs (un segment de l'onglet Favoris, par exemple).
 */
function auTelephone(langue: 'fr' | 'en', reference: string): string | undefined {
  const [espace, chemin] = reference.includes(':') ? reference.split(':') : ['tabs', reference];
  return au(dico(MOBILE, langue, espace), chemin);
}

const siteFr = dico(SITE, 'fr', 'dashboard');
const siteEn = dico(SITE, 'en', 'dashboard');
const telFr = dico(MOBILE, 'fr', 'tabs');
const telEn = dico(MOBILE, 'en', 'tabs');

/* ─────────────────────────────────────────────────────────────────────────
 * ① Le même mot des deux côtés
 * ───────────────────────────────────────────────────────────────────────── */

/**
 * Un concept = une destination ou un bloc que le membre retrouve sur les deux
 * fronts. La clé du site et celle du téléphone ne se ressemblent pas, et c'est
 * normal : *on partage le VOCABULAIRE, pas l'arborescence* (D190 1C).
 */
type Concept = { readonly nom: string; readonly site: string; readonly telephone: string };

const CONCEPTS: readonly Concept[] = [
  { nom: 'accueil', site: 'sections.home', telephone: 'bar.home' },
  { nom: 'le suivi (barre latérale du site / onglet du téléphone)', site: 'groups.activity', telephone: 'bar.activity' },
  { nom: "le suivi (titre d'écran)", site: 'sections.activity', telephone: 'activity.title' },
  { nom: 'messages', site: 'sections.messages', telephone: 'bar.messages' },
  { nom: 'mes trajets', site: 'sections.trips', telephone: 'activity.myTrips' },
  { nom: 'mes envois', site: 'sections.shipments', telephone: 'activity.myShipments' },
  { nom: 'demandes reçues', site: 'sections.deals', telephone: 'activity.myDeals' },
  { nom: 'les réglages (le PARENT)', site: 'groups.settingsGroup', telephone: 'parametres.titre' },
  { nom: 'les préférences (thème, langue…)', site: 'sections.settings', telephone: 'parametres.preferencesTitre' },
  { nom: 'sécurité', site: 'sections.security', telephone: 'parametres.securiteTitre' },
  // D199 — l'argent a quitté « Réglages » pour « Suivi » : la clé du téléphone
  // a suivi le bloc, de `parametres.argentTitre` à `activity.financesTitle`.
  { nom: 'finances', site: 'sections.finances', telephone: 'activity.financesTitle' },
  // Le téléphone range ce concept hors de `tabs.json` : `espace:chemin`.
  { nom: 'les alertes de trajet', site: 'sections.savedRoutes', telephone: 'favorites:segments.wishes' },
] as const;

describe('① un concept, un mot — sur les deux fronts et dans les deux langues', () => {
  it('le balayage porte sur au moins douze concepts', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(CONCEPTS.length).toBeGreaterThanOrEqual(12);
  });

  it.each(CONCEPTS)('« $nom » dit le même mot des deux côtés', ({ site, telephone }) => {
    const fr = [au(siteFr, site), auTelephone('fr', telephone)];
    const en = [au(siteEn, site), auTelephone('en', telephone)];

    // Une clé absente est un défaut aussi grave qu'un mot différent : elle fait
    // lire le CHEMIN de la clé au membre (D83).
    expect(fr[0]).toBeDefined();
    expect(fr[1]).toBeDefined();
    expect(en[0]).toBeDefined();
    expect(en[1]).toBeDefined();

    expect(fr[0]).toBe(fr[1]);
    expect(en[0]).toBe(en[1]);
  });

  it('les renommages du lot sont bien ceux du téléphone, pas une invention', () => {
    /**
     * Le site s'aligne sur le téléphone, et la raison n'est pas l'ancienneté :
     * le téléphone a été nommé après un challenge argumenté (D169, trois noms
     * pesés), le site ne l'a été par personne.
     */
    expect(au(siteFr, 'groups.activity')).toBe('Suivi');
    expect(au(siteEn, 'groups.activity')).toBe('Tracking');
    expect(au(siteFr, 'sections.settings')).toBe('Préférences');
    expect(au(siteEn, 'sections.settings')).toBe('Preferences');
  });

  it("« Following » ne nomme personne : l'anglais dit le Voyageur, comme le français", () => {
    /**
     * La barre disait `Following` et le titre de page `Followed Travelers` —
     * divergence VIVANTE, en anglais seulement, invisible parce que personne ne
     * recette dans cette langue. Le mot du produit est « Voyageur » (A144).
     */
    expect(au(siteEn, 'sections.following')).toMatch(/Traveler/);
    expect(au(siteFr, 'sections.following')).toMatch(/Voyageur/);
  });
});

/* ─────────────────────────────────────────────────────────────────────────
 * ② Aucune collision interne
 * ───────────────────────────────────────────────────────────────────────── */

/** Quel groupe contient quelles sections — lu dans la configuration, pas recopié. */
function groupesEtLeursSections(): { groupe: string; sections: string[] }[] {
  const config = lire(SITE, 'src/app/[locale]/dashboard/dashboard.config.ts');
  // On dépouille les commentaires : cinq d'entre eux citent des clés pour les
  // expliquer, et un balayage qui lit un commentaire trouve ce qu'il y a écrit
  // plutôt que ce que le produit fait (D110, cinquième fois ce mois-là).
  const nu = config.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');
  // Un GROUPE est un `labelKey` suivi d'un `items: [ … ]` — ce qui écarte
  // d'office `MOBILE_TABS`, qui porte des `labelKey` sans rien contenir.
  const motif = /labelKey:\s*"(\w+)",\s*items:\s*\[([\s\S]*?)\n {4}\],/g;
  return [...nu.matchAll(motif)].map((m) => ({
    groupe: m[1],
    sections: [...m[2].matchAll(/labelKey:\s*"(\w+)"/g)].map((s) => s[1]),
  }));
}

describe('② aucun groupe ne porte le mot d’une de ses sections', () => {
  const groupes = groupesEtLeursSections();

  it('la configuration livre bien au moins quatre groupes peuplés', () => {
    expect(groupes.length).toBeGreaterThanOrEqual(4);
    expect(groupes.every((g) => g.sections.length > 0)).toBe(true);
  });

  it.each(['fr', 'en'])('en %s, un groupe et ses sections ne disent jamais le même mot', (langue) => {
    const d = langue === 'fr' ? siteFr : siteEn;
    const collisions: string[] = [];

    for (const { groupe, sections } of groupes) {
      const motDuGroupe = au(d, `groups.${groupe}`);
      if (motDuGroupe === undefined) continue;
      for (const section of sections) {
        const motDeLaSection = au(d, `sections.${section}`);
        if (motDeLaSection !== undefined && motDeLaSection === motDuGroupe) {
          collisions.push(`${langue} : groups.${groupe} et sections.${section} valent tous deux « ${motDuGroupe} »`);
        }
      }
    }

    expect(collisions).toEqual([]);
  });

  it("le cas qui a motivé la garde est bien refermé, et dans les DEUX langues", () => {
    // `settingsGroup` contient `settings` : c'était `Settings` / `Settings`.
    expect(au(siteEn, 'groups.settingsGroup')).not.toBe(au(siteEn, 'sections.settings'));
    expect(au(siteFr, 'groups.settingsGroup')).not.toBe(au(siteFr, 'sections.settings'));
  });
});

/* ─────────────────────────────────────────────────────────────────────────
 * ③ Un titre de section n'a qu'un domicile
 * ───────────────────────────────────────────────────────────────────────── */

describe('③ le titre d’une section se résout, il ne s’écrit pas', () => {
  const entete = lire(SITE, 'src/components/dashboard/SectionHeader.tsx');

  it('`SectionHeader` n’expose AUCUNE prop `title`', () => {
    /**
     * C'est la forme de D105 appliquée à un libellé. Tant que la prop existe,
     * un appelant peut écrire le mot à la main, et le prochain renommage
     * divergera exactement comme celui-ci avait divergé.
     */
    const corps = entete.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');
    expect(corps).not.toMatch(/\btitle\s*[?]?\s*:\s*string/);
    expect(corps).toMatch(/\bsection\s*:\s*SectionKey/);
  });

  it('il résout le libellé depuis le dictionnaire des sections', () => {
    expect(entete).toMatch(/t\(`sections\.\$\{section\}`\)/);
  });

  it('aucun composant ne passe de `title` à un `SectionHeader`, et tous passent une `section`', () => {
    const appels = fichiersQuiMontent('SectionHeader');
    // Le balayage se garde lui-même : s'il ne trouve plus personne, c'est que
    // le composant a été renommé, pas que la règle est respectée.
    expect(appels.length).toBeGreaterThanOrEqual(12);

    const fautifs: string[] = [];
    for (const { chemin, balise } of appels) {
      if (/\stitle=/.test(balise)) fautifs.push(`${chemin} passe un \`title\``);
      if (!/\ssection=/.test(balise)) fautifs.push(`${chemin} ne passe pas de \`section\``);
    }
    expect(fautifs).toEqual([]);
  });
});

/** Toutes les balises `<Nom … />` ou `<Nom …>` du site, avec leur fichier. */
function fichiersQuiMontent(nom: string): { chemin: string; balise: string }[] {
  const trouves: { chemin: string; balise: string }[] = [];
  const motif = new RegExp(`<${nom}\\b[\\s\\S]{0,400}?/>`, 'g');
  for (const chemin of fichiersTsx(join(SITE, 'src'))) {
    const source = readFileSync(chemin, 'utf8');
    if (chemin.endsWith(`${nom}.tsx`)) continue; // le composant lui-même
    for (const m of source.matchAll(motif)) {
      trouves.push({ chemin: chemin.slice(SITE.length + 1), balise: m[0] });
    }
  }
  return trouves;
}

function fichiersTsx(racine: string): string[] {
  // `readdirSync` récursif plutôt qu'une dépendance : le harnais est `node`,
  // sans jsdom et sans glob (A224).
  const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
  const sortie: string[] = [];
  const pile = [racine];
  while (pile.length > 0) {
    const dossier = pile.pop() as string;
    for (const entree of readdirSync(dossier)) {
      const complet = join(dossier, entree);
      if (statSync(complet).isDirectory()) pile.push(complet);
      else if (complet.endsWith('.tsx') && !complet.includes('.spec.')) sortie.push(complet);
    }
  }
  return sortie;
}

/* ─────────────────────────────────────────────────────────────────────────
 * ④ Les duplications légitimes restent ÉGALES
 * ───────────────────────────────────────────────────────────────────────── */

/**
 * Ces quatre espaces de noms portent AUSSI le titre de leur section, et ils ont
 * une raison : des pages hors tableau de bord les lisent (`MyTripsList`,
 * `TripDetails`, `StripeCallbackPage`). Les fusionner forcerait ces pages à
 * charger `dashboard.json` pour une seule chaîne. On garde donc la copie et on
 * épingle son égalité — exactement ce que fait `pricing-example.ts`.
 */
const COPIES_LEGITIMES: readonly { espace: string; cle: string; section: string }[] = [
  { espace: 'myTrips', cle: 'title', section: 'trips' },
  { espace: 'shipments', cle: 'title', section: 'shipments' },
  { espace: 'finances', cle: 'title', section: 'finances' },
  { espace: 'versements', cle: 'titre', section: 'payouts' },
] as const;

describe('④ une copie gardée pour une raison reste égale à sa source', () => {
  it.each(COPIES_LEGITIMES)('$espace.$cle vaut sections.$section, dans les deux langues', ({ espace, cle, section }) => {
    for (const [langue, d] of [
      ['fr', siteFr],
      ['en', siteEn],
    ] as const) {
      const copie = au(dico(SITE, langue, espace), cle); // `cle` peut être un CHEMIN
      expect(copie).toBeDefined();
      expect(copie).toBe(au(d, `sections.${section}`));
    }
  });
});

/* ─────────────────────────────────────────────────────────────────────────
 * ⑤ « e-mail », en français, sur les deux fronts
 * ───────────────────────────────────────────────────────────────────────── */

/**
 * On vise un USAGE, pas une orthographe : `prenom@email.com` est une ADRESSE
 * d'exemple, `{email}` une variable d'interpolation, et `emailToggle` une CLÉ.
 * Aucun des trois n'est le mot français.
 */
const MOT_SANS_TRAIT = /(?<![-@\w{])[Ee]mails?\b(?!\.com)/;

function chaines(objet: unknown, chemin = ''): { chemin: string; valeur: string }[] {
  if (typeof objet === 'string') return [{ chemin, valeur: objet }];
  if (typeof objet !== 'object' || objet === null) return [];
  return Object.entries(objet as Record<string, unknown>).flatMap(([k, v]) =>
    chaines(v, chemin === '' ? k : `${chemin}.${k}`)
  );
}

function dictionnairesFrancais(racine: string): { espace: string; chemin: string; valeur: string }[] {
  const { readdirSync } = require('node:fs') as typeof import('node:fs');
  const dossier = join(racine, 'messages/fr');
  return readdirSync(dossier)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) =>
      chaines(JSON.parse(readFileSync(join(dossier, f), 'utf8'))).map((c) => ({ espace: f, ...c }))
    );
}

describe('⑤ en français, le mot s’écrit « e-mail » — des deux côtés', () => {
  it.each([
    ['le site', SITE],
    ['le téléphone', MOBILE],
  ])('%s n’écrit plus « email » dans une phrase française', (_nom, racine) => {
    const toutes = dictionnairesFrancais(racine);
    // Le balayage doit avoir quelque chose à balayer.
    expect(toutes.length).toBeGreaterThan(500);

    const fautifs = toutes
      .filter((c) => MOT_SANS_TRAIT.test(c.valeur))
      .map((c) => `${c.espace}:${c.chemin} → ${c.valeur.slice(0, 70)}`);
    expect(fautifs).toEqual([]);
  });

  it('et le balayage sait reconnaître ce qui n’est PAS le mot', () => {
    // Sans ces trois exemptions, la garde rougirait sur du texte correct — et
    // *un faux positif coûte autant qu'un trou, parce qu'on finit par le
    // désactiver* (D110).
    expect(MOT_SANS_TRAIT.test('Écris à prenom@email.com')).toBe(false);
    expect(MOT_SANS_TRAIT.test('Google a confirmé ton adresse {email}.')).toBe(false);
    expect(MOT_SANS_TRAIT.test('Reçois un e-mail dès qu’un trajet correspond')).toBe(false);
    // …et qu'elle attrape bien le vrai défaut.
    expect(MOT_SANS_TRAIT.test('Reçois un email dès qu’un trajet correspond')).toBe(true);
    expect(MOT_SANS_TRAIT.test('Les emails d’un Deal ne se coupent pas.')).toBe(true);
  });
});

/* ─────────────────────────────────────────────────────────────────────────
 * ⑥ Ce qui diverge encore est recensé, avec sa raison
 * ───────────────────────────────────────────────────────────────────────── */

/**
 * Une divergence ASSUMÉE porte sa raison. Deux gardes tiennent la liste : la
 * raison doit tenir debout seule (plus de quarante caractères — *une exception
 * sans raison est une omission déguisée*), et une entrée dont les deux fronts
 * se sont rejoints ROUGIT, pour qu'elle ne survive pas à son objet.
 */
const DIVERGENCES_ASSUMEES: readonly {
  readonly nom: string;
  readonly site: string;
  readonly telephone: string;
  readonly raison: string;
}[] = [
  {
    nom: 'favoris',
    site: 'sections.favorites',
    telephone: 'bar.favorites',
    raison:
      "Le site dit « Mes favoris » / « My favorites », le téléphone « Favoris » / « Saved ». Trancher suppose de choisir le mot du produit entre « enregistré » et « favori », dans deux langues, et le libellé du téléphone est celui d'un onglet contraint en largeur. C'est un arbitrage produit, pas un défaut : il attend une décision et n'est pas pris ici.",
  },
] as const;

describe('⑥ le recensement des divergences assumées', () => {
  it.each(DIVERGENCES_ASSUMEES)('« $nom » porte une raison qui tient debout seule', ({ raison }) => {
    expect(raison.trim().length).toBeGreaterThan(40);
  });

  it.each(DIVERGENCES_ASSUMEES)('« $nom » diverge ENCORE — sinon cette entrée est périmée', ({ site, telephone }) => {
    // `espace:chemin` quand le téléphone range le concept ailleurs que dans
    // `tabs.json` — un segment de l'onglet Favoris, par exemple.
    const [espace, chemin] = telephone.includes(':')
      ? telephone.split(':')
      : ['tabs', telephone];
    const sfr = au(siteFr, site);
    const tfr = au(dico(MOBILE, 'fr', espace), chemin);
    // Une entrée qui ne désigne plus rien est pire qu'absente : elle rassure.
    expect(sfr).toBeDefined();
    expect(tfr).toBeDefined();
    // Si les deux fronts se sont rejoints, l'entrée doit sortir de la liste.
    expect(sfr).not.toBe(tfr);
  });

  it('« Activité » survit sur le téléphone, et c’est une décision, pas un oubli', () => {
    /**
     * D169 1C : le bloc de portes à l'intérieur de l'onglet « Suivi » s'appelle
     * « Activité », contre « Tes listes » qui décrivait sa FORME. Deux niveaux,
     * deux mots, et le second est celui que la demande produit nommait. *Avant
     * de défaire un nom, on lit la raison qui l'a choisi* — sans cette lecture,
     * ce lot l'aurait supprimé deux fois.
     */
    expect(au(telFr, 'activity.doorsTitle')).toBe('Activité');
    expect(au(telEn, 'activity.doorsTitle')).toBe('Activity');
    expect(au(telFr, 'activity.title')).toBe('Suivi');
  });
});
