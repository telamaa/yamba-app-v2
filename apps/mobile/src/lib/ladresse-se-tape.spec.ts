/**
 * ladresse-se-tape.spec.ts — la règle de D240 a enfin un écran (D250).
 * =====================================================================
 * **Ce que ces fiches gardent n'est pas le formulaire, c'est le CHAÎNAGE.**
 * D240 avait écrit la règle des deux modes de saisie — 358 lignes, dupliquées
 * à l'octet entre les deux fronts, 41 fiches — et **aucun écran ne
 * l'importait**. *Quarante et une fiches qui gardent une règle qu'aucun écran
 * n'exerce certifient qu'un module est d'accord avec lui-même.*
 *
 * Elles tiennent donc, dans cet ordre :
 *   ① la règle est APPELÉE par l'écran, jamais recopiée ;
 *   ② la porte existe SOUS des suggestions, pas seulement sur le vide ;
 *   ③ elle n'est pas gouvernée par `accepteLaSaisieLibre` — saisie manuelle et
 *     saisie libre sont deux choses, et les confondre rouvrirait le cul-de-sac ;
 *   ④ l'écran d'alerte a une issue, et il refuse toujours le texte nu ;
 *   ⑤ chaque écran qui monte le sélecteur SAIT lire une adresse tapée, ou
 *     figure dans une liste d'exceptions avec sa raison ;
 *   ⑥ les clés CALCULÉES du formulaire existent dans les deux langues (D83).
 *
 * Elles lisent les composants au `readFileSync` — jamais par un `import` :
 * *un `import` à travers une frontière de projet est une dépendance de BUILD*
 * (D93), et de toute façon le harnais est en `testEnvironment: node` (A223).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const SRC = resolve(__dirname, '..');
const MESSAGES = resolve(SRC, '..', 'messages');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

const PICKER = lire(join(SRC, 'components', 'city-picker.tsx'));
const PICKER_NU = sansCommentaires(PICKER);
const FORMULAIRE = lire(join(SRC, 'components', 'saisie-manuelle-adresse.tsx'));
const FORMULAIRE_NU = sansCommentaires(FORMULAIRE);

function fichiersTsx(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const complet = join(dossier, entree);
    if (statSync(complet).isDirectory()) return fichiersTsx(complet);
    return complet.endsWith('.tsx') ? [complet] : [];
  });
}

const MONTAGES = fichiersTsx(join(SRC, 'app'))
  .map((complet) => ({ fichier: relative(SRC, complet), source: lire(complet) }))
  .filter(({ source }) => source.includes('<CityPicker'));

describe('D250 ① la règle est appelée, pas recopiée', () => {
  it('le sélecteur demande au module QUAND offrir la porte', () => {
    // Le défaut qu'on refuse : une condition réécrite dans l'écran. Elle
    // serait juste le jour où on l'écrit, et seule le lendemain.
    expect(PICKER_NU).toContain('offrirLaSaisieManuelle(etat)');
    expect(PICKER_NU).toContain('mettreEnAvantLaSaisieManuelle(etat)');
    expect(PICKER_NU).toContain("from '@/lib/adresse-saisie'");
  });

  it('le formulaire demande au module QUELS champs afficher et CE QUI manque', () => {
    for (const appel of ['champsDuFormulaire(', 'manquesDeLAdresse(', 'adresseManuelle(']) {
      expect(FORMULAIRE_NU).toContain(appel);
    }
  });

  it('et il ne réécrit AUCUNE des règles de D240', () => {
    /**
     * Les trois tentations, nommées : la liste des champs requis, la liste des
     * pays sans code postal, et un format de code postal. Chacune existe dans
     * le module ; une seconde copie ici serait la source de vérité de demain.
     */
    for (const interdit of ['PAYS_SANS_CODE_POSTAL = ', "'city', 'countryCode'", '/^\\d{5}$/']) {
      expect(FORMULAIRE_NU).not.toContain(interdit);
    }
  });

  it('le pays n’est jamais écrit en dur : son nom vient du système', () => {
    // Doctrine D140. Le site paie l'autre approche : 182 noms français en dur
    // dans `PhoneInput.tsx`, servis tels quels à un visiteur anglophone.
    expect(FORMULAIRE_NU).toContain('countryName(');
    expect(FORMULAIRE_NU).toContain('paysQuiCorrespondent(');
    // Et le tri passe par la langue, pas par les octets.
    expect(FORMULAIRE_NU).toContain('Intl.Collator');
  });
});

