import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { NIVEAUX_DE_REPUTATION } from '@/lib/reputation';

/**
 * reputation-au-moment-de-decider.spec.ts — R41.14 ⑥ / D327
 * ==========================================================
 * `confirmEarly` paie le Voyageur **sur-le-champ** et **ferme le droit de
 * signaler** de l'Expéditeur. C'est lui qui décide — et il décidait sur un
 * prénom, une initiale, un avatar et un lien.
 *
 * *Quand une décision appartient à quelqu'un, on l'informe ; on ne décide pas à
 * sa place par un barème.* C'est pour cette raison que R41.14 ④ (raccourcir la
 * fenêtre selon la réputation du Voyageur) a été **écarté** : la fenêtre est le
 * droit de l'Expéditeur, pas une retenue infligée au Voyageur.
 *
 * ── CE QUE CES FICHES GARDENT ───────────────────────────────────────────────
 * Pas un rendu (le harnais ne rend aucun composant, A223), mais les quatre
 * choses qui dérivent dans ce dépôt : la CONDITION d'affichage, les clés
 * CALCULÉES, les phrases RÉUTILISÉES, et le fait que le bloc n'est pas de la
 * publicité.
 */

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');
const RACINE = resolve(MOBILE, '../..');

const lire = (racine: string, chemin: string): string => readFileSync(join(racine, chemin), 'utf8');
const sansCommentaires = (code: string): string =>
  code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/^[ \t]*\/\/.*$/gm, ' ');

const CARTE_WEB =
  'src/components/booking/booking-tracker/views/delivered/ConfirmAllGoodCard.tsx';
const ECRAN_NATIF = 'src/app/shipment/[id]/index.tsx';

describe('① la projection de la réputation publique n’a qu’un domicile', () => {
  /**
   * Elle était recopiée : le profil public la composait à la main
   * (`?? "NEW"` et cinq champs), et la contrepartie d'un deal allait en écrire
   * une deuxième. *Deux copies d'une même projection sont deux projections* —
   * ce dépôt l'a payé six fois.
   */
  it('les deux écrivains appellent la MÊME fonction du contrat', () => {
    for (const chemin of [
      'apps/auth-service/src/controller/user-public.controller.ts',
      'apps/deal-service/src/services/booking-view.mapper.ts',
    ]) {
      expect(sansCommentaires(lire(RACINE, chemin))).toContain('reputationPublique');
    }
  });

  it('et le profil public ne compose plus le niveau à la main', () => {
    const src = sansCommentaires(lire(RACINE, 'apps/auth-service/src/controller/user-public.controller.ts'));
    expect(src).not.toMatch(/reputationLevel\s*\?\?\s*"NEW"/);
    expect(src).not.toMatch(/shipperReputationLevel\s*\?\?\s*"NEW"/);
  });

  /** Aucune requête de plus : le `select` existant porte déjà les faits (D326). */
  it('la contrepartie est chargée dans le MÊME select', () => {
    const src = sansCommentaires(lire(RACINE, 'apps/deal-service/src/controllers/deal.controller.ts'));
    expect(src).toContain('carrierPage: {');
    expect(src).toContain('shipperReputationLevel: true');
    // Une seule lecture d'utilisateurs dans le chargeur de contreparties.
    const chargeur = src.slice(src.indexOf('loadCounterparts'), src.indexOf('GHOST_COUNTERPART'));
    expect(chargeur.match(/prisma\.user\.findMany/g)).toHaveLength(1);
  });
});

