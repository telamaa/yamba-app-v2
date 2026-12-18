/**
 * une-alerte-se-cree-ici.spec.ts — l'état vide gagne sa porte (D197)
 * ===================================================================
 * **UN IMPÉRATIF SANS PORTE EST UN MENSONGE.**
 *
 * L'onglet Favoris → Alertes servait « Aucune alerte — Crée une alerte pour
 * être prévenu dès qu'un Voyageur part sur ton trajet. » avec **aucun bouton**,
 * et `favorite.api.ts` ne savait que lister, basculer et supprimer. Le serveur
 * expose `POST /saved-routes` depuis sa première version : ce qui manquait
 * n'était pas une fonction, c'était un chemin.
 *
 * Six gardes, et chacune répond à un défaut que ce dépôt a déjà payé :
 *
 * ① **LA PORTE EXISTE, ET ELLE MÈNE À UN FICHIER QUI EXISTE.** Une route
 *    poussée vers un écran absent est un `go_back` qui n'aboutit pas (D193).
 * ② **LA RÈGLE DE LA PÉRIODE N'A QU'UN DOMICILE**, et les DEUX fronts
 *    l'importent — *une source de vérité qu'on n'importe pas est un
 *    commentaire* (D110).
 * ③ **CE QUE LE SERVEUR EXIGE EST EXIGÉ AVANT L'ENVOI**, et la fiche le lit
 *    dans le contrôleur, jamais de mémoire.
 * ④ **AUCUNE SORTIE NE MÈNE À UN REFUS** : la saisie libre est coupée sur
 *    cette route, et seulement sur elle.
 * ⑤ **LES CLÉS CALCULÉES EXISTENT DANS LES DEUX DICTIONNAIRES** — l'angle mort
 *    que ni `tsc`, ni le miroir FR/EN de la CI, ni ce harnais sans rendu ne
 *    couvre (D83).
 * ⑥ **LES QUATRE MOTS DE LA PÉRIODE SONT CEUX DU SITE** (D190 : un seul nom
 *    par concept).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  bornesDesDates,
  CHOIX_DE_PERIODE,
  fenetreDuChoix,
  HORIZON_EN_ANNEES,
  lieuComplet,
  ouvertureDesDates,
  refusDeLAlerte,
  type ChoixDePeriode,
  type RefusDAlerte,
} from '@packages/alertes/periode';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = resolve(__dirname, '../../../..');
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), 'utf8');

/** Le code, sans les commentaires — ils citent les règles pour les expliquer. */

const FAVORIS = 'apps/mobile/src/app/(tabs)/favorites.tsx';
const FORMULAIRE = 'apps/mobile/src/app/alerte/nouvelle.tsx';
const VILLE = 'apps/mobile/src/app/alerte/ville.tsx';
const API = 'apps/mobile/src/lib/api/favorite.api.ts';
const CONTROLEUR = 'apps/auth-service/src/controller/saved-route.controller.ts';
const VALIDATION = 'apps/auth-service/src/utils/saved-route.helper.ts';

/* ───────────────── ① la porte, et ce qu'elle ouvre vraiment ──────────────── */

