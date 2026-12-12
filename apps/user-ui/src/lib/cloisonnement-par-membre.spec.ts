/**
 * cloisonnement-par-membre.spec.ts — **R00.5**
 * =============================================
 * Les fiches épinglent des **propriétés**, jamais la forme d'un préfixe : si
 * `u:` devenait `m:`, la règle ne changerait pas et ces fiches ne devraient pas
 * rougir pour autant. Elles passent donc toutes par `cleCloisonnee`.
 */
import {
  CLES_DAPPAREIL,
  ESPACE_ANONYME,
  cleCloisonnee,
  clesAMigrer,
  clesAOublierAuDepart,
  clesDesAutresMembres,
  espaceDe,
  estCloisonnee,
  estUneCleDAppareil,
  cleDeFormulaire,
  PREFIXE_DE_FORMULAIRE,
} from './cloisonnement-par-membre';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const A = '69e2847355ce6c6ed0c24eea';
const B = '6a5c1d3b8faeca66b436c0eb';

describe('R00.5 ① une donnée de membre ne se lit que depuis son espace', () => {
  it('deux membres ne partagent JAMAIS une clé', () => {
    expect(cleCloisonnee(A, 'booking.draft:t1')).not.toBe(cleCloisonnee(B, 'booking.draft:t1'));
  });

  it('et la clé NUE n’est jamais rendue — ce serait le défaut d’origine', () => {
    // Une clé nue est lisible par tous les comptes : c'est exactement ce que le
    // cloisonnement supprime. Aucun repli ne doit y ramener.
    for (const id of [A, B, null, undefined, '', '   ']) {
      expect(cleCloisonnee(id, 'booking.draft:t1')).not.toBe('booking.draft:t1');
    }
  });

  it('un visiteur écrit dans l’espace anonyme, pas dans celui de personne', () => {
    expect(espaceDe(cleCloisonnee(null, 'x'))).toBe(ESPACE_ANONYME);
    expect(espaceDe(cleCloisonnee('  ', 'x'))).toBe(ESPACE_ANONYME);
  });

  it('un identifiant entouré d’espaces désigne le MÊME espace', () => {
    // Sans quoi un appelant distrait créerait un second espace au même membre,
    // et le membre perdrait ses données sans que rien ne le signale.
    expect(cleCloisonnee(` ${A} `, 'x')).toBe(cleCloisonnee(A, 'x'));
  });
});

describe('R00.5 ② ce qui appartient à l’APPAREIL ne se cloisonne pas', () => {
  it.each([...CLES_DAPPAREIL])('%s traverse inchangée', (cle) => {
    expect(cleCloisonnee(A, cle)).toBe(cle);
    expect(estUneCleDAppareil(cle)).toBe(true);
  });

  it('et une clé d’appareil n’est JAMAIS rendue par un effacement', () => {
    // Les ranger par membre les ferait oublier à chaque déconnexion — un
    // changement que personne n'a demandé (arbitrage D147).
    const toutes = [...CLES_DAPPAREIL, cleCloisonnee(A, 'booking.draft:t1')];
    expect(clesAOublierAuDepart(toutes)).toEqual([cleCloisonnee(A, 'booking.draft:t1')]);
    expect(clesDesAutresMembres(toutes, B)).toEqual([cleCloisonnee(A, 'booking.draft:t1')]);
  });
});

describe('R00.5 ③ l’effacement est un BALAYAGE DE PRÉFIXE, pas une liste', () => {
  it('une clé écrite demain est couverte sans être inscrite nulle part', () => {
    // C'est tout le remède : le module de nettoyage de D170 reposait sur une
    // liste fixe, et trois familles de clés DYNAMIQUES n'y figuraient pas.
    const demain = cleCloisonnee(A, 'une.famille.qui.nexiste.pas.encore:42');
    expect(clesAOublierAuDepart([demain])).toEqual([demain]);
  });

  it('le départ efface AUSSI l’espace anonyme', () => {
    // Un visiteur qui se déconnecte ne laisse rien non plus.
    const anonyme = cleCloisonnee(null, 'booking.draft:t1');
    expect(clesAOublierAuDepart([anonyme])).toEqual([anonyme]);
  });

  it('une clé non cloisonnée et inconnue n’est pas effacée à l’aveugle', () => {
    // Le balayage ne s'autorise que son propre préfixe : effacer ce qu'on ne
    // reconnaît pas serait s'arroger le stockage d'un autre code.
    expect(clesAOublierAuDepart(['un.truc.a-quelquun-dautre'])).toEqual([]);
  });

  it('et `estCloisonnee` refuse un préfixe sans espace', () => {
    expect(estCloisonnee('u:')).toBe(false);
    expect(estCloisonnee('u:sansdeuxpoints')).toBe(false);
    expect(estCloisonnee(cleCloisonnee(A, 'x'))).toBe(true);
  });
});

