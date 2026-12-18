import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  ETATS_A_TENIR,
  HAUTEURS,
  HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN,
  hauteurDeLEcran,
  tientSansDefiler,
} from '@/lib/hauteur-de-la-remise';
import { sansCommentaires } from '@packages/source/sans-commentaires';

/**
 * hauteur-de-la-remise.spec.ts — « ça tient sans défiler » est un nombre (D242).
 * ================================================================================
 * Trois choses, et la ② est la justification du lot :
 *   ① chaque état de l'écran tient, le rare comme le courant ;
 *   ② **l'écran de D223 NE tenait pas** — 642 pt libre, 684 verrouillé, pour un
 *      plafond de 627. C'est la plainte, mesurée ;
 *   ③ les nombres recopiés sont confrontés à leur fichier source.
 *
 * ④ garde la décision de D223 : **aucun accordéon**. Le harnais ne rend rien,
 * mais il peut lire — et ce qu'il lit ici, c'est qu'on n'a pas recaché la
 * hauteur qu'on vient de retirer.
 */
const MOBILE = resolve(__dirname, '../..');

/** La forme d'aujourd'hui : le résumé du voyage est parti. */
const AUJOURDHUI = (etat: (typeof ETATS_A_TENIR)[number]) => ({
  ...etat,
  resumeDuVoyage: false,
});
/** La forme de D223 : le résumé était là. */
const HIER = (etat: (typeof ETATS_A_TENIR)[number]) => ({ ...etat, resumeDuVoyage: true });

describe('① chaque état tient sans défiler', () => {
  it('les quatre états, y compris le plus rare', () => {
    /**
     * *Un écran ne tient pas « en général » : il tient dans CHACUN de ses
     * états.* Celui qui déborde est presque toujours le plus rare — ici l'écran
     * verrouillé, qu'on ne voit qu'après trois codes refusés, c'est-à-dire au
     * moment où l'utilisateur est déjà en difficulté.
     */
    for (const etat of ETATS_A_TENIR) {
      expect(tientSansDefiler(AUJOURDHUI(etat))).toBe(true);
    }
  });

  it('la liste des états à tenir en contient bien quatre', () => {
    // Une liste vidée rendrait la fiche ci-dessus verte sans rien vérifier.
    expect(ETATS_A_TENIR).toHaveLength(4);
    expect(ETATS_A_TENIR.some((e) => e.verrouille)).toBe(true);
    expect(ETATS_A_TENIR.some((e) => e.appelPossible)).toBe(true);
    expect(ETATS_A_TENIR.some((e) => e.essaisMontres)).toBe(true);
  });

  it('et la marge est ANNONCÉE — elle dit ce qu’on peut encore ajouter', () => {
    const pire = Math.max(...ETATS_A_TENIR.map((e) => hauteurDeLEcran(AUJOURDHUI(e))));
    const marge = HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN - pire;
    expect(marge).toBeGreaterThan(0);
    /**
     * **R47.1 — LA MARGE A TRIPLÉ, et c'est la fiche qui doit changer, pas elle.**
     * Elle valait 15 pt quand le ruban du parcours occupait l'écran (D258) ; le
     * ruban est parti le 15/12, et elle vaut **83**. Le plancher reste le point :
     * *une marge qu'on ne connaît pas se dépense sans le savoir* — mais le
     * plafond devient **la hauteur d'une section entière**, parce qu'au-delà ce
     * n'est plus une marge, c'est de la place pour un bloc de plus.
     */
    expect(marge).toBeLessThan(HAUTEURS.titreDeSection + HAUTEURS.rembourrageDeSection + HAUTEURS.casesDuCode);
  });
});

