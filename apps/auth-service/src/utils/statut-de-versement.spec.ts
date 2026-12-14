/**
 * statut-de-versement.spec.ts — les cinq états, et leur ORDRE DE PRÉSÉANCE (D168)
 * ================================================================================
 * **Ce qui se trompe ici n'est pas une condition, c'est une priorité.** Trois des cinq
 * états peuvent être vrais en même temps : un compte dont le formulaire est envoyé,
 * qui a une pièce en retard, et dont Stripe traite autre chose. Ce que le membre doit
 * LIRE dépend alors entièrement de l'ordre dans lequel on regarde.
 *
 * Les fiches tiennent donc les COMBINAISONS, pas les cas simples — un cas simple se
 * relit, une combinaison se trompe.
 */
import {
  STATUTS_DE_VERSEMENT,
  bloqueLaPublication,
  peutRecevoirDesVersements,
  statutDeVersement,
  type SignauxDeVersement,
} from './statut-de-versement.rules';

/** Un compte parfaitement actif : chaque fiche en dégrade UN signal. */
const ACTIF: SignauxDeVersement = {
  compteExiste: true,
  detailsSoumis: true,
  encaissementsActifs: true,
  versementsActifs: true,
  dusMaintenant: [],
  dusEnRetard: [],
  enVerification: [],
  // R41.16 ② — `dusPlusTard` rejoint les signaux et reste OBLIGATOIRE : optionnel,
  // un constructeur de signaux pourrait l'oublier en silence et ne jamais annoncer
  // la vérification différée. Cette fiche ne le teste pas, elle le renseigne.
  dusPlusTard: [],
  erreurs: [],
  motifDeDesactivation: null,
};

const avec = (p: Partial<SignauxDeVersement>): SignauxDeVersement => ({ ...ACTIF, ...p });

describe('les cinq états nominaux', () => {
  it('aucun compte → NON_CONFIGURE', () => {
    expect(statutDeVersement(avec({ compteExiste: false }))).toBe('NON_CONFIGURE');
  });

  it('formulaire non envoyé → INCOMPLET', () => {
    expect(statutDeVersement(avec({ detailsSoumis: false }))).toBe('INCOMPLET');
  });

  it('Stripe réclame une pièce → ACTION_REQUISE', () => {
    expect(statutDeVersement(avec({ dusMaintenant: ['individual.verification.document'] }))).toBe(
      'ACTION_REQUISE'
    );
  });

  it('Stripe traite → VERIFICATION_EN_COURS', () => {
    expect(statutDeVersement(avec({ enVerification: ['individual.verification.document'] }))).toBe(
      'VERIFICATION_EN_COURS'
    );
  });

  it('tout est ouvert → ACTIF', () => {
    expect(statutDeVersement(ACTIF)).toBe('ACTIF');
  });
});

describe("l'ORDRE DE PRÉSÉANCE — la partie qui se trompe", () => {
  it('un formulaire non envoyé gagne sur une pièce déjà réclamée', () => {
    /**
     * Stripe peut déjà lister des exigences avant que le formulaire ne soit envoyé.
     * Afficher « Stripe demande un document » à quelqu'un qui n'a pas fini de remplir
     * le formulaire **qui demande ce document** est une boucle : il cherchera où
     * déposer la pièce, et l'endroit est le formulaire qu'on ne lui propose pas.
     */
    expect(
      statutDeVersement(
        avec({ detailsSoumis: false, dusMaintenant: ['individual.id_number'], dusEnRetard: ['x'] })
      )
    ).toBe('INCOMPLET');
  });

  it('une DEMANDE gagne sur une ATTENTE', () => {
    /**
     * **La fiche la plus importante du fichier.** Un compte peut avoir une pièce en
     * attente de vérification ET une autre réclamée. Afficher « vérification en
     * cours » laisse le membre attendre un verdict qui ne viendra jamais : *faire
     * attendre quelqu'un dont on attend un document est un mensonge par omission.*
     */
    expect(
      statutDeVersement(avec({ enVerification: ['a'], dusMaintenant: ['b'] }))
    ).toBe('ACTION_REQUISE');
    expect(statutDeVersement(avec({ enVerification: ['a'], dusEnRetard: ['b'] }))).toBe(
      'ACTION_REQUISE'
    );
    expect(statutDeVersement(avec({ enVerification: ['a'], erreurs: ['b'] }))).toBe(
      'ACTION_REQUISE'
    );
  });

  it('une soumission REFUSÉE est une demande, pas une attente', () => {
    // `requirements.errors[]` : Stripe a reçu, et rejeté. Il faut recommencer.
    expect(statutDeVersement(avec({ erreurs: ['company.tax_id'] }))).toBe('ACTION_REQUISE');
  });
});

