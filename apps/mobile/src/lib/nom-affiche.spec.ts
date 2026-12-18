/**
 * nom-affiche.spec.ts — un nom s'écrit comme son porteur l'écrit (D172)
 * =====================================================================
 * **CE QUE CES FICHES PROTÈGENT N'EST PAS LA CAPITALE : c'est le refus de
 * décapitaliser.** Le dépôt faisait
 * `charAt(0).toUpperCase() + slice(1).toLowerCase()`, qui répare « enrique » et
 * **détruit** « McDonald », « DiCaprio », « van der Sar », « LeBlanc » — sans
 * même réparer le cas visé, puisqu'il rend « Jean-pierre ».
 *
 * La moitié des fiches ci-dessous vérifie donc des NON-CHANGEMENTS. C'est
 * voulu : *dans un formateur de nom, ce qu'on ne touche pas compte plus que ce
 * qu'on corrige.*
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  PARTICULES,
  nomCompletMisEnForme,
  nomMisEnForme,
  nomPublicMisEnForme,
} from '@/lib/nom-affiche';
import { sansCommentaires } from '@packages/source/sans-commentaires';

describe('① les cas que le retour de recette nomme', () => {
  it('une minuscule reçoit sa capitale', () => {
    expect(nomMisEnForme('enrique')).toBe('Enrique');
  });

  it('un prénom composé reçoit DEUX capitales', () => {
    // `slice(1).toLowerCase()` rendait « Jean-pierre » : le trait d'union
    // n'ouvrait pas de nouveau composant.
    expect(nomMisEnForme('jean-pierre')).toBe('Jean-Pierre');
    expect(nomMisEnForme('marie-claire-anne')).toBe('Marie-Claire-Anne');
  });

  it("l'apostrophe ouvre un composant, DROITE comme COURBE", () => {
    /**
     * L'apostrophe courbe (U+2019) est celle que produisent par défaut les
     * claviers iOS et Android : *un séparateur absent de la liste est un nom
     * mal mis en forme sur la moitié des appareils.*
     */
    expect(nomMisEnForme("o'neil")).toBe("O'Neil");
    expect(nomMisEnForme('o’neil')).toBe('O’Neil');
  });

  it('les espaces multiples et les blancs de bord sont réduits', () => {
    expect(nomMisEnForme('  marie   claire  ')).toBe('Marie Claire');
    expect(nomMisEnForme('\tjean\n')).toBe('Jean');
  });

  it('les accents sont mis en capitale correctement', () => {
    expect(nomMisEnForme('élodie')).toBe('Élodie');
    expect(nomMisEnForme('josé')).toBe('José');
    expect(nomMisEnForme('ángel')).toBe('Ángel');
  });
});

describe('② CE QU’ON NE TOUCHE JAMAIS — la moitié qui compte', () => {
  it.each([
    'McDonald',
    'DiCaprio',
    'LeBlanc',
    'MacArthur',
    'van der Sar',
    'O’Brien',
    'de Sá',
    'VAN DAMME',
    'JEAN-PIERRE',
  ])('« %s » traverse le formateur SANS une modification', (nom) => {
    /**
     * Chacun de ces noms est détruit par un `toLowerCase()` sur la queue de la
     * chaîne. *Un nom est la façon dont son porteur l'écrit* : une
     * normalisation agressive n'est pas une amélioration, c'est une correction
     * imposée à quelqu'un sur son propre nom.
     */
    expect(nomMisEnForme(nom)).toBe(nom);
  });

  it('aucun caractère n’est retiré, ni réordonné, ni tronqué', () => {
    // La fonction est non destructrice par construction — ce qui règle aussi la
    // contrainte « ne pas écraser un nom vérifié » : il n'y a rien à écraser.
    for (const nom of ['Ngozi Adichie', 'Þór', 'Łukasz', '陳大文', 'Müller-Schmidt']) {
      const sorti = nomMisEnForme(nom);
      expect(sorti.length).toBe(nom.length);
      expect(sorti.toLocaleLowerCase()).toBe(nom.toLocaleLowerCase());
    }
  });

  it('rien n’est JAMAIS mis en minuscule', () => {
    /**
     * **La propriété la plus forte de ce module, vérifiée par balayage.** Pour
     * toute entrée, chaque caractère de la sortie est soit identique, soit la
     * capitale de l'entrée — jamais sa minuscule.
     */
    for (const nom of ['McDONALD', 'jEaN', 'ABC def', "d'ARTAGNAN", 'van GOGH']) {
      const sorti = [...nomMisEnForme(nom)];
      const entre = [...nom];
      for (let i = 0; i < entre.length; i += 1) {
        const avant = entre[i];
        const apres = sorti[i];
        expect([avant, avant.toLocaleUpperCase()]).toContain(apres);
      }
    }
  });
});

