/**
 * interlocuteur-de-la-notification.rules.ts — « l'autre partie », hors du contrôleur (D340).
 * ==========================================================================================
 * **Pur, zéro import.** La règle répond à une seule question : *de qui cette notification
 * parle-t-elle, vu par son destinataire ?*
 *
 * ── POURQUOI ELLE EST SORTIE DU CONTRÔLEUR, ET CE QUE ÇA A COÛTÉ DE L'Y LAISSER ─
 * Elle y vivait en fonction locale, et une fiche la « gardait » en vérifiant que le texte
 * `p.authorId` **figurait** dans le fichier. **Le contre-essai de D340 ne l'a pas fait rougir** :
 * neutraliser la branche (`if (false && …)`) laisse la chaîne en place, donc la fiche verte.
 *
 * *Vérifier qu'un appel est écrit ne dit pas qu'il commande quoi que ce soit* (D283 ⑤). Une
 * règle qu'on veut éprouver **sort** de l'endroit qui l'applique — c'est la frontière A223/A224
 * appliquée à un contrôleur Express.
 *
 * ── LES DEUX FORMES DE PAYLOAD, ET POURQUOI ELLES NE SE RESSEMBLENT PAS ─────
 * Un événement de DEAL porte `shipperId` / `carrierId` : deux côtés nommés. Un événement de FIL
 * DIRECT porte `authorId` / `recipientId` : deux personnes, aucun côté. *Un fil direct n'est pas
 * une `Conversation` sans deal* (D338) — jusque dans la façon de nommer ses participants.
 */

/** Ce qu'une charge utile peut porter comme identifiants de participants. */
export type ChargeAvecParticipants = {
  readonly shipperId?: unknown;
  readonly carrierId?: unknown;
  readonly authorId?: unknown;
};

/**
 * L'identifiant de l'AUTRE partie, vu par `lecteurId` — ou `null`.
 *
 * ⚠️ **L'auteur l'emporte quand il est là**, et c'est la discrimination : un payload qui porte
 * `authorId` vient d'un fil direct, et il n'a ni Expéditeur ni Voyageur. Lire `shipperId`
 * d'abord ne trouverait rien et rendrait `null` — *la notification annoncerait « Nouveau
 * message » de quelqu'un d'inconnu*, qui est le défaut D102 servi par le serveur et jeté par sa
 * propre projection.
 *
 * ⚠️ **Et `null` quand l'autre, c'est moi.** Un fil direct notifie son destinataire ; si le
 * payload nommait l'auteur comme étant le lecteur, l'interface afficherait « Nouveau message de
 * <moi-même> ». *Une donnée abîmée ne doit pas produire une phrase absurde, elle doit produire
 * une phrase générique.*
 */
export function autrePartie(charge: unknown, lecteurId: string | null | undefined): string | null {
  if (typeof charge !== "object" || charge === null) return null;
  if (typeof lecteurId !== "string" || lecteurId === "") return null;
  const p = charge as ChargeAvecParticipants;

  // ── un fil DIRECT : l'auteur, s'il n'est pas le lecteur
  if (typeof p.authorId === "string" && p.authorId !== "") {
    return p.authorId === lecteurId ? null : p.authorId;
  }

  // ── un DEAL : l'Expéditeur lit le Voyageur, le Voyageur lit l'Expéditeur
  const autre = p.carrierId === lecteurId ? p.shipperId : p.shipperId === lecteurId ? p.carrierId : null;
  return typeof autre === "string" && autre !== "" ? autre : null;
}