describe('`disabled_reason` se lit, et il ne dit pas tous la même chose', () => {
  it("`requirements.pending_verification` est une ATTENTE, pas une action", () => {
    expect(
      statutDeVersement(avec({ motifDeDesactivation: 'requirements.pending_verification' }))
    ).toBe('VERIFICATION_EN_COURS');
  });

  it.each([['', 'une chaîne vide'], ['   ', 'des espaces']])(
    '%s (%s) n’est PAS un motif : le compte reste ACTIF',
    (motif) => {
      /**
       * Stripe envoie `null` quand il n'y a rien à dire. Mais *une valeur fausse qui
       * n'est pas `null` est la famille de défaut que ce dépôt paie depuis Prisma* —
       * sans garde, `''` ferait afficher « action requise » à un compte parfaitement
       * actif, et personne ne saurait quoi faire.
       */
      expect(statutDeVersement(avec({ motifDeDesactivation: motif }))).toBe('ACTIF');
    }
  );

  it.each([
    ['requirements.past_due'],
    ['rejected.fraud'],
    ['rejected.terms_of_service'],
    ['listed'],
    ['under_review'],
    ['other'],
  ])('%s demande une action, même si rien n’est listé comme dû', (motif) => {
    /**
     * **Dette NOMMÉE, et assumée.** Un compte `rejected.*` n'est pas réparable par le
     * membre : son geste est « écrire au support », pas « compléter un document ».
     * Il tombe donc dans `ACTION_REQUISE`, qui n'est pas faux — et
     * `motifDeDesactivation` est RENDU au front pour qu'il dise la bonne phrase. Un
     * sixième état `REFUSE` est nommé plutôt que deviné.
     */
    expect(statutDeVersement(avec({ motifDeDesactivation: motif }))).toBe('ACTION_REQUISE');
  });
});

describe('ENCAISSER et ÊTRE VERSÉ sont deux capacités, et il en faut DEUX', () => {
  it.each([
    ['encaissements coupés', { encaissementsActifs: false }],
    ['versements coupés', { versementsActifs: false }],
    ['les deux coupés', { encaissementsActifs: false, versementsActifs: false }],
  ])('%s → pas ACTIF', (_quoi, p) => {
    /**
     * *Encaisser sans pouvoir être versé n'est pas « actif » pour un Voyageur* : son
     * argent arriverait chez Yamba et resterait là. Les deux drapeaux comptent, et
     * l'oubli du second est le défaut classique de cette intégration.
     */
    expect(statutDeVersement(avec(p))).not.toBe('ACTIF');
  });
});

describe('ce que le métier demande à cette règle', () => {
  it('seul ACTIF peut recevoir des versements', () => {
    for (const statut of STATUTS_DE_VERSEMENT) {
      expect(peutRecevoirDesVersements(statut)).toBe(statut === 'ACTIF');
    }
  });

  it('aucun statut ne bloque la publication, et c’est ÉCRIT', () => {
    /**
     * Les fonds vont en escrow et ne sont libérés que deux jours après la livraison
     * (D11/D38). Bloquer la publication retirerait l'offre du marché avant qu'il y
     * ait un euro en jeu. *Un rappel se place là où l'argent apparaît, pas là où
     * l'offre se crée.* La fonction existe pour que la réponse soit testée plutôt que
     * supposée par chaque écran.
     */
    expect(bloqueLaPublication()).toBe(false);
  });

  it('les cinq états sont cinq, et ils sont nommés', () => {
    // Un sixième ajouté sans fiche fera rougir ici — un balayage doit compter.
    expect(STATUTS_DE_VERSEMENT).toHaveLength(5);
    expect(new Set(STATUTS_DE_VERSEMENT).size).toBe(5);
  });
});

describe('la fonction ne LÈVE jamais, quelle que soit la forme reçue', () => {
  it('des tableaux vides, des nuls, un compte absent : aucune exception', () => {
    /**
     * Elle est appelée avec ce que Stripe envoie, et Stripe fait évoluer ses champs.
     * *Une règle qui lève sur une forme inattendue transforme une information
     * manquante en panne d'écran.*
     */
    const formes: SignauxDeVersement[] = [
      avec({ compteExiste: false, detailsSoumis: false }),
      avec({ dusMaintenant: [], dusEnRetard: [], enVerification: [], erreurs: [] }),
      avec({ motifDeDesactivation: '' }),
    ];
    for (const forme of formes) {
      expect(() => statutDeVersement(forme)).not.toThrow();
      expect(STATUTS_DE_VERSEMENT).toContain(statutDeVersement(forme));
    }
  });
});