describe('① l’état vide offre le geste que sa phrase demande', () => {
  const favoris = sansCommentaires(lire(FAVORIS));

  it('l’état vide des alertes passe une action', () => {
    /**
     * `EtatVide` portait déjà une prop `action`, inutilisée sur ce segment : le
     * cadre était là, la porte manquait. On vise la RÉGION de l'état vide des
     * alertes, pas le fichier entier — deux autres états vides y vivent, et une
     * recherche globale serait verte grâce à l'un d'eux.
     */
    const debut = favoris.indexOf("titre={t('wishes.emptyTitle')}");
    expect(debut).toBeGreaterThan(-1);
    const region = favoris.slice(debut, debut + 400);
    expect(region).toContain('action={{');
    expect(region).toContain("t('wishes.emptyAction')");
    expect(region).toContain("router.push('/alerte/nouvelle')");
  });

  it('la porte est AUSSI offerte quand la liste n’est pas vide', () => {
    /**
     * *Une action offerte seulement quand la liste est vide se perd au premier
     * élément créé.* Un membre en attend souvent deux (l'aller et le retour) et
     * le serveur en accepte vingt : il doit donc y avoir **deux** chemins vers
     * le formulaire dans ce fichier.
     */
    const poussees = favoris.match(/router\.push\('\/alerte\/nouvelle'\)/g) ?? [];
    expect(poussees.length).toBeGreaterThanOrEqual(2);
  });

  it('les deux écrans poussés existent', () => {
    // D193 : une destination absente rend un `go_back` qui n'aboutit pas.
    expect(() => lire(FORMULAIRE)).not.toThrow();
    expect(() => lire(VILLE)).not.toThrow();
  });

  it('le formulaire pousse les deux champs de ville, et vers la bonne route', () => {
    const form = sansCommentaires(lire(FORMULAIRE));
    expect(form).toContain("router.push('/alerte/ville?champ=depart')");
    expect(form).toContain("router.push('/alerte/ville?champ=arrivee')");
    // Et la route lit bien ce paramètre, sinon les deux champs écriraient au
    // même endroit — un défaut invisible au typecheck.
    expect(sansCommentaires(lire(VILLE))).toMatch(/champ === 'arrivee' \? 'arrivee' : 'depart'/);
  });

  it('le brouillon ne part qu’APRÈS la réussite', () => {
    /**
     * *On ne fait pas payer au membre une deuxième saisie pour une panne de
     * réseau.* La fiche compare les POSITIONS : vider avant l'appel serait
     * invisible à une simple recherche de présence.
     */
    const form = sansCommentaires(lire(FORMULAIRE));
    const appel = form.indexOf('await creerUneAlerte(');
    const vide = form.indexOf('viderLeBrouillon()');
    expect(appel).toBeGreaterThan(-1);
    expect(vide).toBeGreaterThan(appel);
  });

  it('aucun bouton DÉSACTIVÉ ne remplace une phrase', () => {
    /**
     * A209 : cette app ne grise pas un geste, elle dit ce qui manque. Le bouton
     * n'est RENDU que lorsque `refus === null`, et la phrase occupe sa place
     * sinon.
     */
    const form = sansCommentaires(lire(FORMULAIRE));
    expect(form).toContain('{refus === null ? (');
    expect(form).toContain("t(`wishes.creer.manque.${refus}`)");
    expect(form).toContain('accessibilityLiveRegion="polite"');
  });
});

/* ────────────── ② la règle de la période, importée des deux côtés ────────── */