describe('③ les particules — la règle la plus juste est de ne pas deviner', () => {
  it('une particule en minuscule le reste quand elle n’est pas en tête', () => {
    expect(nomMisEnForme('jean de la fontaine')).toBe('Jean de la Fontaine');
    expect(nomMisEnForme('ludwig van beethoven')).toBe('Ludwig van Beethoven');
  });

  it('et elle la garde MÊME EN TÊTE — ces deux fiches ont corrigé la règle', () => {
    /**
     * **Le premier jet capitalisait la particule en tête**, en se disant que
     * « De Gaulle » est l'usage des formulaires. Ces deux cas l'ont contredit
     * immédiatement : *« van der Sar » et « de Sá » sont des noms de FAMILLE
     * dont la particule est en tête*, et un nom de famille s'affiche toujours
     * après un prénom — « Enrique van der Sar », jamais « Enrique Van der
     * Sar ». La condition « sauf en tête » abîmait exactement les noms qu'elle
     * prétendait servir.
     *
     * La règle finale est plus SIMPLE, et c'est le signe qu'elle est juste.
     */
    expect(nomMisEnForme('van der sar')).toBe('van der Sar');
    expect(nomMisEnForme('de sá')).toBe('de Sá');
    expect(nomMisEnForme('de gaulle')).toBe('de Gaulle');
  });

  it('et une particule déjà en CAPITALE n’est jamais rabaissée', () => {
    /**
     * **C'est la fiche qui rend la table de particules inoffensive.** « De
     * Niro », « Van Damme », « Du Bois » gardent leur capitale : le module
     * s'abstient de capitaliser, il ne décapitalise pas. *Toute table de
     * particules se trompe sur une partie des membres — elle ne doit jamais se
     * tromper en rabaissant.*
     */
    expect(nomMisEnForme('Robert De Niro')).toBe('Robert De Niro');
    expect(nomMisEnForme('Jean-Claude Van Damme')).toBe('Jean-Claude Van Damme');
    expect(nomMisEnForme('W.E.B. Du Bois')).toBe('W.E.B. Du Bois');
  });

  it('la liste est COURTE et sans doublon', () => {
    // Chaque entrée est un pari sur des noms qu'on ne connaît pas.
    expect(new Set(PARTICULES).size).toBe(PARTICULES.length);
    expect(PARTICULES.length).toBeLessThanOrEqual(20);
    for (const p of PARTICULES) expect(p).toBe(p.toLocaleLowerCase());
  });
});

describe('④ les replis — rendre une chaîne, jamais null ni un tiret', () => {
  it.each([null, undefined, '', '   ', '\t\n'])('« %s » rend une chaîne VIDE', (entree) => {
    /**
     * Rendre `null` obligerait chaque appelant à se protéger, et c'est ainsi
     * qu'on obtient « undefined NaN » à l'écran (A224 lot 4, trois fois).
     */
    expect(nomMisEnForme(entree as string | null | undefined)).toBe('');
  });

  it('le nom complet ne laisse pas d’espace quand une moitié manque', () => {
    expect(nomCompletMisEnForme('enrique', null)).toBe('Enrique');
    expect(nomCompletMisEnForme(null, 'goio')).toBe('Goio');
    expect(nomCompletMisEnForme(null, null)).toBe('');
  });

  it('et il ne rend PAS un tiret cadratin', () => {
    /**
     * Le dépôt rendait « — » faute de nom. *Un repli décoratif placé dans un
     * formateur se retrouve dans un e-mail, un reçu et une notification, là où
     * l'appelant aurait voulu ne rien écrire du tout.*
     */
    expect(nomCompletMisEnForme('', '')).not.toContain('—');
    expect(nomCompletMisEnForme('', '')).toBe('');
  });

  it('le nom complet ne met PAS le nom en capitales', () => {
    // Le dépôt rendait « Enrique GOIO ». Le tout-capitales est la convention des
    // formulaires administratifs, pas celle d'un produit qui tutoie ses membres.
    expect(nomCompletMisEnForme('enrique', 'goio')).toBe('Enrique Goio');
  });
});

