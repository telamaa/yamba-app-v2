/**
 * ladresse-se-tape-sur-le-site.spec.ts — la promesse a enfin son écran (D250).
 * =============================================================================
 * **Le site PROMETTAIT la saisie manuelle depuis D233, dans les deux langues, et
 * ne l'offrait nulle part.** `common.places.unavailable` : « La recherche de
 * lieux est indisponible. **Tu peux saisir le lieu à la main.** » Aucun des dix
 * montages de `CityAutocomplete` n'avait ce geste. *Une phrase traduite pour un
 * geste qu'aucun écran n'offre dit qu'il manque un écran* — et celle-là le
 * disait au membre, au moment exact où il est bloqué.
 *
 * Ces fiches tiennent, dans cet ordre :
 *   ① la promesse et le geste sont ENSEMBLE — c'est la règle du lot ;
 *   ② la règle de D240 est appelée, jamais recopiée ;
 *   ③ la porte existe SOUS des suggestions, pas seulement sur le vide ;
 *   ④ « aucun lieu ne correspond » est ATTEIGNABLE (il ne l'était jamais) ;
 *   ⑤ les deux copies du type d'un lieu ne divergent pas — un commentaire
 *     demandait de les tenir à jour, personne ne le vérifiait ;
 *   ⑥ un nom accessible ne s'écrit pas en dur, et la dette est COMPTÉE.
 *
 * Les composants sont lus au `readFileSync`, jamais importés : le harnais du
 * site est en `testEnvironment: node` et ne rend aucun composant (A224).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SITE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(SITE, chemin), 'utf8');
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^[ \t]*\/\/.*$/gm, '');

const AUTOCOMPLETE = lire('src/components/search/CityAutocomplete.tsx');
const AUTOCOMPLETE_NU = sansCommentaires(AUTOCOMPLETE);
const FORMULAIRE_NU = sansCommentaires(lire('src/components/search/SaisieManuelleDuLieu.tsx'));
const textes = (langue: string) =>
  JSON.parse(lire(`messages/${langue}/common.json`)) as {
    places: Record<string, string | Record<string, string>>;
  };

describe('D250 ① la promesse et le geste vont ensemble', () => {
  it.each(['fr', 'en'])('%s — la phrase d’indisponibilité renvoie à une saisie à la main', (langue) => {
    const phrase = String(textes(langue).places['unavailable']).toLowerCase();
    // Elle existe depuis D233 et n'est PAS modifiée par ce lot : ce qui change,
    // c'est qu'elle devient vraie.
    expect(phrase).toMatch(/à la main|by hand/);
  });

  it('…et le composant MONTE le formulaire qu’elle promet', () => {
    expect(AUTOCOMPLETE_NU).toContain('<SaisieManuelleDuLieu');
    expect(AUTOCOMPLETE_NU).toContain('validerLaSaisieManuelle');
  });

  it('la sortie manuelle rend la forme que les dix montages attendent', () => {
    /**
     * Le défaut qu'on évite : une seconde forme de retour, qu'il faudrait
     * apprendre à dix appelants. La saisie manuelle remplit un `PlaceDetails`
     * — `placeId` vide, pas de coordonnées, code pays CHOISI.
     */
    const debut = AUTOCOMPLETE_NU.indexOf('const validerLaSaisieManuelle');
    expect(debut).toBeGreaterThanOrEqual(0); // sans la garde, la tranche serait vide (D98)
    const bloc = AUTOCOMPLETE_NU.slice(debut, AUTOCOMPLETE_NU.indexOf('useEffect(', debut));
    expect(bloc).toContain('onPlaceSelect?.(');
    expect(bloc).toContain('placeId: ""');
    expect(bloc).toContain('lat: null');
    expect(bloc).toContain('lng: null');
    expect(bloc).toContain('countryCode: adresse.countryCode');
    // Le NOM du pays, exigé non vide par `lieuComplet` (D197) à côté du code.
    expect(bloc).toContain('countryName(');
  });
});

