/**
 * un-refus-qui-se-repare.spec.ts — le refus se lit où il se répare (D211)
 * ========================================================================
 * **CE QUE LE PARI D'A209 EXIGE.** Le dépôt a tranché : *« pas de bouton
 * désactivé : il dit ce qui le retient »*. Tout le refus repose donc sur une
 * phrase — qui doit être **lisible** (D208 l'a corrigé) **et se trouver là où
 * le geste se répare**. Elle ne l'était pas : « Il manque 6 chiffres »
 * s'affichait dans la barre basse, à cinq cents points des six cases.
 *
 * *Sur un écran qui défile, on peut lire le reproche sans jamais voir la
 * cause.*
 *
 * ── CE QUE LE MODULE SAVAIT DÉJÀ, ET CE QUI LUI MANQUAIT ────────────────────
 * `manquesDeLaRemise` rendait les manques **dans l'ordre où l'écran les lit**.
 * Il connaissait donc la cause ; rien ne la reliait à un **endroit**. Il lui
 * manquait une ancre — comme il manquait un groupe aux totaux de D210 et une
 * icône à ceux de D205. *Trois lots, trois fois la même forme : l'écran
 * décidait seul ce que le module pouvait dire.*
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  CODE_LONGUEUR,
  SAISIE_NEUVE,
  ancreDuManque,
  essaisADire,
  manquesDeLaRemise,
  type ManqueDeLaRemise,
} from './remise';

const RACINE = resolve(__dirname, '..');
const MESSAGES = resolve(__dirname, '..', '..', 'messages');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const ECRAN = lire(join(RACINE, 'app', 'deal', '[id]', 'deliver.tsx'));
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
const ECRAN_NU = sansCommentaires(ECRAN);

describe('① chaque manque sait où il se répare', () => {
  it.each([
    ['verrou', 'code'],
    ['code', 'code'],
    ['televersement', 'photos'],
    ['echec', 'photos'],
  ] as ReadonlyArray<[ManqueDeLaRemise['quoi'], string]>)('%s → %s', (quoi, attendu) => {
    expect(ancreDuManque(quoi)).toBe(attendu);
  });

  it('le verrou pointe le CODE, pas la barre — c’est la saisie qui est bloquée', () => {
    expect(ancreDuManque('verrou')).toBe('code');
  });

  it('les quatre manques réels de l’app sont tous couverts', () => {
    // Un balayage qui ne couvre que les cas qu'on a pensé à écrire laisse
    // passer le cinquième (A224 lot 5).
    const manques = manquesDeLaRemise({
      code: '',
      photos: [],
      etat: { essaisRestants: 3, verrouJusqua: new Date(Date.now() + 60_000).toISOString() },
      maintenantMs: Date.now(),
    });
    expect(manques.length).toBeGreaterThan(0);
    for (const manque of manques) {
      expect(['code', 'photos', 'barre']).toContain(ancreDuManque(manque.quoi));
    }
  });
});

describe('② le compteur ne parle que lorsqu’il a baissé', () => {
  it('se tait au chargement, sur six cases vides', () => {
    expect(essaisADire(3, 3)).toBeNull();
  });

  it('parle dès que le serveur en a retiré un', () => {
    expect(essaisADire(3, 2)).toBe(2);
  });

  it('dit TOUJOURS le zéro, même sans point de comparaison', () => {
    // Zéro essai restant est le fait le plus important de l'écran : il doit
    // se dire même sur une app rouverte après un verrou.
    expect(essaisADire(null, 0)).toBe(0);
    expect(essaisADire(3, 0)).toBe(0);
  });

  it('ne dit rien quand le serveur n’a rien dit', () => {
    expect(essaisADire(null, null)).toBeNull();
    expect(essaisADire(3, null)).toBeNull();
  });

  it('ne dit rien si le compte REMONTE — ce serait un état qu’on ne sait pas lire', () => {
    expect(essaisADire(2, 3)).toBeNull();
  });

  it('et l’état neuf ne déclenche rien', () => {
    expect(essaisADire(SAISIE_NEUVE.essaisRestants, SAISIE_NEUVE.essaisRestants)).toBeNull();
  });
});

describe('③ l’écran pose le message à sa cause, et y amène', () => {
  it('la barre ne porte plus que ce qui n’a nulle part où aller', () => {
    expect(ECRAN_NU).toMatch(/manque !== null && ancre === 'barre'/);
  });

  it('la section du code porte le sien', () => {
    expect(ECRAN_NU).toMatch(/manque !== null && ancre === 'code'/);
  });

  it('celle des photos aussi', () => {
    expect(ECRAN_NU).toMatch(/manque !== null && ancre === 'photos'/);
  });

  it('les deux sections sont MESURÉES — sans quoi l’écran sauterait au hasard', () => {
    expect(ECRAN_NU).toContain("mesurer('code')");
    expect(ECRAN_NU).toContain("mesurer('photos')");
  });

  it('presser le bouton principal AMÈNE à la cause', () => {
    // Un message posé hors de l'écran visible ne vaut pas mieux qu'un bouton
    // muet — ce qu'A209 s'interdit précisément.
    const barre = ECRAN_NU.slice(ECRAN_NU.indexOf("label={t('submit')}"));
    expect(barre.slice(0, 500)).toContain('amenerAuManque()');
  });

  it('et le message est annoncé aux lecteurs d’écran', () => {
    // Un texte qui APPARAÎT sans être annoncé n'existe pas pour qui ne voit
    // pas l'écran : c'est la moitié accessible du pari d'A209.
    expect((ECRAN_NU.match(/accessibilityLiveRegion="polite"/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

describe('④ un seul verbe de validation par écran', () => {
  it('le bouton de jalon ne dit plus « Confirmer »', () => {
    const pageDuDeal = sansCommentaires(lire(join(RACINE, 'app', 'deal', '[id]', 'index.tsx')));
    expect(pageDuDeal).not.toContain('jalons.confirm');
  });

  /**
   * **D219 — LES JALONS ONT DÉMÉNAGÉ AVEC LEUR GESTE.** Ils se posent PENDANT
   * le vol : ils vivent désormais sur la page de la réservation
   * (`myDeals.detail.jalons`), et l'écran de remise n'en garde qu'un résumé.
   *
   * Ces deux fiches nommaient `deliver.json`, c'est-à-dire le dictionnaire du
   * jour. Elles suivent le concept, pas le fichier : *un lot qui déplace une
   * rangée déplace aussi ce qui la nourrit* (D199).
   */
  it('et la clé morte n’est revenue dans AUCUN des deux dictionnaires', () => {
    for (const langue of ['fr', 'en']) {
      const deal = JSON.parse(lire(join(MESSAGES, langue, 'myDeals.json'))) as {
        detail: { jalons: Record<string, unknown> };
      };
      expect(deal.detail.jalons['confirm']).toBeUndefined();
      // Et le dictionnaire de la remise ne les porte plus du tout.
      const remise = JSON.parse(lire(join(MESSAGES, langue, 'deliver.json'))) as Record<
        string,
        unknown
      >;
      expect(remise['milestones']).toBeUndefined();
    }
  });

  it('les trois jalons restent des phrases à la première personne', () => {
    const d = JSON.parse(lire(join(MESSAGES, 'fr', 'myDeals.json'))) as {
      detail: { jalons: { steps: Record<string, string> } };
    };
    const etapes = Object.values(d.detail.jalons.steps);
    expect(etapes.length).toBe(3);
    for (const etape of etapes) expect(etape.length).toBeGreaterThan(10);
  });

  it('le seul « Valider » de l’écran est celui qui engage', () => {
    const d = JSON.parse(lire(join(MESSAGES, 'fr', 'deliver.json'))) as Record<string, string>;
    expect(d['submit']).toContain('Valider');
  });
});

