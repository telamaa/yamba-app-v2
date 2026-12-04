/**
 * retraits-en-attente.ts — la fenêtre d'annulation SORT du composant (D175)
 * =========================================================================
 * **CE QUE LE PREMIER MÉCANISME FAISAIT, ET SES TROIS DÉFAUTS.** D174 avait
 * posé la bonne idée — *rien n'est détruit pendant la fenêtre, le serveur n'est
 * appelé qu'à sa fermeture* — mais l'avait écrite DANS le composant qui affiche
 * le bandeau : un `useState` pour l'annonce, un `useEffect` pour le minuteur.
 * Trois défauts en sont sortis, et ils n'ont qu'une cause.
 *
 * ① **Un deuxième retrait perdait le premier.** La clé de l'effet était
 *    l'annonce courante : retirer B pendant la fenêtre de A nettoyait le
 *    minuteur de A, dont l'écriture ne partait JAMAIS. A restait masqué à
 *    l'écran et intact en base.
 * ② **Quitter le segment perdait le retrait.** Les trois segments de l'écran
 *    Favoris sont rendus conditionnellement : changer de segment démonte,
 *    `clearTimeout` part avec le démontage, et le `DELETE` n'a jamais lieu.
 * ③ **La confirmation rechargeait l'écran**, qui repassait par son indicateur
 *    de chargement — huit secondes après le geste, sans que rien ne l'ait
 *    demandé, et le démontage qui s'ensuivait emportait les autres attentes.
 *
 * *Une règle écrite dans le composant qui s'en sert ne protège que lui* — la
 * leçon de D93 (`HeaderSkeleton`) et de D110 (`max-w-7xl`), pour la troisième
 * fois. Elle vit donc ici, hors de React, sur le modèle EXACT de
 * `favoris-state.ts` (D148 1A) : une mémoire de processus, des abonnés prévenus
 * à chaque écriture, lue par `useSyncExternalStore`.
 *
 * ── CE QUE CE MODULE GARANTIT ───────────────────────────────────────────────
 * - **Une échéance par retrait**, donc deux gestes ne se volent pas leur
 *   minuteur (①).
 * - **Le démontage CONFIRME au lieu d'abandonner** : quitter l'écran referme la
 *   fenêtre, il ne l'annule pas (②). *Le membre a demandé un retrait, pas une
 *   intention de retrait.*
 * - **Le rafraîchissement qui suit une confirmation est SILENCIEUX** : la liste
 *   est relue — il le faut, c'est ce qui permet d'ôter le masque sans faire
 *   réapparaître l'élément — mais l'écran ne repasse pas par son indicateur de
 *   chargement (③). *Ce n'était pas la relecture qui était fautive, c'était le
 *   spinner.*
 * - **Un refus du serveur fait REVENIR l'élément.** Une liste qui garde une
 *   ligne absente du serveur mentirait au prochain chargement.
 *
 * ── POURQUOI UNE MÉMOIRE DE PROCESSUS, ET PAS SEULEMENT UN VIDAGE ───────────
 * On pourrait croire qu'un vidage au démontage suffit et que l'état peut rester
 * local. Il ne suffit pas, pour deux raisons mesurables : **le `DELETE` vidé est
 * encore EN VOL** quand l'écran se recharge au focus (`useFocusEffect`, D148),
 * et la liste affichée est alors encore l'ancienne. La clé reste donc ici pour
 * masquer l'élément jusqu'à ce que l'écriture ET la relecture aient eu lieu —
 * sans quoi la carte réapparaît une seconde, ce qui est exactement le symptôme
 * qu'on répare.
 *
 * ── CE QUE CE MODULE N'EST PAS ──────────────────────────────────────────────
 * Ce n'est pas une file PERSISTÉE. Un retrait en attente meurt avec le
 * processus : l'app tuée pendant la fenêtre perd le retrait, et D174 l'assumait
 * déjà. Lui donner un domicile hors du processus (file sur disque, rejeu au
 * démarrage) serait une infrastructure pour huit secondes.
 *
 * **À la déconnexion, les attentes sont OUBLIÉES et non confirmées**, et ce
 * n'est pas un oubli de ma part : `signOut` fait `await logout()` AVANT
 * d'appeler le registre de nettoyage (`session-context.tsx`), donc le jeton est
 * déjà révoqué et toute confirmation répondrait 401. Le sens de cet échec est
 * le bon — l'alerte SURVIT, et le membre la retire à nouveau. En pratique le
 * cas est quasi inatteignable : se déconnecter demande de quitter l'écran
 * Favoris, ce qui vide déjà les attentes.
 */
import { useSyncExternalStore } from 'react';

import { enregistrerUnOubli } from '@/lib/nettoyage-de-session';
import {
  cleDuDernier,
  delaiRestantMs,
  type RetraitEnAttente,
} from '@/lib/retrait-annulable';

