/**
 * bilan.spec.ts — « Mon bilan », éprouvé (D179 lot 3a)
 * =====================================================
 * Trois choses à garder, et une seule est un comportement :
 *
 * ① **les règles pures** (`lib/bilan.ts`) : l'ordre des totaux, le zéro qui se
 *    montre, le montant absent qui n'est pas zéro ;
 * ② **les clés CALCULÉES**, qui sont l'angle mort du dépôt : `t(\`${role}.etats.${etat}\`)`
 *    n'est vu ni par `tsc` (un gabarit se type toujours), ni par le contrôle i18n
 *    de la CI (il compare FR et EN entre EUX), ni par le harnais (aucun rendu).
 *    *Une clé absente fait lire le CHEMIN de la clé au membre* — leçon D83, et
 *    c'est 58 fiches de paiement qui l'avaient établie ;
 * ③ **l'absence d'addition** : les totaux viennent du serveur, et un front qui
 *    recalcule finit par contredire la base sur l'écran de l'argent.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  ETATS_DE_PAIEMENT,
  ETATS_DE_VERSEMENT,
  ROLES_DU_BILAN,
  TOTAUX_DE_L_EXPEDITEUR,
  TOTAUX_DU_VOYAGEUR,
  cleDeLEtat,
  inviterADevenirVoyageur,
  montantDuTotal,
  montantLisible,
  montrerUnZero,
  totauxDuRole,
} from '@/lib/bilan';

const MOBILE = resolve(__dirname, '../..');
const lire = (c: string): string => readFileSync(join(MOBILE, c), 'utf8');
const sansCommentaires = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');
const dico = (langue: string) => JSON.parse(lire(`messages/${langue}/bilan.json`));

describe('① les totaux : lesquels, et dans quel ordre', () => {
  it('le principal de chaque rôle est le PREMIER, et il est unique', () => {
    /**
     * On lit en premier ce qui répond à la question qu'on vient poser :
     * « combien vais-je recevoir ? » pour un Voyageur, « combien est bloqué ? »
     * pour un Expéditeur. *Deux mises en avant ne mettent rien en avant* —
     * famille de « un signal toujours présent n'est pas un signal » (D100).
     */
    for (const role of ROLES_DU_BILAN) {
      const totaux = totauxDuRole(role);
      const principaux = totaux.filter((t) => t.principal === true);
      expect(principaux).toHaveLength(1);
      expect(totaux[0]?.principal).toBe(true);
    }
  });

  it('ce qui est déjà parti vient APRÈS ce qui attend', () => {
    // « versé » et « remboursé » sont de l'histoire, pas une attente.
    const champs = TOTAUX_DU_VOYAGEUR.map((t) => t.champ);
    expect(champs.indexOf('upcomingCents')).toBeLessThan(champs.indexOf('sentCents'));
    const depense = TOTAUX_DE_L_EXPEDITEUR.map((t) => t.champ);
    expect(depense.indexOf('heldCents')).toBeLessThan(depense.indexOf('refundedCents'));
  });

  it('un total à ZÉRO se montre quand même — et c’est l’inverse de la règle des compteurs', () => {
    /**
     * D134 1B dit « un compteur à zéro ne s'affiche pas », et c'est juste : un
     * compteur à zéro ne signale rien. Mais un TOTAL à zéro **répond à une
     * question** — « rien ne m'attend » est une réponse, et la retirer
     * laisserait le membre se demander si l'écran a fini de charger.
     *
     * *Le même chiffre, deux significations : on montre celui qui répond.*
     */
    expect(montrerUnZero()).toBe(true);
  });

  it('aucun champ de total n’est déclaré deux fois', () => {
    for (const role of ROLES_DU_BILAN) {
      const champs = totauxDuRole(role).map((t) => t.champ);
      expect(new Set(champs).size).toBe(champs.length);
    }
  });
});

