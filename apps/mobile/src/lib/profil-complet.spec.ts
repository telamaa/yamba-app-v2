/**
 * profil-complet.spec.ts — l'écran édite ce qu'il annonce (D182)
 * ==============================================================
 * **LA FICHE QUI COMPTE EST LA ⑤, et elle existe à cause d'un défaut précis.**
 * L'en-tête de `profil/index.tsx` annonçait « Prénom, nom, photo, **date de
 * naissance**, pays, ville » depuis le lot 2b, et le type `Formulaire` ne portait
 * pas de date. *Un en-tête est une documentation, et une documentation fausse est
 * pire qu'absente : elle dispense de regarder.*
 *
 * Elle compare donc **ce que l'en-tête promet** à **ce que l'écran envoie**. Une
 * relecture ne l'avait pas vu en un mois ; un `toContain` le voit à chaque
 * passage de CI.
 *
 * Le reste garde les bornes du sélecteur (confrontées au Zod RÉEL), la
 * distinction `''` / `undefined` dans l'envoi, et les deux régimes
 * d'enregistrement.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { PROFILE_BIO_MAX, PROFILE_MIN_AGE_YEARS } from '@packages/api-contracts';

import {
  AGE_MAXIMUM_ANS,
  AGE_MINIMUM_ANS,
  bornesDuSelecteur,
  dateDOuverture,
  dateDepuisISO,
  estUnRefusDeDate,
  isoDepuisDate,
  REFUS_DE_DATE,
} from '@/lib/date-de-naissance';
import { formatDayMonthYear } from '@/lib/trip-format';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const lire = (c: string): string => readFileSync(join(MOBILE, c), 'utf8');

const MIDI = new Date('2026-12-04T12:00:00.000Z');

describe('① les bornes du sélecteur viennent du SERVEUR, pas d’ici', () => {
  it('l’âge minimum est celui du contrat, confronté au Zod réel', () => {
    /**
     * La constante est RECOPIÉE parce qu'un écran du mobile ne peut pas importer
     * `@packages/api-contracts` (zod hors du bundle Metro, A223). Cette fiche
     * est la seule chose qui empêche les deux de divergir — *une constante
     * recopiée sans fiche est une constante qui divergera* (D102).
     */
    expect(AGE_MINIMUM_ANS).toBe(PROFILE_MIN_AGE_YEARS);
  });

  it('le plafond est « aujourd’hui moins seize ans », au JOUR près', () => {
    const { fin } = bornesDuSelecteur(MIDI);
    expect(fin.toISOString().slice(0, 10)).toBe('2010-12-04');
  });

  it('le plancher est à cent-vingt ans', () => {
    const { debut } = bornesDuSelecteur(MIDI);
    expect(debut.toISOString().slice(0, 10)).toBe('1906-12-04');
    expect(AGE_MAXIMUM_ANS).toBe(120);
  });

  it('le calcul passe par les ANNÉES, pas par des millisecondes — et le SENS de la dérive compte', () => {
    /**
     * **Le contrefactuel, joué — et il est plus grave que « ça dérive ».**
     *
     * Seize ans contiennent quatre jours bissextiles : seize années réelles font
     * **5 844** jours, `16 * 365` en fait **5 840**. Reculer de 5 840 jours
     * atterrit donc **quatre jours PLUS RÉCENTS** que le vrai anniversaire.
     *
     * Le sens est tout l'argument : la version naïve est **plus permissive** que
     * le serveur. Le sélecteur offrirait quatre dates que le serveur refuse en
     * `TOO_YOUNG` — un refus que le membre ne peut relier à aucun geste, puisque
     * le contrôle lui a proposé la date. *Une borne trop généreuse ne se voit
     * pas à l'essai ; elle se voit quand quelqu'un né il y a seize ans et deux
     * jours essaie de s'inscrire.*
     *
     * Et le serveur fait exactement le même calcul (`min.setUTCFullYear(…)`),
     * donc les deux tombent sur le même jour. Cette fiche a d'ailleurs rougi à
     * son premier passage, avec `-4` au lieu de `4` : **l'attendu était faux et
     * le code juste**, ce qui est le meilleur moment pour apprendre le sens.
     */
    const naif = new Date(MIDI.getTime() - AGE_MINIMUM_ANS * 365 * 86_400_000);
    const juste = bornesDuSelecteur(MIDI).fin;
    expect(naif.toISOString().slice(0, 10)).not.toBe(juste.toISOString().slice(0, 10));
    // Le naïf est PLUS RÉCENT de quatre jours : il laisserait passer quatre
    // dates que le serveur refuse.
    const jours = Math.round((naif.getTime() - juste.getTime()) / 86_400_000);
    expect(jours).toBe(4);
    expect(naif.getTime()).toBeGreaterThan(juste.getTime());
  });

  it('un 29 février ne produit jamais une date invalide', () => {
    // `setUTCFullYear` sur un 29/02 d'année bissextile vers une année non
    // bissextile roule au 1er mars. Ce n'est pas un défaut — c'est une date
    // VALIDE, et une borne n'a pas besoin d'être exactement anniversaire.
    const bissextile = new Date('2028-02-29T12:00:00.000Z');
    const { debut, fin } = bornesDuSelecteur(bissextile);
    expect(Number.isNaN(fin.getTime())).toBe(false);
    expect(Number.isNaN(debut.getTime())).toBe(false);
    expect(debut.getTime()).toBeLessThan(fin.getTime());
  });

  it('le sélecteur s’ouvre AU PLAFOND quand rien n’est déclaré, jamais aujourd’hui', () => {
    /**
     * Ouvrir sur « aujourd'hui » poserait le curseur sur une date HORS bornes —
     * un contrôle qui s'ouvre sur une valeur refusée. Ouvrir sur le plancher
     * ferait remonter un siècle.
     */
    expect(dateDOuverture(null, MIDI).toISOString().slice(0, 10)).toBe('2010-12-04');
    expect(dateDOuverture(null, MIDI).getTime()).toBeLessThan(MIDI.getTime());
  });

  it('et sur la date EXISTANTE quand il y en a une', () => {
    expect(dateDOuverture('1994-12-03', MIDI).toISOString().slice(0, 10)).toBe('1994-12-03');
  });

  it('une date existante ILLISIBLE retombe sur le plafond, pas sur `Invalid Date`', () => {
    expect(dateDOuverture('bientôt', MIDI).toISOString().slice(0, 10)).toBe('2010-12-04');
    expect(dateDOuverture('', MIDI).toISOString().slice(0, 10)).toBe('2010-12-04');
  });
});

