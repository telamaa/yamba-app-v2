/**
 * fil-avec-un-membre.ts — retrouver le fil ouvert avec quelqu'un (R56.1).
 * ========================================================================
 * **Pur, zéro import** : frontière A224.
 *
 * ── LE DÉFAUT QU'IL CORRIGE ─────────────────────────────────────────────────
 * Le bouton « Discuter avec X » de la fiche d'un trajet portait **`disabled` en
 * dur, sans aucune condition**, et un badge « Bientôt disponible ». *Une mention
 * « bientôt » qui survit à la livraison de ce qu'elle annonce devient un
 * mensonge* — la messagerie existe depuis le chantier F (D61).
 *
 * ── CE QUE CE MODULE SAIT, ET CE QU'IL NE SAIT PAS ──────────────────────────
 * Il répond à **une** question : *ai-je déjà un fil avec ce membre ?* La liste des
 * conversations porte déjà `counterpart.id` — aucune route nouvelle n'est
 * nécessaire, et *une question à laquelle le contrat répond déjà ne mérite pas
 * un appel de plus* (D326).
 *
 * Il ne sait **pas** ouvrir un fil qui n'existe pas : le modèle le lie à une
 * réservation (`Conversation.bookingId`, requis et unique). C'est une décision
 * d'architecture, proposée au registre plutôt qu'écrite en silence.
 */

/**
 * Le strict nécessaire d'un fil pour répondre à la question.
 *
 * ⚠️ **On apparie sur `bookingId`, PAS sur `id`, et c'est D124** : *« un fil
 * EXISTE dès que le deal atteint l'un des six statuts ouverts ; sa ligne en base
 * n'est écrite qu'à la première ouverture »*. Un fil jamais ouvert se présente
 * donc **sans identifiant de conversation** — s'y fier ferait annoncer
 * « indisponible » pour un fil parfaitement ouvrable. *« Pas encore matérialisé »
 * n'est pas « inexistant ».*
 *
 * `bookingId`, lui, est **toujours présent** : c'est par lui que les clients
 * ouvrent un fil, et c'est ce que la liste du site emploie déjà
 * (`onSelectAction(c.bookingId)`).
 */
export type FilConnu = {
  readonly bookingId: string;
  readonly counterpart: { readonly id: string };
};

/**
 * L'identifiant du fil ouvert avec ce membre, ou `null`.
 *
 * ⚠️ **Trois refus, et ils comptent** : une liste absente n'est pas une liste
 * vide (*« je ne sais pas encore » n'est pas « il n'y en a pas »* — le piège du
 * `null` payé six fois par ce dépôt, et ici il ferait afficher la mauvaise
 * phrase pendant le chargement) ; un membre sans identifiant ne peut apparier
 * personne ; et une entrée malformée est ignorée plutôt que de faire tomber la
 * fiche d'un trajet.
 */
export function filAvecUnMembre(
  fils: readonly FilConnu[] | null | undefined,
  membreId: string | null | undefined,
): string | null {
  if (!Array.isArray(fils) || typeof membreId !== "string" || membreId.trim() === "") {
    return null;
  }
  const trouve = fils.find(
    (fil) =>
      fil !== null &&
      typeof fil === "object" &&
      typeof fil.bookingId === "string" &&
      fil.bookingId !== "" &&
      fil.counterpart?.id === membreId,
  );
  return trouve?.bookingId ?? null;
}

/**
 * Le lien profond du site vers un fil — **la forme établie par ANO-WEB-06**,
 * celle que les notifications emploient déjà. *Deux façons d'ouvrir le même fil
 * divergent* (D110).
 *
 * ⚠️ **Le paramètre s'appelle `conversation` et porte un `bookingId`.** Mesuré
 * dans `sections/Messages.tsx` : la valeur alimente `selectedId`, que l'écran
 * remplit par ailleurs avec `data.items[0].bookingId`. *Un paramètre mal nommé
 * ne devient pas juste parce qu'on le recopie* — le nom est conservé pour ne pas
 * casser les liens existants (notifications, écrans de deal), et le piège est
 * écrit ici plutôt que redécouvert.
 */
export function lienVersLeFil(bookingId: string): string {
  return `/dashboard/messages?conversation=${bookingId}`;
}

/**
 * Ce que le bouton doit faire, **nommé plutôt que déduit à l'écran**.
 *
 * Les trois états sont exclusifs et couvrent tout, ce qui rend l'écran
 * incapable d'inventer un quatrième cas :
 *
 *   · `connexion` — le visiteur n'est pas connecté : la porte d'identité ;
 *   · `ouvrir`    — un fil existe : on y va ;
 *   · `conditionne` — pas de fil : **on dit la vraie condition**, et surtout pas
 *     « bientôt ». *Une indisponibilité qu'on explique se comprend ; une
 *     indisponibilité qu'on date faussement se reproche.*
 */
export type EtatDuBoutonDeDiscussion =
  | { readonly quoi: "connexion" }
  | { readonly quoi: "ouvrir"; readonly lien: string }
  | { readonly quoi: "conditionne" };

export function etatDuBoutonDeDiscussion(
  connecte: boolean,
  fils: readonly FilConnu[] | null | undefined,
  membreId: string | null | undefined,
): EtatDuBoutonDeDiscussion {
  if (!connecte) return { quoi: "connexion" };
  const fil = filAvecUnMembre(fils, membreId);
  return fil === null ? { quoi: "conditionne" } : { quoi: "ouvrir", lien: lienVersLeFil(fil) };
}