describe('② un montant ABSENT n’est pas un montant nul', () => {
  it('`null` reste `null`, et ne devient jamais zéro', () => {
    /**
     * Un versement dont le montant n'est pas encore arrêté afficherait
     * « 0,00 € » : le membre lirait qu'il ne touchera **rien**. C'est le piège
     * Prisma+Mongo du champ absent (payé six fois ici), transposé à l'affichage.
     */
    expect(montantLisible(null)).toBeNull();
    expect(montantLisible(0)).toBe(0);
    expect(montantLisible(2350)).toBe(2350);
  });

  it('et une valeur non finie est traitée comme absente', () => {
    // `NaN` passe tous les `typeof === 'number'` : c'est le défaut
    // `formatExpiresIn` trouvé par A224 lot 3, et il ne coûte rien à exclure.
    expect(montantLisible(Number.NaN)).toBeNull();
    expect(montantLisible(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('l’écran NE REND AUCUN TEXTE quand le montant est absent', () => {
    /**
     * Ni « 0,00 € », ni « — ». Le tiret servi comme valeur est le défaut que
     * `fix/recette-affichage` a corrigé en octobre, et **le contrôle i18n de la
     * CI l'a tranché ici** : il refuse un libellé réduit à « — », donc la clé
     * `montantInconnu` du premier jet n'a pas survécu à la première exécution.
     */
    const ecran = sansCommentaires(lire('src/app/bilan.tsx'));
    expect(ecran).toContain('): string | null =>');
    expect(ecran).not.toContain('montantInconnu');
    for (const langue of ['fr', 'en']) {
      expect(dico(langue).montantInconnu).toBeUndefined();
    }
  });
});

describe('③ les clés CALCULÉES existent dans les DEUX dictionnaires', () => {
  /**
   * L'angle mort nommé par D83 : `t(cleDeLEtat(role, etat))` est construit à
   * l'exécution. Ni `tsc`, ni le contrôle i18n (qui compare FR et EN entre eux),
   * ni le harnais (aucun rendu) ne le voient — et une clé absente fait lire le
   * CHEMIN de la clé au membre.
   */
  it('chaque état de VERSEMENT a son libellé, fr et en', () => {
    for (const langue of ['fr', 'en']) {
      const d = dico(langue);
      for (const etat of ETATS_DE_VERSEMENT) {
        const chemin = cleDeLEtat('voyageur', etat).split('.');
        const valeur = chemin.reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], d);
        expect(typeof valeur).toBe('string');
        expect((valeur as string).length).toBeGreaterThan(1);
      }
    }
  });

  it('chaque état de PAIEMENT a le sien', () => {
    for (const langue of ['fr', 'en']) {
      const d = dico(langue);
      for (const etat of ETATS_DE_PAIEMENT) {
        const chemin = cleDeLEtat('expediteur', etat).split('.');
        const valeur = chemin.reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], d);
        expect(typeof valeur).toBe('string');
      }
    }
  });

  it('et chaque TOTAL a le sien, dans les deux langues', () => {
    for (const langue of ['fr', 'en']) {
      const d = dico(langue);
      for (const role of ROLES_DU_BILAN) {
        for (const total of totauxDuRole(role)) {
          const valeur = total.cle
            .split('.')
            .reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], d);
          expect(typeof valeur).toBe('string');
        }
      }
    }
  });

  it('la liste des états du client suit celle du contrat servi', () => {
    /**
     * Le miroir de lecture (`bilan.api.ts`) recopie les états du serveur ; s'il
     * en manque un, l'écran affiche un libellé introuvable. On compare donc les
     * deux listes **dans le même fichier de fiches** plutôt que de les espérer
     * égales.
     */
    const client = sansCommentaires(lire('src/lib/api/bilan.api.ts'));
    for (const etat of [...ETATS_DE_VERSEMENT, ...ETATS_DE_PAIEMENT]) {
      expect(client).toContain(`'${etat}'`);
    }
  });
});

describe('④ l’invitation à devenir Voyageur, et quand elle ne doit PAS paraître', () => {
  const vide = {
    items: [],
    sentCents: 0,
    upcomingCents: 0,
    pendingCents: 0,
    blockedCents: 0,
  };

  it('un compte qui n’a jamais rien transporté la voit', () => {
    /**
     * *Un écran qui répond cinq fois « rien » à quelqu'un qui n'a rien demandé
     * n'est pas un bilan, c'est un reproche.*
     */
    expect(inviterADevenirVoyageur(vide)).toBe(true);
  });

  it('une seule ligne d’histoire suffit à la faire disparaître', () => {
    expect(inviterADevenirVoyageur({ ...vide, items: [{}] })).toBe(false);
    expect(inviterADevenirVoyageur({ ...vide, sentCents: 1 })).toBe(false);
    expect(inviterADevenirVoyageur({ ...vide, upcomingCents: 1 })).toBe(false);
    expect(inviterADevenirVoyageur({ ...vide, pendingCents: 1 })).toBe(false);
    expect(inviterADevenirVoyageur({ ...vide, blockedCents: 1 })).toBe(false);
  });
});

describe('⑤ l’écran n’ADDITIONNE rien, et c’est la règle d’A83', () => {
  it('aucune somme de centimes dans l’écran ni dans les règles', () => {
    /**
     * Décision 2A d'A83 : les totaux sont calculés par le serveur. *Deux comptes
     * qui se contredisent valent moins qu'un seul* (D117) — et c'est l'écran de
     * l'argent.
     */
    for (const chemin of ['src/app/bilan.tsx', 'src/lib/bilan.ts']) {
      const nu = sansCommentaires(lire(chemin));
      expect(nu).not.toMatch(/Cents\s*\+/);
      expect(nu).not.toMatch(/\+\s*\w*Cents/);
      expect(nu).not.toContain('.reduce(');
    }
  });

  it('et il relit AU FOCUS : un versement change d’état pendant qu’on regarde ailleurs', () => {
    expect(sansCommentaires(lire('src/app/bilan.tsx'))).toContain('useFocusEffect');
  });

  it('le contrôle segmenté est celui du SYSTÈME, pas un deuxième écrit à la main', () => {
    // D143/D150 : `FiltreDeSections` enveloppe le `SegmentedControl` d'@expo/ui.
    const ecran = sansCommentaires(lire('src/app/bilan.tsx'));
    expect(ecran).toContain('FiltreDeSections');
    expect(ecran).not.toContain('Pressable onPress={() => setRole');
  });
});