/**
 * Les deux domaines qui retirent localement d'abord. **Une union et non une
 * chaîne libre** : une faute de frappe sur un domaine donnerait un bandeau
 * muet, et `tsc` la refuse ici.
 *
 * Les Trajets n'y sont PAS, et c'est l'arbitrage D175 3A : leur cœur écrit au
 * geste depuis cinq écrans, leur annulation rétablit par le même chemin.
 */
export type Domaine = 'souhait' | 'voyageur';

type Entree = RetraitEnAttente & {
  readonly domaine: Domaine;
  readonly confirmer: () => Promise<void>;
  /** `null` dès que la fenêtre est refermée — par l'échéance ou par un vidage. */
  minuteur: ReturnType<typeof setTimeout> | null;
  /** Le serveur a été appelé : plus de bandeau, mais l'élément reste masqué. */
  confirme: boolean;
};

/**
 * Une `Map` : l'ordre d'insertion EST l'ordre des gestes, et c'est ce qui
 * désigne « le dernier retrait » dont parle le bandeau. Un objet ne garantirait
 * pas cet ordre pour des clés numériques — un identifiant Mongo ne l'est pas,
 * mais *on ne fonde pas un ordre sur la forme des clés qu'on reçoit*.
 */
const attentes = new Map<string, Entree>();

const abonnes = new Set<() => void>();
let version = 0;

function emettre(): void {
  version += 1;
  for (const abonne of abonnes) abonne();
}

function cle(domaine: Domaine, id: string): string {
  return `${domaine}:${id}`;
}

/** Les attentes d'un domaine, dans l'ordre des gestes. */
function duDomaine(domaine: Domaine): Entree[] {
  return [...attentes.values()].filter((e) => e.domaine === domaine);
}

export function subscribeRetraits(abonne: () => void): () => void {
  abonnes.add(abonne);
  return () => {
    abonnes.delete(abonne);
  };
}

export function versionDesRetraits(): number {
  return version;
}

/**
 * Pour les écrans de LISTE : la version, qui change à chaque écriture. Même
 * raison que `useVersionDesFavoris` — un écran qui montre vingt éléments ne
 * peut pas appeler vingt hooks, le nombre de hooks devant rester stable.
 */
export function useVersionDesRetraits(): number {
  return useSyncExternalStore(subscribeRetraits, versionDesRetraits, versionDesRetraits);
}

/**
 * Cet élément est-il retiré de l'écran ? Vrai tant que l'attente existe —
 * **pendant la fenêtre comme après la confirmation**, parce que le serveur peut
 * encore le servir le temps que l'écriture arrive (voir l'en-tête).
 *
 * Pure : elle n'écrit rien et ne s'abonne à rien. *Une fonction qui répond à
 * une question n'écrit jamais* (CQS, leçon D88).
 */
export function estRetire(domaine: Domaine, id: string): boolean {
  return attentes.has(cle(domaine, id));
}

/**
 * L'identifiant dont parle le bandeau : le dernier retrait **encore annulable**
 * de ce domaine. `null` referme le bandeau, sans qu'aucun code ne le lui dise.
 *
 * Les confirmés sont écartés AVANT d'en prendre le dernier : les prendre après
 * rendrait `null` alors qu'une attente plus ancienne est encore ouverte.
 */
export function idEnAttente(domaine: Domaine): string | null {
  const ouvertes = duDomaine(domaine).filter((e) => !e.confirme);
  const derniere = cleDuDernier(ouvertes);
  return derniere === null ? null : derniere.slice(`${domaine}:`.length);
}

/** Retire l'entrée et désarme son minuteur. Sans émettre : l'appelant décide. */
function retirerLEntree(entree: Entree): void {
  if (entree.minuteur !== null) clearTimeout(entree.minuteur);
  attentes.delete(entree.cle);
}

/**
 * Confirme une attente auprès du serveur.
 *
 * **L'ENTRÉE DISPARAÎT DANS LES DEUX CAS, POUR DEUX RAISONS OPPOSÉES, et c'est
 * la subtilité de ce module.**
 * - **Succès** : la confirmation s'engage à avoir rafraîchi la liste avant de
 *   rendre la main (voir `programmerUnRetrait`). Le masque n'a donc plus
 *   d'objet, et le GARDER serait un défaut réel : un Voyageur dé-suivi puis
 *   suivi à nouveau resterait invisible dans sa propre liste jusqu'au
 *   redémarrage de l'app.
 * - **Échec** : le serveur a refusé, l'élément **REVIENT**. Une liste qui garde
 *   une ligne absente du serveur mentirait au prochain chargement.
 *
 * *L'ordre compte* : on efface APRÈS que la confirmation a rendu la main, jamais
 * avant — effacer d'abord ferait réapparaître l'élément le temps de l'appel,
 * puisque la liste à l'écran est encore l'ancienne.
 *
 * **Le refus reste SILENCIEUX**, comme dans D174 : le retour de la carte est le
 * signal. C'est une limite nommée, pas un oubli — un message à la huitième
 * seconde serait un quatrième mécanisme dans un écran qui en porte déjà trois.
 */
