import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { CARRIER_RATING_CRITERIA, SHIPPER_RATING_CRITERIA } from '@packages/api-contracts';

import {
  CARRIER_CRITERIA,
  CRITERES_PARTAGES,
  RATING_COMMENT_MAX_LENGTH,
  RATING_MAX,
  RATING_MIN,
  SHIPPER_CRITERIA,
  cleDeLaQuestion,
  criteresPour,
} from '@/lib/rating-form';
import { sansCommentaires } from '@packages/source/sans-commentaires';

/**
 * D136 — la notation marche des DEUX côtés.
 *
 * Le serveur répondait déjà au Voyageur (`viewerRole: CARRIER · ratedRole:
 * SHIPPER · canRate: true`, mesuré sur la pile le 29/11) ; l'app jetait, pour
 * une raison qui avait expiré. Ces fiches tiennent les trois choses qui
 * peuvent redevenir fausses : les critères par rôle, l'écran unique, et
 * l'entrée qui ne se déduit pas.
 */
const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

describe('D136 ① — les critères suivent le rôle noté, et viennent du contrat', () => {
  it('les deux listes sont celles du contrat Zod', () => {
    // L'app RECOPIE (zod est hors du bundle Metro, A223) : la fiche confronte.
    expect([...CARRIER_CRITERIA]).toEqual([...CARRIER_RATING_CRITERIA]);
    expect([...SHIPPER_CRITERIA]).toEqual([...SHIPPER_RATING_CRITERIA]);
  });

  it('on note le Voyageur sur SES critères, l’Expéditeur sur les siens', () => {
    expect(criteresPour('CARRIER')).toEqual([...CARRIER_RATING_CRITERIA]);
    expect(criteresPour('SHIPPER')).toEqual([...SHIPPER_RATING_CRITERIA]);
  });

  it('les six critères ont leurs textes dans les deux langues', () => {
    // Le refus de l'app disait « les textes n'existent pas » — c'était vrai.
    for (const langue of ['fr', 'en']) {
      const criteres = JSON.parse(lire(`messages/${langue}/shipment.json`)).rating.criteria;
      for (const role of ['CARRIER', 'SHIPPER'] as const) {
        for (const code of criteresPour(role)) {
          expect(typeof criteres[code]?.name).toBe('string');
          // D243 — la question peut dépendre du rôle NOTÉ (`descCARRIER` /
          // `descSHIPPER` sur `PUNCTUALITY`, le seul critère des deux listes) :
          // la fiche passe par la fonction dont l'écran se sert, et non par un
          // nom de clé qu'elle devine. *Une fiche qui recopie la clé au lieu de
          // la calculer garde la version d'hier.*
          const cle = cleDeLaQuestion(code, role).split('.').pop() as string;
          expect(typeof criteres[code]?.[cle]).toBe('string');
          expect(criteres[code][cle].length).toBeGreaterThan(10);
        }
      }
    }
  });
});

describe('D136 ② — un seul écran, deux routes, deux sorties', () => {
  it('l’écran vit hors des routes', () => {
    expect(existsSync(join(MOBILE, 'src/components/rating/ecran-de-notation.tsx'))).toBe(true);
    // Deux écrans jumeaux divergeraient en trois semaines.
    expect(lire('src/app/shipment/[id]/rate.tsx').length).toBeLessThan(1200);
    expect(lire('src/app/deal/[id]/rate.tsx').length).toBeLessThan(1500);
  });

  it('chaque route garde SA sortie', () => {
    expect(lire('src/app/shipment/[id]/rate.tsx')).toContain("pathname: '/shipment/[id]'");
    expect(lire('src/app/deal/[id]/rate.tsx')).toContain("pathname: '/deal/[id]'");
  });

  it('les critères affichés viennent du rôle SERVI, jamais d’une constante', () => {
    const ecran = lire('src/components/rating/ecran-de-notation.tsx');
    expect(ecran).toContain('criteresPour(context.ratedRole)');
    expect(ecran).not.toContain('CARRIER_CRITERIA.map');
  });

  it('et le refus du Voyageur a disparu de bout en bout', () => {
    const api = lire('src/lib/api/rating.api.ts');
    expect(api).not.toContain('WrongRatingSideError');
    expect(api).not.toContain("viewerRole !== 'SHIPPER'");
    expect(lire('src/components/rating/ecran-de-notation.tsx')).not.toContain('wrongRole');
  });
});