describe('⑥ la porte vers le bilan existe, et elle lit le titre de sa page', () => {
  it('la rangée est dans le bloc Finances, AVANT les versements', () => {
    /**
     * Arbitrage : on regarde « combien vais-je recevoir » plus souvent qu'on ne
     * configure son compte — la configuration est un geste qu'on fait une fois.
     */
    // D199 — le bloc a quitté « Réglages » pour l'onglet « Suivi » : l'ordre
    // interne, lui, ne change pas d'un mot.
    const page = sansCommentaires(lire('src/app/(tabs)/activity.tsx'));
    const bilan = page.indexOf("router.push('/bilan')");
    const versements = page.indexOf("router.push('/versements')");
    expect(bilan).toBeGreaterThan(0);
    expect(versements).toBeGreaterThan(bilan);
  });

  it('et elle LIT le titre de la page, elle ne le recopie pas (D177)', () => {
    expect(sansCommentaires(lire('src/app/(tabs)/activity.tsx'))).toContain(
      "libelle={tb('titre')}"
    );
  });

  it('la route est déclarée dans la pile (D149)', () => {
    expect(sansCommentaires(lire('src/app/_layout.tsx'))).toContain('name="bilan"');
  });
});

/* ══ R43.2 — `null` n'est pas zéro ═════════════════════════════ */

/**
 * **Défaut VU SUR UN IPHONE RÉEL le 15/12, et livré la veille par moi.**
 * « Versé ce mois-ci — 0,00 € » s'affichait alors que « sept. 2026 » était
 * choisi, alors que D328 (1D) fait rendre **`null`** à ce total dans une
 * période : « ce mois » dans « juillet 2026 » est soit redondant soit
 * contradictoire, et la ligne doit **disparaître**.
 *
 * L'écran lisait `(role as Record<string, number>)[champ] ?? 0`. *Un repli qui
 * remplace une absence par une valeur est un mensonge poli* — et c'était
 * l'écran de l'argent.
 */
describe('montantDuTotal — l’absence et le zéro ne se ressemblent pas', () => {
  const bilan = { sentCents: 2625, sentThisMonthCents: null, upcomingCents: 0 };

  it('un zéro RÉPOND, donc il sort tel quel', () => {
    // `montrerUnZero()` le dit : « rien ne m'attend » est une réponse.
    expect(montantDuTotal(bilan, 'upcomingCents')).toBe(0);
  });

  it('un montant sort tel quel', () => {
    expect(montantDuTotal(bilan, 'sentCents')).toBe(2625);
  });

  it('`null` ne répond pas : il dit qu’il n’y a PAS de question', () => {
    expect(montantDuTotal(bilan, 'sentThisMonthCents')).toBeNull();
  });

  /**
   * Un champ qu'un serveur plus ancien n'enverrait pas tombait AUSSI sur
   * « 0,00 € » : le même défaut, par un autre chemin.
   */
  it('un champ absent est une absence, pas un zéro', () => {
    expect(montantDuTotal(bilan, 'champQuiNExistePas')).toBeNull();
  });

  it.each([
    ['nul', null],
    ['indéfini', undefined],
    ['une chaîne', '0'],
    ['NaN', Number.NaN],
    ['infini', Number.POSITIVE_INFINITY],
  ])('%s est une absence', (_nom, valeur) => {
    expect(montantDuTotal({ x: valeur }, 'x')).toBeNull();
  });

  it.each([
    ['nulle', null],
    ['non objet', 42],
    ['indéfinie', undefined],
  ])('une source %s ne fabrique pas de montant', (_nom, source) => {
    expect(montantDuTotal(source, 'sentCents')).toBeNull();
  });

  /**
   * **La garde qui empêche le retour du défaut** : l'écran ne doit plus écrire
   * de repli sur un total. *On vise l'usage, pas l'orthographe* — c'est le
   * `?? 0` APPLIQUÉ À UN CHAMP DE TOTAL qui est interdit, pas tous les `??`.
   */
  it('l’écran ne remplace plus une absence par un zéro', () => {
    const src = readFileSync(
      resolve(__dirname, '../app/bilan.tsx'),
      'utf8'
    ).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ');
    expect(src).toContain('montantDuTotal(roleCourant, total.champ)');
    expect(src).not.toMatch(/\[total\.champ\]\s*\?\?\s*0/);
    expect(src).not.toMatch(/as unknown as Record<string, number>/);
  });

  /**
   * Et un groupe dont TOUS les totaux sont absents ne laisse pas un titre
   * orphelin — la règle D100 6A existait, mais seule la liste du RÔLE pouvait
   * la déclencher ; la PÉRIODE le peut maintenant aussi.
   */
  it('un groupe vidé par la période perd son titre', () => {
    const src = readFileSync(resolve(__dirname, '../app/bilan.tsx'), 'utf8');
    expect(src).toContain('.filter(');
    expect(src).toContain('if (totaux.length === 0) return null;');
  });
});