describe('D250 ② la porte existe SOUS des suggestions', () => {
  it('elle est en PIED de liste, pas dans le composant de liste vide', () => {
    /**
     * `ListEmptyComponent` ne s'affiche que sur une liste vide. Or la bonne
     * adresse peut manquer d'une liste qui n'est pas vide — c'est même le cas
     * le plus fréquent pour un lieu d'échange. La porte doit donc survivre à
     * des résultats.
     */
    const debut = PICKER_NU.indexOf('ListFooterComponent=');
    expect(debut).toBeGreaterThanOrEqual(0); // sans la garde, la tranche serait vide (D98)
    const pied = PICKER_NU.slice(debut, debut + 1200);
    expect(pied).toContain('offrirLaSaisieManuelle(etat)');
    expect(pied).toContain("tAdresse('porte')");
  });

  it('la question ne s’affiche QUE quand elle vient d’être posée', () => {
    // « Adresse introuvable ? » n'a de sens qu'après une recherche sans
    // résultat ou un relais muet : *une invitation permanente n'est plus une
    // invitation, c'est un deuxième bouton* (D240 ②).
    const debut = PICKER_NU.indexOf('ListFooterComponent=');
    const pied = PICKER_NU.slice(debut, debut + 1200);
    expect(pied).toMatch(/misEnAvant \?[\s\S]{0,200}questionIntrouvable/);
  });

  it('et l’état lu par les deux règles couvre les CINQ valeurs du module', () => {
    // Un état que l'écran ne sait pas produire rendrait une des deux règles
    // inatteignable — elle serait vraie et jamais évaluée.
    for (const valeur of ["'repos'", "'charge'", "'resultats'", "'aucun'", "'indisponible'"]) {
      expect(PICKER_NU).toContain(valeur);
    }
  });
});

describe('D250 ③ saisie manuelle et saisie libre sont deux choses', () => {
  it('la porte n’est PAS gouvernée par `accepteLaSaisieLibre`', () => {
    /**
     * C'est le cœur du lot. `accepteLaSaisieLibre={false}` reste juste sur
     * l'écran d'alerte : un texte nu n'y est pas recevable. La saisie manuelle
     * l'est, parce qu'elle rend un code ISO CHOISI. Si la porte passait par
     * cette prop, le seul écran qui en a besoin serait le seul à ne pas
     * l'avoir.
     */
    const debut = PICKER_NU.indexOf('ListFooterComponent=');
    const pied = PICKER_NU.slice(debut, debut + 1200);
    expect(pied).not.toContain('accepteLaSaisieLibre');
  });

  it('une saisie LIBRE ne porte pas d’adresse, une saisie MANUELLE si', () => {
    // `adresse: null` est la marque de la saisie libre et de la suggestion ;
    // c'est `source` de D240 remonté au contrat de l'écran.
    expect(PICKER_NU).toMatch(/libelle: ville, placeId: '', adresse: null/);
    expect(PICKER_NU).toMatch(/commitManuelle[\s\S]{0,900}adresse,\n/);
  });

  it('et la sortie « utiliser ce que j’ai tapé » reste conditionnée (D197 intacte)', () => {
    expect(PICKER_NU).toContain('{accepteLaSaisieLibre ? (');
  });
});