describe('D250 ② la règle est appelée, pas recopiée', () => {
  it('le composant demande au module QUAND offrir la porte', () => {
    expect(AUTOCOMPLETE_NU).toContain('offrirLaSaisieManuelle(etat)');
    expect(AUTOCOMPLETE_NU).toContain('mettreEnAvantLaSaisieManuelle(etat)');
  });

  it('le formulaire demande au module les champs, les manques et la forme', () => {
    for (const appel of ['champsDuFormulaire(', 'manquesDeLAdresse(', 'adresseManuelle(']) {
      expect(FORMULAIRE_NU).toContain(appel);
    }
  });

  it('et il ne réécrit AUCUNE des règles de D240', () => {
    for (const interdit of ['PAYS_SANS_CODE_POSTAL = ', '"city", "countryCode"', '/^\\d{5}$/']) {
      expect(FORMULAIRE_NU).not.toContain(interdit);
    }
  });

  it('le pays passe par le contrôle NATIF de la plateforme', () => {
    /**
     * Un `<select>` : cherchable au clavier dans tous les navigateurs, annoncé
     * correctement par un lecteur d'écran, et c'est le sélecteur du système qui
     * s'ouvre sur un téléphone. Le jumeau natif sert une liste cherchable —
     * *même règle, même liste de codes, geste de la plateforme* (A207/D143,
     * comme la glissière du site contre le pas-à-pas du téléphone, D101).
     */
    expect(FORMULAIRE_NU).toContain('<select');
    expect(FORMULAIRE_NU).toContain('paysQuiCorrespondent(');
    expect(FORMULAIRE_NU).toContain('Intl.Collator');
    // Et aucun nom de pays écrit en dur : ils viennent du système (D140).
    expect(FORMULAIRE_NU).not.toContain('France"');
  });
});

describe('D250 ③ la porte existe sous des suggestions', () => {
  it('elle est rendue APRÈS la liste des propositions', () => {
    // `items.map(...)` d'abord, la porte ensuite : sinon elle n'apparaîtrait
    // que sur une liste vide, et la bonne adresse manque le plus souvent d'une
    // liste qui n'est PAS vide.
    const liste = AUTOCOMPLETE_NU.indexOf('items.map(');
    const porte = AUTOCOMPLETE_NU.indexOf('offrirLaSaisieManuelle(etat)');
    expect(liste).toBeGreaterThanOrEqual(0);
    expect(porte).toBeGreaterThan(liste);
  });

  it('la question ne s’affiche que quand elle vient d’être posée', () => {
    const debut = AUTOCOMPLETE_NU.indexOf('offrirLaSaisieManuelle(etat)');
    expect(debut).toBeGreaterThanOrEqual(0);
    const bloc = AUTOCOMPLETE_NU.slice(debut, debut + 1600);
    /**
     * **La fenêtre prouve qu'elle couvre son objet, et c'est un rouge payé
     * ici** : 900 caractères s'arrêtaient juste avant le libellé, mangés par
     * les classes Tailwind. *Une tranche de taille fixe est une borne qu'il
     * faut démontrer* — sans cette ligne, agrandir le bouton rendrait la fiche
     * verte en cessant de voir ce qu'elle garde (le défaut de D98, en version
     * lente).
     */
    expect(bloc).toContain('setModeManuel(true)');
    expect(bloc).toMatch(/misEnAvant \?[\s\S]{0,200}notFound/);
    expect(bloc).toContain('tPlaces("manual")');
  });

  it('et les CINQ états du module sont produits par le composant', () => {
    for (const valeur of ['"repos"', '"charge"', '"resultats"', '"aucun"', '"indisponible"']) {
      expect(AUTOCOMPLETE_NU).toContain(valeur);
    }
  });
});