describe('D136 ③ — l’entrée se lit du serveur, elle ne se déduit pas', () => {
  it('le type du deal déclare enfin le verdict', () => {
    // Sixième forme du défaut de D127 : servi par l'API, absent du type.
    const module = lire('src/lib/mes-demandes.ts');
    expect(module).toContain('peutNoter');
    expect(module).toContain('notation.canRate === true');
  });

  it('l’écran du deal montre le geste SEULEMENT si le serveur l’autorise', () => {
    const ecran = lire('src/app/deal/[id]/index.tsx');
    expect(ecran).toContain('demande.peutNoter &&');
    expect(ecran).toContain("pathname: '/deal/[id]/rate'");
    // Jamais désactivé : un bouton que le serveur refuse n'existe pas (A209).
    expect(ecran).not.toMatch(/disabled=\{!demande\.peutNoter\}/);
  });

  it('et le geste dit POURQUOI l’avis n’apparaît pas tout de suite', () => {
    // Le double-aveugle se tait si on ne l'explique pas : l'auteur croirait
    // que sa note n'est pas partie.
    for (const langue of ['fr', 'en']) {
      const textes = JSON.parse(lire(`messages/${langue}/myDeals.json`)).detail;
      expect(typeof textes.rateCta).toBe('string');
      expect(textes.rateCtaWhy.length).toBeGreaterThan(20);
    }
  });
});

/**
 * D243 — un critère partagé n'est pas une question partagée.
 * ===============================================================================
 * Les trois sections ci-dessus datent de D136, qui a fait marcher la notation
 * des deux côtés. Les cinq qui suivent viennent de D243, qui a repris le même
 * sujet un mois plus tard.
 *
 * ⚠️ **Elles ont d'abord été écrites dans un fichier à part**, nommé
 * `notation-des-deux-cotes.spec.ts` — à un mot de celui-ci, sur le même objet,
 * dans le même dossier. Rien ne l'a signalé : les deux fiches étaient vertes,
 * et c'est la correction du dictionnaire qui a fait rougir la fiche jumelle et
 * révélé son existence. *Un fichier dont le nom diffère d'un synonyme n'est pas
 * un deuxième fichier, c'est une deuxième vérité.* Le dépôt a déjà payé cela
 * quatre fois sur du code (`getInitials` en QUATRE copies, A224 lot 4) ; c'est
 * la première fois sur une fiche, et la leçon est la même : *ne cherche pas LE
 * jumeau, compte les copies.*
 *
 * Les voici donc fusionnées, et le fichier à part supprimé.
 */
const WEB = resolve(MOBILE, '../user-ui');
const RACINE = resolve(MOBILE, '../..');
const lireAbs = (chemin: string) => readFileSync(chemin, 'utf8');