describe('D250 ④ l’écran d’alerte a une issue', () => {
  const ALERTE = sansCommentaires(lire(join(SRC, 'app', 'alerte', 'ville.tsx')));

  it('il lit l’adresse tapée AVANT de demander un détail au relais', () => {
    /**
     * L'ORDRE est la règle : un `fetchPlaceDetails` avec un `placeId` vide
     * échoue, et l'écran afficherait son alerte d'échec — c'est-à-dire la
     * porte qui mène à un refus que D197 refusait d'ouvrir.
     */
    const brancheManuelle = ALERTE.indexOf('ville.adresse !== null');
    const appelDuRelais = ALERTE.indexOf('fetchPlaceDetails(');
    expect(brancheManuelle).toBeGreaterThanOrEqual(0);
    expect(appelDuRelais).toBeGreaterThanOrEqual(0);
    expect(brancheManuelle).toBeLessThan(appelDuRelais);
  });

  it('il dépose le code pays CHOISI, et aucune coordonnée inventée', () => {
    const bloc = ALERTE.slice(ALERTE.indexOf('ville.adresse !== null'));
    const branche = bloc.slice(0, bloc.indexOf('setResolution(true)'));
    expect(branche.length).toBeGreaterThan(200); // la tranche n'est pas vide (D98)
    expect(branche).toContain('codePays');
    expect(branche).toContain('lat: null');
    expect(branche).toContain('lng: null');
    expect(branche).toContain('placeId: null');
  });

  it('et il refuse toujours le texte nu', () => {
    expect(ALERTE).toContain('accepteLaSaisieLibre={false}');
  });

  it('la phrase stricte ne DIT PLUS qu’aucune ville ne peut être choisie', () => {
    /**
     * **Un rouge au déménagement est une bonne question** (D247 ③) : la phrase
     * était juste, et le lot la rend fausse. Deux listes de mots complémentaires
     * la gardent, et chacune a sa raison :
     *   · D209 refuse qu'elle PROMETTE la saisie libre (fiche voisine) ;
     *   · D250 refuse qu'elle NIE l'existence d'une issue, puisqu'il y en a une.
     *
     * Limite assumée : viser des fragments, c'est viser une orthographe. Ce
     * qui rend l'approche tenable ici est que la porte, elle, est gardée
     * STRUCTURELLEMENT au ② — la phrase n'est que son commentaire.
     */
    for (const langue of ['fr', 'en']) {
      for (const espace of ['search', 'publish']) {
        const d = JSON.parse(lire(join(MESSAGES, langue, `${espace}.json`))) as {
          city: Record<string, string>;
        };
        const stricte = d.city['unavailableStrict'].toLowerCase();
        for (const negation of ['on ne peut pas', 'cannot', 'no city can', 'impossible']) {
          expect(stricte).not.toContain(negation);
        }
      }
    }
  });
});

describe('D250 ⑤ chaque écran sait lire une adresse tapée, ou dit pourquoi non', () => {
  /**
   * **Le recensement, et c'est la leçon de D101/D102 appliquée à l'écran** : un
   * contrat se vérifie dans les DEUX sens — ce que le composant ÉMET, et ce que
   * chaque appelant sait LIRE. Les cinq parité existantes de ce dépôt
   * comparaient des règles, jamais *quel écran sait exercer quel champ*.
   */
  const EXCEPTIONS: Record<string, string> = {
    'app/search/city.tsx':
      "La recherche de trajets n'enregistre que le LIBELLÉ (`ville.libelle`) : " +
      'le serveur cherche sur un nom de ville et ne lit ni code ni coordonnées. ' +
      "Une adresse tapée y arrive donc complète par son libellé, et lire `.adresse` " +
      "n'ajouterait rien — c'est une absence de besoin, pas un oubli.",
  };

  it('le balayage a trouvé les cinq montages', () => {
    expect(MONTAGES.length).toBeGreaterThanOrEqual(5);
  });

  it.each(MONTAGES.map(({ fichier }) => fichier))('%s', (fichier) => {
    const { source } = MONTAGES.find((m) => m.fichier === fichier)!;
    const lit = sansCommentaires(source).includes('.adresse');
    const raison = EXCEPTIONS[fichier];
    if (lit) {
      expect(raison).toBeUndefined(); // une exception devenue fausse est un mensonge
      return;
    }
    // Une exception sans raison est une omission déguisée (A224 lot 5).
    expect(typeof raison).toBe('string');
    expect((raison ?? '').length).toBeGreaterThan(20);
  });

  it('et aucune exception ne nomme un écran disparu', () => {
    for (const fichier of Object.keys(EXCEPTIONS)) {
      expect(MONTAGES.map((m) => m.fichier)).toContain(fichier);
    }
  });
});

