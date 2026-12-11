/**
 * profil-voyageur.spec.ts — les règles du profil Voyageur (R21.1, D274)
 * ================================================================================
 * **CE QUE CETTE FICHE GARDE EN PREMIER : LE CONTRAT, DANS LES DEUX SENS.**
 *
 * Le défaut de R21.1 n'était pas un écran manquant, c'était un contrat
 * inexerçable. `carrier.api.ts` portait les trois appels Stripe et **ni**
 * `POST /carrier/onboarding/profile` **ni** `/complete` ; `SessionUser` ne
 * déclarait **pas** `carrierPage`, que `/auth/me` sert pourtant. Un écran écrit
 * sans réparer cela aurait été un écran qui ne sait pas où il en est.
 *
 * *La parité se mesure par le CONTRAT que chaque front peut exercer* (D101),
 * **dans les deux sens** (D102) — ce qu'il peut émettre et ce qu'il peut lire.
 *
 * ── ET LA PARITÉ OCTET POUR OCTET ───────────────────────────────────────────
 * Le module existe en deux copies, une par front. La fiche les compare
 * **caractère pour caractère** : c'est le motif de `pricing-example.ts`,
 * `search-facets.ts` et `parcel-weight.ts`, et la seule garde qui résiste à une
 * modification faite d'un seul côté.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  BIO_LONGUEUR_MAXIMALE,
  BIO_LONGUEUR_MINIMALE,
  CHAMP_DE_LA_FAUTE,
  ETAPES_DE_L_ONBOARDING,
  NOM_LONGUEUR_MINIMALE,
  TELEPHONE_LONGUEUR_MINIMALE,
  estUnTelephoneE164,
  estUneVille,
  etapeDeReprise,
  fautesDuProfil,
  gesteDuParcoursVoyageur,
  onboardingTermine,
  profilEnvoyable,
  type BrouillonDeProfil,
} from './profil-voyageur';

const RACINE = resolve(__dirname, '../../../..');
const lire = (c: string): string => readFileSync(join(RACINE, c), 'utf-8');
/** Le texte sans ses commentaires : ils CITENT les noms qu'on interdit —
 *  mon propre en-tête nomme `gesteDuSeuilDePublication` pour expliquer qu'il
 *  a disparu. *On vise un usage, jamais une orthographe.* */
const nu = (t: string): string =>
  t.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');

/** Un brouillon complet et valide — chaque essai n'en change qu'UN champ. */
const BON: BrouillonDeProfil = {
  nom: 'Marie D.',
  bio: 'Je voyage souvent entre Paris et Abidjan, et je transporte volontiers des colis.',
  adresse: { formattedAddress: '12 rue de la Paix, 75002 Paris', city: 'Paris', countryCode: 'FR' },
  telephone: '+33612345678',
};

/* ══ Les bornes ═══════════════════════════════════════════════════════════ */

describe('les bornes sont nommées, pas écrites en clair dans un écran', () => {
  it('elles valent ce que le site exigeait', () => {
    // Elles viennent du site, qui les avait en ligne. On les épingle pour que
    // les deux fronts ne puissent plus s'en écarter séparément.
    expect(NOM_LONGUEUR_MINIMALE).toBe(2);
    expect(BIO_LONGUEUR_MINIMALE).toBe(20);
    expect(BIO_LONGUEUR_MAXIMALE).toBe(500);
    expect(TELEPHONE_LONGUEUR_MINIMALE).toBe(8);
  });

  it('les trois étapes sont celles du serveur, dans son ordre', () => {
    // `enum OnboardingStep` de `prisma/schema.prisma`. Une quatrième valeur
    // servie par le serveur ferait retomber `etapeDeReprise` sur PROFILE : c'est
    // le repli voulu, et il est éprouvé plus bas.
    expect([...ETAPES_DE_L_ONBOARDING]).toEqual(['PROFILE', 'STRIPE', 'COMPLETE']);
  });

  it('chaque faute se rattache à un champ, et à un seul', () => {
    const champs = new Set(Object.values(CHAMP_DE_LA_FAUTE));
    expect([...champs].sort()).toEqual(['adresse', 'bio', 'nom', 'telephone']);
    // Toute faute produite par la règle doit être plaçable à l'écran : une faute
    // sans champ est un message qu'on ne sait pas où mettre.
    for (const f of fautesDuProfil({ nom: '', bio: '', adresse: null, telephone: '' })) {
      expect(CHAMP_DE_LA_FAUTE[f]).toBeDefined();
    }
  });
});

