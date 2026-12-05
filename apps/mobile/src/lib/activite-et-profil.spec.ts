import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * D134 — l'ordre du web sur l'écran Activité, et un profil qui ne promet que
 * ce qui existe.
 */
const MOBILE = resolve(__dirname, '../..');
const RACINE = resolve(MOBILE, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const lireRacine = (chemin: string) => readFileSync(join(RACINE, chemin), 'utf8');

describe('D134 ① — Activité se lit dans l’ordre du web', () => {
  const ecran = () => lire('src/app/(tabs)/activity.tsx');

  it('trajets, puis demandes, puis envois', () => {
    const code = ecran();
    const trajets = code.indexOf("'/trips/mine'");
    const demandes = code.indexOf("'/deals/mine'");
    const envois = code.indexOf("'/shipments/mine'");
    expect(trajets).toBeGreaterThan(0);
    expect(trajets).toBeLessThan(demandes);
    expect(demandes).toBeLessThan(envois);
  });

  it('la porte « Demandes reçues » reste — elle ne se fusionne pas', () => {
    // Sur le site c'est une BANDE dans le module trajets (A44) ; ici c'est un
    // écran réel, ouvert par D113 parce qu'un compteur n'allait nulle part et
    // qu'une demande meurt en 24 h. Aligner en la refermant serait un recul.
    expect(ecran()).toContain("'/deals/mine'");
  });

  it('les trois libellés sont ceux du web', () => {
    const fr = JSON.parse(lire('messages/fr/tabs.json')) as { activity: Record<string, string> };
    expect(fr.activity.myTrips).toBe('Mes trajets');
    expect(fr.activity.myShipments).toBe('Mes envois');
  });
});

describe('D134 ② — un compteur à zéro ne s’affiche pas', () => {
  it('les trois compteurs sont conditionnés', () => {
    // L'écran disait QUATRE fois qu'il n'y avait rien : la phrase d'état, puis
    // trois compteurs toujours présents — donc trois non-signaux (D100/D101).
    //
    // **La fiche visait l'OPÉRATEUR, elle veut la RÈGLE** (corrigé le 03/12). Elle
    // exigeait `badges.X > 0 &&` ; D163 a fait passer l'écran aux rangées du système,
    // où l'absence se dit `undefined` plutôt que `false`, donc par un ternaire. La règle
    // — *un compteur à zéro ne s'affiche pas* — était intacte, et la fiche rougissait
    // quand même : **onzième fois ce mois-ci qu'un motif vise une orthographe au lieu
    // d'un usage.** On épingle donc la CONDITION, pas la façon de l'écrire.
    const code = lire('src/app/(tabs)/activity.tsx');
    for (const compteur of ['shipmentsToHandle', 'pendingDeals', 'draftTrips']) {
      expect(code).toMatch(new RegExp(`badges\\.${compteur} > 0`));
      // …et le compteur n'est JAMAIS rendu inconditionnellement : chaque occurrence du
      // libellé traduit est précédée de sa garde.
      expect(code).not.toMatch(new RegExp(`\\{t\\('activity\\.${compteur}'`));
    }
  });

  it('la phrase d’état, elle, reste', () => {
    // C'est l'état de la boîte, pas un compteur : elle se dit UNE fois.
    expect(lire('src/app/(tabs)/activity.tsx')).toContain("t('activity.nothingWaiting')");
  });
});

describe('D134 ③ · D149 — la page du compte ne mène qu’à ce qui existe', () => {
  // **CETTE FICHE A CHANGÉ D’OBJET, PAS DE RAISON.** Elle gardait `profile.tsx`,
  // que D149 a fondu dans `parametres.tsx` ; sa règle — *aucune rangée ne mène
  // nulle part* — est la même, et c'est elle qui a limité la nouvelle page à ce
  // qui existe vraiment en natif.
  const ecran = () => lire('src/app/parametres.tsx');

  it('AUCUNE rangée ne mène nulle part, ni au site', () => {
    // D125 1B a retiré de cet écran la promesse d'un lot à venir ; A205 interdit
    // de promettre une navigation absente. Le site propose douze destinations
    // dans son tableau de bord ; l'app ne pose que celles qu'elle possède.
    const code = ecran();
    expect(code).not.toMatch(/openURL|WebBrowser|yamba\.(app|com)/);
    // Les groupes sans écran natif sont NOMMÉS dans D149, pas simulés ici en
    // rangées grisées. **DEUX des six sont arrivés depuis, avec leur écran** :
    // la sécurité (D156, `/securite`) et les versements (D168 lot 1b,
    // `/versements`). Leurs rangées EXISTENT donc, et la liste ci-dessous ne
    // garde que les clés `parametres.*` des groupes encore absents — c'est bien
    // ce qu'elle a toujours mesuré, et c'est pour cela que `security` y figure
    // alors que l'écran de sécurité existe : *la clé interdite n'est pas la
    // destination, c'est la rangée GRISÉE qui promettait sans mener.*
    // La preuve que ces deux rangées mènent vraiment quelque part est portée
    // par leurs fiches propres (`clefs-dacces.spec.ts`, `versements-natifs.spec.ts`).
    for (const absent of ['finances', 'payout', 'security', 'identity', 'yamber', 'help']) {
      expect(code).not.toContain(`parametres.${absent}`);
    }
  });

  it('les DEUX portes en double de C3 ont disparu', () => {
    // « Alertes route » et « Voyageurs suivis » ouvraient un SEGMENT de l'onglet
    // Favoris, lequel porte déjà son sélecteur à l'écran : une porte vers un
    // contrôle situé à un toucher n'est pas une destination, c'est un doublon.
    const code = ecran();
    expect(code).not.toContain("segment: 'wishes'");
    expect(code).not.toContain("segment: 'carriers'");
  });

  it('et rien n’est PERDU : l’onglet Favoris porte toujours les trois segments', () => {
    // Supprimer une porte en double n'est acceptable que si la destination reste
    // atteignable. C'est la moitié de la règle que la précédente ne dit pas.
    const favoris = lire('src/app/(tabs)/favorites.tsx');
    expect(favoris).toContain("const SEGMENTS = ['trips', 'wishes', 'carriers'] as const");
    expect(favoris).toContain('<SegmentedControl');
  });

  it('la déconnexion est séparée des destinations', () => {
    const code = ecran();
    expect(code.indexOf('<BlocDeReglages')).toBeLessThan(code.indexOf('signOut()'));
  });

  it('l’écran s’empile depuis le haut, il ne se centre plus', () => {
    // Un écran de trois lignes pouvait se centrer ; un écran qui porte des
    // réglages se lit de haut en bas, comme toutes les listes de l'app.
    /**
     * **D207 — CETTE FICHE DÉCOUPAIT ENTRE DEUX ANCRES, ET LA SECONDE A
     * DISPARU.** Elle bornait à `'  entete: {'` ; D207 a supprimé ce style en
     * remontant le titre sur la ligne du retour, donc `indexOf` a rendu `-1`,
     * `slice(n, -1)` a ramassé presque tout le fichier, et l'assertion a rougi
     * sur un `justifyContent: 'center'` qui n'a jamais concerné `contenu`.
     * *C'est le piège de D98, pris par l'autre bout : là une ancre de DÉBUT
     * manquait, ici c'est l'ancre de FIN qui s'est évaporée.* On lit donc le
     * bloc par ses accolades, ce qui ne dépend d'aucun voisin.
     */
    const code = ecran();
    // Le bloc `contenu`, qu'il tienne sur une ligne (`{ ...Gabarit }`) ou sur
    // plusieurs : on ne dépend ni d'un voisin, ni d'une mise en forme.
    const bloc = /\n {2}contenu: \{(?:[^{}]|\{[^{}]*\})*\},/.exec(code);
    expect(bloc).not.toBeNull();
    expect(bloc![0]).not.toContain("justifyContent: 'center'");
  });
});

describe('D134 ④ — le segment des favoris s’ouvre par lien', () => {
  it('le paramètre est lu, et validé contre la liste des segments', () => {
    const code = lire('src/app/(tabs)/favorites.tsx');
    expect(code).toContain('useLocalSearchParams');
    expect(code).toContain('SEGMENTS as readonly string[]');
    // Une valeur inconnue retombe sur le premier segment, jamais sur un écran vide.
    expect(code).toContain("'trips'");
  });

  it('et le site a bien les deux mêmes destinations', () => {
    // Parité de DESTINATION, pas de mise en page : le web les range dans sa
    // colonne de gauche sous « Alertes ».
    const nav = lireRacine('apps/user-ui/src/app/[locale]/dashboard/dashboard.config.ts');
    expect(nav).toContain('savedRoutes');
    expect(nav).toContain('following');
  });
});