describe('D250 ④ « aucun lieu ne correspond » est atteignable', () => {
  it('la liste s’ouvre sur une recherche SANS résultat', () => {
    /**
     * **Le défaut, et il est dans une condition :** `open && (items.length > 0
     * || indisponible)` fermait la liste quand la recherche ne rendait rien.
     * D247 a séparé « pas pu demander » de « rien trouvé », puis n'a donné de
     * voix qu'au premier.
     */
    const debut = AUTOCOMPLETE_NU.indexOf('const shouldShowDropdown');
    expect(debut).toBeGreaterThanOrEqual(0);
    const bloc = AUTOCOMPLETE_NU.slice(debut, debut + 240);
    expect(bloc).toContain('etat === "aucun"');
    expect(bloc).toContain('modeManuel');
  });

  it('et la phrase existe dans les deux langues', () => {
    for (const langue of ['fr', 'en']) {
      expect(String(textes(langue).places['noResult']).length).toBeGreaterThan(10);
    }
    expect(AUTOCOMPLETE_NU).toContain('tPlaces("noResult")');
  });

  it('les clés CALCULÉES du formulaire existent dans les deux langues (D83)', () => {
    // Angle mort que ni `tsc` (un gabarit se type toujours) ni le contrôle i18n
    // (il compare FR et EN entre EUX) ne voit.
    const CHAMPS = ['streetLine1', 'complement', 'postalCode', 'city', 'countryCode'];
    const TAPABLES = ['streetLine1', 'complement', 'postalCode', 'city'];
    for (const langue of ['fr', 'en']) {
      const places = textes(langue).places;
      const champs = places['fields'] as Record<string, string>;
      const indices = places['hints'] as Record<string, string>;
      for (const champ of CHAMPS) expect(champs[champ]).toBeTruthy();
      for (const champ of TAPABLES) expect(indices[champ]).toBeTruthy();
    }
  });
});

describe('D250 ⑤ les deux copies du type d’un lieu ne divergent pas', () => {
  it('`PlaceInfo` porte exactement les champs de `PlaceDetails`', () => {
    /**
     * **Un commentaire demandait de les tenir à jour, et rien ne le
     * vérifiait** : `create-trip.types.ts` dit « IMPORTANT: doit rester
     * compatible avec `PlaceDetails` […] C'est la même structure. » *Une
     * consigne de synchronisation sans contrôle est une divergence à
     * retardement* — et c'est pour cela que ce lot n'a PAS ajouté de champ au
     * type : il aurait cassé en silence la compatibilité que ce commentaire
     * affirme.
     */
    const champsDe = (source: string, nom: string) => {
      const debut = source.indexOf(nom);
      expect(debut).toBeGreaterThanOrEqual(0);
      const bloc = source.slice(debut, source.indexOf('\n};', debut));
      expect(bloc.length).toBeGreaterThan(100); // la tranche n'est pas vide (D98)
      return [...sansCommentaires(bloc).matchAll(/^\s{2}(\w+):/gm)].map((m) => m[1]).sort();
    };
    const details = champsDe(AUTOCOMPLETE, 'export type PlaceDetails = {');
    const info = champsDe(lire('src/components/trips/create/create-trip.types.ts'), 'export type PlaceInfo = {');
    expect(details.length).toBeGreaterThanOrEqual(10);
    expect(info).toEqual(details);
  });
});