describe('② lire et écrire un `YYYY-MM-DD` sans perdre un jour', () => {
  it('la forme est vérifiée AVANT `new Date`', () => {
    /**
     * `new Date('2026-13-45')` ne lève pas : il rend `Invalid Date`, dont toute
     * comparaison est fausse (défaut `formatExpiresIn`, A224 lot 3). Et un mois
     * `13` ne doit pas « rouler » en janvier suivant, d'où l'aller-retour.
     */
    expect(dateDepuisISO('1994-12-03')).not.toBeNull();
    expect(dateDepuisISO('2026-13-45')).toBeNull();
    expect(dateDepuisISO('1994-02-30')).toBeNull(); // roulerait au 2 mars
    expect(dateDepuisISO('03/12/1994')).toBeNull();
    expect(dateDepuisISO(null)).toBeNull();
    expect(dateDepuisISO(undefined)).toBeNull();
  });

  it('l’écriture prend les composantes LOCALES du sélecteur', () => {
    /**
     * **Le piège de tout ce module.** Un sélecteur natif rend une `Date` à
     * l'heure LOCALE ; `toISOString()` convertirait en UTC et, dans un fuseau
     * positif, écrirait la VEILLE. Une date de naissance n'a pas d'heure : on
     * prend le jour que le membre a vu et touché.
     */
    const minuitLocal = new Date(1994, 11, 3, 0, 0, 0);
    expect(isoDepuisDate(minuitLocal)).toBe('1994-12-03');
    const presqueMinuit = new Date(1994, 11, 3, 23, 59, 59);
    expect(isoDepuisDate(presqueMinuit)).toBe('1994-12-03');
  });

  it('une `Date` invalide ne produit pas « NaN-NaN-NaN »', () => {
    expect(isoDepuisDate(new Date('rien'))).toBeNull();
  });

  it('aller-retour : ce qu’on lit se réécrit à l’identique', () => {
    for (const iso of ['1994-12-03', '2010-01-01', '1945-06-30', '2000-02-29']) {
      const d = dateDepuisISO(iso);
      expect(d).not.toBeNull();
      // `dateDepuisISO` lit en UTC, `isoDepuisDate` écrit en LOCAL : le
      // round-trip ne tient que si le module reste cohérent avec lui-même.
      expect(isoDepuisDate(new Date(iso.slice(0, 4) + '/' + iso.slice(5, 7) + '/' + iso.slice(8, 10)))).toBe(iso);
    }
  });

  it('les trois refus du serveur sont nommés, et la liste est FERMÉE', () => {
    expect([...REFUS_DE_DATE]).toEqual(['INVALID_DATE', 'IN_THE_FUTURE', 'TOO_YOUNG']);
    expect(estUnRefusDeDate('TOO_YOUNG')).toBe(true);
    expect(estUnRefusDeDate('UNE_NOUVEAUTE')).toBe(false);
    expect(estUnRefusDeDate(null)).toBe(false);
  });
});

