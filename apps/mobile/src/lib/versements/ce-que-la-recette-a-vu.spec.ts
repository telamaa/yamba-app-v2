import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { sansCommentaires } from '@packages/source/sans-commentaires';

/**
 * ce-que-la-recette-a-vu.spec.ts — LA TROISIÈME RECETTE, ÉPINGLÉE (R77.12).
 * ===========================================================================
 * **Trois tours de recette sur le même écran, et le troisième est le premier
 * que j'aie pu REGARDER** — l'utilisateur a envoyé deux captures d'un iPhone
 * réel, là où ce Mac ne peut plus ouvrir l'application (Expo Go refuse SDK 58
 * sous iOS 17.2).
 *
 * Quatre défauts s'y voyaient, qu'aucune des 4 869 fiches ne pouvait voir :
 * *le harnais ne rend aucun composant* (A223, frontière assumée). Trois d'entre
 * eux laissent pourtant une trace dans le TEXTE du code — et *ce qu'une garde
 * peut attraper, elle doit l'attraper* (D126). Le quatrième, l'espacement, ne
 * se garde pas : il se regarde. C'est écrit plus bas plutôt que tu.
 *
 * ── CE QUE CETTE FICHE NE PEUT PAS FAIRE, ET IL FAUT LE DIRE ───────────────
 * Elle ne juge ni la hiérarchie, ni la densité, ni la justesse d'un glyphe.
 * Elle vérifie des FAITS vérifiables : quel nom d'icône est employé, qu'une
 * information n'est pas écrite deux fois, qu'un bloc n'est pas orphelin de
 * toute carte. *Une garde qui prétend juger une maquette rassure à tort.*
 */
const SRC = resolve(__dirname, '../..');
const lire = (chemin: string) => sansCommentaires(readFileSync(resolve(SRC, chemin), 'utf8'));