describe('D250 ⑥ les clés calculées existent dans les deux langues', () => {
  /**
   * Angle mort que ni `tsc` (un gabarit se type toujours), ni le contrôle i18n
   * de la CI (il compare FR et EN **entre eux**), ni le harnais (aucun rendu)
   * ne couvre — défaut de D83. Une clé absente fait lire le CHEMIN de la clé.
   */
  const CHAMPS = ['streetLine1', 'complement', 'postalCode', 'city', 'countryCode'];
  const TAPABLES = ['streetLine1', 'complement', 'postalCode', 'city'];

  it.each(['fr', 'en'])('%s porte un libellé par champ et un indice par champ tapable', (langue) => {
    const d = JSON.parse(lire(join(MESSAGES, langue, 'adresse.json'))) as {
      champs: Record<string, string>;
      indices: Record<string, string>;
    };
    for (const champ of CHAMPS) expect(d.champs[champ]).toBeTruthy();
    for (const champ of TAPABLES) expect(d.indices[champ]).toBeTruthy();
  });

  it('et la liste des champs vient du MODULE, pas de cette fiche', () => {
    // Si D240 ajoutait un champ, cette fiche doit rougir — sinon elle garde
    // une liste périmée en se croyant exhaustive.
    const module = lire(join(SRC, 'lib', 'adresse-saisie.ts'));
    const debut = module.indexOf('export const CHAMPS_DADRESSE');
    const bloc = module.slice(debut, module.indexOf('] as const', debut));
    expect(bloc.length).toBeGreaterThan(40);
    const declares = [...bloc.matchAll(/'(\w+)'/g)].map((m) => m[1]);
    expect(declares.sort()).toEqual([...CHAMPS].sort());
  });
});

/**
 * **D250 bis — la porte se LIT dans les deux régimes.**
 *
 * Constat de recette, sur un iPhone physique (09/12/2026) : l'état MIS EN
 * AVANT a été vu immédiatement, l'état de repos n'a pas été vu du tout — le
 * libellé y portait le poids d'un INDICE (`small` + `textSecondary`). C'est le
 * symétrique de D99 5C et de D103 (un indice au poids de la valeur) : *une
 * action qui ne se distingue de rien que par sa discrétion passe sous le seuil
 * du regard.*
 *
 * Ce que ces fiches épinglent n'est PAS un style du jour — l'effet changerait
 * et elles rougiraient pour rien (D98). Elles épinglent deux propriétés :
 * le libellé n'est jamais rendu au poids d'un indice, et les deux régimes
 * restent distincts par ce qui DÉSIGNE la porte.
 */
describe('D250 bis la porte se lit dans les deux régimes', () => {
  const debut = PICKER_NU.indexOf('ListFooterComponent=');
  const PIED = PICKER_NU.slice(debut, debut + 1400);

  it('la fiche lit bien le pied de liste', () => {
    // Un `slice` dont on ne vérifie pas les bornes est un `expect` sur du vide
    // (D98, repayé par D247) : on prouve d'abord qu'on lit la bonne région.
    expect(debut).toBeGreaterThanOrEqual(0);
    expect(PIED).toContain('offrirLaSaisieManuelle(etat)');
    expect(PIED).toContain("tAdresse('porte')");
  });

  it('le libellé de la porte n’est JAMAIS rendu au poids d’un indice', () => {
    // On vise l'USAGE (aucun traitement « secondaire » dans le pied), jamais
    // une orthographe de classe.
    expect(PIED).not.toContain('textSecondary');
    expect(PIED).toContain("type=\"smallBold\"");
  });

  it('et les DEUX régimes restent distincts — D240 ② tient', () => {
    // La discrétion passe par ce qui DÉSIGNE la porte (la question au-dessus,
    // la pastille teintée, la couleur d'accent), pas par son illisibilité.
    expect(PIED).toContain('questionIntrouvable');
    expect([...PIED.matchAll(/misEnAvant/g)].length).toBeGreaterThanOrEqual(3);
  });
});