/* ══ Les quatre règles, un champ fautif à la fois ═════════════════════════ */

describe('un brouillon complet passe, et chaque manque se voit SEUL', () => {
  it('le bon brouillon n’a aucune faute', () => {
    expect(fautesDuProfil(BON)).toEqual([]);
    expect(profilEnvoyable(BON)).toBe(true);
  });

  it('le nom : absent, trop court, puis juste', () => {
    expect(fautesDuProfil({ ...BON, nom: '   ' })).toEqual(['nomManquant']);
    expect(fautesDuProfil({ ...BON, nom: 'M' })).toEqual(['nomTropCourt']);
    expect(fautesDuProfil({ ...BON, nom: 'Mo' })).toEqual([]);
  });

  it('la bio : absente, trop courte, puis juste à la borne', () => {
    expect(fautesDuProfil({ ...BON, bio: '' })).toEqual(['bioManquante']);
    expect(fautesDuProfil({ ...BON, bio: 'a'.repeat(BIO_LONGUEUR_MINIMALE - 1) })).toEqual(['bioTropCourte']);
    // **La borne est INCLUSE** : à 20 caractères exactement, c'est bon. Un « au
    // moins 20 » qui refuse 20 est un message faux.
    expect(fautesDuProfil({ ...BON, bio: 'a'.repeat(BIO_LONGUEUR_MINIMALE) })).toEqual([]);
  });

  it('la bio trop longue est une faute, même si le champ coupe', () => {
    // Le champ de saisie coupe à 500, donc la borne haute est inatteignable À LA
    // FRAPPE — un COLLAGE, lui, peut dépasser. *Une règle ne se fie pas à la
    // contrainte d'un widget* : c'est la leçon de D99 3C, prise par l'autre bout.
    expect(fautesDuProfil({ ...BON, bio: 'a'.repeat(BIO_LONGUEUR_MAXIMALE + 1) })).toEqual(['bioTropLongue']);
    expect(fautesDuProfil({ ...BON, bio: 'a'.repeat(BIO_LONGUEUR_MAXIMALE) })).toEqual([]);
  });

  it('l’adresse ABSENTE et l’adresse SANS VILLE sont deux fautes distinctes', () => {
    // La distinction est le point : une adresse tapée mais non choisie n'a pas
    // de ville, et le message doit le dire — « choisis-en une dans la liste »,
    // pas « choisis une adresse » à qui vient d'en taper une.
    expect(fautesDuProfil({ ...BON, adresse: null })).toEqual(['adresseManquante']);
    expect(fautesDuProfil({ ...BON, adresse: { formattedAddress: '12 rue de la Paix' } })).toEqual(['adresseSansVille']);
    expect(fautesDuProfil({ ...BON, adresse: { city: '   ' } })).toEqual(['adresseSansVille']);
  });

  it('le téléphone : absent, sans `+`, trop court, puis juste', () => {
    expect(fautesDuProfil({ ...BON, telephone: '' })).toEqual(['telephoneManquant']);
    expect(fautesDuProfil({ ...BON, telephone: '0612345678' })).toEqual(['telephoneInvalide']);
    expect(fautesDuProfil({ ...BON, telephone: '+3361' })).toEqual(['telephoneInvalide']);
    expect(fautesDuProfil({ ...BON, telephone: '+33612345678' })).toEqual([]);
  });

  it('plusieurs fautes sortent dans l’ORDRE DES CHAMPS À L’ÉCRAN', () => {
    // L'écran défile vers la PREMIÈRE faute. « Première » doit vouloir dire « la
    // plus haute », pas « la première trouvée par le code » — le site s'appuyait
    // sur l'ordre du DOM, qui coïncidait par hasard.
    expect(fautesDuProfil({ nom: '', bio: '', adresse: null, telephone: '' })).toEqual([
      'nomManquant',
      'bioManquante',
      'adresseManquante',
      'telephoneManquant',
    ]);
  });
});