async function confirmer(entree: Entree): Promise<void> {
  if (entree.confirme) return;
  // Le minuteur est désarmé AVANT d'être oublié : un vidage laisse sinon une
  // minuterie qui se réveille pour rien, invisible en production et bien
  // visible sous `jest.useFakeTimers`.
  if (entree.minuteur !== null) clearTimeout(entree.minuteur);
  entree.minuteur = null;
  // Plus de bandeau — l'écriture est partie, elle n'est plus annulable — mais
  // l'élément reste masqué le temps de l'aller-retour.
  entree.confirme = true;
  emettre();
  try {
    await entree.confirmer();
  } catch {
    /**
     * **LE REFUS EST SANS SUITE ICI, et ce `catch` vide n'est pas une
     * négligence : c'est un défaut trouvé par sa fiche.** Le premier jet
     * écrivait `finally`, qui nettoie l'état mais **ne ravale pas** le rejet.
     * Or cette fonction est appelée par un minuteur (`void confirmer(...)`) :
     * personne n'attend sa promesse, et le rejet devenait une « unhandled
     * promise rejection » à la huitième seconde, pour un simple hors-réseau.
     *
     * *Une promesse sans appelant n'a pas de recours* — la réponse au refus est
     * le RETOUR de l'élément, juste en dessous, et il n'y en a pas d'autre.
     */
  }
  attentes.delete(entree.cle);
  emettre();
}

/**
 * Le membre vient de retirer quelque chose. L'élément quitte l'écran
 * immédiatement ; le serveur sera appelé à la fermeture de la fenêtre.
 *
 * **Idempotent** : reprogrammer un retrait déjà en attente ne rouvre pas sa
 * fenêtre. Un double appui ne doit pas offrir deux annulations pour un geste.
 *
 * **CONTRAT DU RAPPEL, et il n'est pas évident** : `confirmerAuServeur` écrit
 * ET rafraîchit la liste avant de rendre la main. C'est lui qui connaît son
 * domaine — *le module connaît le mécanisme, l'appelant connaît sa liste* — et
 * c'est ce qui permet d'effacer le masque sans faire réapparaître l'élément.
 * Il ne doit PAS avaler ses erreurs d'écriture : c'est ainsi que l'élément
 * revient quand le serveur refuse.
 */
export function programmerUnRetrait(
  domaine: Domaine,
  id: string,
  confirmerAuServeur: () => Promise<void>
): void {
  const identifiant = cle(domaine, id);
  if (attentes.has(identifiant)) return;

  const entree: Entree = {
    cle: identifiant,
    posteA: Date.now(),
    domaine,
    confirmer: confirmerAuServeur,
    minuteur: null,
    confirme: false,
  };
  attentes.set(identifiant, entree);
  entree.minuteur = setTimeout(
    () => void confirmer(entree),
    delaiRestantMs(entree, Date.now())
  );
  emettre();
}

/**
 * « Annuler ». Défait le dernier retrait encore ouvert de ce domaine — rien de
 * plus : **un retrait confirmé n'est plus annulable**, et le bandeau qui le
 * proposait est déjà parti.
 */
export function annulerLeDernierRetrait(domaine: Domaine): void {
  const id = idEnAttente(domaine);
  if (id === null) return;
  const entree = attentes.get(cle(domaine, id));
  if (entree === undefined) return;
  retirerLEntree(entree);
  emettre();
}

/**
 * **LE VIDAGE : quitter l'écran REFERME la fenêtre, il ne l'annule pas.** Tout
 * ce qui attend dans ce domaine est confirmé tout de suite.
 *
 * C'est le contraire de ce que faisait un `clearTimeout` au démontage, et c'est
 * le sens qui compte : *le membre a demandé un retrait, pas une intention de
 * retrait.* Le bandeau, lui, part avec l'écran — on ne laisse pas une
 * annulation proposée pour un geste qu'on vient de rendre définitif.
 */
export function confirmerLesRetraits(domaine: Domaine): void {
  for (const entree of duDomaine(domaine)) {
    if (!entree.confirme) void confirmer(entree);
  }
}

/**
 * Tout oublier. À la déconnexion : **oublier, et non confirmer** — la raison
 * est dans l'en-tête (le jeton est déjà révoqué à cet instant).
 */
export function oublierTousLesRetraits(): void {
  if (attentes.size === 0) return;
  for (const entree of [...attentes.values()]) retirerLEntree(entree);
  emettre();
}

/**
 * Comme `favoris-state.ts` : l'inscription se fait au CHARGEMENT du module, pas
 * dans un composant — un module jamais importé n'a aucun état à vider.
 */
enregistrerUnOubli('retraits-en-attente', oublierTousLesRetraits);