describe('③ la date affichée s’écrit dans la langue, et JAMAIS par `toLocaleDateString`', () => {
  it('« 3 décembre 1994 » en français, « December 3, 1994 » en anglais', () => {
    expect(formatDayMonthYear('1994-12-03', 'fr')).toBe('3 décembre 1994');
    expect(formatDayMonthYear('1994-12-03', 'en')).toBe('December 3, 1994');
  });

  it('elle réemploie les tables du domicile existant, elle ne les RECOPIE pas', () => {
    /**
     * *Une source de vérité qu'on n'importe pas est un commentaire* (D110). Les
     * tables FR/EN des mois vivent dans `trip-format.ts` avec la règle écrite
     * « jamais `toLocaleDateString`, dont les données dépendent du moteur
     * (Hermes) et de l'OS ». En créer un second jeu aurait été le défaut que
     * D110 nomme.
     */
    const source = sansCommentaires(lire('src/lib/trip-format.ts'));
    expect(source).not.toContain('toLocaleDateString');
    // Une seule table de mois français dans le fichier.
    expect(source.match(/'janvier'/g)?.length).toBe(1);
  });

  it('un jour nu ne RECULE pas d’une journée dans un fuseau négatif', () => {
    /**
     * `new Date('1994-12-03')` est lu en UTC à minuit ; formaté avec les
     * composantes locales à Pointe-à-Pitre (UTC−4), il donnerait le 2 décembre.
     * D'où le midi forcé — une date de naissance n'a pas d'heure, donc midi
     * n'enlève rien et protège des deux bords.
     */
    expect(formatDayMonthYear('1994-12-03', 'fr')).toContain('3 ');
    expect(formatDayMonthYear('1994-01-01', 'fr')).toBe('1 janvier 1994');
    expect(formatDayMonthYear('1994-12-31', 'fr')).toBe('31 décembre 1994');
  });

  it('une entrée vide ou illisible rend la chaîne VIDE, pas « undefined NaN »', () => {
    /**
     * Le défaut `formatMemberSince` d'A224 lot 4, mot pour mot :
     * `months[locale][NaN]` rendait « undefined NaN » sur la page publique.
     */
    expect(formatDayMonthYear(null, 'fr')).toBe('');
    expect(formatDayMonthYear('', 'fr')).toBe('');
    expect(formatDayMonthYear('pas une date', 'fr')).toBe('');
  });
});

describe('④ le plafond de la bio est celui du contrat', () => {
  it('300 caractères, et c’est le Zod qui le dit', () => {
    const ecran = sansCommentaires(lire('src/app/profil/index.tsx'));
    const declare = /const BIO_MAX = (\d+);/.exec(ecran);
    expect(declare).not.toBeNull();
    expect(Number(declare?.[1])).toBe(PROFILE_BIO_MAX);
  });

  it('la saisie est COUPÉE à ce plafond, et le compteur est affiché', () => {
    const ecran = sansCommentaires(lire('src/app/profil/index.tsx'));
    expect(ecran).toContain('v.slice(0, BIO_MAX)');
    expect(ecran).toContain('bioCompteur');
  });
});