describe('les deux prédicats ne normalisent rien (CQS)', () => {
  it('un téléphone à séparateurs est REFUSÉ, pas nettoyé', () => {
    // *Une fonction qui répond à une question n'écrit jamais* (D88). Nettoyer
    // ici ferait mentir le champ : le membre verrait sa saisie acceptée et le
    // serveur recevrait autre chose que ce qui est à l'écran.
    expect(estUnTelephoneE164('+33 6 12 34 56 78')).toBe(false);
    expect(estUnTelephoneE164('+33-612345678')).toBe(false);
    expect(estUnTelephoneE164('+33612345678')).toBe(true);
  });

  it('une ville faite d’espaces n’est pas une ville', () => {
    expect(estUneVille(undefined)).toBe(false);
    expect(estUneVille(null)).toBe(false);
    expect(estUneVille('')).toBe(false);
    expect(estUneVille('   ')).toBe(false);
    expect(estUneVille('Paris')).toBe(true);
  });
});

/* ══ L'étape de reprise : le serveur décide, pas l'écran ══════════════════ */

describe('l’étape de reprise se lit sur le serveur', () => {
  it('chaque étape servie est rendue telle quelle', () => {
    expect(etapeDeReprise('PROFILE', false)).toBe('PROFILE');
    expect(etapeDeReprise('STRIPE', false)).toBe('STRIPE');
    expect(etapeDeReprise('COMPLETE', true)).toBe('COMPLETE');
  });

  it('`COMPLETE` sans Stripe actif RETOMBE sur `STRIPE`', () => {
    // C'est le second mot du verdict, et celui qu'on oublie : une étape
    // `COMPLETE` seule serait une promesse. Le site le vérifie aussi avant
    // d'afficher sa coche.
    expect(etapeDeReprise('COMPLETE', false)).toBe('STRIPE');
    expect(onboardingTermine('COMPLETE', false)).toBe(false);
    expect(onboardingTermine('COMPLETE', true)).toBe(true);
  });

  it('une valeur absente, vide ou inconnue repart de `PROFILE`', () => {
    // Un serveur qui ajouterait une quatrième étape ne doit pas faire sauter le
    // parcours : on recommence au début plutôt que de rendre une étape inconnue.
    for (const valeur of [null, undefined, '', 'KYC', 'profile']) {
      expect(etapeDeReprise(valeur, false)).toBe('PROFILE');
      expect(onboardingTermine(valeur, true)).toBe(false);
    }
  });
});

/* ══ Où en est ce membre dans son parcours ═══════════════════════════════ */

describe('le parcours Voyageur dit où en est le membre', () => {
  it('aucune page Voyageur → commencer', () => {
    expect(gesteDuParcoursVoyageur(null)).toBe('commencer');
    expect(gesteDuParcoursVoyageur(undefined)).toBe('commencer');
    expect(gesteDuParcoursVoyageur({})).toBe('commencer');
    expect(gesteDuParcoursVoyageur({ carrierPage: null })).toBe('commencer');
  });

  it('une page commencée et non finie → REPRENDRE, et c’est le cas qu’on oublie', () => {
    // Proposer « commencer » à qui a déjà rempli son profil lui fait croire
    // qu'il a tout perdu.
    expect(gesteDuParcoursVoyageur({ carrierPage: { onboardingStep: 'PROFILE' } })).toBe('reprendre');
    expect(gesteDuParcoursVoyageur({ carrierPage: { onboardingStep: 'STRIPE' } })).toBe('reprendre');
    expect(
      gesteDuParcoursVoyageur({ carrierPage: { onboardingStep: 'COMPLETE', stripeChargesEnabled: false } })
    ).toBe('reprendre');
  });

  it('terminée → termine, et le nom ne désigne plus l’action d’un appelant', () => {
    // D275 — la valeur s'appelait `publier`, du nom de l'action du seul écran
    // qui la lisait. *Un nom de valeur ne doit pas nommer l'action d'un seul
    // appelant* : les Paramètres, eux, n'ont rien à publier.
    expect(
      gesteDuParcoursVoyageur({ carrierPage: { onboardingStep: 'COMPLETE', stripeChargesEnabled: true } })
    ).toBe('termine');
  });
});

