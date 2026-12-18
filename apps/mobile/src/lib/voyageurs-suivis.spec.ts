/**
 * voyageurs-suivis.spec.ts — la page Voyageurs, enfin agissante (D174)
 * =====================================================================
 * Retour de recette : *« La page Voyageurs doit se comporter comme la page
 * Trajets des favoris […] Ajoute une action pour ne plus suivre un voyageur
 * […] Un appui sur un voyageur ouvre sa page publique. »*
 *
 * **Tout ce qu'il fallait existait déjà, et rien n'était branché** :
 * `publicSlug` dans le type servi, `DELETE /users/:slug/follow` au serveur,
 * `suivreLeVoyageur` dans le client, et l'écran `app/user/[slug].tsx` depuis
 * D141. *Une liste qu'on sait lire et pas agir est une promesse à sens unique*
 * — la phrase que D141 avait écrite pour le bouton « suivre », et qui valait
 * encore pour le reste.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { FENETRE_DANNULATION_MS } from '@/lib/retrait-annulable';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

const brut = (racine: string, c: string): string => readFileSync(join(racine, c), 'utf8');
/** Le code sans commentaires — onzième leçon du dépôt, appliquée d'emblée. */
const code = (racine: string, c: string): string =>
  sansCommentaires(brut(racine, c));

/** Le seul segment « Voyageurs », isolé — pas le fichier entier. */
const segment = (): string => {
  const f = code(MOBILE, 'src/app/(tabs)/favorites.tsx');
  const d = f.indexOf('function CarriersSegment');
  expect(d).toBeGreaterThan(0);
  return f.slice(d);
};

describe('① la carte est enfin TOUCHABLE, et son commentaire périmé a disparu', () => {
  it('un toucher ouvre le profil public natif', () => {
    /**
     * Le commentaire d'origine disait : « la fiche profil public n'existe pas
     * encore dans l'app : la carte INFORME sans naviguer […] elle deviendra
     * touchable avec son lot ». L'écran existe depuis D141 — *un commentaire qui
     * promet une suite doit être relu quand la suite arrive.*
     */
    expect(segment()).toContain('router.push(`/user/${user.publicSlug}`)');
  });

  it('et le commentaire qui disait le contraire n’est plus là', () => {
    const f = brut(MOBILE, 'src/app/(tabs)/favorites.tsx');
    expect(f).not.toContain("La fiche profil public n'existe pas encore dans l'app");
  });

  it('le chemin est celui que le serveur sert, pas un identifiant interne', () => {
    // `publicSlug` et non `user.id` : le slug est la clé publique (format
    // `/u/{slug}` sur le site), et l'identifiant interne ne doit pas voyager.
    const s = segment();
    expect(s).toContain('user.publicSlug');
    expect(s).not.toContain('router.push(`/user/${user.id}`)');
  });

  it('un appui LONG ouvre le menu, et le toucher reste la navigation', () => {
    /**
     * Deux gestes, deux intentions, et le plus courant est le plus simple.
     * `Alert` avec une option `destructive` est le motif du dépôt
     * (`securite.tsx`, `trips/mine.tsx`) — ici il sert à DÉCOUVRIR l'action,
     * que rien d'autre ne rendrait visible sur une carte dont le toucher
     * navigue.
     */
    const s = segment();
    expect(s).toContain('onLongPress={() => ouvrirLeMenu(');
    expect(s).toContain("style: 'destructive'");
  });

  it('la carte porte un indice d’accessibilité qui dit les DEUX gestes', () => {
    // Un appui long est invisible : sans indice, un lecteur d'écran ne le
    // découvre jamais.
    const s = segment();
    expect(s).toContain("accessibilityHint={t('carriers.hint')}");
    for (const langue of ['fr', 'en']) {
      const d = JSON.parse(brut(MOBILE, `messages/${langue}/favorites.json`)) as {
        carriers: Record<string, string>;
      };
      expect(d.carriers.hint?.length ?? 0).toBeGreaterThan(20);
    }
  });
});