describe('⛔ ce que la recette du 19/12 a vu, et qui ne doit pas revenir', () => {
  const ecran = () => lire('app/versements.tsx');
  const gabarit = () => lire('components/versements/carte-de-section.tsx');
  const synthese = () => lire('components/versements/carte-de-synthese.tsx');

  it('le balayage lit bien les trois fichiers — sinon tout le reste est vert pour rien', () => {
    expect(ecran().length).toBeGreaterThan(20_000);
    expect(gabarit().length).toBeGreaterThan(1_500);
    expect(synthese().length).toBeGreaterThan(1_500);
  });

  /**
   * ⛔ **① LE CHEVRON ÉTAIT DEUX FLÈCHES ⇅.**
   *
   * `echanger` rend `arrow.up.arrow.down` / `swap-vert` / `swap-vertical` : il
   * veut dire **permuter**, pas **déplier**. Dans ce dépôt *une icône est
   * nommée par ce qu'elle VEUT DIRE* (D143) — j'avais choisi le nom sans
   * regarder le glyphe, et les trois cartes repliables l'ont porté jusqu'à
   * l'écran du membre.
   *
   * La réponse existait trois fichiers plus loin, dans `Accordeon` (D173).
   * *La question n'est pas « comment la faire » mais « où est-elle déjà faite ».*
   */
  it('⛔ une carte qui se déplie porte un CHEVRON, jamais deux flèches', () => {
    const code = gabarit();
    expect(code).toContain("nom=\"chevron-avant\"");
    expect(code).not.toContain("nom=\"echanger\"");
    /**
     * ⛔ **ET IL POINTE VERS LE BAS AU REPOS, VERS LE HAUT UNE FOIS OUVERT.**
     *
     * J'avais repris du voisin `Accordeon` **le glyphe ET sa rotation** (0 →
     * 90°), ce qui fait pointer le chevron à DROITE fermé. Les maquettes 02 et
     * 03 le posent vers le bas, et l'écran affichait des « › » là où il
     * fallait des « ⌄ ». *Reprendre un composant voisin ne dispense pas de
     * regarder ce qu'il fait.*
     */
    expect(code).toContain("outputRange: ['90deg', '270deg']");

    /**
     * ⚠️ **`Accordeon` garde SA rotation, et ce n'est pas une divergence
     * oubliée.** Il sert des dizaines d'écrans où elle est juste depuis D173 ;
     * *on ne change pas une charte parce qu'un écran a besoin d'autre chose.*
     * Ce qui doit rester commun, c'est le **glyphe** — on vise l'usage, pas
     * l'orthographe d'une transformation.
     */
    expect(lire('components/ui/accordeon.tsx')).toContain("nom=\"chevron-avant\"");
  });

  /**
   * ⛔ **② « AUCUN EN COURS » ÉTAIT ÉCRIT DEUX FOIS, L'UN SOUS L'AUTRE** —
   * puis le titre lui-même a disparu (R77.17).
   *
   * Le résumé à droite du titre disait « aucun en cours », et la ligne juste
   * dessous « Aucun virement en cours. ». *Je comptais les appels d'UNE clé,
   * pas deux clés qui disent la même chose.*
   *
   * Les maquettes 02 et 03 n'ont **aucun titre de section** : elles posent un
   * conteneur bordé où un virement actif est une rangée comme les autres.
   * *Un titre au-dessus d'une liste d'une ligne nomme un groupe qui n'existe
   * pas* — et il rivalisait avec le titre de l'écran. La question « deux fois
   * la même phrase » ne se pose donc plus : il n'en reste qu'une.
   */
  it('⛔ l’écran ne porte plus de titre de section, et la phrase du vide est unique', () => {
    const code = ecran();
    expect(code).not.toContain("t('suivi.titre')");
    expect(code.match(/t\('suivi\.vide'\)/g) ?? []).toHaveLength(1);
  });

  /**
   * ⛔ **③ ZÉRO ÉTAIT DIT TROIS FOIS DANS LA CARTE DOMINANTE**, puis la carte
   * est devenue une **barre** (R77.17).
   *
   * « À recevoir », « 0,00 € », « Rien à recevoir pour l'instant. », puis
   * « En cours 0,00 € | À venir 0,00 € » : *la décomposition d'un vide est un
   * vide en trois morceaux.* Les maquettes 02 et 03 ne montrent qu'une
   * rangée — étiquette à gauche, montant à droite — et rien d'autre.
   *
   * Le détail n'est pas perdu : il vit derrière le ⓘ, avec « En cours »,
   * « À venir » et « Reçus ce mois ». Et il ne décompose rien quand il n'y a
   * rien à décomposer — c'est `laSyntheseEstVide` qui le dit, la règle pure
   * qui existait déjà et que plus rien n'appliquait.
   */
  it('⛔ la synthèse est une BARRE, et son détail ne décompose pas un vide', () => {
    const code = synthese();
    // Une rangée : étiquette à gauche, montant à droite.
    expect(code).toMatch(/rangee:\s*\{[^}]*flexDirection: 'row'/);
    expect(code).toMatch(/rangee:\s*\{[^}]*justifyContent: 'space-between'/);
    // Le détail est conditionné par la règle pure, et il est DANS la bulle.
    expect(code).toContain('laSyntheseEstVide(synthese)');
    expect(code).toContain('synthese.recusCeMoisCents === null');
    expect(code).toMatch(/aideOuverte \? \(/);
  });

  /**
   * ⛔ **④ LE REPLI FLOTTAIT HORS DE TOUTE CARTE.**
   *
   * « La saisie n'est pas possible sur cet appareil… » s'étalait pleine
   * largeur entre deux cartes, suivi d'un lien nu. *Un texte qui n'appartient
   * à aucun bloc appartient à l'écran entier, et c'est ainsi qu'on le lit.*
   * Il est désormais passé à la carte du compte, qui l'accueille sous son
   * filet.
   */
  it('⛔ le repli du prestataire est un enfant de la carte du compte', () => {
    const code = ecran();
    const i = code.indexOf('<CarteDuCompteBancaire');
    expect(i).toBeGreaterThan(0);
    const carte = code.slice(i, code.indexOf('/>', code.indexOf('repli={', i)));
    expect(carte).toContain("t('rib.indisponible')");
    expect(carte).toContain("t('compteBancaire.ouvrirChezStripe')");
  });

  /**
   * **⑤ ET LE RYTHME ENTRE LES BLOCS EXISTE, parce qu'il n'existait pas.**
   *
   * *« corrige aussi les marges entre bloc, tout est trop serré »* — onze blocs
   * empilés sans un seul `gap` : trois cartes se lisaient comme un pavé.
   *
   * ⚠️ **La fiche vérifie qu'un espacement est DÉCLARÉ, pas qu'il est joli.**
   * Le nombre juste se regarde ; ce qui se garde, c'est qu'il ne disparaisse
   * pas au prochain remaniement du gabarit.
   */
  it('les blocs de l’écran ont un rythme déclaré', () => {
    expect(ecran()).toMatch(/contenu:\s*\{\s*\.\.\.ContenuDePagePoussee,\s*gap:/);
  });

  /**
   * **⑥ ET LE REPLI DIT POURQUOI, AU DÉVELOPPEUR.**
   *
   * ⛔ La phrase « la saisie n'est pas possible sur cet appareil » est **juste
   * pour le membre** et **fausse pour le développeur** : l'appareil allait
   * bien, c'est le `.env` de la racine qui n'avait pas été chargé (Metro
   * démarré hors Nx). *Un repli qui parle la langue du membre ne dit rien au
   * développeur* — une heure a été perdue à chercher un module natif absent
   * alors qu'il manquait une variable.
   */
  it('⛔ en développement, le repli nomme LAQUELLE des deux conditions manque', () => {
    const code = lire('lib/rib-tokenise.ts');
    expect(code).toContain('__DEV__');
    expect(code).toContain('EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY');
    expect(code).toContain('nx start @yamba-app/mobile');
    // Deux causes, deux messages : elles n'ont pas le même remède.
    expect(code.match(/console\.warn\(/g) ?? []).toHaveLength(2);
  });

  /**
   * ══ R77.15 — LE QUATRIÈME TOUR DE RECETTE ════════════════════════════════
   * Cinq demandes, toutes tenant en une phrase, toutes portant sur la même
   * chose : **le rang des informations**. Un total qui s'étale sur trois rangs,
   * une explication permanente, un qualificatif à la taille de ce qu'il
   * qualifie, un contenu déplié qui a le fond de son en-tête, une précision à
   * la taille de ce qu'elle précise.
   *
   * > *Une hiérarchie n'est pas une question de goût : c'est ce qui dit au
   * > lecteur dans quel ordre lire.*
   */
  describe('⛔ R77.15 — le rang des informations', () => {
    const lignes = () => lire('components/versements/ligne-de-virement.tsx');
    const pastille = () => lire('components/versements/pastille-detat.tsx');

    /**
     * ⛔ **« épure-la encore : à recevoir à gauche, le montant à droite ».**
     * L'étiquette et sa valeur sont **une seule information** ; les empiler en
     * faisait trois rangs, pour un seul nombre, en haut du premier écran.
     */
    it('le total tient sur UNE rangée : l’étiquette à gauche, le montant à droite', () => {
      const code = synthese();
      expect(code).toContain('styles.rangee');
      expect(code).toMatch(/rangee:\s*\{[^}]*flexDirection: 'row'/);
      expect(code).toMatch(/rangee:\s*\{[^}]*justifyContent: 'space-between'/);
    });

    /**
     * ⛔ **« le texte "Ce que Yamba te doit…" dans une info-bulle ».** Il
     * répond à une question qu'on se pose **une fois**, et il la répondait à
     * chaque visite. *Une information rare n'est pas une information inutile :
     * elle est mal placée.*
     *
     * La garde vise le FAIT — l'explication est derrière un état — et non la
     * forme de la bulle, qui se regarde.
     */
    it('⛔ l’explication est derrière un geste, et le geste porte un nom accessible', () => {
      const code = synthese();
      expect(code).toContain('aideOuverte');
      expect(code).toContain('accessibilityLabel={mots.aide}');
      expect(code).toContain('accessibilityState={{ expanded: aideOuverte }}');
      // Et elle n'est pas rendue tant que personne ne l'a demandée.
      expect(code).toMatch(/aideOuverte \? \(/);
    });

    /**
     * ⛔ **« les statuts en plus petit, car trop grand actuellement ».** *Un
     * qualificatif ne se lit pas à la taille de ce qu'il qualifie* — la
     * pastille pesait autant que le montant qu'elle commente.
     *
     * ⚠️ Et c'est le GLYPHE qui faisait le plus gros de l'épaisseur : un
     * `petite` (16 px) dans une ligne de 16 px l'occupe entière.
     */
    it('une pastille d’état se lit d’un cran sous le texte qu’elle accompagne', () => {
      const code = pastille();
      expect(code).toContain('type="micro"');
      expect(code).toContain('taille="dansLeTexte"');
      expect(code).not.toContain('type="small"');
    });

    /**
     * ⛔ **CETTE FICHE A GARDÉ MON ERREUR PENDANT UN TOUR, ET C'EST LA LEÇON.**
     *
     * La demande était *« changer de fond de couleur pour les ÉLÉMENTS
     * ENFANTS »*. J'ai teinté le **CORPS de l'accordéon** — puis j'ai écrit
     * une fiche qui exigeait exactement cela. La recette suivante a tranché :
     * *« tout le fond de l'accordéon doit être de la même couleur ; ce que
     * t'as fait, ce n'est vraiment pas ce que j'ai demandé. »*
     *
     * > **Une garde écrite depuis une demande mal lue verrouille la mauvaise
     * > lecture.** Elle ne protège plus : elle empêche de revenir en arrière,
     * > et elle donne au défaut l'autorité d'une règle.
     *
     * *Un conteneur et son contenu ne sont pas le même objet* : teinter le
     * contenant pour distinguer le contenu les confond tous les deux. La carte
     * est donc d'une seule couleur, de l'en-tête au dernier enfant — et ce
     * sont les **enfants** qui portent leur propre surface.
     */
    it('⛔ l’accordéon est d’UNE seule couleur, en-tête et corps compris', () => {
      const code = gabarit();
      // Le corps ne se peint pas : il hérite de la carte.
      expect(code).not.toMatch(/corps,\s*\{\s*display:[^}]*backgroundColor/);
      // Il se sépare par un filet, comme sur les maquettes.
      expect(code).toMatch(/corps:\s*\{[^}]*borderTopWidth/);
    });

    /**
     * **ET CE SONT LES ENFANTS QUI CHANGENT DE FOND.** C'est la demande, lue
     * cette fois dans le bon sens : une rangée d'historique porte sa propre
     * surface, pour se détacher de la carte qui la contient.
     */
    it('⛔ un enfant d’accordéon porte sa propre surface, et n’est pas une carte', () => {
      const code = lignes();
      expect(code).toMatch(/rang === 'enfant'/);
      expect(code).toMatch(/styles\.enfant,\s*\{ backgroundColor: theme\.backgroundSelected \}/);
      // Une rangée, donc : ni CarteDeSection, ni chevron, dans cette branche.
      const branche = code.slice(code.indexOf("rang === 'enfant'"), code.indexOf('return (\n    <CarteDeSection'));
      expect(branche).not.toContain('CarteDeSection');
    });

    /**
     * ⛔ **« t'as modifié l'arborescence : Virement bancaire / Historique des
     * virements, tu les as imbriqués ».** Le même composant rendait une
     * section au premier rang **et** dans l'historique : on lisait une section
     * dans une section. *Deux choses de rang différent qui se dessinent pareil
     * sont lues comme de même rang, peu importe où elles sont posées.*
     *
     * La garde vise les trois points d'appel : actifs au premier rang,
     * historique et jour du calendrier en enfants.
     */
    it('⛔ une ligne DANS un accordéon est déclarée enfant — les trois appels', () => {
      const code = ecran();
      // Les virements ACTIFS restent des sections : aucun `rang` sur cet appel.
      const actifs = code.slice(code.indexOf('{actifs.map((ligne) => ('), code.indexOf('enMediation.length > 0'));
      expect(actifs).toContain('<LigneDeVirement');
      expect(actifs).not.toContain('rang=');
      // L'historique et le calendrier, eux, rendent des enfants.
      expect(code.match(/rang="enfant"/g) ?? []).toHaveLength(2);
    });

    /**
     * ⛔ **« les éléments en dessous de livraison […] baisser la police car
     * actuellement même taille que les éléments parents ».** « Date non
     * communiquée » est la **précision** de « Livraison effectuée », pas sa
     * voisine — et *une hiérarchie portée par la seule couleur n'est pas une
     * hiérarchie* : le gris ne suffisait pas.
     */
    it('dans la frise, la précision se lit sous l’étape qu’elle précise', () => {
      const code = lignes();
      const i = code.indexOf('mots.etape(etape.cle)');
      expect(i).toBeGreaterThan(0);
      // L'étape reste `small`, sa date passe en `micro` : deux rangs, deux tailles.
      expect(code.slice(i - 60, i)).toContain('type="small"');
      expect(code.slice(i, i + 400)).toContain('type="micro"');
      // Destination et phrase d'arrivée sont des précisions elles aussi.
      expect(code).not.toContain('type="small" themeColor="textSecondary">{mots.destination}');
    });

    /**
     * **ET LE SITE FAIT LES MÊMES GESTES, DANS LE MÊME LOT.** *Deux fronts qui
     * rangent différemment la même phrase divergeront sur la suivante* — c'est
     * la raison d'être des cinq fiches de parité de ce dépôt.
     *
     * ⛔ Lu avec `readFileSync`, **jamais par un `import`** : un import à
     * travers une frontière de projet est une dépendance de BUILD (D93), et
     * ferait construire le site avant de jouer les fiches du téléphone.
     */
    it('⛔ le jumeau web épure pareil — lu, jamais importé (D93)', () => {
      const site = sansCommentaires(
        readFileSync(
          resolve(SRC, '../../user-ui/src/components/dashboard/versements/CarteDeSynthese.tsx'),
          'utf8',
        ),
      );
      expect(site).toContain('aideOuverte');
      expect(site).toContain('aria-label={mots.aide}');
      expect(site).toContain('justify-between');
      expect(site).toContain('laSyntheseEstVide(synthese)');
    });
  });

  /**
   * ══ R77.17 / R77.18 — « FAIS EXACTEMENT LES MAQUETTES 02 ET 03 » ═════════
   *
   * Sixième tour. Les maquettes ne posent pas six cartes qui flottent : elles
   * posent **un conteneur bordé** et, dedans, une rangée par sujet, séparées
   * par un filet. *Six cartes font six objets à regarder ; un conteneur fait
   * une liste, et une liste se parcourt.*
   */
  describe('⛔ R77.17 — un conteneur, des rangées', () => {
    it('toutes les rubriques vivent dans UN cadre', () => {
      const code = ecran();
      expect(code).toContain('<ConteneurDeRangees>');
      // Un seul cadre : deux en feraient deux objets.
      expect(code.match(/<ConteneurDeRangees>/g) ?? []).toHaveLength(1);
      const d = code.indexOf('<ConteneurDeRangees>');
      const f = code.indexOf('</ConteneurDeRangees>');
      expect((code.slice(d, f).match(/<CarteDeSection\n/g) ?? []).length).toBeGreaterThanOrEqual(2);
    });

    /**
     * ⛔ **R77.22 — « les blocs sont collés, sépare-les, tu ne le vois pas ? »**
     *
     * Mon premier cadre séparait ses rubriques par un **filet**. J'avais lu la
     * maquette 03, où les rubriques repliées se suivent de près ; la maquette
     * 02 montre l'autre moitié — **des blocs arrondis, chacun sur sa surface,
     * séparés par un vide.**
     *
     * > *Un filet dit « ceci continue » ; un vide dit « ceci est autre
     * > chose ».* Entre deux rubriques indépendantes, c'est le vide qui est
     * > juste.
     *
     * La garde vise donc le FAIT : le cadre écarte ses enfants et ne les
     * sépare par aucun trait.
     */
    it('⛔ le cadre ÉCARTE ses blocs — il ne les soude pas par un filet', () => {
      const code = gabarit();
      expect(code).toMatch(/cadre:\s*\{[^}]*gap:/);
      expect(code).toMatch(/cadre:\s*\{[^}]*padding:/);
      expect(code).toMatch(/cadre:\s*\{[^}]*borderWidth/);
      // Plus aucun séparateur entre enfants : c'est l'écart qui sépare.
      expect(code).not.toContain('filet:');
      // Et chaque bloc garde sa propre surface, donc se lit comme un objet.
      expect(code).toMatch(/styles\.carte, \{ backgroundColor: theme\.backgroundElement \}/);
    });

    /**
     * ⛔ **LE FORMULAIRE N'EST PAS UNE RUBRIQUE.** Il apparaît sur un geste et
     * disparaît avec lui ; le ranger dans la liste des sujets ferait croire à
     * une rubrique permanente. *Une liste de sujets n'accueille pas un
     * formulaire.*
     */
    it('⛔ le formulaire de RIB et sa confirmation restent HORS du conteneur', () => {
      const code = ecran();
      const fin = code.indexOf('</ConteneurDeRangees>');
      expect(fin).toBeGreaterThan(0);
      expect(code.indexOf('<FormulaireDeRib')).toBeGreaterThan(fin);
      expect(code.indexOf('codeAttendu ? (')).toBeGreaterThan(fin);
    });

    /**
     * ⛔ **LE CALENDRIER EST MASQUÉ, PAS SUPPRIMÉ** (R77.18). *« supprime le
     * calendrier »*, puis *« ou masque »*, puis *« on le fera dans une autre
     * version »* : c'est un **report**.
     *
     * *On ne supprime pas un point, on le marque avec sa raison* — la règle du
     * backlog, appliquée au code. La grille, la règle UTC et leurs fiches
     * restent entières ; seul le rendu s'arrête, derrière un nom qui dit
     * pourquoi.
     */
    it('⛔ le calendrier est masqué par un drapeau NOMMÉ, et son code survit', () => {
      const code = ecran();
      expect(code).toContain('LE_CALENDRIER_ATTEND_UNE_AUTRE_VERSION');
      expect(code).toContain('!LE_CALENDRIER_ATTEND_UNE_AUTRE_VERSION ? (');
      // Le rendu existe toujours : on le rallume en changeant une ligne.
      expect(code).toContain('<GrilleDuCalendrier');
      // Et la règle pure n'a pas été touchée.
      expect(lire('lib/versements/mois-du-calendrier.ts').length).toBeGreaterThan(1_000);
    });
  });
});