describe('② CE QUI NE TENAIT PAS — la plainte, mesurée', () => {
  it('l’écran de D223 débordait, dans les DEUX états principaux', () => {
    /**
     * C'est la justification du lot, et c'est un nombre. L'exigence « tient
     * sans défiler » existait depuis D219 ; personne ne l'avait jamais
     * calculée.
     *
     * Le modèle sous-estime (il ignore les écarts du conteneur, les retours à
     * la ligne et le clavier) : *« ça déborde » est donc une conclusion SÛRE*,
     * et la vraie hauteur était supérieure.
     */
    /**
     * **D258 — CETTE FICHE MESURE L'HISTOIRE, DONC ELLE PORTE SA PROPRE
     * ARITHMÉTIQUE.** Elle reconstruisait l'écran de D223 avec le modèle
     * COURANT. Or D258 a corrigé ce modèle sur deux points — l'étagère n'est
     * comptée que s'il y a une photo, et le bouton unique remplace deux boutons
     * qui passaient à la ligne — si bien que le modèle d'aujourd'hui ne décrit
     * plus l'écran d'hier.
     *
     * > *Un modèle décrit l'écran courant ; l'histoire se pin avec ses propres
     * > nombres, ou elle se met à dépendre des corrections qui lui sont
     * > postérieures.*
     *
     * Les nombres ci-dessous sont ceux de D223, figés : résumé du voyage,
     * explication ET étagère comptées ensemble, DEUX boutons de source (ils
     * passaient à la ligne, `flexWrap`), et « Appeler » en bouton plein.
     */
    const hierEnEntier = (verrouille: boolean, essais: boolean) => {
      const sec = (corps: number) =>
        HAUTEURS.titreDeSection + HAUTEURS.rembourrageDeSection + corps;
      const photo = sec(
        HAUTEURS.ligneDeTexte + HAUTEURS.ecartInterne + HAUTEURS.etagereDePhotos +
          HAUTEURS.ecartInterne + HAUTEURS.action * 2 + HAUTEURS.ecartInterne
      );
      let code = HAUTEURS.ligneDeTexte + HAUTEURS.ecartInterne + HAUTEURS.casesDuCode;
      if (essais) code += HAUTEURS.ligneDeTexte + HAUTEURS.ecartInterne;
      if (verrouille) code += HAUTEURS.ligneDeTexte * 2 + HAUTEURS.rembourrageDeSection;
      code += HAUTEURS.action + HAUTEURS.ecartInterne; // « Appeler », bouton plein
      return (
        HAUTEURS.entete + sec(HAUTEURS.ligneDeTexte) + photo + sec(code) + HAUTEURS.barre
      );
    };

    expect(hierEnEntier(false, true)).toBeGreaterThan(HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN);
    expect(hierEnEntier(true, false)).toBeGreaterThan(HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN);
  });

  it('et c’est le RÉSUMÉ DU VOYAGE qui faisait la différence — le seul bloc', () => {
    // On retire un bloc à la fois : c'est la seule façon de savoir lequel
    // guérit. *Quand deux remèdes arrivent ensemble, on ne sait plus lequel a
    // guéri* (D223 2A).
    for (const etat of ETATS_A_TENIR) {
      const avec = hauteurDeLEcran(HIER(etat));
      const sans = hauteurDeLEcran(AUJOURDHUI(etat));
      expect(avec - sans).toBe(
        HAUTEURS.titreDeSection + HAUTEURS.rembourrageDeSection + HAUTEURS.ligneDeTexte
      );
    }
  });

  it('le plafond est celui du PLUS PETIT écran, jamais du plus grand', () => {
    // *Un budget calé sur le plus grand écran ne dit rien du plus petit* —
    // leçon de D107, où un plancher fixe était faux sur la moitié de la flotte.
    // Le cadrage parle d'un iPhone 17 Pro ; on budgète sur un SE.
    expect(HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN).toBe(667 - 20 - 20);
  });

  it('chaque option visible COÛTE quelque chose — sinon le modèle ne modélise rien', () => {
    const nu = AUJOURDHUI({
      verrouille: false,
      appelPossible: false,
      essaisMontres: false,
      photoPosee: false,
    });
    expect(hauteurDeLEcran({ ...nu, appelPossible: true })).toBeGreaterThan(hauteurDeLEcran(nu));
    expect(hauteurDeLEcran({ ...nu, essaisMontres: true })).toBeGreaterThan(hauteurDeLEcran(nu));
    expect(hauteurDeLEcran({ ...nu, verrouille: true })).toBeGreaterThan(hauteurDeLEcran(nu));
  });
});

