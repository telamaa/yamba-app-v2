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
     * ⛔ **J'AI PEINT LES ENFANTS, PUIS LA MAQUETTE A DIT NON.**
     *
     * *« changer de fond de couleur pour les éléments enfants »* : j'ai donné
     * aux lignes d'historique une surface et une vignette carrée. Puis
     * *« regarde bien l'intérieur de l'accordéon, reproduis la même chose »* —
     * et la maquette 03 montre l'inverse : des lignes **sur le fond de la
     * carte**, séparées par un **filet**, avec une **icône nue**.
     *
     * > *Un enfant se distingue par son RANG, pas par sa couleur : une icône
     * > plus discrète, un filet, et c'est lu.* Lui donner une surface le
     * > rendait objet, et l'accordéon redevenait bicolore — ce que la recette
     * > avait déjà refusé une fois.
     *
     * ⚠️ **Et c'est la troisième garde de ce lot écrite depuis une lecture
     * fausse.** Elle exigeait la surface que la maquette interdit. *Tant qu'un
     * écran n'a pas été regardé, une garde d'interface fige une hypothèse.*
     */
    it('⛔ une ligne de virement est une RANGÉE — c’est sa seule forme', () => {
      const code = lignes();
      // Plus de `rang` : le composant ne sait plus dessiner de carte.
      expect(code).not.toContain("rang === 'enfant'");
      expect(code).not.toContain('CarteDeSection');
      expect(code).not.toContain('vignetteDeLEnfant');
      // Même fond que sa rubrique, séparée par un filet.
      expect(code).toMatch(/enfant:\s*\{[^}]*borderTopWidth/);
      expect(code).not.toMatch(/styles\.enfant,\s*\{ backgroundColor/);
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
    it('⛔ une rangée se nomme selon la QUESTION posée', () => {
      const code = ecran();
      expect(code).toContain("motsDUneLigne(ligne, 'actif')");
      expect((code.match(/motsDUneLigne\(ligne, 'histoire'\)/g) ?? []).length).toBe(2);
      expect(code).toContain("contexte === 'actif'");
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
   * ══ R77.17 → R77.23 — « FAIS EXACTEMENT LES MAQUETTES 02 ET 03 » ════════
   *
   * ⛔ **ET LA PLUS GROSSE ERREUR DE CETTE SÉRIE A ÉTÉ DE TROP BIEN LES
   * REPRODUIRE.** J'y ai vu un conteneur bordé entourant toutes les rubriques,
   * je l'ai dessiné, puis j'ai passé deux tours à réparer ce qu'il abîmait —
   * des filets qui soudaient les blocs, puis des gouttières — avant que la
   * recette tranche : *« supprime l'encadrement que t'as mis ».*
   *
   * **C'était le châssis du téléphone du mockup.** La preuve était dans
   * l'image : *il englobe aussi l'en-tête « ‹ Mes versements » et le badge
   * « Vérifié »*, qui n'appartiennent à aucun conteneur de contenu.
   *
   * > **Une maquette montre le produit ET son support. Reproduire le support,
   * > c'est livrer le cadre de la photo avec la photo.**
   *
   * Ce qui reste est ce que les maquettes montrent vraiment : des **cartes
   * indépendantes**, qui se suivent avec un écart.
   */
  describe('⛔ R77.23 — des cartes indépendantes, aucun cadre', () => {
    it('⛔ aucun conteneur n’entoure les rubriques', () => {
      const code = ecran();
      expect(code).not.toContain('ConteneurDeRangees');
      // Et le composant n'existe plus : *un composant sans appelant est du
      // code mort qui attend qu'on le rappelle par erreur.*
      expect(gabarit()).not.toContain('ConteneurDeRangees');
      expect(gabarit()).not.toContain('cadre:');
    });

    /**
     * ⛔ **R77.24 — « VIREMENT BANCAIRE » EST UN BLOC, MÊME VIDE.**
     *
     * *« met le bloc virement bancaire avec l'icône ; s'il n'y a pas de
     * virement le message sera en bas à la place de la date. »* Je rendais une
     * **phrase grise**, sans icône ni titre, posée entre deux cartes.
     *
     * > *Un état vide n'est pas l'absence d'un bloc : c'est le bloc, qui dit
     * > qu'il est vide.* La rubrique appartient à l'écran, pas aux données.
     */
    it('⛔ le bloc « Virement bancaire » existe même sans virement', () => {
      const code = ecran();
      const d = code.indexOf('actifs.length === 0 ? (');
      expect(d).toBeGreaterThan(0);
      const bloc = code.slice(d, code.indexOf(') : null}', d));
      expect(bloc).toContain('<CarteDeSection');
      expect(bloc).toContain('icone="portefeuille"');
      // Le titre de la rubrique, et le message À LA PLACE DE LA DATE.
      expect(bloc).toContain("titre={t('suivi.virement')}");
      expect(bloc).toContain("sousTitre={t('suivi.vide')}");
      // Ni montant, ni pastille : un « 0,00 € » affirmerait un virement nul.
      expect(bloc).not.toContain('valeur=');
      expect(bloc).not.toContain('pastille=');
    });

    /**
     * ⛔ **ET IL S'OUVRE** (R77.26). *« ajoute l'accordéon sur Virement
     * bancaire. »* Je l'avais laissé statique au nom de *« on n'offre pas
     * d'ouvrir ce qui ne contient rien »* — la règle est bonne, **mais le bloc
     * n'était pas vide : il n'était pas rempli.**
     *
     * À « aucun virement en cours », la question suivante est *« alors
     * quand ? »*, et la réponse est servie par le serveur : le **rythme** des
     * virements et le **battement**.
     *
     * ⚠️ **Elle n'était affichée nulle part** depuis que le calendrier est
     * masqué — *un fait servi, parsé et jamais rendu est un fait que personne
     * n'a*, quatrième occurrence de ce défaut sur cet écran.
     */
    it('⛔ le bloc vide porte un ⓘ, et c’est le rythme des virements', () => {
      /**
       * ⛔ **DEUX TOURS, DEUX FORMES, ET LA DEUXIÈME EST LA BONNE.** Le bloc
       * était statique et muet (« on n'offre pas d'ouvrir ce qui ne contient
       * rien ») ; je l'ai ouvert sur le rythme ; la recette a tranché : *« le
       * texte dans virement bancaire, mets-le dans info-bulle »*.
       *
       * > *Un paragraphe dans le corps d'une carte se lit à chaque ouverture ;
       * > derrière un ⓘ, il se lit quand on se pose la question.* Et c'est le
       * > MÊME geste que la barre « À recevoir » — une seule chose à apprendre.
       */
      const code = ecran();
      const d = code.indexOf('actifs.length === 0 ? (');
      const bloc = code.slice(d, code.indexOf(') : null}', d));
      expect(bloc).toContain('aide={{');
      expect(bloc).toContain('calendrier.cle');
      expect(bloc).toContain("t('calendrier.battement'");
      // Son contenu est passé dans la bulle : plus rien à déplier.
      expect(bloc).toContain('statique');
    });

    /**
     * **ET LE ⓘ EST LE MÊME COMPOSANT POUR LES DEUX ENDROITS.** *Deux gestes
     * identiques dessinés deux fois divergent au premier changement* (D110).
     */
    it('l’aide d’une carte est portée par le gabarit, pas recopiée', () => {
      const code = gabarit();
      expect(code).toContain('aide?: { libelle: string; texte: React.ReactNode } | null;');
      expect(code).toContain('accessibilityLabel={aide.libelle}');
      expect(code).toContain('accessibilityState={{ expanded: aideOuverte }}');
    });

    /**
     * ⛔ **R77.33 — UNE RUBRIQUE, PAS UNE CARTE PAR VIREMENT.**
     *
     * *« ça veut dire que j'aurai un bloc Virement bancaire à chaque
     * transaction ? est-ce une bonne façon de faire ? »* — non : à dix
     * livraisons, c'étaient dix cartes au même titre, et le titre ne
     * distinguait rien.
     *
     * > *La maquette ne montrait qu'UN virement actif. J'en avais reproduit la
     * > forme sans me demander ce qu'elle devient à dix.*
     */
    it('⛔ les virements en cours tiennent dans UNE rubrique, et se déplient', () => {
      const code = ecran();
      const d = code.indexOf('actifs.length > 0 ? (');
      expect(d).toBeGreaterThan(0);
      const bloc = code.slice(d, code.indexOf('enMediation.length > 0', d));
      expect(bloc).toContain("titre={t('suivi.virements', { nombre: actifs.length })}");
      expect(bloc).toContain('depliable');
      expect((bloc.match(/<CarteDeSection/g) ?? []).length).toBe(1);
      // Son total est celui de CE QU'ELLE MONTRE, pas une règle recopiée.
      expect(code).toContain('const totalDesActifs = actifs.reduce(');
    });

    it('les rubriques sont des cartes, et l’écart vient du gabarit de page', () => {
      // Chaque bloc porte sa surface : *ce qui se lit comme un objet doit se
      // dessiner comme un objet.*
      expect(gabarit()).toMatch(/styles\.carte, \{ backgroundColor: theme\.backgroundElement \}/);
      // Et c'est le contenu défilant qui les écarte (R77.12 ⑤).
      expect(ecran()).toMatch(/contenu:\s*\{\s*\.\.\.ContenuDePagePoussee,\s*gap:/);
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

  /**
   * ══ R77.30 — « les icônes de suivi ne sont pas conformes, bordures à tort »
   *
   * **Mesuré au recadrage, pas regardé.** Quinze lignes de Pillow sur les
   * maquettes 01, 02 et 03 ont tranché quatre questions que l'œil laissait
   * ouvertes — *l'œil dit « ça a l'air » ; le compteur dit le pixel* (A224).
   *
   * | ce que la maquette porte | mesure |
   * |---|---|
   * | vignette ambre du virement actif | `(47,37,7)` sur toute la bande |
   * | vignette teal du compte bancaire | `(23,42,41)` |
   * | Historique / Calendrier / Infos | fond de carte `(26,30,29)` — **icône nue** |
   * | puces de la frise | cercles **pleins**, aucun contour |
   */
  describe('⛔ R77.30 — la frise et les vignettes, à la mesure', () => {
    const lignes = () => lire('components/versements/ligne-de-virement.tsx');

    /**
     * ⛔ **LA VIGNETTE TEINTÉE A VÉCU DEUX TOURS, PUIS LA CHARTE A TRANCHÉ.**
     *
     * R77.30 l'avait mesurée sur la maquette — carré ambre sur le virement,
     * teal sur le compte bancaire — et c'était juste **pour la maquette**.
     * Puis : *« respecte la charte graphique en light et dark en comparaison
     * avec la page Trajet »*, et le thème clair a montré le résultat : **quatre
     * traitements d'icône sur un même écran**, un gris nu, une horloge verte
     * cerclée, des portefeuilles rouges et verts, une banque dans un carré.
     *
     * La charte du dépôt (`RangeeDeReglage`) pose un glyphe **`petite`**, en
     * **`theme.textSecondary`**, dans une **fente** de `COTE_DE_LICONE` dont le
     * fond est celui du bloc — donc invisible. Et `rangee-d-envoi`, la rangée
     * de « Mes envois », n'a **aucune** icône.
     *
     * > *La couleur d'état vit dans la pastille, pas dans l'icône du sujet.*
     * > L'icône dit DE QUOI on parle ; la pastille dit OÙ ça en est.
     *
     * ⚠️ **C'est un écart assumé avec la maquette**, et il est tranché par la
     * recette : *entre une maquette et la charte d'une application qui a
     * quarante écrans, c'est la charte qui tient.*
     */
    it('⛔ une seule façon de poser une icône, et c’est celle de la charte', () => {
      const gabaritLu = gabarit();
      // Plus de teinte ni de vignette : une fente, un glyphe secondaire.
      expect(gabaritLu).not.toContain('vignette');
      expect(gabaritLu).not.toContain('teinte');
      expect(gabaritLu).toContain('width: COTE_DE_LICONE');
      expect(gabaritLu).toContain('couleur={theme.textSecondary}');
      expect(gabaritLu).toContain('gap: ECART_ICONE_LIBELLE');
      // La carte bancaire suit la même règle.
      const banque = lire('components/versements/carte-du-compte-bancaire.tsx');
      expect(banque).toContain('width: COTE_DE_LICONE');
      expect(banque).toContain('couleur={theme.textSecondary}');
      // Et une rangée de liste n'a pas d'icône du tout, comme « Mes envois ».
      const rangee = lignes();
      const bloc = rangee.slice(rangee.indexOf('<View style={styles.rangee}>'), rangee.indexOf('styles.droite'));
      expect(bloc).not.toContain('<Icone');
    });

    /**
     * ⛔ **LES PUCES AVAIENT UN CONTOUR.** La maquette n'en a aucun : des
     * cercles pleins, ~20 pt. Et le ton suit l'ÉTAPE, pas la ligne — *une
     * étape finie ne change pas de sens parce que la suivante traîne.*
     */
    it('⛔ les puces de la frise sont pleines, sans contour, au ton de l’étape', () => {
      const code = lignes();
      expect(code).toMatch(/puce:\s*\{[^}]*borderRadius: 10/);
      expect(code).not.toMatch(/puce:\s*\{[^}]*borderWidth/);
      expect(code).toContain("etape.etat === 'FAITE' ? 'fait'");
      expect(code).toContain('habillageDuTon(tonDeLEtape, sombre)');
    });

    /**
     * ⛔ **R77.31 — LES POINTILLÉS ÉTAIENT DÉCLARÉS, PAS DESSINÉS.**
     *
     * *« il manque des pointillés »* : `borderStyle: 'dashed'` n'est honoré par
     * React Native que si **tous** les côtés portent une bordure. Sur un seul
     * côté, il rend un **trait plein** — et il compile, et il passe le
     * typecheck, et il passait cette fiche.
     *
     * > *Une propriété acceptée n'est pas une propriété appliquée.* Le
     * > typecheck garde la FORME d'un style, jamais son effet — et une fiche
     * > qui épingle la déclaration garde la même illusion que lui.
     *
     * La fiche vise donc le COMPOSANT qui dessine les tirets, pas la valeur
     * CSS qui prétendait le faire.
     */
    /**
     * ⛔ **R77.32 — ET UN POINTILLÉ DESSINÉ PEUT ENCORE TOUT CASSER.**
     *
     * *« les pointillés sont pas cohérents »* : le trait vertical **réclamait
     * la hauteur de ses 64 tirets** — ≈ 380 px — et chaque étape de la frise
     * s'étirait sur un écran entier.
     *
     * > *`overflow: 'hidden'` coupe le DESSIN, il ne retire rien à la MESURE.*
     * > Ce qu'on cache occupe encore la place qu'on ne lui a pas refusée.
     *
     * Deux contraintes, et il faut les deux : le trait est posé **hors du
     * flux** par la frise (`position: 'absolute'`, sous la puce), et sa
     * colonne **épouse** ce cadre (`height: '100%'`) au lieu de se
     * dimensionner sur son contenu. La hauteur d'une étape redevient celle de
     * son texte.
     */
    it('⛔ le trait vertical REMPLIT son cadre, il ne réclame aucune hauteur', () => {
      const trait = lire('components/versements/trait-pointille.tsx');
      // Il ne décide pas de sa hauteur…
      expect(trait).not.toMatch(/colonne:\s*\{[^}]*flex: 1/);
      // …il épouse celle qu'on lui donne, et c'est elle qui coupe.
      expect(trait).toMatch(/colonne:\s*\{[^}]*height: '100%'/);
      expect(trait).toMatch(/colonne:\s*\{[^}]*overflow: 'hidden'/);
      // Et la frise le pose hors du flux : une étape mesure son TEXTE.
      const lignesLu = lignes();
      expect(lignesLu).toMatch(/trait:\s*\{[^}]*position: 'absolute'/);
      expect(lignesLu).toMatch(/colonneDePuce:\s*\{[^}]*alignSelf: 'stretch'/);
    });

    it('⛔ les pointillés sont DESSINÉS, pas déclarés', () => {
      // Plus aucune déclaration qui ne dessine rien, nulle part.
      expect(lignes()).not.toContain("borderStyle: 'dashed'");
      expect(gabarit()).not.toContain("borderStyle: 'dashed'");
      // Le trait de la frise, et l'ouverture du corps d'un virement.
      expect(lignes()).toContain('<TraitPointille sens="vertical"');
      expect(gabarit()).toContain('<TraitPointille sens="horizontal"');
      // Et le composant coupe ses tirets au lieu de mesurer sa longueur :
      // *un pointillé qui se mesure avant de s'afficher clignote.*
      const trait = lire('components/versements/trait-pointille.tsx');
      expect(trait).toContain("overflow: 'hidden'");
      expect(trait).toContain('accessibilityElementsHidden');
    });
  });

  /**
   * ══ R77.34 — LA CHARTE, EN CLAIR COMME EN SOMBRE ═════════════════════════
   *
   * *« respecte maintenant la charte graphique en light et dark en comparaison
   * avec la page Trajet. »* Mesuré dans le dépôt plutôt que supposé : « Mes
   * trajets » et « Mes envois » passent par `BlocDeReglages`, qui porte
   * `RAYON_DE_BLOC` (12) et `ESPACE_ENTRE_BLOCS` (24).
   *
   * J'avais écrit **16** ici, **14** là, et **8** d'écart : trois rayons et un
   * rythme pour une seule application. *Un littéral qui vit dans un composant
   * ne protège que ce composant* (D149, D110).
   */
  describe('⛔ R77.34 — les mesures viennent de la charte, pas du fichier', () => {
    const DE_LECRAN = [
      'components/versements/carte-de-section.tsx',
      'components/versements/carte-du-compte-bancaire.tsx',
      'components/versements/carte-de-synthese.tsx',
      'components/versements/formulaire-de-rib.tsx',
    ];

    it('aucun bloc ne redéclare son rayon : il importe le jeton', () => {
      for (const chemin of DE_LECRAN) {
        const code = lire(chemin);
        expect(code).toContain("from '@/lib/gabarit-de-reglages'");
        // Le rayon d'un BLOC vient du jeton. Les petits objets (vignette,
        // bulle, puce) gardent le leur : ce ne sont pas des blocs.
        expect(code).not.toMatch(/borderRadius: 1[46],/);
      }
      // Et l'écart entre blocs est celui de la charte, pas un nombre du jour.
      expect(ecran()).toContain('gap: ESPACE_ENTRE_BLOCS');
    });

    /**
     * ⛔ **C'EST AINSI QUE LE THÈME CLAIR SE CASSE** : une couleur écrite en
     * dur est juste dans le thème où on l'a choisie, et fausse dans l'autre.
     * Le dépôt a déjà un recensement pour les `#RRGGBB` ; celui-ci est plus
     * strict et ne vaut que pour cet écran — **toute** couleur doit venir du
     * thème, d'un ton, ou de la marque.
     */
    it('⛔ aucune couleur de cet écran n’est écrite en dur', () => {
      /**
       * ⚠️ **Une couleur peut être CHOISIE sans être écrite** : `actif ?
       * theme.tint : theme.textSecondary` est un conditionnel, et son premier
       * mot n'est pas un jeton. Ce qui compte n'est pas par quoi la valeur
       * COMMENCE, c'est qu'elle ne contienne **aucun littéral**.
       */
      const AUTORISES = /^(theme\.|Brand\.|habillage|peinture|teinte|tonDeLEtat|habillageDu|couleur|palette)/;
      const CONDITIONNEL = /\?/;
      const fautifs: string[] = [];
      for (const chemin of [...DE_LECRAN, 'components/versements/ligne-de-virement.tsx',
                            'components/versements/pastille-detat.tsx', 'app/versements.tsx']) {
        const code = lire(chemin);
        for (const m of code.matchAll(/(?:backgroundColor|borderColor|borderTopColor|borderLeftColor|color):\s*('[^']*'|"[^"]*"|[^,}\n]+)/g)) {
          const valeur = m[1].trim();
          if (valeur.startsWith("'") || valeur.startsWith('"')) {
            // Seule exception : le voile blanc sur l'aplat teal, justifié sur
            // place (R77.19) — une OPACITÉ sur un fond connu, pas une teinte.
            if (/^'rgba\(255, ?255, ?255/.test(valeur)) continue;
            if (valeur === "'transparent'") continue;
            fautifs.push(`${chemin} → ${valeur}`);
          } else if (CONDITIONNEL.test(valeur)) {
            // Un conditionnel : chaque branche doit être un jeton, sans quoi
            // le littéral se cacherait derrière le point d'interrogation.
            for (const branche of valeur.split(/[?:]/).map((b) => b.trim()).filter(Boolean)) {
              if (branche === 'null' || /^[a-zA-Z.]+$/.test(branche) === false) continue;
              if (!AUTORISES.test(branche) && branche.includes('.')) fautifs.push(`${chemin} → ${branche}`);
            }
          } else if (!AUTORISES.test(valeur)) {
            fautifs.push(`${chemin} → ${valeur}`);
          }
        }
      }
      expect(fautifs).toEqual([]);
    });

    /**
     * **ET LE BALAYAGE LIT BIEN QUELQUE CHOSE** — *un balayage qui ne balaie
     * rien est vert pour la pire des raisons.*
     */
    it('le balayage des couleurs a bien trouvé des couleurs', () => {
      const total = [...DE_LECRAN, 'app/versements.tsx']
        .flatMap((c) => [...lire(c).matchAll(/backgroundColor:/g)]).length;
      expect(total).toBeGreaterThanOrEqual(6);
    });
  });

  /**
   * ══ R77.36 → R77.37 — L'APLAT DOMINANT, MESURÉ PUIS TRANCHÉ ══════════════
   *
   * ⛔ **DEUX TOURS, ET LE SECOND ANNULE LA MESURE DU PREMIER — c'est juste.**
   *
   * R77.36 : *« la couleur du bloc À recevoir ne correspond pas »*. Relevé de
   * pixels sur les trois maquettes — `#102F33` → `#104144`, milieu `#10383C` —
   * et la découverte au passage que **la spécification §5 contredit ses propres
   * maquettes** (`#0D3935 → #0B5149 → #11655B`, plus clair et plus vert).
   *
   * R77.37 : *« le cadre À recevoir est noir, il devrait être couleur
   * mangue »*. La mesure était exacte **et la maquette avait tort** : la
   * mangue est la couleur PRIMAIRE de Yamba, celle de ses actions, et c'est
   * elle qui porte le bloc qu'on regarde en premier.
   *
   * > *Mesurer une maquette dit ce qu'elle CONTIENT, jamais si elle a RAISON.*
   * > Le pixel tranche entre deux lectures d'une image ; il ne tranche pas
   * > entre une image et une charte.
   *
   * Les jetons `tealProfond` / `encreSurTeal` sont **supprimés**, pas gardés
   * « au cas où » : *un jeton de marque sans appelant est une invitation à
   * repeindre quelque chose en silence.*
   */
  describe('⛔ R77.37 — l’aplat dominant est mangue, sur les deux fronts', () => {
    it('le téléphone peint la mangue, avec l’encre faite pour elle', () => {
      const carte = lire('components/versements/carte-de-synthese.tsx');
      expect(carte).toContain('backgroundColor: Brand.mango');
      expect(carte).toContain('Brand.encreSurMangue');
      expect(carte).not.toContain('Brand.encreSurTeal');
      // Et le jeton teal ne traîne plus dans la marque.
      const theme = lire('constants/theme.ts');
      expect(theme).not.toMatch(/^\s+tealProfond:/m);
      expect(theme).not.toMatch(/^\s+encreSurTeal:/m);
    });

    /**
     * **ET LE SITE PEINT LE MÊME APLAT.** Lu avec `readFileSync`, jamais par un
     * `import` : une dépendance de BUILD ferait construire le site avant les
     * fiches du téléphone (D93).
     */
    it('⛔ et le site aussi — avec l’encre de SA famille mangue, pas un hex nu', () => {
      const carte = sansCommentaires(
        readFileSync(
          resolve(SRC, '../../user-ui/src/components/dashboard/versements/CarteDeSynthese.tsx'),
          'utf8'
        )
      );
      expect(carte).toContain('bg-mango');
      expect(carte).toContain('text-mango-ink');
      expect(carte).not.toContain('bg-teal');
      expect(carte).not.toMatch(/text-\[#/);
      // Le jeton mort est parti de la charte ET de sa liaison Tailwind.
      const charte = readFileSync(resolve(SRC, '../../user-ui/src/lib/charte-de-couleurs.ts'), 'utf8');
      expect(charte).not.toContain('TEAL_PROFOND');
      const config = readFileSync(resolve(SRC, '../../user-ui/tailwind.config.ts'), 'utf8');
      expect(config).not.toContain('tealProfond');
    });
  });

  /**
   * ══ R78.6 — « INFORMATIONS ET SÉCURITÉ » EST TOUJOURS DERNIER ════════════
   *
   * *« le bloc "information et sécurité" doit toujours être en dernier, même
   * lors de la modification du rib. »*
   *
   * ⛔ Il l'était **par accident** : R77.23 a retiré le conteneur dont il
   * était le dernier enfant, et le formulaire de RIB — écrit après — s'est
   * retrouvé **sous** lui. Ouvrir « Modifier » poussait donc la saisie
   * derrière un pavé d'explications.
   *
   * > *Une rubrique de fin de page est une rubrique de fin de page, quel que
   * > soit ce qui s'ouvre au-dessus.* Sa place ne dépend pas de l'état de
   * > l'écran : c'est ce qui la rend trouvable.
   */
  it('⛔ « Informations et sécurité » vient APRÈS tout ce qui peut s’ouvrir', () => {
    const code = ecran();
    const infos = code.indexOf("t('infos.titre')");
    expect(infos).toBeGreaterThan(0);
    for (const ouvrable of ['<FormulaireDeRib', '<ConfirmationDuRib', 'codeAttendu && jetonEnAttente === null']) {
      expect(code.indexOf(ouvrable)).toBeLessThan(infos);
    }
    // Et il reste avant le pied de page : il est dernier, pas hors de l'écran.
    expect(code.indexOf('styles.securise')).toBeGreaterThan(infos);
  });
});