describe('② une règle partagée est une règle IMPORTÉE', () => {
  it('le site importe la fenêtre au lieu de la recalculer', () => {
    const site = sansCommentaires(lire('apps/user-ui/src/lib/saved-route.helpers.ts'));
    expect(site).toContain("from \"@packages/alertes/periode\"");
    expect(site).toContain('fenetreDuChoix(');
    /**
     * **Le calcul ne doit plus y être.** `applyDateRangePreset` contenait, mot
     * pour mot, ce que le téléphone allait recopier : demain à minuit UTC, plus
     * trois ou six mois. On vise les DEUX gestes qui le composaient — une
     * recherche sur `setMonth` seul rougirait sur `detectPreset`, qui n'en a
     * pas besoin.
     */
    expect(site).not.toContain('setUTCHours(0, 0, 0, 0)');
    expect(site).not.toMatch(/preset === "3months" \? 3 : 6/);
  });

  it('le site délègue aussi ce qu’un lieu doit porter', () => {
    const modal = sansCommentaires(lire('apps/user-ui/src/components/saved-routes/CreateSavedRouteModal.tsx'));
    expect(modal).toContain('lieuComplet(');
    // L'ancienne copie conjuguait trois `!!` ; elle ne doit plus être là.
    expect(modal).not.toContain('!!p.city && !!p.country && !!p.countryCode');
  });

  it('le téléphone importe les mêmes règles, et n’en recopie aucune', () => {
    const form = sansCommentaires(lire(FORMULAIRE));
    expect(form).toContain("from '@packages/alertes/periode'");
    for (const nom of ['fenetreDuChoix', 'refusDeLAlerte', 'bornesDesDates', 'ouvertureDesDates']) {
      expect(form).toContain(nom);
    }
    expect(form).not.toContain('setMonth(');
    expect(form).not.toContain('setUTCFullYear(');
  });

  it('les quatre choix produisent la fenêtre attendue', () => {
    const MIDI = new Date('2026-12-04T12:00:00.000Z');
    expect(fenetreDuChoix('3mois', MIDI)).toEqual({
      debut: '2026-12-05T00:00:00.000Z',
      fin: '2027-03-05T00:00:00.000Z',
    });
    expect(fenetreDuChoix('6mois', MIDI)).toEqual({
      debut: '2026-12-05T00:00:00.000Z',
      fin: '2027-06-05T00:00:00.000Z',
    });
    // Les deux SANS fenêtre, et pour deux raisons différentes.
    expect(fenetreDuChoix('illimitee', MIDI)).toEqual({ debut: null, fin: null });
    expect(fenetreDuChoix('personnalisee', MIDI)).toEqual({ debut: null, fin: null });
  });

  it('un choix borné commence DEMAIN, à toute heure du jour', () => {
    /**
     * *Une alerte créée à 23 h qui commencerait aujourd'hui ne couvrirait
     * qu'une heure.* La règle se vérifie aux deux bords de la journée, et sur
     * un passage de mois — c'est là qu'une arithmétique naïve dérive.
     */
    for (const instant of [
      '2026-12-31T23:59:59.000Z',
      '2026-12-31T00:00:00.000Z',
      '2027-02-28T22:30:00.000Z',
    ]) {
      const f = fenetreDuChoix('3mois', new Date(instant));
      expect(f.debut).not.toBeNull();
      const debut = new Date(f.debut as string);
      expect(debut.getTime()).toBeGreaterThan(new Date(instant).getTime());
      expect(debut.toISOString()).toMatch(/T00:00:00\.000Z$/);
    }
  });

  it('aucune fenêtre ne perd un jour au changement d’heure', () => {
    /**
     * **LE DÉFAUT QUE CETTE FICHE A TROUVÉ, et il était déjà dans le site.**
     *
     * `setMonth` et `setDate` travaillent en heure LOCALE. En `Europe/Paris`,
     * un « 6 mois » ouvert le 5 décembre (CET) et refermé le 5 juin (CEST)
     * rendait `2027-06-04T23:00:00.000Z` : une alerte un jour plus courte que
     * demandée, et une expiration décalée d'autant (`computeExpiresAt` =
     * `latestDate` + 1 jour).
     *
     * La fiche d'aller-retour du site restait verte — sa tolérance va de 170 à
     * 195 jours. *Une tolérance qui absorbe un défaut est une tolérance qui le
     * cache.* On balaie donc les douze mois, aux deux heures qui encadrent un
     * minuit UTC, et on exige un minuit EXACT à l'arrivée.
     */
    for (let mois = 0; mois < 12; mois += 1) {
      for (const heure of ['00:30', '23:30']) {
        const jour = `2027-${`${mois + 1}`.padStart(2, '0')}-05`;
        const maintenant = new Date(`${jour}T${heure}:00.000Z`);
        for (const choix of ['3mois', '6mois'] as const) {
          const f = fenetreDuChoix(choix, maintenant);
          expect(f.debut).toMatch(/T00:00:00\.000Z$/);
          expect(f.fin).toMatch(/T00:00:00\.000Z$/);
          const debut = new Date(f.debut as string);
          const fin = new Date(f.fin as string);
          // Le jour du mois est conservé, et le mois a bien avancé de 3 ou 6.
          expect(fin.getUTCDate()).toBe(debut.getUTCDate());
          const avance =
            (fin.getUTCFullYear() - debut.getUTCFullYear()) * 12 +
            (fin.getUTCMonth() - debut.getUTCMonth());
          expect(avance).toBe(choix === '3mois' ? 3 : 6);
        }
      }
    }
  });

  it('la règle partagée ne mélange JAMAIS local et UTC', () => {
    /**
     * La garde structurelle, parce qu'*une leçon écrite n'est pas une leçon
     * apprise* : ce qui empêche la rechute est la forme, pas la mémoire. Aucun
     * setter ni getter de date en heure locale dans ce module.
     */
    const regle = sansCommentaires(lire('packages/libs/alertes/periode.ts'));
    expect(regle).not.toMatch(/\.setMonth\(|\.setDate\(|\.setHours\(|\.setFullYear\(/);
    expect(regle).not.toMatch(/\.getMonth\(\)|\.getDate\(\)|\.getHours\(\)|\.getFullYear\(\)/);
    // Et il reste PUR : quatre harnais doivent pouvoir le charger.
    expect(regle).not.toMatch(/^\s*import\s/m);
  });

  it('les bornes du sélecteur ne sont jamais plus strictes que le serveur', () => {
    /**
     * Le serveur tolère vingt-quatre heures de passé (`validateSavedRoutePayload`)
     * : interdire AUJOURD'HUI refuserait un départ possible. *Un contrôle plus
     * strict que la règle qu'il sert interdit du réel.*
     */
    const MIDI = new Date('2026-12-04T12:00:00.000Z');
    const bornes = bornesDesDates(MIDI);
    expect(bornes.debut.toISOString()).toBe('2026-12-04T00:00:00.000Z');
    expect(bornes.fin.toISOString()).toBe('2028-12-04T00:00:00.000Z');
    expect(HORIZON_EN_ANNEES).toBe(2);
    // L'ouverture est DEMAIN : le même bord que les choix bornés.
    expect(ouvertureDesDates(MIDI).toISOString()).toBe('2026-12-05T00:00:00.000Z');
    expect(ouvertureDesDates(MIDI).getTime()).toBeGreaterThanOrEqual(bornes.debut.getTime());
    expect(ouvertureDesDates(MIDI).getTime()).toBeLessThan(bornes.fin.getTime());
  });
});

/* ──────────── ③ ce que le serveur exige, exigé avant de partir ───────────── */

describe('③ une ville sans pays n’apparie rien', () => {
  it('les trois champs requis sont ceux que le serveur réclame', () => {
    /**
     * La liste n'est pas écrite de mémoire : elle est LUE dans la validation du
     * serveur. Si une quatrième exigence y apparaît un jour, cette garde ne
     * rougira pas toute seule — mais elle prouve au moins que les trois
     * d'aujourd'hui sont les bonnes.
     */
    const validation = sansCommentaires(lire(VALIDATION));
    for (const champ of [
      'originCity',
      'originCountry',
      'originCountryCode',
      'destinationCity',
      'destinationCountry',
      'destinationCountryCode',
    ]) {
      expect(validation).toContain(`input.${champ}`);
    }
    expect(validation).toContain('must be ISO 2 letters');
  });

  it('`lieuComplet` refuse chacune des trois absences', () => {
    const complet = { ville: 'Paris', pays: 'France', codePays: 'FR' };
    expect(lieuComplet(complet)).toBe(true);
    expect(lieuComplet(null)).toBe(false);
    for (const champ of ['ville', 'pays', 'codePays'] as const) {
      expect(lieuComplet({ ...complet, [champ]: null })).toBe(false);
      // Un espace n'est pas une valeur : le serveur `trim()` avant de juger.
      expect(lieuComplet({ ...complet, [champ]: '   ' })).toBe(false);
    }
  });

  it('la route de ville n’enregistre RIEN sans code pays', () => {
    /**
     * **Le premier jet tenait le détail pour un enrichissement.** Il
     * enregistrait la ville, refermait, et complétait après coup — or sans code
     * pays l'alerte n'est pas « moins précise », elle est impossible. La garde
     * épingle les deux gestes : le refus, et le fait qu'on attende avant de
     * refermer.
     */
    const ville = sansCommentaires(lire(VILLE));
    expect(ville).toContain('codePays.length === 0');
    expect(ville).toContain('Alert.alert(');
    const refus = ville.indexOf('codePays.length === 0');
    const ecriture = ville.indexOf('ecrireDansLeBrouillon({ [cible]: choisie }');
    const fermeture = ville.lastIndexOf('revenir(RETOUR)');
    expect(refus).toBeGreaterThan(-1);
    expect(ecriture).toBeGreaterThan(refus);
    expect(fermeture).toBeGreaterThan(ecriture);
  });

  it('les deux villes identiques se comparent sur le CODE, pas sur le nom', () => {
    /**
     * « France » et « France métropolitaine » sont deux libellés du même `FR`,
     * et c'est `FR` que le serveur appariera
     * (`originCountryCode.toUpperCase() === destinationCountryCode.toUpperCase()`).
     */
    const base = { choix: '3mois' as ChoixDePeriode, debut: null, fin: null };
    expect(
      refusDeLAlerte({
        ...base,
        depart: { ville: 'Paris', pays: 'France', codePays: 'FR' },
        arrivee: { ville: 'paris ', pays: 'France métropolitaine', codePays: 'fr' },
      })
    ).toBe('villes-identiques');
    // Deux homonymes dans deux pays sont un trajet RÉEL.
    expect(
      refusDeLAlerte({
        ...base,
        depart: { ville: 'Paris', pays: 'France', codePays: 'FR' },
        arrivee: { ville: 'Paris', pays: 'États-Unis', codePays: 'US' },
      })
    ).toBeNull();
  });

  it('les quatre refus arrivent dans l’ordre où le membre remplit', () => {
    const PARIS = { ville: 'Paris', pays: 'France', codePays: 'FR' };
    const DOUALA = { ville: 'Douala', pays: 'Cameroun', codePays: 'CM' };
    expect(
      refusDeLAlerte({ depart: null, arrivee: DOUALA, choix: '3mois', debut: null, fin: null })
    ).toBe('villes-incompletes');
    // Une ville sans code pays est INCOMPLÈTE, même si elle a un nom.
    expect(
      refusDeLAlerte({
        depart: { ville: 'Paris', pays: 'France', codePays: null },
        arrivee: DOUALA,
        choix: '3mois',
        debut: null,
        fin: null,
      })
    ).toBe('villes-incompletes');
    expect(
      refusDeLAlerte({
        depart: PARIS,
        arrivee: DOUALA,
        choix: 'personnalisee',
        debut: null,
        fin: null,
      })
    ).toBe('dates-manquantes');
    expect(
      refusDeLAlerte({
        depart: PARIS,
        arrivee: DOUALA,
        choix: 'personnalisee',
        debut: '2027-03-01',
        fin: '2027-01-01',
      })
    ).toBe('dates-inversees');
    // Une seule des deux bornes suffit : le serveur borne ce qu'il reçoit.
    expect(
      refusDeLAlerte({
        depart: PARIS,
        arrivee: DOUALA,
        choix: 'personnalisee',
        debut: '2027-01-01',
        fin: null,
      })
    ).toBeNull();
  });

  it('une date ILLISIBLE n’est pas une date inversée', () => {
    /**
     * Toute comparaison avec `NaN` est fausse dans les deux sens : refuser sur
     * `d > f` ferait passer l'entrée sans qu'aucune condition ne l'ait choisie
     * — le défaut `formatExpiresIn` d'A224 lot 3.
     */
    expect(
      refusDeLAlerte({
        depart: { ville: 'Paris', pays: 'France', codePays: 'FR' },
        arrivee: { ville: 'Douala', pays: 'Cameroun', codePays: 'CM' },
        choix: 'personnalisee',
        debut: 'bientôt',
        fin: '2027-01-01',
      })
    ).toBeNull();
  });

  it('les dix-huit champs du contrat partent, et `cityCode` vaut `null` des deux côtés', () => {
    /**
     * Le site lui-même écrit `originCityCode: originPlace.cityCode ?? null` et
     * son autocomplétion n'en produit pas : une alerte créée au téléphone
     * s'apparie donc exactement comme une alerte créée au site. *Un champ
     * déclaré que personne ne remplit n'est pas une parité manquante.*
     */
    const api = sansCommentaires(lire(API));
    for (const champ of [
      'originCity',
      'originCountry',
      'originCountryCode',
      'originPlaceId',
      'originLat',
      'originLng',
      'destinationCity',
      'destinationCountry',
      'destinationCountryCode',
      'destinationPlaceId',
      'destinationLat',
      'destinationLng',
      'earliestDate',
      'latestDate',
      'includeNearby',
      'emailEnabled',
    ]) {
      expect(api).toContain(`${champ}:`);
    }
    expect(api).toMatch(/originCityCode: null/);
    expect(api).toMatch(/destinationCityCode: null/);
  });
});

/* ─────────── ④ aucune sortie ne mène à un refus du serveur ──────────────── */

describe('④ la saisie libre est coupée ICI, et seulement ici', () => {
  it('la route de l’alerte la refuse', () => {
    expect(sansCommentaires(lire(VILLE))).toContain('accepteLaSaisieLibre={false}');
  });

  it('le sélecteur la laisse ALLUMÉE par défaut', () => {
    /**
     * Les deux appelants d'origine — la recherche et la publication — doivent
     * rester inchangés : pour eux, le texte tapé EST une sortie valable (le
     * serveur cherche sur un nom de ville). *Un défaut qui change le
     * comportement de ses appelants n'est pas un défaut, c'est une migration.*
     */
    const picker = sansCommentaires(lire('apps/mobile/src/components/city-picker.tsx'));
    expect(picker).toContain('accepteLaSaisieLibre = true');
    expect(picker).toContain('{accepteLaSaisieLibre ? (');
  });

  it('aucun autre appelant ne la coupe par accident', () => {
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const fichiers: string[] = [];
    const pile = [join(RACINE, 'apps/mobile/src')];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        if (entree === 'node_modules') continue;
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (complet.endsWith('.tsx')) fichiers.push(complet);
      }
    }
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(fichiers.length).toBeGreaterThan(40);
    const coupeurs = fichiers
      .filter((f) => sansCommentaires(readFileSync(f, 'utf8')).includes('accepteLaSaisieLibre={false}'))
      .map((f) => f.slice(RACINE.length + 1));
    expect(coupeurs).toEqual([VILLE]);
  });
});

/* ───────────── ⑤ les clés CALCULÉES, dans les DEUX dictionnaires ─────────── */

describe('⑤ aucune clé calculée ne manque à un dictionnaire', () => {
  const dictionnaire = (langue: 'fr' | 'en'): Record<string, unknown> =>
    JSON.parse(lire(`apps/mobile/messages/${langue}/favorites.json`)) as Record<string, unknown>;

  const creer = (langue: 'fr' | 'en'): Record<string, unknown> =>
    ((dictionnaire(langue).wishes as Record<string, unknown>).creer ?? {}) as Record<
      string,
      unknown
    >;

  /**
   * **L'ANGLE MORT DE D83, à l'identique.** Une clé CALCULÉE
   * (`wishes.creer.periodes.${choix}`) se type toujours — `tsc` ne la voit pas
   * —, le miroir FR/EN de la CI compare les deux langues ENTRE ELLES et serait
   * vert si la clé manquait des deux, et ce harnais ne rend aucun composant.
   * Une clé absente fait lire au membre le CHEMIN de la clé.
   */
  it.each(['fr', 'en'] as const)('les quatre périodes sont nommées en %s', (langue) => {
    const periodes = creer(langue).periodes as Record<string, string>;
    expect(CHOIX_DE_PERIODE.length).toBe(4);
    for (const choix of CHOIX_DE_PERIODE) {
      expect(typeof periodes[choix]).toBe('string');
      expect((periodes[choix] ?? '').length).toBeGreaterThan(0);
    }
    // Aucune clé en trop : une cinquième période nommée et jamais offerte
    // serait une promesse que le sélecteur ne tient pas.
    expect(Object.keys(periodes).sort()).toEqual([...CHOIX_DE_PERIODE].sort());
  });

  const REFUS: readonly RefusDAlerte[] = [
    'villes-incompletes',
    'villes-identiques',
    'dates-manquantes',
    'dates-inversees',
  ];

  it.each(['fr', 'en'] as const)('les quatre refus de saisie se lisent en %s', (langue) => {
    const manque = creer(langue).manque as Record<string, string>;
    for (const refus of REFUS) {
      expect(typeof manque[refus]).toBe('string');
    }
    expect(Object.keys(manque).sort()).toEqual([...REFUS].sort());
  });

  it.each(['fr', 'en'] as const)('les refus du SERVEUR se lisent en %s', (langue) => {
    const refus = creer(langue).refus as Record<string, string>;
    /**
     * Les trois codes sont LUS dans le contrôleur, pas rappelés de mémoire —
     * j'avais écrit `SAVED_ROUTE_LIMIT` dans un commentaire de `favorite.api.ts`
     * et ce code n'existe nulle part. *Un code inventé est une phrase que le
     * membre ne verra jamais.*
     */
    const controleur = sansCommentaires(lire(CONTROLEUR));
    for (const code of ['ROUTE_ALERT_LIMIT', 'ROUTE_ALERT_DUPLICATE', 'ROUTE_ALERT_INVALID']) {
      expect(controleur).toContain(`code: "${code}"`);
      expect(typeof refus[code]).toBe('string');
    }
    // Et le repli, pour tout code que l'écran ne connaît pas (D83).
    expect(typeof refus.inconnu).toBe('string');
    expect(sansCommentaires(lire(FORMULAIRE))).toContain("t('wishes.creer.refus.inconnu')");
  });

  it.each(['fr', 'en'] as const)('la porte de l’état vide a son mot en %s', (langue) => {
    const wishes = dictionnaire(langue).wishes as Record<string, string>;
    expect(typeof wishes.emptyAction).toBe('string');
    expect(wishes.emptyAction.length).toBeGreaterThan(0);
  });

  it('aucune clé ne porte de point', () => {
    // next-intl refuse le NAMESPACE entier au rendu si une clé contient un `.`.
    const parcourir = (objet: unknown, chemin: string[]): void => {
      if (typeof objet !== 'object' || objet === null) return;
      for (const [cle, valeur] of Object.entries(objet)) {
        expect(cle).not.toContain('.');
        parcourir(valeur, [...chemin, cle]);
      }
    };
    for (const langue of ['fr', 'en'] as const) parcourir(dictionnaire(langue), []);
  });
});

/* ────────────────── ⑥ un seul nom par concept, deux fronts ──────────────── */

describe('⑥ les quatre périodes portent les mots du site', () => {
  /** Le site nomme les mêmes choix en anglais : sa table de correspondance. */
  const MEMES: Readonly<Record<ChoixDePeriode, string>> = {
    '3mois': '3months',
    '6mois': '6months',
    illimitee: 'unlimited',
    personnalisee: 'custom',
  };

  it.each(['fr', 'en'] as const)('mot pour mot, en %s', (langue) => {
    /**
     * D190 : *on vise un USAGE, jamais une orthographe* — mais ici l'usage EST
     * le mot, et D102 a déjà attrapé deux libellés anglais inventés (« Dry &
     * sealed food » contre « Dry sealed food »). Le dictionnaire du site est lu
     * avec `readFileSync`, jamais importé : un `import` à travers une frontière
     * de projet ferait BUILD user-ui avant les fiches du mobile (D93).
     *
     * Les apostrophes sont normalisées : le site écrit `'`, le téléphone `’`,
     * et ce n'est pas un désaccord de vocabulaire.
     */
    const site = JSON.parse(lire(`apps/user-ui/messages/${langue}/savedRoutes.json`)) as {
      create: { presets: Record<string, string> };
    };
    const tel = (
      (JSON.parse(lire(`apps/mobile/messages/${langue}/favorites.json`)) as {
        wishes: { creer: { periodes: Record<string, string> } };
      }).wishes.creer.periodes
    );
    const normalise = (s: string): string => s.replace(/[’']/g, "'");
    for (const [ici, labas] of Object.entries(MEMES) as [ChoixDePeriode, string][]) {
      expect(normalise(tel[ici])).toBe(normalise(site.create.presets[labas]));
    }
  });

  it('la table de correspondance couvre les quatre, et le site n’en a pas un cinquième', () => {
    expect(Object.keys(MEMES).sort()).toEqual([...CHOIX_DE_PERIODE].sort());
    const site = JSON.parse(lire('apps/user-ui/messages/fr/savedRoutes.json')) as {
      create: { presets: Record<string, string> };
    };
    expect(Object.keys(site.create.presets).sort()).toEqual(Object.values(MEMES).sort());
  });
});