describe('③ les nombres recopiés sont confrontés à leur SOURCE', () => {
  /**
   * Un module pur ne peut pas importer la charte (elle tire `react-native`,
   * frontière A223). Il en recopie donc des nombres — et *une constante
   * recopiée sans garde est une constante qui va dériver*. C'est la méthode des
   * fiches de parité du dépôt : on lit le fichier source.
   */
  const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

  it('les six cases du code mesurent bien 60', () => {
    expect(lire('src/components/code-input.tsx')).toMatch(/height:\s*60/);
    expect(HAUTEURS.casesDuCode).toBe(60);
  });

  it('une vignette de l’étagère mesure bien 84', () => {
    expect(lire('src/components/photo-shelf.tsx')).toMatch(/height:\s*84/);
    expect(HAUTEURS.etagereDePhotos).toBe(84);
  });

  it('le titre d’une Section a bien une interligne de 22', () => {
    expect(lire('src/components/shipment/shipment-kit.tsx')).toMatch(
      /sectionTitle:\s*\{\s*fontSize:\s*15,\s*lineHeight:\s*22\s*\}/
    );
    expect(HAUTEURS.titreDeSection).toBe(22);
  });

  it('le rembourrage d’une Section vaut bien DEUX fois Spacing.three', () => {
    const trois = /three:\s*(\d+)/.exec(lire('src/constants/theme.ts'));
    expect(trois).not.toBeNull();
    expect(HAUTEURS.rembourrageDeSection).toBe(Number((trois as RegExpExecArray)[1]) * 2);
    expect(lire('src/components/shipment/shipment-kit.tsx')).toMatch(
      /section:\s*\{[\s\S]{0,80}paddingVertical:\s*Spacing\.three/
    );
  });

  it('l’écart interne d’une Section vaut bien Spacing.two', () => {
    const deux = /two:\s*(\d+)/.exec(lire('src/constants/theme.ts'));
    expect(deux).not.toBeNull();
    expect(HAUTEURS.ecartInterne).toBe(Number((deux as RegExpExecArray)[1]));
  });
});

describe('④ ET SURTOUT : on a RETIRÉ de la hauteur, on n’en a pas CACHÉ', () => {
  const ECRAN = readFileSync(join(MOBILE, 'src/app/deal/[id]/deliver.tsx'), 'utf8');
  /** Le fichier SANS ses commentaires — pour toute assertion négative. */
  const CODE_SEUL = sansCommentaires(ECRAN);

  it('aucun accordéon n’est revenu — D219 l’a essayé, D223 l’a retiré', () => {
    /**
     * **L'objection de recette, épinglée une seconde fois.** « Valider la
     * remise » confirme la remise, arme la fenêtre de vérification de
     * l'Expéditeur, puis la libération des fonds : avec des plis fermés, il
     * valide **un code que l'on ne voit pas**. Et le jumeau (`pickup.tsx`) n'a
     * jamais eu d'accordéon.
     *
     * *La divulgation progressive sert ce qu'on explore, jamais ce qu'on doit
     * terminer.*
     *
     * Cette fiche existe parce que la tentation est réelle : devant un écran
     * trop haut, replier est le premier réflexe. **Le budget ci-dessus dit quel
     * bloc retirer ; celle-ci interdit de le recacher.**
     */
    // On vise le CODE, pas le texte : l'en-tête CITE la promesse retirée pour
    // l'expliquer, et une assertion négative sur le fichier entier rougirait
    // dessus — sixième fois ce mois-ci que ce dépôt confond une orthographe et
    // un usage (A224 lot 5, D110, D237…).
    for (const pli of ['EtapeDepliante', 'Accordeon', 'accordeon', 'collapse']) {
      expect(CODE_SEUL).not.toContain(pli);
    }
    // Et aucun état d'ouverture : c'est ce qui signerait un pli.
    expect(CODE_SEUL).not.toMatch(/useState<[^>]*Etape/);
  });

  it('le résumé du voyage est bien parti du fichier', () => {
    expect(ECRAN).not.toContain('resumeDuVoyage');
    expect(ECRAN).not.toContain('steps.journey');
  });

  it('et le bloc de commentaire DUPLIQUÉ a disparu', () => {
    // Deux `{/*` pour un seul `*/}` : la trace d'une modification appliquée
    // deux fois, dont la seconde n'a jamais été relue. *Un commentaire en
    // double est la trace d'un geste qui a eu lieu deux fois.*
    expect((ECRAN.match(/\{\/\*/g) ?? []).length).toBe((ECRAN.match(/\*\/\}/g) ?? []).length);
  });

  it('l’en-tête ne promet plus ce que le fichier ne fait pas', () => {
    /**
     * Deux phrases y affirmaient qu'« une SEULE étape est ouverte à la fois » et
     * qu'« une étape à venir est REPLIÉE » : le mécanisme de D219, retiré par
     * D223, et les phrases étaient restées.
     *
     * *Un husk de commentaire survit à son mécanisme et promet ce qui n'existe
     * plus* — et il m'a fait rouvrir, un jour plus tard, la correction de la
     * veille. La fiche vise donc la PROMESSE, pas le mécanisme.
     */
    const entete = ECRAN.slice(0, ECRAN.indexOf('*/'));
    /**
     * **La fiche vise ce que l'en-tête AFFIRME, pas les mots qu'il emploie.**
     * Premier jet : elle interdisait les tournures « une SEULE étape est
     * ouverte » et « est REPLIÉE »… et rougissait sur l'en-tête corrigé, qui
     * les CITE pour expliquer leur retrait. *Citer une promesse retirée est
     * exactement ce que fait une bonne documentation.*
     *
     * Ce qu'on exige donc : que le paragraphe de correction soit là, qu'il
     * nomme D223, et qu'il dise la raison — un acte irréversible ne valide pas
     * ce qu'on ne voit pas.
     */
    expect(entete).toMatch(/RIEN N'EST REPLIÉ|RIEN N’EST REPLIÉ/);
    expect(entete).toContain('D223');
    expect(entete).toMatch(/ne valide pas ce qu'on ne voit pas|husk/);
  });
});
