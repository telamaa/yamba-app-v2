import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  SEPARATEUR_VILLE_PAYS,
  TAILLE_DU_PAYS,
  libelleDuCorridor,
  libelleVilleEtPays,
} from '@/lib/ville-et-pays';

/**
 * D131 — « Ville, Pays » sur le téléphone, et un recensement qui BALAIE.
 *
 * Le site avait son recensement depuis D127 ; le mobile n'en avait aucun, et
 * c'est pour cela que ses trois onglets de favoris n'ont jamais montré un
 * pays. Cette fiche est le jumeau natif, avec la correction que D131 apporte
 * des deux côtés : **on balaie une FAMILLE d'écrans, on n'énumère plus des
 * fichiers** — une liste écrite à la main ne garde que ce qu'on a pensé à y
 * mettre.
 */
const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

describe('D131 ① — la règle, et le séparateur qui ne ment pas', () => {
  it('compose la ville et son pays', () => {
    expect(libelleVilleEtPays('Paris', 'France')).toBe('Paris, France');
    expect(SEPARATEUR_VILLE_PAYS).toBe(', ');
  });

  it("ne rend JAMAIS une virgule orpheline", () => {
    // Troisième fois dans ce dépôt (D100 3B, D127, D130) : un séparateur ne
    // s'affiche pas sans la valeur qu'il introduit.
    for (const pays of [null, undefined, '', '   ']) {
      expect(libelleVilleEtPays('Paris', pays)).toBe('Paris');
    }
    expect(libelleVilleEtPays('  Paris  ', 'France')).toBe('Paris, France');
  });

  it('tient debout sur une ville absente', () => {
    expect(libelleVilleEtPays(null, 'France')).toBe('France');
    expect(libelleVilleEtPays(undefined, null)).toBe('');
  });

  it('compose un corridor des deux côtés de la flèche', () => {
    expect(
      libelleDuCorridor({ ville: 'Paris', pays: 'France' }, { ville: 'Brazzaville', pays: 'Congo' })
    ).toBe('Paris, France → Brazzaville, Congo');
    expect(
      libelleDuCorridor({ ville: 'Lyon', pays: null }, { ville: 'Genève', pays: 'Suisse' })
    ).toBe('Lyon → Genève, Suisse');
  });

  it("la mesure du pays n'a qu'un domicile", () => {
    // D110 : un littéral recopié diverge. La taille vit ici, les écrans l'importent.
    expect(TAILLE_DU_PAYS).toBe(12);
    expect(lire('src/app/(tabs)/favorites.tsx')).toContain('TAILLE_DU_PAYS');
    expect(lire('src/lib/ville-et-pays.ts')).not.toMatch(/^import /m);
  });
});

/**
 * Les familles d'écrans où un trajet (ou un corridor) est l'OBJET DU REGARD.
 * Dans ces fichiers, aucun corridor ne s'affiche sans son pays — sous forme de
 * texte, ou de DRAPEAU pour la carte de résultat (A215, validé sur maquette le
 * 28/09 : le drapeau ne consomme aucune ligne et lève Congo/RDC, et le nom
 * accessible de la carte dit les pays en toutes lettres).
 */