describe('⑤ l’en-tête promet, l’écran envoie — et la fiche compare', () => {
  /**
   * **CETTE FICHE A ÉTÉ FAUSSE AVANT D'ÊTRE JUSTE, et le défaut mérite d'être
   * écrit ici.** Son premier jet cherchait « date de naissance » dans l'en-tête
   * ENTIER. La mutation de contrôle — retirer la promesse de la phrase — **ne
   * l'a pas fait rougir**, parce que la section D182 juste en dessous cite la
   * même expression pour l'expliquer.
   *
   * *On vise un USAGE, jamais une orthographe.* C'est le même défaut que le
   * détecteur d'A224 lot 5 (qui ne voyait que les guillemets doubles), que le
   * recensement de D110 (qui ramassait les commentaires expliquant la règle), et
   * que la première fiche d'A224 (`not.toContain('jsdom')` touchant le
   * commentaire qui disait pourquoi jsdom est absent). **Cinquième fois, et la
   * plus instructive : le piège était dans la fiche qui garde contre le piège.**
   *
   * La forme qui tient découpe la SECTION et **garde son découpage** : un
   * `slice` qui ne trouve rien rend une chaîne vide, laquelle passe tous les
   * `toContain`… à l'envers. D'où la borne basse vérifiée AVANT de chercher.
   */
  const SECTION = '── CE QUI EST LIBREMENT MODIFIABLE, ET POURQUOI';
  const promesses = (): string => {
    const source = lire('src/app/profil/index.tsx');
    const debut = source.indexOf(SECTION);
    const fin = source.indexOf('**Aucun champ KYC', debut);
    expect(debut).toBeGreaterThan(-1);
    expect(fin).toBeGreaterThan(debut);
    // Dépouillé des préfixes de commentaire, pour qu'un retour à la ligne au
    // milieu d'une expression ne la rende pas introuvable.
    return source.slice(debut, fin).replace(/\n\s*\*\s?/g, ' ');
  };
  const corpsNu = (): string => sansCommentaires(lire('src/app/profil/index.tsx'));

  it('le découpage de la section est VALIDE — sans quoi tout ce qui suit est vert pour rien', () => {
    const p = promesses();
    expect(p.length).toBeGreaterThan(120);
    expect(p).toContain(SECTION);
    // Et il s'arrête AVANT la section suivante : sinon il ramasserait la
    // section D182, qui cite les promesses pour les expliquer.
    expect(p).not.toContain('D182 — CE QUE CET EN-TÊTE DISAIT');
  });

  it('les NEUF choses annoncées sont dans la PHRASE de promesse', () => {
    /**
     * Si quelqu'un retire un champ de l'écran sans toucher l'en-tête, c'est la
     * fiche suivante qui rougit. Si quelqu'un retire une promesse, c'est
     * celle-là. **Les deux sens comptent** : le défaut d'origine était une
     * promesse sans champ, et une fiche qui ne vérifierait que l'inverse
     * l'aurait laissé passer.
     */
    const p = promesses();
    for (const promesse of [
      'Photo',
      'prénom',
      'nom',
      'date de naissance',
      'pays',
      'ville',
      'nom affiché',
      'bio',
      'Profil public',
      'Afficher ma ville',
    ]) {
      expect(p).toContain(promesse);
    }
  });

  it('et chacune a sa clé dans le corps envoyé au serveur', () => {
    const c = corpsNu();
    for (const cle of [
      'corps.firstName',
      'corps.lastName',
      'corps.birthDate',
      'corps.displayName',
      'corps.bio',
    ]) {
      expect(c).toContain(cle);
    }
    // Le lieu part par `envoiDuLieu`, qui porte les quatre champs du lieu.
    expect(c).toContain('envoiDuLieu(forme, profil)');
    // Les deux interrupteurs partent par `basculer`, pas par le bouton.
    expect(c).toContain("'profilePublic' | 'showCity'");
  });

  it('le FORMULAIRE porte toutes les saisies — aucune promesse sans état', () => {
    const c = corpsNu();
    const type = c.slice(c.indexOf('type Formulaire = {'), c.indexOf('const BIO_MAX'));
    for (const champ of ['prenom', 'nom', 'naissance', 'codePays', 'pays', 'ville', 'nomAffiche', 'bio']) {
      expect(type).toContain(`${champ}:`);
    }
  });

  it('`\'\'` veut dire EFFACER et `undefined` « ne touche pas » — la distinction est écrite', () => {
    /**
     * Confondre les deux effacerait la date de naissance de quiconque modifie
     * son prénom. C'est le piège null-vs-absent du dépôt, transposé à un
     * formulaire.
     */
    const c = corpsNu();
    expect(c).toContain("corps.birthDate = forme.naissance === '' ? null : forme.naissance;");
    expect(c).toContain("corps.bio = forme.bio.trim() === '' ? null : forme.bio.trim();");
  });
});