/** Les valeurs d'une liste TypeScript, lues dans une source. */
function valeurs(source: string, ancre: string): string[] {
  const debut = source.indexOf(ancre);
  expect(debut).toBeGreaterThanOrEqual(0); // sans la garde, la tranche serait vide (D98)
  const fin = source.indexOf(';', debut);
  expect(fin).toBeGreaterThan(debut);
  return [...source.slice(debut, fin).matchAll(/["']([A-Z_]+)["']/g)].map((m) => m[1]);
}

describe('D243 ① LE DÉFAUT : l’Expéditeur n’assiste pas à la remise', () => {
  it('`PUNCTUALITY` est le seul critère partagé par les deux rôles', () => {
    expect(CRITERES_PARTAGES).toEqual(['PUNCTUALITY']);
    expect(CARRIER_CRITERIA).toContain('PUNCTUALITY');
    expect(SHIPPER_CRITERIA).toContain('PUNCTUALITY');
  });

  it('et sa question dépend du rôle NOTÉ', () => {
    /**
     * Le colis est remis au DESTINATAIRE, qui dicte le code (D43) :
     * l'Expéditeur n'est pas à la remise. Une question unique demandait donc au
     * Voyageur si l'Expéditeur était ponctuel à un rendez-vous où il n'était
     * pas.
     *
     * *Un critère partagé par deux rôles n'est pas une question partagée.*
     */
    expect(cleDeLaQuestion('PUNCTUALITY', 'CARRIER')).toBe(
      'rating.criteria.PUNCTUALITY.descCARRIER'
    );
    expect(cleDeLaQuestion('PUNCTUALITY', 'SHIPPER')).toBe(
      'rating.criteria.PUNCTUALITY.descSHIPPER'
    );
  });

  it('un critère propre à un rôle garde UNE question', () => {
    // Deux clés pour un critère qu'un seul rôle peut recevoir seraient deux
    // traductions dont une morte.
    for (const critere of ['COMMUNICATION', 'PARCEL_CARE'] as const) {
      expect(cleDeLaQuestion(critere, 'CARRIER')).toBe(`rating.criteria.${critere}.desc`);
    }
    for (const critere of ['DECLARATION_CLARITY', 'RESPONSIVENESS'] as const) {
      expect(cleDeLaQuestion(critere, 'SHIPPER')).toBe(`rating.criteria.${critere}.desc`);
    }
  });

  it('ET LE SITE LE SAVAIT DÉJÀ — il portait deux descriptions', () => {
    // *Après avoir corrigé un écran, grep son jumeau* (D97) — ici le jumeau
    // était juste, et c'est le téléphone qui mélangeait les deux rôles.
    const dict = lireAbs(join(WEB, 'messages/fr/rating.json'));
    expect(dict).toContain('descCARRIER');
    expect(dict).toContain('descSHIPPER');
  });
});

describe('D243 ② LES CLÉS CALCULÉES existent dans les DEUX langues (leçon D83)', () => {
  /**
   * `t(cleDeLaQuestion(…))` est une clé calculée : ni `tsc` (un gabarit se type
   * toujours) ni le contrôle i18n de la CI (il compare FR et EN **entre eux**)
   * ne la voient. Une clé absente ferait lire le CHEMIN de la clé à qui note.
   */
  const dictionnaire = (langue: 'fr' | 'en') =>
    JSON.parse(lireAbs(join(MOBILE, `messages/${langue}/shipment.json`))) as {
      rating: { criteria: Record<string, Record<string, string>> };
    };

  it('chaque critère de chaque rôle a son nom ET sa question', () => {
    for (const langue of ['fr', 'en'] as const) {
      const criteres = dictionnaire(langue).rating.criteria;
      for (const role of ['CARRIER', 'SHIPPER'] as const) {
        for (const critere of criteresPour(role)) {
          expect(criteres[critere]?.name).toBeTruthy();
          const cle = cleDeLaQuestion(critere, role).split('.').pop() as string;
          expect(typeof criteres[critere]?.[cle]).toBe('string');
          expect(criteres[critere][cle].trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('et AUCUNE question morte ne traîne', () => {
    // Un `desc` resté sur un critère partagé serait une traduction que personne
    // ne lit — *un husk de dictionnaire se traduit, se relit et ne s'affiche
    // jamais.*
    for (const langue of ['fr', 'en'] as const) {
      const criteres = dictionnaire(langue).rating.criteria;
      for (const critere of CRITERES_PARTAGES) {
        expect(criteres[critere].desc).toBeUndefined();
      }
    }
  });

  it('LE VOCABULAIRE DU DÉPÔT : la prise en charge est le geste de l’Expéditeur', () => {
    /**
     * Dans ce produit, l'Expéditeur confie le colis au Voyageur à la **prise en
     * charge** ; la **remise** est le geste du Voyageur vers le destinataire.
     * La question posée au Voyageur sur l'Expéditeur ne doit donc parler que du
     * premier rendez-vous ; celle posée sur le Voyageur couvre les deux.
     *
     * Premier jet : j'avais comparé les LONGUEURS des deux phrases (« celle de
     * l'Expéditeur doit être plus courte »). C'est un proxy, et il a rougi en
     * anglais sans rien dire du sens. *Une fiche qui mesure une longueur mesure
     * une mise en forme, jamais une idée.* Elle vise maintenant les mots du
     * domaine.
     */
    const ATTENDU = {
      fr: { shipper: /prise en charge/i, carrier: /remise/i },
      en: { shipper: /pickup/i, carrier: /delivery/i },
    } as const;
    for (const langue of ['fr', 'en'] as const) {
      const p = dictionnaire(langue).rating.criteria.PUNCTUALITY;
      expect(p.descSHIPPER).toMatch(ATTENDU[langue].shipper);
      // Et la question de l'Expéditeur ne mentionne PAS le geste de l'autre.
      expect(p.descSHIPPER).not.toMatch(ATTENDU[langue].carrier);
      // Celle du Voyageur, elle, couvre les deux rendez-vous.
      expect(p.descCARRIER).toMatch(ATTENDU[langue].shipper);
      expect(p.descCARRIER).toMatch(ATTENDU[langue].carrier);
    }
  });
});

describe('D243 ③ LES TROIS COPIES DES LISTES SONT CONFRONTÉES', () => {
  /**
   * Les critères vivent en trois exemplaires : le CONTRAT
   * (`booking-rating.schema.ts`), le TÉLÉPHONE (`rating-form.ts`, recopié
   * parce qu'un écran ne peut pas importer zod — A223) et le SITE
   * (`rating.types.ts`). **Rien ne les confrontait.**
   *
   * On lit les fichiers plutôt que de les importer : *un `import` à travers une
   * frontière de projet est une dépendance de BUILD* (D93).
   */
  const CONTRAT = lireAbs(
    join(RACINE, 'packages/libs/api-contracts/src/booking/booking-rating.schema.ts')
  );
  const SITE = lireAbs(join(WEB, 'src/components/rating/rating.types.ts'));

  it('la liste du VOYAGEUR est la même des trois côtés', () => {
    const duContrat = valeurs(CONTRAT, 'export const CARRIER_RATING_CRITERIA');
    expect(duContrat).toEqual([...CARRIER_CRITERIA]);
    expect(valeurs(SITE, 'export const CARRIER_CRITERIA')).toEqual(duContrat);
  });

  it('la liste de l’EXPÉDITEUR aussi — ORDRE compris', () => {
    // *Deux fronts qui montrent les mêmes critères dans deux ordres différents
    // est le défaut de D99 bis* : la fiche de parité comparait les règles, pas
    // l'ordre.
    const duContrat = valeurs(CONTRAT, 'export const SHIPPER_RATING_CRITERIA');
    expect(duContrat).toEqual([...SHIPPER_CRITERIA]);
    expect(valeurs(SITE, 'export const SHIPPER_CRITERIA')).toEqual(duContrat);
  });

  it('et la fiche a bien lu quelque chose', () => {
    // Une lecture qui rendrait deux listes vides passerait les deux fiches
    // ci-dessus. *Toute fiche qui compare doit prouver qu'elle a lu.*
    expect(valeurs(CONTRAT, 'export const CARRIER_RATING_CRITERIA').length).toBe(3);
    expect(valeurs(CONTRAT, 'export const SHIPPER_RATING_CRITERIA').length).toBe(3);
  });

  it('la longueur du commentaire est la MÊME des trois côtés', () => {
    const duContrat = /RATING_COMMENT_MAX_LENGTH = (\d+)/.exec(CONTRAT);
    expect(duContrat).not.toBeNull();
    const n = Number((duContrat as RegExpExecArray)[1]);
    expect(RATING_COMMENT_MAX_LENGTH).toBe(n);
    expect(SITE).toContain(`RATING_COMMENT_MAX_LENGTH = ${n}`);
  });

  it('et le commentaire est IMMUABLE au contrat — un avis ne se modifie pas', () => {
    // La réponse à « modification possible ou non » : non, et c'est écrit dans
    // le contrat. *Un avis qui se réécrit après révélation permettrait de
    // répondre à celui qu'on vient de lire.*
    expect(CONTRAT).toMatch(/immutable/i);
  });

  it('la fenêtre et les relances sont celles du contrat', () => {
    expect(CONTRAT).toMatch(/RATING_WINDOW_DAYS = 14/);
    expect(CONTRAT).toMatch(/RATING_REMINDER_DAYS = \[5, 7\]/);
  });

  it('les bornes de la note sont 1 à 5', () => {
    expect(RATING_MIN).toBe(1);
    expect(RATING_MAX).toBe(5);
    expect(CONTRAT).toMatch(/min\(1\)[\s\S]{0,40}max\(5\)|int\(\)[\s\S]{0,60}max\(5\)/);
  });
});

describe('D243 ④ UN SEUL ÉCRAN SERT LES DEUX RÔLES, des deux côtés', () => {
  it('le téléphone : deux routes, un composant', () => {
    // D136 — *chaque route lui donne SA sortie* (D104/D105), et le corps est
    // partagé. C'est la structure que le cadrage demande, déjà en place.
    for (const route of ['src/app/deal/[id]/rate.tsx', 'src/app/shipment/[id]/rate.tsx']) {
      const source = lireAbs(join(MOBILE, route));
      expect(source).toContain("from '@/components/rating/ecran-de-notation'");
      expect(source).toContain('retourAction');
    }
  });

  it('le site : deux pages, un client', () => {
    for (const page of [
      'src/app/[locale]/bookings/[bookingId]/rate/page.tsx',
      'src/app/[locale]/carrier/deals/[dealId]/rate/page.tsx',
    ]) {
      const source = lireAbs(join(WEB, page));
      expect(source).toContain('RatingClient');
      expect(source).toContain('backPath');
    }
  });

  it('et le commentaire « Mock » de la page du Voyageur a DISPARU', () => {
    /**
     * Elle portait : « **Mock** : le dealId doit contenir "shipper" pour
     * charger le bon contexte ». `rating.api.ts` appelle le serveur RÉEL depuis
     * B5-PR2 — la phrase décrivait un montage disparu.
     *
     * *Un commentaire qui décrit un échafaudage retiré envoie le lecteur
     * chercher une maquette qui n'existe plus.*
     */
    const page = lireAbs(join(WEB, 'src/app/[locale]/carrier/deals/[dealId]/rate/page.tsx'));
    /**
     * ⚠️ DEUX jets de cette fiche ont rougi sur l'EXPLICATION et non sur le
     * défaut : l'en-tête corrigé **cite** le montage retiré pour dire pourquoi
     * il est parti, et une fiche qui interdit le mot interdit de l'expliquer.
     * *Interdire un mot dans une documentation revient à interdire de le
     * documenter.*
     *
     * On ne cherche donc plus une orthographe dans le fichier entier : on
     * DÉPOUILLE les commentaires (recette d'A224 lot 5 et de D110) et on exige
     * du CODE qu'il ne porte plus aucune heuristique d'échafaudage — et de
     * l'en-tête qu'il nomme où le lecteur trouve l'appel réel.
     */
    const CODE_SEUL = sansCommentaires(page);
    expect(CODE_SEUL.trim().length).toBeGreaterThan(100); // la tranche n'est pas vide (D98)
    expect(CODE_SEUL).not.toMatch(/mock/i);
    expect(CODE_SEUL).not.toMatch(/shipper/i); // aucun test sur le CONTENU du dealId
    expect(page).toContain('rating.api.ts');
    const api = lireAbs(join(WEB, 'src/components/rating/rating.api.ts'));
    expect(api).toContain('apiClient.get');
  });
});

describe('D243 ⑤ LE FRANÇAIS DE L’ÉCRAN NE DÉDUIT PAS LE GENRE DU RÔLE', () => {
  /**
   * Trouvé en relisant le dictionnaire du site après avoir corrigé celui du
   * téléphone (*après avoir corrigé un écran, grep son jumeau* — D97) : le site
   * portait **toutes** ses chaînes `CARRIER` au masculin et **toutes** ses
   * chaînes `SHIPPER` au féminin. Le titre de l'écran demandait « Comment
   * {firstName} s'est-il comporté ? » à qui note une Voyageuse, et « s'est-elle
   * comportée ? » à qui note un Expéditeur.
   *
   * *Le rôle dans une transaction ne dit rien du genre de la personne.* Ce
   * n'est pas une approximation de traduction : c'est le seul écran du produit
   * qui pose une question **sur** quelqu'un en le nommant, donc le seul où
   * l'erreur est lue par l'intéressé·e.
   *
   * La fiche a DEUX moitiés, parce qu'aucune expression régulière ne couvre le
   * français :
   *  - une passe mécanique sur les formes d'auxiliaire inversé, qui attrape une
   *    régression du cas fréquent **partout** dans les deux dictionnaires ;
   *  - un épinglage des chaînes corrigées, parce que le sixième défaut du
   *    fichier — « Réactif, clair, professionnel ? », trois adjectifs accordés
   *    avec la personne notée — **est passé sous la passe mécanique**. *Un
   *    balayage qui ne trouve que ce qu'il sait chercher se complète d'un
   *    épinglage, il ne le remplace pas.*
   */
  const DICTIONNAIRES_FR = [join(WEB, 'messages/fr'), join(MOBILE, 'messages/fr')];
  const AUXILIAIRE_GENRE = /(était|est|a|sera|avait)-t?-?(il|elle)s?\b/i;

  /** Les chaînes VISIBLES d'un dictionnaire : les valeurs, jamais les clés. */
  function chaines(fichier: string): string[] {
    const sortie: string[] = [];
    const descendre = (noeud: unknown) => {
      if (typeof noeud === 'string') sortie.push(noeud);
      else if (noeud && typeof noeud === 'object') Object.values(noeud).forEach(descendre);
    };
    descendre(JSON.parse(lireAbs(fichier)));
    return sortie;
  }

  function toutesLesChaines(): { fichier: string; texte: string }[] {
    return DICTIONNAIRES_FR.flatMap((dossier) =>
      readdirSync(dossier)
        .filter((f) => f.endsWith('.json'))
        .flatMap((f) => chaines(join(dossier, f)).map((texte) => ({ fichier: f, texte })))
    );
  }

  it('la fiche lit bien les deux dictionnaires', () => {
    // *Toute fiche qui balaye doit prouver qu'elle a balayé* (D104) : un
    // dossier renommé rendrait les deux balayages ci-dessous verts et vides.
    const tout = toutesLesChaines();
    expect(tout.length).toBeGreaterThan(2000);
    expect(new Set(tout.map((c) => c.fichier)).size).toBeGreaterThan(20);
  });

  it('AUCUNE chaîne française n’accorde un auxiliaire au genre de la personne', () => {
    const fautives = toutesLesChaines()
      .filter((c) => AUXILIAIRE_GENRE.test(c.texte))
      .map((c) => `${c.fichier} — ${c.texte}`);
    expect(fautives).toEqual([]);
  });

  it('et les six chaînes de l’écran de notation sont neutres', () => {
    const fr = JSON.parse(lireAbs(join(WEB, 'messages/fr/rating.json'))) as {
      h1: Record<string, string>;
      criteria: Record<string, Record<string, string>>;
    };
    // Le titre ne qualifie plus la personne : il qualifie l'échange.
    expect(fr.h1.CARRIER).toContain('ta livraison');
    expect(fr.h1.SHIPPER).toContain('ton envoi');
    // Les trois adjectifs s'accordent avec « communication », pas avec qui note.
    expect(fr.criteria.COMMUNICATION.descCARRIER).toMatch(/^Communication /);
    expect(fr.criteria.COMMUNICATION.descCARRIER).not.toMatch(/Réactif/);
    // Et les questions passent par « Est-ce que », qui ne décide de rien.
    for (const cle of ['descCARRIER', 'descSHIPPER'] as const) {
      expect(fr.criteria.PUNCTUALITY[cle]).toMatch(/^Est-ce que /);
    }
    expect(fr.criteria.RESPONSIVENESS.descSHIPPER).toMatch(/^Est-ce que /);
  });

  it('le VOCABULAIRE est celui du produit sur l’écran de notation', () => {
    // « pickup » dans une phrase française : le dépôt dit « prise en charge »
    // (et « Voyageur » plutôt que « tripper » — A144, même discipline).
    const fr = lireAbs(join(WEB, 'messages/fr/rating.json'));
    expect(fr).not.toMatch(/pickup/i);
  });

  it('DETTE RECENSÉE : les « pickup » français restants ne se multiplient pas', () => {
    /**
     * Dix-sept chaînes françaises du site portent encore « pickup »
     * (`bookingTracker`, `carrierDealAccepted`, `myTrips`, `booking`,
     * `shipments`). Le téléphone n'en a **aucune**. Les corriger ici
     * mélangerait une campagne de vocabulaire à un lot de notation : la dette
     * est donc COMPTÉE, pas corrigée — *une dette recensée se voit grandir, une
     * dette tue se découvre à la recette.* Le jour de la campagne, ce chiffre
     * tombe à zéro et la fiche devient la précédente.
     */
    const restants = toutesLesChaines().filter((c) => /pickup/i.test(c.texte));
    expect(restants.length).toBeLessThanOrEqual(17);
    expect(restants.map((c) => c.fichier)).not.toContain('rating.json');
  });
});