describe('② le retrait est LOCAL d’abord, et le serveur n’est appelé qu’à la fin', () => {
  it('le geste CONFIE le retrait à la file, il ne le tient pas lui-même', () => {
    /**
     * **L'arbitrage du lot.** Un « ne plus suivre » suivi d'une annulation
     * ferait deux écritures serveur pour un geste que le membre regrette
     * aussitôt — et la seconde pourrait échouer, laissant le membre délié de
     * quelqu'un qu'il voulait garder.
     *
     * **D175 — CETTE FICHE A CHANGÉ DE FORME, PAS DE SENS.** Elle exigeait
     * `setRetires(` dans le menu, c'est-à-dire **un état local** : elle épinglait
     * l'implémentation, et cette implémentation perdait des écritures (un
     * deuxième retrait volait le minuteur du premier ; changer de segment
     * emportait l'attente). Ce qu'elle voulait dire — *le geste n'écrit pas* —
     * est vérifié par le COMPORTEMENT dans `retraits-en-attente.spec.ts`, où la
     * règle vit désormais. *Une fiche épingle ce qui survit à un changement
     * d'avis* (D98).
     */
    const s = segment();
    const menu = s.slice(s.indexOf('const ouvrirLeMenu'), s.indexOf('const restants'));
    expect(menu.length).toBeGreaterThan(200);
    expect(menu).toContain("programmerUnRetrait('voyageur'");
  });

  it('le serveur est appelé à la FERMETURE de la fenêtre, et le segment ne tient AUCUNE horloge', () => {
    const s = segment();
    expect(s).toContain('suivreLeVoyageur(slug, false)');
    // **Plus aucun minuteur dans l'écran** — ni en dur, ni avec la constante :
    // une fenêtre tenue par le composant qui l'affiche meurt avec lui, et
    // l'écriture meurt avec elle. C'est l'exigence, et elle est plus forte que
    // la précédente (qui demandait seulement l'absence d'un délai en dur).
    expect(s).not.toContain('setTimeout');
  });

  it('quitter le segment CONFIRME ce qui attend, au lieu de l’abandonner', () => {
    /**
     * Le défaut ③ de D175 : les trois segments sont rendus conditionnellement,
     * donc changer de segment démonte — et un `clearTimeout` au démontage
     * annulait une écriture que le membre avait demandée.
     *
     * *Le membre a demandé un retrait, pas une intention de retrait.*
     */
    const s = segment();
    expect(s).toContain("confirmerLesRetraits('voyageur')");
  });

  it('un refus du serveur fait REVENIR la carte', () => {
    /**
     * Une liste qui garde une ligne absente du serveur mentirait au prochain
     * chargement. *Le serveur reste seul juge* (RG-MOB-1).
     *
     * **La règle a déménagé avec le mécanisme** : c'est la file qui efface
     * l'attente quand l'écriture échoue, et `retraits-en-attente.spec.ts`
     * l'éprouve en faisant échouer un vrai rappel. Ce qui reste à vérifier ICI
     * est le contrat de l'appelant : *il ne doit pas avaler son erreur
     * d'écriture*, sans quoi la file croirait à un succès.
     */
    const s = segment();
    const rappel = s.slice(
      s.indexOf("programmerUnRetrait('voyageur'"),
      s.indexOf('const restants')
    );
    expect(rappel.length).toBeGreaterThan(80);
    // La relecture, elle, peut échouer sans conséquence : une lecture ratée ne
    // doit pas faire revenir un Voyageur réellement dé-suivi.
    expect(rappel).toContain('onChangedAction().catch');
    // Mais l'écriture n'est PAS protégée : son échec doit remonter à la file.
    expect(rappel).not.toMatch(/suivreLeVoyageur\([^)]*\)[^;]*\.catch/);
  });

  it('la fenêtre est celle des favoris, pas une seconde', () => {
    // Deux fenêtres d'annulation différentes dans le même produit seraient deux
    // produits (D110).
    expect(FENETRE_DANNULATION_MS).toBe(8_000);
  });
});

describe('③ le bandeau survit à l’état vide, comme pour les favoris', () => {
  it('il est rendu dans les DEUX sorties du segment', () => {
    /**
     * Se délier du DERNIER Voyageur suivi fait basculer l'écran en état vide :
     * si le bandeau n'y était pas, ce geste ôterait du même coup le moyen de
     * l'annuler. C'est la règle que D171 a posée pour les favoris, appliquée
     * ici — *un mécanisme partagé posé une fois sert les lots suivants.*
     */
    expect(segment().match(/<BandeauDannulation/g)?.length).toBe(2);
  });

  it('l’état vide se juge sur ce qui RESTE', () => {
    const s = segment();
    expect(s).toContain('if (restants.length === 0)');
    expect(s).not.toContain('if (carriers.length === 0)');
  });
});