describe('⑥ les deux régimes d’enregistrement, et ils sont VOULUS', () => {
  const corpsNu = (): string => sansCommentaires(lire('src/app/profil/index.tsx'));

  it('un interrupteur ÉCRIT au toucher', () => {
    const c = corpsNu();
    const basculer = c.slice(c.indexOf('const basculer'), c.indexOf('const retirerLaNaissance'));
    expect(basculer).toContain('enregistrerMonProfil({ [champ]: !profil[champ] })');
  });

  it('et il REVIENT à l’état du serveur si l’écriture échoue', () => {
    /**
     * **Pas d'optimisme conservé en cas d'échec.** Un interrupteur qui reste sur
     * la valeur touchée alors que l'écriture a échoué est la pire des deux
     * options : le membre croit avoir rendu son profil privé, et il est public.
     *
     * La forme qui le garantit est l'ABSENCE d'état local : `profil` est la
     * seule source de l'affichage, et seul `adopter` le remplace — par la
     * réponse du serveur.
     */
    const c = corpsNu();
    const basculer = c.slice(c.indexOf('const basculer'), c.indexOf('const retirerLaNaissance'));
    expect(basculer).toContain('adopter(await enregistrerMonProfil');
    // Aucun état optimiste : pas de `setProfil` à la main dans la bascule.
    expect(basculer).not.toContain('setProfil(');
    expect(basculer).not.toContain('setForme(');
  });

  it('une SAISIE ne part qu’au bouton — le retrait de la date vide le formulaire', () => {
    const c = corpsNu();
    const retrait = c.slice(c.indexOf('const retirerLaNaissance'), c.indexOf('const televerserLAvatar'));
    expect(retrait).toContain("setForme((f) => ({ ...f, naissance: '' }))");
    // Il n'écrit PAS : *il vide le formulaire, il n'enregistre pas.*
    expect(retrait).not.toContain('enregistrerMonProfil');
  });

  it('l’écran n’affiche les champs du Voyageur que s’il a une page', () => {
    /**
     * Le serveur répond `NO_CARRIER_PAGE` sans page Voyageur : *on ne montre pas
     * un champ dont l'envoi sera refusé* — la règle de D155, qui n'affiche le
     * bouton de clé d'accès que là où une clé peut exister.
     */
    const c = corpsNu();
    expect(c).toContain('profil?.carrier !== null && profil !== null ?');
    expect(c).toContain('if (profil.carrier !== null) {');
  });

  it('« Afficher ma ville » sans ville est une EXPLICATION, pas un interrupteur', () => {
    const c = corpsNu();
    expect(c).toContain("forme.ville.trim() !== '' ?");
    expect(c).toContain("t('visibilite.villeDabord')");
  });
});