describe('⑤ le recours se VOIT sans peser autant que l’acte', () => {
  /**
   * **CETTE FICHE A CHANGÉ D’AVIS, ET C’EST LA FICHE QUI LE DIT.**
   *
   * D211 épinglait ici `tone="neutral"` : l’appel au destinataire était un ton
   * `quiet` — fond transparent, pas de bordure, centré sur un écran aligné à
   * gauche — et il se lisait comme une légende. Le constat était juste.
   *
   * **D258 mesure le résultat et le retourne** : sur la capture du 10/12,
   * « Appeler Lukeni » occupe une bande bordée de 48 pt, pleine largeur, au
   * même poids visuel que « Valider la remise ». L’écran proposait deux gestes
   * de rang égal, dont un seul termine la tâche.
   *
   * > *Hiérarchiser, ce n’est pas rendre le second plus petit : c’est lui
   * > donner la forme de ce qu’il est.*
   *
   * Ce qui ne change pas d’un lot à l’autre, et que cette fiche garde : il est
   * VISIBLE (pas `quiet`), il est NOMMÉ, sa cible respecte le plancher, et il
   * ne paraît jamais sans numéro servi. *Une fiche épingle ce qui survit à un
   * changement d’avis, pas l’effet du jour* (D98).
   */
  /**
   * Le bloc se découpe sur la CONDITION, pas sur le libellé : l'appel est
   * désormais une icône, un rôle et un `hitSlop` AVANT son texte, et une
   * tranche prise sur le libellé commencerait après la moitié de ce qu'elle
   * doit lire. *Une fiche qui tranche trop tard lit la fin d'autre chose.*
   */
  /**
   * ⚠️ **ET L'ANCRE A DÛ CHANGER UNE SECONDE FOIS (R43.4 ③ / D334).** Elle visait
   * `'telephone !== null'`, la **première** occurrence du fichier — et le calcul
   * de la respiration en a introduit une plus haut (`appelPossible: telephone
   * !== null`, passé au budget de hauteur). La tranche partait alors 150 lignes
   * trop tôt et ne lisait plus rien du recours.
   *
   * *Une ancre doit être unique, pas seulement présente.* On vise donc la forme
   * **JSX** de la condition, qui ne peut pas apparaître dans un objet.
   */
  const debut = ECRAN_NU.indexOf('{telephone !== null ? (');
  const bloc = ECRAN_NU.slice(debut, debut + 600);

  it('la tranche vise bien le recours, et pas la section suivante', () => {
    // Un `slice` dont on ne vérifie pas les bornes est un `expect` sur du vide (D98).
    expect(debut).toBeGreaterThan(0);
    expect(bloc).toContain("t('callNamed'");
  });

  it('ce n’est plus un bouton plein : l’acte est le seul de son rang', () => {
    expect(bloc).not.toContain('tone="neutral"');
    expect(bloc).not.toContain('<Action');
  });

  it('mais il se voit : un lien nommé, teinté, avec son icône', () => {
    expect(bloc).toContain('accessibilityRole="link"');
    expect(bloc).toContain("themeColor=\"tint\"");
    expect(bloc).toContain("nom=\"telephone\"");
  });

  it('et sa cible tactile reste au plancher malgré ses 24 pt de dessin', () => {
    // D105 — le plancher porte sur la CIBLE, jamais sur le dessin.
    expect(bloc).toContain('hitSlop');
  });

  it('il reste conditionné au numéro servi par le serveur (ANO-API-15)', () => {
    expect(ECRAN_NU).toContain('telephone !== null');
  });
});

describe('⑥ ce que le lot n’a PAS touché', () => {
  it('l’ordre des manques reste celui du module — le verrou avant le code', () => {
    const maintenant = Date.now();
    const manques = manquesDeLaRemise({
      code: '',
      photos: [],
      etat: { essaisRestants: 3, verrouJusqua: new Date(maintenant + 60_000).toISOString() },
      maintenantMs: maintenant,
    });
    expect(manques[0]?.quoi).toBe('verrou');
  });

  it('la longueur du code n’a pas bougé', () => {
    expect(CODE_LONGUEUR).toBe(6);
  });
});