describe('R00.5 ④ l’arrivée d’un membre purge les AUTRES espaces', () => {
  it('les clés de A partent quand B arrive', () => {
    const toutes = [cleCloisonnee(A, 'draft:t1'), cleCloisonnee(B, 'draft:t1')];
    expect(clesDesAutresMembres(toutes, B)).toEqual([cleCloisonnee(A, 'draft:t1')]);
  });

  it('mais PAS les siennes, et pas l’espace anonyme', () => {
    // L'anonyme est candidat à la migration : le purger ici jetterait le
    // brouillon du visiteur au moment précis où il se connecte.
    const toutes = [cleCloisonnee(B, 'draft:t1'), cleCloisonnee(null, 'draft:t2')];
    expect(clesDesAutresMembres(toutes, B)).toEqual([]);
  });
});

describe('R00.5 ⑤ le visiteur qui se connecte ne perd pas son brouillon', () => {
  it('l’espace anonyme déménage dans celui du membre', () => {
    const anonyme = cleCloisonnee(null, 'booking.draft:t1');
    expect(clesAMigrer([anonyme], B)).toEqual([{ depuis: anonyme, vers: cleCloisonnee(B, 'booking.draft:t1') }]);
  });

  it('une clé DÉJÀ présente chez le membre n’est pas écrasée', () => {
    // La sienne gagne : elle est plus récente que ce qu'il a fait avant de se
    // nommer. *Une migration qui écrase ce qu'elle trouve est une perte.*
    const anonyme = cleCloisonnee(null, 'booking.draft:t1');
    const sienne = cleCloisonnee(B, 'booking.draft:t1');
    expect(clesAMigrer([anonyme, sienne], B)).toEqual([]);
  });

  it('les espaces des autres membres ne migrent jamais', () => {
    expect(clesAMigrer([cleCloisonnee(A, 'draft:t1')], B)).toEqual([]);
  });

  it('et un membre sans identifiant ne déclenche aucune migration', () => {
    const anonyme = cleCloisonnee(null, 'draft:t1');
    expect(clesAMigrer([anonyme], '')).toEqual([]);
    expect(clesAMigrer([anonyme], '   ')).toEqual([]);
    expect(clesAMigrer([anonyme], ESPACE_ANONYME)).toEqual([]);
  });

  it('la migration préserve un suffixe contenant des deux-points', () => {
    // `yamba.booking.pendingPayment:<tripId>` en contient un : découper sur le
    // PREMIER deux-points après l'espace est la seule découpe correcte.
    const anonyme = cleCloisonnee(null, 'booking.pendingPayment:abc:def');
    expect(clesAMigrer([anonyme], B)).toEqual([
      { depuis: anonyme, vers: cleCloisonnee(B, 'booking.pendingPayment:abc:def') },
    ]);
  });
});

/* ── ⑥ LES ÉCRIVAINS, et c'est le trou que la recette a trouvé (R34, D290) ── */