describe('④ le SITE fait la même chose, et sa confirmation a disparu', () => {
  const carte = () => code(WEB, 'src/components/following/FollowedTripperCard.tsx');
  const hook = () => code(WEB, 'src/hooks/useFollowMutations.ts');

  it('la confirmation à deux clics est retirée', () => {
    /**
     * Elle demandait deux clics pour un geste désormais annulable pendant huit
     * secondes : *demander deux fois une chose réversible est une friction sans
     * objet.* Même arbitrage que D171 sur les favoris.
     */
    const c = carte();
    expect(c).not.toContain('confirmingUnfollow');
    expect(c).not.toContain('setTimeout(() => setConfirmingUnfollow');
  });

  it('le toast d’annulation est levé DANS LE HOOK, pas dans la carte', () => {
    /**
     * **ANO-WEB-31, déjà mesuré pour le toast de succès** : la carte est
     * démontée par le retrait optimiste AVANT la réponse, donc un rappel passé
     * à `mutate` ne serait jamais appelé. L'annulation subit la même contrainte
     * — et elle est pire à manquer qu'un simple accusé.
     */
    const h = hook();
    expect(h).toContain('toast(messages.retire');
    expect(h).toContain('duration: FENETRE_DANNULATION_MS');
    expect(h).toContain('label: messages.annuler');
  });

  it('les libellés sont PASSÉS au hook, jamais lus par lui', () => {
    // Un hook qui appellerait `useTranslations` imposerait son espace de noms à
    // tous ses appelants. *L'appelant connaît sa langue ; le hook connaît son
    // mécanisme.*
    expect(hook()).not.toContain('useTranslations');
    expect(carte()).toContain('messages: { retire: t("unfollowed"), annuler: t("cancel") }');
  });

  it('l’annulation RE-SUIT par la même route, et rend l’état d’AVANT', () => {
    /**
     * `notifyNextTrip` valait peut-être `false` : le remettre à son défaut
     * changerait un réglage au passage. *Une annulation qui change un réglage
     * au passage n'est pas une annulation.*
     */
    const h = hook();
    expect(h).toContain('resuivre({ slug, notifyNextTrip: notifyAvant })');
    expect(h).toContain('notifyAvant =');
  });

  it('et il n’y a plus de toast de SUCCÈS — ni sa clé', () => {
    /**
     * « Tu ne suis plus ce Voyageur » n'apprend rien : la carte a disparu. Ce
     * qui manquait est le moyen de se corriger. Les deux clés devenues
     * orphelines (`unfollowSuccess`, `confirmUnfollow`) sont RETIRÉES — *une clé
     * qu'aucun écran ne lit est du texte mort* (le recensement de D125 2B).
     */
    expect(carte()).not.toContain('toast.success(t("unfollowSuccess"))');
    for (const langue of ['fr', 'en']) {
      const d = JSON.parse(brut(WEB, `messages/${langue}/following.json`)) as {
        card: Record<string, string>;
      };
      expect(d.card.unfollowSuccess).toBeUndefined();
      expect(d.card.confirmUnfollow).toBeUndefined();
    }
  });

  it('les libellés sont les MÊMES des deux côtés', () => {
    const mob = JSON.parse(brut(MOBILE, 'messages/fr/favorites.json')) as {
      carriers: Record<string, string>;
    };
    /**
     * **Le site range ces libellés dans un DOMAINE à part** (`following.json`),
     * le téléphone dans `favorites.json` sous `carriers` — parce que le site a
     * une page dédiée là où l'app a un segment. *Deux rangements, un seul
     * texte* : c'est cette fiche qui l'assure.
     *
     * Un premier jet avait posé les clés dans `favorites.json` côté site, où la
     * carte ne les lit pas : **le contrôle i18n de la CI l'a dit**, par sa règle
     * « toute clé littérale utilisée dans les sources existe ».
     */
    const web = JSON.parse(brut(WEB, 'messages/fr/following.json')) as {
      card: Record<string, string>;
    };
    expect(web.card.unfollowed).toBe(mob.carriers.unfollowed);
    expect(web.card.unfollow).toBe(mob.carriers.unfollow);
  });
});