/* ══ D275 — LA PORTE EST À L'ACCEPTATION, PAS À LA PUBLICATION ═══════════ */

describe('on publie LIBREMENT, et le parcours s’impose à l’acceptation', () => {
  /**
   * **CE QUE CETTE SECTION EXISTE POUR EMPÊCHER EST UNE FAUTE QUE J'AI COMMISE.**
   *
   * D274 1F avait posé un verrou sur le seuil de publication, par raisonnement
   * de produit. La règle est l'inverse — l'utilisateur l'a tranché le même jour :
   * on publie librement, et le parcours devient obligatoire **à l'acceptation du
   * premier deal**, parce que c'est là que l'argent devient réel.
   *
   * Et la règle existait déjà, **écrite et gardée** : gate D31 du serveur,
   * `CARRIER_ONBOARDING_REQUIRED`, au contrat et traité par le site. *Avant de
   * décider où va une porte, on cherche si le serveur en a déjà une.*
   */
  it('le seuil de publication NE consulte PLUS le parcours Voyageur', () => {
    const seuil = nu(lire('apps/mobile/src/app/(tabs)/publish.tsx'));
    expect(seuil).not.toContain('gesteDuParcoursVoyageur');
    expect(seuil).not.toContain('gesteDuSeuilDePublication');
    expect(seuil).not.toContain('/devenir-voyageur');
    // Et il garde son appel d'origine, pour tout membre connecté.
    expect(seuil).toContain("router.push('/publish-trip')");
  });

  it('l’acceptation d’un deal AGIT sur `CARRIER_ONBOARDING_REQUIRED`', () => {
    // *Un `catch` qui traite tous les refus de la même façon transforme une
    // consigne en panne* : ce refus arrivait en « échec », sans issue.
    const deal = nu(lire('apps/mobile/src/app/deal/[id]/index.tsx'));
    expect(deal).toContain("erreur.code === 'CARRIER_ONBOARDING_REQUIRED'");
    expect(deal).toContain("router.push('/devenir-voyageur')");
    // On n'affiche PAS le code au membre : on ouvre la porte (D83).
    expect(deal).not.toMatch(/Alert\.alert\([^)]*CARRIER_ONBOARDING_REQUIRED/);
    // Le refus est distingué AVANT le message générique, sinon il ne sert à rien.
    expect(deal.indexOf("CARRIER_ONBOARDING_REQUIRED")).toBeLessThan(
      deal.lastIndexOf("t('detail.failed')")
    );
  });

  it('ce code est bien celui que le SERVEUR lève, et il est au contrat', () => {
    // On ne devine pas un code d'erreur : on le lit là où il est levé et là où
    // il est déclaré. Un code recopié de mémoire est un code qui ne matchera
    // jamais.
    const serveur = lire('apps/deal-service/src/services/deal-lifecycle.service.ts');
    expect(serveur).toContain('CARRIER_ONBOARDING_REQUIRED');
    const contrat = lire('packages/libs/api-contracts/src/booking/booking-lifecycle.schema.ts');
    expect(contrat).toContain('"CARRIER_ONBOARDING_REQUIRED"');
  });

  it('la porte des Paramètres reste, et son aide dit la règle RÉELLE', () => {
    // Une obligation sans anticipation possible est une mauvaise surprise : on
    // doit pouvoir s'y préparer AVANT d'avoir un deal à refuser.
    const reglages = nu(lire('apps/mobile/src/app/parametres.tsx'));
    expect(reglages).toContain('gesteDuParcoursVoyageur');
    expect(reglages).toContain("router.push('/devenir-voyageur')");
    const fr = JSON.parse(lire('apps/mobile/messages/fr/voyageur.json')) as {
      seuil: { reglagesAide: string };
    };
    expect(fr.seuil.reglagesAide).toContain('premier deal');
  });
});