describe('② les deux fronts affichent sous la MÊME condition', () => {
  /**
   * *La parité se mesure sur la CONDITION et les MOTS, pas sur la position*
   * (D101) : le site pose le bloc dans sa carte de confirmation, le téléphone
   * sous le nom du Voyageur. Ce qui doit être identique, c'est **quand**.
   */
  it('le site n’affiche le bloc que si `confirmEarly` est offert', () => {
    const src = sansCommentaires(lire(WEB, CARTE_WEB));
    expect(src).toContain('allowedActions?.includes("confirmEarly")');
    expect(src).toContain('booking.carrier.reputation &&');
    // Le garde-fou d'origine : sans l'action, la carte entière ne se monte pas.
    expect(src).toContain('if (!canConfirm) return null;');
  });

  it('le téléphone n’affiche le bloc que si `confirmEarly` est offert', () => {
    const src = sansCommentaires(lire(MOBILE, ECRAN_NATIF));
    expect(src).toContain("allowedActions.includes('confirmEarly')");
    expect(src).toContain('canConfirm && shipment.carrier.reputation');
  });
});

describe('③ le bloc n’est pas de la publicité', () => {
  /**
   * **La garde centrale du lot.** Un `NEW` à zéro deal doit s'afficher comme les
   * autres : *un signal qui n'apparaît que quand il est favorable est de la
   * publicité, pas de l'information.*
   */
  it.each([
    ['le site', WEB, CARTE_WEB],
    ['le téléphone', MOBILE, ECRAN_NATIF],
  ])('%s n’exclut aucun niveau', (_nom, racine, chemin) => {
    const src = sansCommentaires(lire(racine, chemin));
    expect(src).not.toMatch(/level\s*!==\s*['"]NEW['"]/);
    expect(src).not.toMatch(/level\s*===\s*['"]TOP['"]/);
    expect(src).not.toMatch(/isSuperCarrier/);
  });

  /**
   * Des FAITS, jamais un conseil (D29 ①). Le bloc ne doit porter aucune
   * incitation : la phrase vient du dictionnaire du profil public, qui n'en
   * contient pas.
   */
  it.each([
    ['le site', WEB, CARTE_WEB],
    ['le téléphone', MOBILE, ECRAN_NATIF],
  ])('%s ne fabrique aucune phrase de réputation', (_nom, racine, chemin) => {
    const src = sansCommentaires(lire(racine, chemin));
    for (const mot of ['fiable', 'reliable', 'recommand', 'confiance', 'trusted']) {
      expect(src.toLowerCase()).not.toContain(mot);
    }
  });

  /**
   * **Le bouton ne change pas** : A71 l'a fait secondaire exprès — *« un clic
   * trop rapide retire le droit de signaler »*. La réputation informe, elle ne
   * pousse pas. On vise la classe de CONTOUR, qui est ce qui fait un bouton
   * secondaire dans ce dépôt.
   */
  it('le bouton de confirmation du site reste SECONDAIRE', () => {
    const src = lire(WEB, CARTE_WEB);
    const debut = src.indexOf('onClick={() => setConfirming(true)}');
    expect(debut).toBeGreaterThan(-1);
    // On borne sur `</button>` et NON sur le premier `>` : celui-ci est le `>`
    // de la flèche `=>` du gestionnaire, et la tranche se refermait aussitôt.
    // Même famille que le défaut de D98 — une tranche mal bornée est verte ou
    // rouge pour une raison qui n'a rien à voir avec ce qu'on teste.
    const bouton = src.slice(debut, src.indexOf('</button>', debut));
    expect(bouton.length).toBeGreaterThan(80);
    expect(bouton).toContain('border-emerald-300');
    expect(bouton).not.toContain('bg-mango');
  });
});

describe('④ les clés CALCULÉES existent dans les QUATRE dictionnaires', () => {
  const dictionnaires = [
    ['mobile/fr', join(MOBILE, 'messages/fr/publicProfile.json')],
    ['mobile/en', join(MOBILE, 'messages/en/publicProfile.json')],
    ['site/fr', join(WEB, 'messages/fr/user-profile.json')],
    ['site/en', join(WEB, 'messages/en/user-profile.json')],
  ] as const;

  type Dico = {
    reputation: {
      carrier: Record<string, { label?: string; criteria?: string }>;
      facts?: string;
    };
  };

  it.each(dictionnaires)('%s porte les trois libellés de niveau Voyageur', (_nom, chemin) => {
    const dico = JSON.parse(readFileSync(chemin, 'utf8')) as Dico;
    for (const niveau of NIVEAUX_DE_REPUTATION) {
      expect((dico.reputation.carrier[niveau].label ?? '').length).toBeGreaterThan(3);
    }
  });

  /**
   * `reputation.facts` était une clé **MORTE sur le téléphone** : le profil
   * public natif a sa propre table `facts.*`, et personne ne lisait la phrase
   * d'une ligne. R41.14 ⑥ la fait vivre — et les deux fronts disent désormais
   * la même phrase au même endroit.
   */
  it.each(dictionnaires)('%s porte la phrase des faits, avec ses quatre valeurs', (_nom, chemin) => {
    const dico = JSON.parse(readFileSync(chemin, 'utf8')) as Dico;
    const faits = dico.reputation.facts ?? '';
    for (const valeur of ['{deals', '{avg', '{count', '{late']) {
      expect(faits).toContain(valeur);
    }
  });

  /** Les deux fronts disent les MÊMES phrases de réputation, dans les deux langues. */
  it.each(['fr', 'en'])('la réputation est écrite pareil des deux côtés (%s)', (langue) => {
    const site = JSON.parse(lire(WEB, `messages/${langue}/user-profile.json`)) as Dico;
    const tel = JSON.parse(lire(MOBILE, `messages/${langue}/publicProfile.json`)) as Dico;
    expect(tel.reputation).toEqual(site.reputation);
  });

  /** Les deux écrans lisent le dictionnaire du profil public, ils ne le recopient pas. */
  it('aucun des deux écrans ne redéclare une phrase de niveau', () => {
    expect(sansCommentaires(lire(WEB, CARTE_WEB))).toContain('useTranslations("userProfile.reputation")');
    expect(sansCommentaires(lire(MOBILE, ECRAN_NATIF))).toContain("useTranslations('publicProfile')");
  });
});

describe('⑤ le site n’a plus trois copies du bloc de faits', () => {
  /**
   * `ReputationFacts` vivait en DEUX copies identiques (`TripperBlock`,
   * `ShipperBlock`) et ce lot en voulait une troisième. *Une source de vérité
   * que l'on ne réutilise pas est un commentaire* (D110).
   */
  it('les trois consommateurs MONTENT le même composant', () => {
    /**
     * On vise le **montage**, pas l'import : un contre-essai a montré qu'une
     * copie recollée à la main laisse l'`import` en place et passait la fiche.
     * *On vise un usage, jamais une orthographe* — et cette fois le défaut était
     * dans la fiche elle-même, huitième fois ce mois-ci.
     */
    for (const chemin of [
      'src/components/users/profile/TripperBlock.tsx',
      'src/components/users/profile/ShipperBlock.tsx',
      CARTE_WEB,
    ]) {
      const src = sansCommentaires(lire(WEB, chemin));
      expect(src).toContain('shared/reputation/ReputationFacts');
      expect(src).toContain('<ReputationFacts');
    }
  });

  it('et aucun ne redéfinit la fonction localement', () => {
    for (const chemin of [
      'src/components/users/profile/TripperBlock.tsx',
      'src/components/users/profile/ShipperBlock.tsx',
    ]) {
      expect(sansCommentaires(lire(WEB, chemin))).not.toMatch(/function ReputationFacts\(/);
    }
  });

  /**
   * La ligne « prochain niveau » parle de la PROGRESSION du membre : elle a sa
   * place sur son profil, pas sur un écran où quelqu'un d'autre décide à son
   * sujet.
   */
  it('la carte de confirmation masque la ligne « prochain niveau »', () => {
    expect(sansCommentaires(lire(WEB, CARTE_WEB))).toContain('showNextLevelAction={false}');
  });
});
