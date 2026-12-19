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
    // Et il tourne de 90°, comme l'accordéon du dépôt — 180° renverrait le
    // chevron vers la gauche, ce qui ne veut rien dire.
    expect(code).toContain("outputRange: ['0deg', '90deg']");

    // La même règle sur l'accordéon générique, pour que les deux ne divergent
    // pas : *deux composants qui dessinent le même geste le dessinent pareil.*
    expect(lire('components/ui/accordeon.tsx')).toContain("nom=\"chevron-avant\"");
  });

  /**
   * ⛔ **② « AUCUN EN COURS » ÉTAIT ÉCRIT DEUX FOIS, L'UN SOUS L'AUTRE.**
   *
   * Le résumé à droite du titre (`suivi.resume` au pluriel zéro) disait
   * « aucun en cours », et la ligne juste dessous (`suivi.vide`) disait
   * « Aucun virement en cours. ». C'est le défaut de D376 — *je comptais les
   * appels d'UNE clé, pas deux clés qui disent la même chose.*
   *
   * Le résumé ne s'affiche donc que lorsqu'il compte quelque chose.
   */
  it('⛔ le compte à droite du titre ne s’affiche que s’il compte quelque chose', () => {
    const code = ecran();
    const i = code.indexOf("t('suivi.titre')");
    expect(i).toBeGreaterThan(0);
    const bloc = code.slice(i, code.indexOf("t('suivi.vide')", i));
    expect(bloc).toContain('actifs.length > 0');
  });

  /**
   * ⛔ **③ ZÉRO ÉTAIT DIT TROIS FOIS DANS LA CARTE DOMINANTE.**
   *
   * « À recevoir », « 0,00 € », « Rien à recevoir pour l'instant. », puis
   * « En cours 0,00 € | À venir 0,00 € ». *La décomposition d'un vide est un
   * vide en trois morceaux*, dans un écran dont la recette reproche le
   * trop-plein de texte depuis deux tours.
   *
   * La phrase d'explication reste — elle, elle apprend quelque chose : ce que
   * « à recevoir » recouvre. La décomposition s'efface quand il n'y a rien à
   * décomposer, et c'est `laSyntheseEstVide` qui le dit : la règle pure
   * existait déjà et **plus rien ne l'appliquait** — *une règle que personne
   * n'applique est un commentaire* (le revers de D110).
   */
  it('⛔ la carte dominante ne décompose pas un vide, et n’a qu’une phrase', () => {
    const code = synthese();
    expect(code).toContain('laSyntheseEstVide(synthese) ? null : (');
    // Une seule phrase sous le montant : l'explication, à zéro comme ailleurs.
    expect(code).toContain('{mots.explication}');
    expect(code).not.toContain('vide');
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
});