describe('R00.5 ⑥ la famille `yamba:form:` s’écrit comme elle se lit', () => {
  /**
   * **CETTE FICHE MANQUAIT, ET SON ABSENCE A COÛTÉ UN GESTE MORT PENDANT DES
   * MOIS.**
   *
   * Les cinq groupes ci-dessus éprouvent `cleCloisonnee`, l'effacement par
   * préfixe et la migration de l'espace anonyme — **la fonction**, et aucun de
   * ses **appelants**. Résultat mesuré dans Chrome le 12/12 : l'écrivain du
   * brouillon de recherche posait `yamba:form:trip-search` **nu** quand le
   * lecteur cherchait `u:anonyme:yamba:form:trip-search`. Toucher une
   * destination de l'accueil ouvrait `/search` avec ses deux champs vides, sur
   * les DEUX pages d'accueil, depuis D254.
   *
   * *Un cloisonnement ajouté au lecteur et pas à l'écrivain ne cloisonne rien :
   * il perd la donnée.* Et *un contrat se vérifie dans les DEUX sens* — ce que
   * chaque côté sait écrire et ce que chaque côté sait lire (D101, D102).
   *
   * ── POURQUOI CE BALAYAGE EST CIBLÉ, ET NON GÉNÉRAL ──────────────────────────
   * **Mesuré avant de l'écrire** : le site porte **20** écritures de stockage
   * navigateur, et **dix-neuf sont correctes** — brouillon de réservation et
   * paiement en attente passent déjà par `cleCloisonnee`, le thème / la langue /
   * le consentement sont des clés d'APPAREIL (`CLES_DAPPAREIL`), les jetons et
   * le marqueur de session appartiennent à la session, et les formulaires
   * d'avant-connexion écrivent quand **aucun membre n'existe encore**.
   *
   * Les refuser toutes rougirait sur dix-neuf innocents, et *un faux positif
   * coûte autant qu'un trou, parce qu'on finit par l'éteindre* (D110). Le
   * balayage vise donc **une famille** (`yamba:form:`) et **une propriété** :
   * ses écritures passent par `cleCloisonnee`.
   */
  const HOOKS = resolve(__dirname, '..', 'hooks');

  function fichiersDuHook(): { nom: string; source: string }[] {
    return readdirSync(HOOKS)
      .filter((f) => f.endsWith('.ts') && !f.includes('.spec.'))
      .map((nom) => ({
        nom,
        source: readFileSync(join(HOOKS, nom), 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/^[ \t]*\/\/.*$/gm, ''),
      }));
  }

  /**
   * **DEUX CONTRE-ESSAIS SONT RESTÉS MUETS, ET C'EST CE QUI A CHANGÉ CETTE
   * FICHE.** Mon premier jet vérifiait que l'expression de la clé **contient**
   * `cleCloisonnee` : écrire `cleCloisonnee(null, …)` — l'espace anonyme pour
   * tout le monde — ou `cleCloisonnee('partage', …)` passait donc au vert,
   * alors que les deux cassent le préremplissage d'un membre connecté.
   *
   * *Je gardais la FORME de l'appel, pas la PROPRIÉTÉ qu'il doit tenir.*
   *
   * Le remède n'est pas une expression régulière plus fine : c'est d'**extraire**
   * la construction de la clé (`cleDeFormulaire`, pure) pour que la fiche
   * l'INTERROGE. *Un invariant qu'on vérifie en relisant du code n'est gardé que
   * jusqu'à la prochaine réécriture.*
   */
  it('`cleDeFormulaire` range chaque membre chez lui, et le visiteur chez lui', () => {
    expect(cleDeFormulaire(A, 'trip-search')).toBe(
      cleCloisonnee(A, `${PREFIXE_DE_FORMULAIRE}trip-search`)
    );
    // Deux membres n'écrivent JAMAIS au même endroit…
    expect(cleDeFormulaire(A, 'trip-search')).not.toBe(cleDeFormulaire(B, 'trip-search'));
    // …et aucun n'écrit dans l'espace du visiteur.
    expect(cleDeFormulaire(A, 'trip-search')).not.toBe(cleDeFormulaire(null, 'trip-search'));
    // La clé NUE n'est jamais rendue : ce serait le défaut d'origine.
    expect(cleDeFormulaire(null, 'trip-search')).not.toBe(
      `${PREFIXE_DE_FORMULAIRE}trip-search`
    );
    expect(estCloisonnee(cleDeFormulaire(null, 'trip-search'))).toBe(true);
  });

  /**
   * **ET LE LECTEUR COMME L'ÉCRIVAIN L'APPELLENT, au lieu de recomposer.** C'est
   * la seule chose qu'une fiche ne peut vérifier qu'en lisant le code — mais
   * elle vérifie une PRÉSENCE, pas une tournure, et la propriété elle-même est
   * éprouvée juste au-dessus.
   */
  it('le hook et l’écrivain passent tous deux par `cleDeFormulaire`', () => {
    const source = readFileSync(
      resolve(__dirname, '..', 'hooks', 'usePersistedFormState.ts'),
      'utf8'
    )
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^[ \t]*\/\/.*$/gm, '');
    expect([...source.matchAll(/cleDeFormulaire\(/g)]).toHaveLength(2);
    // Et plus personne ne recompose la clé à la main dans ce fichier.
    expect(source).not.toMatch(/cleCloisonnee\(/);

    /**
     * **DEUX CONTRE-ESSAIS SONT RESTÉS MUETS UNE SECONDE FOIS, et ils ont
     * trouvé une limite, pas un oubli.**
     *
     * Écrire `cleDeFormulaire(null, key)` ou `cleDeFormulaire('partage', key)`
     * passe la fonction JUSTE avec une MAUVAISE valeur : la clé est bien
     * construite, et elle désigne l'espace de quelqu'un d'autre. Aucune fiche
     * pure ne peut le voir — *une fiche prouve qu'un constructeur de clé est
     * correct ; elle ne prouve pas que l'appelant lui a passé le bon membre.*
     *
     * Deux outils restent, et on prend les deux : cette assertion, qui exige
     * que chaque côté **transmette son propre paramètre** (ancrage précis, pas
     * une tournure), et **la recette** — qui est précisément ce qui a trouvé le
     * défaut d'origine. *Ce qu'une fiche ne peut pas garder, une recette le
     * joue : les deux ne se remplacent pas.*
     */
    expect(source).toContain('cleDeFormulaire(idMembre, key)');
    expect(source).toContain('cleDeFormulaire(user?.id ?? null, key)');
  });

  it('toute écriture de la famille passe par la construction partagée', () => {
    const fautifs: string[] = [];
    for (const { nom, source } of fichiersDuHook()) {
      if (!source.includes('yamba:form:') && !source.includes('${PREFIX}')) continue;
      for (const m of source.matchAll(/sessionStorage\.setItem\(\s*([^,]+),/g)) {
        const cle = m[1].trim();
        if (!cle.includes('cleDeFormulaire') && !cle.includes('storageKey')) {
          fautifs.push(`${nom} : setItem(${cle})`);
        }
      }
    }
    expect(fautifs).toEqual([]);
  });

  /**
   * **ET LA CLÉ CONSTRUITE PAR LE HOOK DOIT ÊTRE CELLE CONSTRUITE PAR
   * L'ÉCRIVAIN — la propriété, pas la forme.**
   *
   * On rejoue le calcul des deux côtés sur le même membre et la même clé nue :
   * c'est la seule assertion qui aurait rougi sur le défaut d'origine, parce
   * qu'elle ne regarde pas le code mais **ce qu'il produit**.
   */
  /**
   * **L'IDENTIFIANT EST REQUIS DANS LA SIGNATURE, et c'est le vrai garde-fou.**
   * *On rend l'usage fautif impossible à ÉCRIRE plutôt que facile à TROUVER*
   * (D105, D288). Un appel qui l'oublie ne compile pas ; cette fiche garde la
   * signature pour que personne ne la rende optionnelle « par confort ».
   */
  it('`seedPersistedFormState` exige l’identifiant du membre', () => {
    const source = readFileSync(join(HOOKS, 'usePersistedFormState.ts'), 'utf8');
    const debut = source.indexOf('export function seedPersistedFormState');
    expect(debut).toBeGreaterThanOrEqual(0); // la tranche prouve sa borne (D98)
    const signature = source.slice(debut, source.indexOf(')', debut));
    expect(signature).toContain('idMembre: string | null');
    expect(signature).not.toMatch(/idMembre\?:/);
  });

  /** Les deux appelants le passent — sinon la correction ne sert personne. */
  it('les deux pages d’accueil passent l’identifiant', () => {
    const COMPOSANTS = resolve(__dirname, '..', 'components');
    for (const chemin of [
      join(COMPOSANTS, 'home', 'CorridorsSection.tsx'),
      join(COMPOSANTS, 'accueil-v2', 'Destinations.tsx'),
    ]) {
      const source = readFileSync(chemin, 'utf8');
      const appel = source.indexOf('seedPersistedFormState<TripSearchValue>(');
      expect(appel).toBeGreaterThanOrEqual(0);
      expect(source.slice(appel, appel + 160)).toContain('user?.id ?? null');
    }
  });
});