describe('⑤ le nom public abrégé, et le défaut de D88', () => {
  it('l’initiale vient du nom MIS EN FORME', () => {
    /**
     * Chaque copie de `getInitials` prenait `charAt(0)` sur la valeur BRUTE,
     * donc « goio » rendait « g. ». C'est le défaut de D88, attrapé quatre fois
     * par A224 lot 4 — et une cinquième copie a été trouvée aujourd'hui dans
     * `format-user.ts`.
     */
    expect(nomPublicMisEnForme('enrique', 'goio')).toBe('Enrique G.');
    expect(nomPublicMisEnForme('ÉLODIE', 'élodie')).toBe('ÉLODIE É.');
  });

  it('il tient les moitiés manquantes', () => {
    expect(nomPublicMisEnForme('enrique', null)).toBe('Enrique');
    expect(nomPublicMisEnForme(null, 'goio')).toBe('G.');
    expect(nomPublicMisEnForme(null, null)).toBe('');
  });

  it('l’initiale saute les PARTICULES — troisième correction venue des fiches', () => {
    /**
     * Le premier jet prenait `charAt(0)` tout court : « Marie d. » pour « de la
     * Fontaine », « Enrique v. » pour « van der Sar ». **Une abréviation dont
     * le but est de rester reconnaissable ne peut pas se réduire à une
     * particule** — c'est précisément la partie du nom qui n'identifie
     * personne.
     */
    expect(nomPublicMisEnForme('marie', 'de la fontaine')).toBe('Marie F.');
    expect(nomPublicMisEnForme('enrique', 'van der sar')).toBe('Enrique S.');
  });

  it('et un nom qui n’est QUE des particules rend quand même quelque chose', () => {
    // Un cas absurde doit rendre quelque chose, pas disparaître.
    expect(nomPublicMisEnForme('marie', 'de la')).toBe('Marie d.');
  });
});

describe('⑥ idempotence — le module peut tourner deux fois sans dégât', () => {
  it.each([
    'enrique',
    'jean-pierre',
    "o'neil",
    'McDonald',
    'jean de la fontaine',
    '  marie   claire  ',
    'de gaulle',
  ])('« %s » est un point fixe dès le premier passage', (nom) => {
    /**
     * **Nécessaire, et pas théorique** : le nom est mis en forme à l'écriture
     * ET par la migration des données existantes. Un formateur non idempotent
     * dériverait à chaque passage — et la migration ne serait pas rejouable.
     */
    const une = nomMisEnForme(nom);
    expect(nomMisEnForme(une)).toBe(une);
  });
});