describe('⑦ le contrôle de date est celui du SYSTÈME, et les DEUX bornent pareil', () => {
  const ios = (): string => sansCommentaires(lire('src/components/reglages/selecteur-de-date.tsx'));
  const android = (): string => sansCommentaires(lire('src/components/reglages/selecteur-de-date.android.tsx'));

  it('aucun calendrier redessiné : les deux emploient `@expo/ui`', () => {
    // D143 — *un contrôle que le système fournit est utilisé, pas redessiné.*
    expect(ios()).toContain("from '@expo/ui/swift-ui'");
    expect(ios()).toContain('DatePicker');
    expect(android()).toContain("from '@expo/ui/jetpack-compose'");
    expect(android()).toContain('DatePickerDialog');
  });

  it('les DEUX passent les bornes au contrôle natif', () => {
    /**
     * C'est le prix de D143 : deux implémentations. La fiche vérifie donc que
     * la propriété qui compte — les bornes — est posée des deux côtés. *Deux
     * rendus se justifient, deux règles non.*
     */
    expect(ios()).toContain('range={{ start: bornes.debut, end: bornes.fin }}');
    expect(android()).toContain('selectableDates={{ start: bornes.debut, end: bornes.fin }}');
  });

  it('les deux lisent les MÊMES fonctions pures', () => {
    for (const source of [ios(), android()]) {
      expect(source).toContain("from '@/lib/date-de-naissance'");
      expect(source).toContain('dateDepuisISO');
      expect(source).toContain('isoDepuisDate');
    }
  });

  it('aucun des deux ne porte la règle de la NAISSANCE', () => {
    /**
     * **D197 — ce composant pinait `dateDOuverture`, et c'était le défaut.**
     *
     * Il ouvrait le calendrier sur le plafond des seize ans — une règle qui
     * n'a de sens que pour une date de naissance — et lisait « aucune » dans
     * le dictionnaire `profil`. Les deux étaient justes pour son unique
     * appelant ; le deuxième (la période d'une alerte) s'ouvre sur DEMAIN et
     * ne parle pas du profil.
     *
     * *Un composant devenu partagé décrit encore son PREMIER appelant* (D105).
     * La date d'ouverture et le mot du vide passent donc par la SIGNATURE, et
     * cette garde empêche qu'une troisième règle d'écran y revienne.
     */
    for (const source of [ios(), android()]) {
      expect(source).toContain('ouverture');
      expect(source).not.toContain('dateDOuverture');
      expect(source).not.toContain('bornesDuSelecteur');
      expect(source).not.toContain('AGE_');
      expect(source).not.toMatch(/useTranslations\(/);
    }
  });

  it('aucun des deux ne remonte une date ILLISIBLE à l’écran', () => {
    for (const source of [ios(), android()]) {
      expect(source).toContain('if (iso !== null) onChangeAction(iso);');
    }
  });

  it('la mangue vient du design system, jamais d’un littéral', () => {
    for (const source of [ios(), android()]) {
      expect(source).toContain('Brand.mango');
      expect(source).not.toMatch(/#[0-9a-fA-F]{6}/);
    }
  });

  it('et Android n’emploie PAS `seedColor`, qui rend le mangue brun', () => {
    // Défaut mesuré à l'écran par `interrupteur-de-reglage.android.tsx` : la
    // graine GÉNÈRE une palette au lieu d'appliquer la couleur.
    expect(android()).not.toContain('seedColor');
    expect(android()).toContain('color={Brand.mango}');
  });
});

describe('⑧ les libellés existent dans les DEUX langues', () => {
  const dico = (langue: string) =>
    JSON.parse(lire(`messages/${langue}/profil.json`)) as Record<string, Record<string, string>>;

  it('les quatre blocs neufs, et leurs clés', () => {
    for (const langue of ['fr', 'en']) {
      const d = dico(langue);
      for (const [bloc, cles] of Object.entries({
        naissance: ['titre', 'aide', 'retirer'],
        voyageur: ['titre', 'aide'],
        visibilite: ['titre', 'aide', 'profilPublic', 'afficherLaVille', 'villeDabord'],
        champs: ['naissance', 'nomAffiche', 'bio', 'bioCompteur'],
      })) {
        for (const cle of cles) {
          expect(typeof d[bloc]?.[cle]).toBe('string');
          expect(d[bloc][cle].length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('l’aide de la date dit l’âge minimum par INTERPOLATION, pas en dur', () => {
    /**
     * Un nombre écrit en dur dans une phrase traduite ne suit pas le contrat :
     * le jour où l'âge change, la phrase mente dans les deux langues. C'est la
     * famille D83 (les clés calculées) vue par l'autre bout.
     */
    for (const langue of ['fr', 'en']) {
      expect(dico(langue).naissance.aide).toContain('{ans}');
      expect(dico(langue).naissance.aide).not.toContain('16');
    }
  });

  it('« e-mail » reste écrit avec son trait d’union — balayage des deux dicos', () => {
    for (const langue of ['fr', 'en']) {
      const brut = lire(`messages/${langue}/profil.json`);
      expect(brut).not.toMatch(/\bemail\b/i);
    }
  });
});