const SURFACES: ReadonlyArray<{ fichier: string; forme: 'texte' | 'drapeau'; raison?: string }> = [
  {
    fichier: 'src/components/trip-result-card.tsx',
    forme: 'drapeau',
    raison:
      "Carte de résultat : le pays est un DRAPEAU depuis A215 (maquette du 28/09, confirmée le 17/10) — zéro ligne consommée sur un écran de 390 px, et les pays sont dits en toutes lettres dans le nom accessible.",
  },
  { fichier: 'src/app/(tabs)/favorites.tsx', forme: 'texte' },
  /**
   * R77.33 — « Mes versements » nomme chaque virement en cours par la
   * livraison dont il vient. ⚠️ Le contrat du portefeuille ne sert QUE les
   * villes (`corridor: { originCity, destinationCity }`), sans code pays :
   * `libelleDuCorridor` n'écrit alors que les villes, et c'est juste — *on ne
   * nomme pas un pays qu'on n'a pas.*
   */
  { fichier: 'src/app/versements.tsx', forme: 'texte' },
  // D133 — les deux listes sortent des exceptions : elles affichent le pays.
  // Une exception se lève par une DÉCISION (la demande de l'utilisateur du
  // 29/11), jamais par un oubli — sa raison écrite la veille (« ce sont MES
  // trajets, je sais d'où je pars ») est donc retirée, pas contournée.
  { fichier: 'src/app/trips/mine.tsx', forme: 'texte' },
  // D150 — la surface a DÉMÉNAGÉ : la rangée d'envoi est sortie de l'écran
  // quand les cartes sont devenues des rangées d'un bloc groupé. Le recensement
  // suit l'objet, il ne garde pas l'adresse.
  { fichier: 'src/components/activite/rangee-d-envoi.tsx', forme: 'texte' },
  // D139 — la fiche d'un trajet : elle PORTAIT une ligne de pays, qui lisait
  // `country` (le nom d'affichage) là où le serveur sert `countryCode` sur
  // treize trajets vivants. Elle n'avait donc jamais rien montré sur ceux-là.
  { fichier: 'src/app/trip/[id].tsx', forme: 'texte' },
];

const EXCEPTIONS: ReadonlyArray<{ fichier: string; raison: string }> = [
  {
    // Trouvé par le détecteur ÉLARGI de D139, dès sa première passe : il
    // nomme ses champs `origin.countryCode` / `origin.city`, forme que
    // l'ancien balayage ne voyait pas.
    fichier: 'src/app/booking/parcel.tsx',
    raison:
      "Étape 1 du tunnel de réservation : le corridor y est le rappel du trajet DÉJÀ choisi, en une ligne de rappel sous le titre — et il porte son DRAPEAU, qui lève Congo/RDC sans consommer de hauteur sur un écran où sept étapes s'enchaînent.",
  },
  {
    fichier: 'src/app/(tabs)/index.tsx',
    raison:
      "Accueil : les corridors y sont AGRÉGÉS (« Paris → Brazzaville · 2 trajets »), ce sont des raccourcis de recherche sur une ligne, pas des trajets que l'on compare.",
  },
  {
    fichier: 'src/app/shipment/[id]/index.tsx',
    raison:
      "Suivi d'UN envoi déjà réservé : le corridor y est un rappel de contexte. Le choix est fait, le pays n'aide plus à décider.",
  },
  {
    fichier: 'src/components/rating/ecran-de-notation.tsx',
    raison:
      "Notation d'un envoi terminé : le corridor rappelle de quel envoi on parle, en une ligne, au-dessus des étoiles.",
  },
  {
    fichier: 'src/app/shipment/[id]/report.tsx',
    raison:
      "Signalement d'un envoi : même rappel de contexte, et l'écran porte déjà beaucoup de texte à lire avant d'agir.",
  },
  {
    fichier: 'src/app/bilan.tsx',
    raison:
      "« Mon bilan » (D179) : le corridor y identifie une LIGNE D'ARGENT déjà conclue — on y cherche un montant, pas un trajet à comparer. Et le serveur ne sert QUE les deux villes sur cette réponse (`/me/wallet` → `corridor: { originCity, destinationCity }`, A83) : afficher un pays demanderait de l'inventer.",
  },
];