/* ══ Le CONTRAT — c'était le vrai défaut ═════════════════════════════════ */

describe('le contrat est exerçable dans les DEUX sens', () => {
  it('le mobile peut ÉMETTRE les deux appels qui manquaient', () => {
    const api = lire('apps/mobile/src/lib/api/carrier.api.ts');
    expect(api).toContain("'/carrier/onboarding/profile'");
    expect(api).toContain("'/carrier/onboarding/complete'");
    expect(api).toMatch(/export function enregistrerLeProfilVoyageur\(/);
    expect(api).toMatch(/export function terminerLeParcoursVoyageur\(/);
  });

  it('le mobile peut LIRE `carrierPage`, que `/auth/me` sert', () => {
    // *Un champ servi que le client ne déclare pas est jeté au `JSON.parse`* —
    // le défaut de D102, cinq compteurs en moins, rejoué sur l'onboarding.
    const session = lire('apps/mobile/src/lib/api/auth.api.ts');
    expect(session).toMatch(/carrierPage\?:/);
    for (const champ of ['onboardingStep', 'stripeChargesEnabled', 'primaryAddress', 'phoneE164']) {
      expect(session).toContain(champ);
    }
  });

  it('le serveur sert bien ces champs — on ne déclare pas ce qu’il ne donne pas', () => {
    // L'inverse du défaut : déclarer un champ absent du serveur donnerait un
    // `undefined` qu'aucun contrôle ne verrait. La liste blanche est lue.
    const serveur = lire('apps/auth-service/src/controller/auth.controller.ts');
    const bloc = serveur.slice(serveur.indexOf('carrierPage: {'), serveur.indexOf('carrierPage: {') + 1200);
    expect(bloc.length).toBeGreaterThan(200);
    for (const champ of ['onboardingStep', 'stripeChargesEnabled', 'primaryAddress', 'phoneE164', 'bio', 'name']) {
      expect(bloc).toContain(champ);
    }
  });
});

/* ══ La parité octet pour octet ══════════════════════════════════════════ */

describe('les deux copies du module sont IDENTIQUES', () => {
  it('caractère pour caractère, mobile et site', () => {
    // La seule garde qui résiste à une modification faite d'un seul côté. On
    // compare le TEXTE : un `import` à travers une frontière de projet est une
    // dépendance de construction (D93).
    const mobile = lire('apps/mobile/src/lib/profil-voyageur.ts');
    const site = lire('apps/user-ui/src/lib/profil-voyageur.ts');
    expect(mobile.length).toBeGreaterThan(2000);
    expect(site).toBe(mobile);
  });

  it('le site IMPORTE le module au lieu de garder ses règles en ligne', () => {
    // *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
    // Les quatre comparaisons vivaient en ligne dans l'assistant.
    const assistant = lire('apps/user-ui/src/components/carrier/CarrierOnboardingWizard.tsx');
    expect(assistant).toMatch(/from "@\/lib\/profil-voyageur"/);
    expect(assistant).toContain('fautesDuProfil(');
    const nu = assistant.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');
    // Les littéraux ne doivent plus traîner : ils sont dans le module.
    expect(nu).not.toMatch(/bioLimit:\s*500/);
    expect(nu).not.toMatch(/bioMinLength:\s*20/);
    expect(nu).not.toMatch(/\.length\s*<\s*8/);
    expect(nu).not.toMatch(/startsWith\("\+"\)/);
  });

  it('le module reste PUR — zéro import, donc éprouvable par les deux harnais', () => {
    const src = lire('apps/mobile/src/lib/profil-voyageur.ts');
    const imports = [...src.matchAll(/^\s*import\s/gm)];
    expect(imports).toHaveLength(0);
  });
});