describe('D250 ⑥ un nom accessible ne s’écrit pas en dur', () => {
  /**
   * **MESURÉ le 07/12/2026 : douze `aria-label` littéraux**, et le comptage dit
   * plus que le nombre — **dix sont en ANGLAIS** (« Previous month »,
   * « Dismiss », « Back », « Remove », « Swap ») et deux en FRANÇAIS, sur un
   * produit dont la langue de référence est le français. Un lecteur d'écran y
   * reçoit donc un mélange des deux langues, et rien ne le signale à l'œil.
   *
   * Ce lot en corrige UN (celui du champ de lieu, « Effacer ») et COMPTE les
   * autres. Le plafond ne peut que DESCENDRE : *un plancher doit monter avec le
   * travail, un reste doit fondre* (D142, et la forme exacte de
   * `icones.spec.ts`).
   */
  const PLAFOND_AU_07_12_2026 = 11;
  /** La seule exception de droit : un nom de marque ne se traduit pas. */
  const DE_DROIT = ['HeaderLogo.tsx'];

  /** Un balayage maison : `child_process` dans une fiche serait un harnais
      dans un harnais, et `grep` n'est pas le même sur toutes les machines. */
  const litteraux = () => {
    const trouves: string[] = [];
    const marcher = (dossier: string) => {
      for (const entree of readdirSync(dossier)) {
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) marcher(complet);
        else if (entree.endsWith('.tsx') && /aria-label="[^"{]+"/.test(readFileSync(complet, 'utf8'))) {
          trouves.push(complet);
        }
      }
    };
    marcher(join(SITE, 'src'));
    return trouves;
  };

  it('le composant de lieu n’en porte plus aucun', () => {
    expect(AUTOCOMPLETE_NU).not.toMatch(/aria-label="[^"{]+"/);
    expect(AUTOCOMPLETE_NU).toContain('aria-label={tPlaces("clear")}');
    expect(FORMULAIRE_NU).not.toMatch(/aria-label="[^"{]+"/);
  });

  it('et la dette ne grandit jamais', () => {
    const trouves = litteraux().filter((f) => !DE_DROIT.some((nom) => f.endsWith(nom)));
    // La garde se garde elle-même : un `grep` muet rendrait zéro et cette
    // fiche serait verte pour avoir mal lu (A224 lot 5, le détecteur qui
    // contenait son propre défaut).
    expect(litteraux().length).toBeGreaterThan(0);
    expect(trouves.length).toBeLessThanOrEqual(PLAFOND_AU_07_12_2026);
  });
});

/**
 * **D250 bis — la porte se LIT dans les deux régimes.**
 *
 * Le défaut a été constaté sur le TÉLÉPHONE en recette (09/12/2026) : au
 * repos, le libellé portait le poids d'un indice et n'a pas été vu. Le site
 * portait le même défaut, écrit avec d'autres mots (`text-slate-500` au lieu
 * de `textSecondary`) — *après avoir corrigé un écran, on COMPTE ses jumeaux*
 * (D97, D103, et A224 lot 4 qui en avait trouvé QUATRE copies).
 *
 * La fiche n'épingle pas un style du jour (il changerait, et elle rougirait
 * pour rien — D98) : elle épingle que le libellé n'est pas rendu au poids d'un
 * indice, et que les deux régimes restent distincts autrement.
 */
describe('D250 bis la porte se lit dans les deux régimes', () => {
  const debut = AUTOCOMPLETE_NU.indexOf('offrirLaSaisieManuelle(etat)');
  const bloc = AUTOCOMPLETE_NU.slice(debut, debut + 1600);

  it('la fiche lit bien la région de la porte', () => {
    expect(debut).toBeGreaterThanOrEqual(0);
    expect(bloc).toContain('tPlaces("manual")');
  });

  it('les DEUX régimes rendent le libellé lisible', () => {
    // Les deux branches du ternaire de classes sont lues telles quelles : ce
    // qui distingue les régimes doit être la COULEUR D'ACCENT, jamais le poids.
    const ternaire = bloc.match(/misEnAvant[\s\S]{0,40}\?\s*("[^"]*")[\s\S]{0,20}:\s*("[^"]*")/);
    expect(ternaire).not.toBeNull();
    const [misEnAvant, auRepos] = [ternaire![1], ternaire![2]];
    expect(misEnAvant).toContain('font-semibold');
    expect(auRepos).toContain('font-semibold');
    // Le gris d'un texte secondaire ne nomme pas une action.
    expect(auRepos).not.toContain('text-slate-500');
  });

  it('et la question reste réservée au régime mis en avant — D240 ② tient', () => {
    expect(bloc).toMatch(/misEnAvant \?[\s\S]{0,200}notFound/);
  });
});