describe('D131 ② — le recensement du téléphone balaie, il n’énumère pas', () => {
  const ecrans = (dossier: string): string[] => {
    const chemin = join(MOBILE, dossier);
    if (!existsSync(chemin)) return [];
    return readdirSync(chemin, { withFileTypes: true }).flatMap((e) => {
      const relatif = `${dossier}/${e.name}`;
      if (e.isDirectory()) return ecrans(relatif);
      if (!e.name.endsWith('.tsx')) return [];
      const code = lire(relatif);
      // On vise les champs que l'API SERT (`originCity`/`fromCity` et leur
      // destination), pas les mots français du tunnel de publication : un
      // premier jet qui ramassait `depart`/`arrivee` déclarait seize écrans
      // « oubliés », dont sept formulaires de saisie. **Un faux positif dans
      // un balayage coûte autant qu'un trou** (D110), parce qu'on finit par le
      // désactiver — septième fois ce mois-ci dans ce dépôt.
      // D139 2A — IL ÉTAIT TROP ÉTROIT, ET C'EST LE PIRE DES DEUX DÉFAUTS.
      //
      // Il n'acceptait que les noms PLATS de l'API ; la fiche d'un trajet
      // nomme les siens `origin.city` / `destination.city` dans son propre
      // DTO, donc elle n'a jamais été balayée — et elle n'avait jamais montré
      // un pays. Ce dépôt a corrigé onze détecteurs trop LARGES ce mois-ci ;
      // celui-ci était trop ÉTROIT, et **un faux négatif est pire qu'un faux
      // positif parce qu'il rassure** (A224 lot 5, mot pour mot).
      const depart = /\b(originCity|fromCity)\b/.test(code) || /\borigin\.city\b/.test(code);
      const arrivee = /\b(destinationCity|toCity)\b/.test(code) || /\bdestination\.city\b/.test(code);
      const rend = depart && arrivee;
      return rend ? [relatif] : [];
    });
  };

  it('aucun écran qui rend un corridor n’échappe au classement', () => {
    const classes = new Set([...SURFACES.map((s) => s.fichier), ...EXCEPTIONS.map((e) => e.fichier)]);
    const oublies = [...ecrans('src/app'), ...ecrans('src/components')].filter((f) => !classes.has(f));
    expect(oublies).toEqual([]);
  });

  it('une surface de TEXTE nomme vraiment le pays', () => {
    for (const surface of SURFACES.filter((s) => s.forme === 'texte')) {
      expect(lire(surface.fichier)).toMatch(/countryName\(|libelleDuCorridor\(/);
    }
  });

  it('une surface à DRAPEAU dit les pays dans son nom accessible', () => {
    for (const surface of SURFACES.filter((s) => s.forme === 'drapeau')) {
      const code = lire(surface.fichier);
      expect(code).toContain('countryFlag');
      expect(code).toContain('countryName'); // le nom accessible, pour VoiceOver
      expect((surface.raison ?? '').length).toBeGreaterThan(20);
    }
  });

  it('chaque exception existe, et porte sa raison', () => {
    for (const exception of EXCEPTIONS) {
      expect(existsSync(join(MOBILE, exception.fichier))).toBe(true);
      expect(exception.raison.trim().length).toBeGreaterThan(20);
    }
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect([...ecrans('src/app'), ...ecrans('src/components')].length).toBeGreaterThanOrEqual(3);
  });
});

describe('D131 ③ — l’onglet Voyageurs lisait un champ qui n’existe pas', () => {
  it('le type suit ce que le serveur sert', () => {
    // Le serveur rend `user.nextUpcomingTrip` ; l'app déclarait `nextTrip` À LA
    // RACINE, donc l'onglet affichait « Pas de prochain trajet » quoi qu'il
    // arrive. Troisième forme de D127 en trois jours.
    const api = lire('src/lib/api/favorite.api.ts');
    expect(api).toContain('nextUpcomingTrip');
    expect(api).not.toMatch(/^\s{2}nextTrip:/m);
    expect(lire('src/app/(tabs)/favorites.tsx')).toContain('user.nextUpcomingTrip');
  });

  it('et le pays du prochain trajet est déclaré', () => {
    const api = lire('src/lib/api/favorite.api.ts');
    for (const champ of ['originCountryCode', 'destinationCountryCode']) {
      expect(api).toContain(champ);
    }
  });
});

describe('D131 ④ — supprimer un souhait passe par l’alerte du système', () => {
  const ecran = () => lire('src/app/(tabs)/favorites.tsx');

  it('la confirmation est une alerte native, destructive', () => {
    const code = ecran();
    expect(code).toContain('Alert.alert');
    expect(code).toContain("style: 'destructive'");
    expect(code).toContain("style: 'cancel'");
  });

  it('le dépliement en place a disparu', () => {
    // Il poussait les cartes du dessous pendant que le pouce visait.
    const code = ecran();
    expect(code).not.toContain('aSupprimer');
    expect(code).not.toContain('wishConfirm');
  });

  it("l'app n'a qu'une façon de demander « es-tu sûr ? »", () => {
    // `trips/mine.tsx` confirme déjà ainsi l'annulation et la suppression.
    expect(lire('src/app/trips/mine.tsx')).toContain('Alert.alert');
  });
});

describe('D139 — la fiche d’un trajet montre « Ville, Pays », et elle part du CODE', () => {
  const ecran = () => lire('src/app/trip/[id].tsx');

  it('le format est sur UNE ligne, le pays imbriqué dans la ville', () => {
    const code = ecran();
    expect(code).toContain('suffixeDuPays(paysAffiche(trip.origin, locale))');
    expect(code).toContain('suffixeDuPays(paysAffiche(trip.destination, locale))');
  });

  it('le pays n’est PAS à la taille de la ville — une couleur n’est pas une hiérarchie', () => {
    // D99 bis 3, payé le 14/11 sur la carte de résultat : un pays écrit à
    // 15 px à côté d'une ville à 15 px ne diffère que par la teinte.
    const code = ecran();
    expect(code).toContain('fontSize: TAILLE_DU_PAYS');
    expect(code).toContain('themeColor="textSecondary"');
    // La taille vient de la règle partagée, jamais d'un littéral (D110).
    expect(code).not.toMatch(/fontSize:\s*12\b/);
  });

  it('la virgule appartient au pays : jamais d’orpheline', () => {
    expect(ecran()).toContain('pays ? `${SEPARATEUR_VILLE_PAYS}${pays}` : \'\'');
  });

  it('le pays vient du CODE, et PLUS DU TOUT du nom stocké (D140)', () => {
    // Cette fiche a changé d'attendu, et c'est une DÉCISION, pas un
    // assouplissement : D139 avait posé le repli `?? lieu.country` en
    // annonçant sa disparition avec la réparation des données. D140 l'a faite
    // — 18 trajets réparés, 42 des 45 vivants portent les deux codes, et les
    // 3 restants n'ont aucun nom de pays. Le repli ne pouvait donc plus rien
    // servir, et un repli que la donnée rend inatteignable est du code mort
    // qui ressemble à un filet.
    const code = ecran();
    expect(code).toContain('return countryName(lieu.countryCode, locale);');
    // On vise le REPLI, pas le mot : `lieu.country` est un PRÉFIXE de
    // `lieu.countryCode`, donc l'interdire interdit aussi le bon usage.
    // Douzième critère trop large du mois, et le plus bête — attrapé par sa
    // propre fiche à la première exécution.
    expect(code).not.toMatch(/\?\?\s*lieu\.country\b/);
  });

  it('l’ancienne ligne de pays, qui ne s’affichait jamais, a disparu', () => {
    expect(ecran()).not.toContain('{trip.origin.country ? (');
    expect(ecran()).not.toContain('{trip.destination.country ? (');
  });

  it('et le libellé peut tenir sur deux lignes : « Brazzaville, Congo » est long', () => {
    // D133 avait payé la troncature (« Kinshasa, C… ») : un corridor tronqué
    // ne dit plus où va le colis.
    expect(ecran()).toContain('numberOfLines={2}');
  });
});
