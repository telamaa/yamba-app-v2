/**
 * capacite-restante.ts — ce qu'il reste de place, et ce qu'on en dit (R41.3)
 * ===========================================================================
 * **Pur, zéro import.** Ce fichier est **dupliqué à l'octet près** dans
 * `apps/user-ui/src/lib/` et `apps/mobile/src/lib/`, et une fiche compare les
 * deux copies. **Sixième du dépôt sous ce régime**, après `pricing-example.ts`,
 * `search-facets.ts`, `parcel-weight.ts`, `price-gauge.ts` et
 * `bag-products.ts`, et pour la même raison : *deux fronts ne peuvent pas
 * s'accorder sur un calcul qu'aucun des deux ne nomme.* Il n'importe RIEN — un
 * `import` par-dessus la frontière des projets est une dépendance de BUILD
 * (D93).
 *
 * ⚠️ **À NE PAS CONFONDRE AVEC `capacite-bornee`** (R14.1), qui vise les bornes
 * que le Voyageur peut DÉCLARER à la création d'un trajet (min / max du
 * contrat). Ici il s'agit de ce qu'il RESTE après les réservations. Deux
 * concepts, deux mots français distincts — et la précision est écrite parce que
 * *deux noms voisins sur deux mécanismes différents durent plus longtemps que
 * les deux fichiers* (D276 ②).
 *
 * ── LE SOUSTRACTEUR N'EST PAS LE POIDS SAISI, C'EST LE POIDS FACTURÉ ────────
 * La demande écrivait : *« l'affichage = `remainingKg` serveur − poids que je
 * suis en train de saisir »*. **C'est faux d'un cran, et le code avait déjà
 * raison.** Depuis **D81**, la capacité se décompte sur le poids **FACTURÉ** —
 * `max(poids réel, plancher du trajet, minimum de la taille)` : un colis
 * « demi-valise » d'1 kg réserve **6 kg**, parce que c'est la place qu'il prend.
 *
 * Soustraire le poids SAISI annoncerait donc **plus de place qu'il n'en reste**,
 * et l'écart grandit précisément sur les colis volumineux — ceux où la place
 * manque. *Un affichage qui se trompe dans le sens rassurant est pire qu'un
 * affichage absent.*
 *
 * ── CE QUE « RESTE » VEUT DIRE, ET POUR QUI ─────────────────────────────────
 * `remainingKg` vient du **serveur** et tient déjà compte des demandes créées
 * par d'autres (CAP-01 : les kilos sont réservés **dès PENDING**). Une saisie en
 * cours chez quelqu'un d'autre ne réserve **rien** : elle n'existe nulle part
 * tant que sa demande n'est pas créée. Il n'y a donc aucun verrou à poser côté
 * client — *le seul instant qui compte est l'envoi, et le serveur y revérifie
 * atomiquement.*
 */

/** Ce qu'il reste à annoncer, une fois le colis en cours de saisie déduit. */
export function placeAnnoncee(remainingKg: number | null, billableKg: number): number | null {
  if (typeof remainingKg !== "number" || !Number.isFinite(remainingKg)) return null;
  const consomme = Number.isFinite(billableKg) ? Math.max(0, billableKg) : 0;
  // Jamais négatif : « −3 kg restants » ne veut rien dire. Le dépassement se dit
  // par le refus du champ, pas par un nombre impossible.
  return Math.max(0, Math.round((remainingKg - consomme) * 10) / 10);
}

/**
 * **CE QUI A CHANGÉ PENDANT QUE L'ÉCRAN ÉTAIT OUVERT.**
 *
 * La demande veut qu'« *si elle a baissé entre-temps, j'en sois informé avec un
 * message clair* ». Deux faits distincts, et les confondre produirait soit du
 * bruit, soit un silence :
 *
 *   • **elle a baissé** — information, pas alarme : quelqu'un a réservé pendant
 *     que je remplissais le formulaire. Si mon colis tient encore, me le dire
 *     suffit ;
 *   • **elle a baissé ET mon colis ne tient plus** — là il faut agir, et l'écran
 *     doit proposer quoi faire (réduire le poids, choisir un autre trajet).
 *
 * *Un message qui ne distingue pas « c'est arrivé » de « ça te concerne »
 * apprend à l'utilisateur à ne plus le lire.*
 */
export type ChangementDeCapacite = {
  /** La place a diminué depuis l'ouverture de l'écran. */
  aBaisse: boolean;
  /** De combien de kilos, arrondi au dixième. 0 si elle n'a pas baissé. */
  perduKg: number;
  /** Le colis en cours ne tient plus : c'est le cas qui demande une action. */
  neTientPlus: boolean;
};

export function changementDeCapacite(
  ouvertureKg: number | null,
  actuelKg: number | null,
  billableKg: number
): ChangementDeCapacite {
  const rien: ChangementDeCapacite = { aBaisse: false, perduKg: 0, neTientPlus: false };
  if (typeof ouvertureKg !== "number" || !Number.isFinite(ouvertureKg)) return rien;
  if (typeof actuelKg !== "number" || !Number.isFinite(actuelKg)) return rien;

  const perduKg = Math.round((ouvertureKg - actuelKg) * 10) / 10;
  const besoin = Number.isFinite(billableKg) ? Math.max(0, billableKg) : 0;
  // **Une tolérance d'un dixième, et sa raison** : les kilos facturés sont des
  // flottants (2,3 kg de plancher, 0,5 kg de pas), donc une égalité stricte
  // ferait clignoter un avertissement pour un arrondi. *Un seuil sans raison
  // écrite est un nombre magique ; avec sa raison, c'est une décision.*
  const aBaisse = perduKg > 0.1;
  return {
    aBaisse,
    perduKg: aBaisse ? perduKg : 0,
    // Le refus se mesure sur la place ACTUELLE, qu'elle ait baissé ou non :
    // un colis trop lourd dès le départ n'est pas « une baisse ».
    neTientPlus: besoin > actuelKg + 1e-9,
  };
}