describe('⑦ la règle est la MÊME partout, et elle est câblée à la FRONTIÈRE', () => {
  const MOBILE = resolve(__dirname, '../..');
  const RACINE = resolve(MOBILE, '../..');
  /** Le fichier tel quel. */
  const brut = (chemin: string): string => readFileSync(join(RACINE, chemin), 'utf8');

  /**
   * Le CODE dépouillé de ses commentaires — **huitième fois dans ce dépôt**.
   * Les premières versions des fiches ci-dessous cherchaient « première lettre
   * gardée telle quelle » et `.slice(1).toLowerCase()`, et les trouvaient dans
   * les commentaires qui expliquent leur suppression.
   *
   * **ET IL NE S'APPLIQUE QU'AU CODE, jamais aux fichiers de configuration.**
   * Un `tsconfig.json` contient des globs de la forme « étoile étoile barre
   * étoile point ts » : la séquence qui OUVRE un commentaire de bloc y apparaît
   * donc à l'intérieur d'une chaîne. Le motif non gourmand la referme alors sur
   * une fermeture située bien plus loin et avale des régions entières — les deux
   * assertions d'alias du site rougissaient alors que les alias étaient là.
   *
   * (Et ce commentaire-ci a dû être réécrit pour la même raison : sa première
   * version citait le glob en clair, ce qui refermait le bloc et empêchait TOUTE
   * la suite de se charger. Neuvième fois.)
   *
   * *Un dépouilleur de commentaires appliqué à un format qui n'en a pas abîme
   * ce qu'il inspecte* — et c'est la même famille que le détecteur d'A224 lot 5
   * qui contenait le défaut qu'il cherchait.
   */
  const code = (chemin: string): string =>
    sansCommentaires(brut(chemin));

  it('la copie du mobile et le paquet partagé sont identiques, octet pour octet', () => {
    /**
     * Sixième fichier pur dupliqué, après `pricing-example.ts` (D99),
     * `search-facets.ts` (D100), `parcel-weight.ts` (D101),
     * `etat-de-versement.ts` (D168 lot 1b) et `retrait-annulable.ts` (D171).
     *
     * **Ici la duplication n'est qu'à moitié nécessaire** : le site et les
     * services importent `@packages/noms` ; seul le téléphone en garde une
     * copie, parce que son bundle ne peut pas tirer `@packages/*` (A223, deux
     * programmes TypeScript distincts).
     */
    expect(brut('apps/mobile/src/lib/nom-affiche.ts')).toBe(
      brut('packages/libs/noms/src/index.ts')
    );
  });

  it('l’INSCRIPTION met le nom en forme', () => {
    const source = code('apps/auth-service/src/utils/auth.helper.ts');
    expect(source).toContain('nomMisEnForme(data.firstName)');
    expect(source).toContain('nomMisEnForme(data.lastName)');
    // Et plus de `.trim()` nu : la mise en forme le fait déjà, et deux
    // normalisations qui se suivent finissent par divergir.
    expect(source).not.toContain('data.firstName?.trim()');
  });

  it('le PROFIL aussi, et son ancien arbitrage a disparu', () => {
    /**
     * `cleanName` portait le commentaire « première lettre gardée telle quelle
     * (les majuscules sont un choix) ». C'était un arbitrage, et D172 le
     * renverse : *le membre qui saisit « enrique » ne fait pas un choix
     * typographique, il tape vite.*
     */
    const source = code('apps/auth-service/src/utils/profile.rules.ts');
    expect(source).toContain('export const cleanName = (s: string) => nomMisEnForme(s)');
    expect(source).not.toContain('première lettre gardée telle quelle');
  });

  it('le DESTINATAIRE d’un colis aussi — son nom part dans les e-mails', () => {
    // C'est un INSTANTANÉ figé à la création : le mettre en forme à l'écriture
    // est la seule occasion, il ne sera jamais réécrit.
    const source = code('apps/deal-service/src/services/booking-request.ts');
    expect(source).toContain('nomMisEnForme(input.recipient.firstName)');
    expect(source).toContain('nomMisEnForme(input.recipient.lastName)');
  });

  it('le SITE délègue, et ne décide plus rien', () => {
    /**
     * `format-user.ts` portait le défaut DEUX fois : le `toLowerCase()` qui
     * détruit « McDonald », et `charAt(0)` sur la valeur brute — **cinquième
     * copie** du défaut de D88 après les quatre comptées par A224 lot 4.
     */
    const source = code('apps/user-ui/src/lib/format-user.ts');
    expect(source).toContain('from "@packages/noms"');
    expect(source).not.toContain('.slice(1).toLowerCase()');
    expect(source).not.toContain('lastName.toUpperCase()');
  });

  it('l’alias est déclaré aux QUATRE endroits qu’il faut', () => {
    /**
     * **Le piège nommé du dépôt, payé entièrement ici.** `tsc` résout
     * `tsconfig.base.json`, `nx serve` non — d'où l'alias webpack. Et le site a
     * DEUX programmes TypeScript (A224), chacun avec ses propres `paths` : son
     * `paths` REMPLACE celui de la base, il ne s'y ajoute pas. Un alias manquant
     * à l'un des quatre passe trois contrôles et échoue au quatrième.
     */
    expect(brut('tsconfig.base.json')).toContain('"@packages/noms"');
    expect(brut('apps/auth-service/webpack.config.js')).toContain('"@packages/noms"');
    expect(brut('apps/deal-service/webpack.config.js')).toContain('"@packages/noms"');
    expect(brut('apps/user-ui/tsconfig.json')).toContain('"@packages/noms"');
    expect(brut('apps/user-ui/tsconfig.spec.json')).toContain('"@packages/noms"');
    // Et l'`include`, sans quoi l'alias résout puis échoue en TS6307.
    expect(brut('apps/user-ui/tsconfig.json')).toContain('packages/libs/noms/src/index.ts",');
  });

  it('la migration des données existantes est RÉVERSIBLE', () => {
    /**
     * Exigence explicite : *« si une migration des données existantes est
     * proposée, elle doit être réversible »*. Le script écrit les valeurs
     * d'origine AVANT la première écriture — *un retour arrière dont le fichier
     * n'existe pas encore n'est pas un retour arrière* — et `--revert` les
     * remet.
     */
    const script = brut('packages/libs/prisma/scripts/backfill-nom-mis-en-forme.ts');
    expect(script).toContain('--revert');
    expect(script).toContain('--dry-run');
    expect(script).toContain('writeFileSync(fichier');
    // La sauvegarde porte des noms de personnes : jamais commitée.
    expect(brut('.gitignore')).toContain('.backfills/');
  });
});
