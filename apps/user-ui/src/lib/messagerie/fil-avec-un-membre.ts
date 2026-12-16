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
 * ── CE QUI A CHANGÉ EN R56.3, ET POURQUOI C'EST ÉCRIT ICI ───────────────────
 * Jusqu'à R56.2 ce module disait : *« il ne sait pas ouvrir un fil qui n'existe
 * pas : le modèle le lie à une réservation »*. **C'était vrai, et ça ne l'est
 * plus** — D338 a livré le fil direct, et #753 son serveur. Le paragraphe est
 * corrigé plutôt que laissé : *un commentaire qui décrit un monde disparu ment
 * avec l'autorité d'une règle.*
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
 * Le lien profond vers un fil **DIRECT**, et **il ne peut pas réemployer
 * `?conversation=`**.
 *
 * ⚠️ Ce paramètre-là porte un `bookingId` (piège mesuré en R56.1, conservé pour
 * ne pas casser les liens existants des notifications et des écrans de deal).
 * Y glisser un identifiant de `DirectThread` ferait chercher un deal qui
 * n'existe pas — *un paramètre mal nommé ne devient pas juste parce qu'on lui
 * confie une seconde signification*, c'est même l'inverse (D185).
 *
 * Le fil direct a donc son propre paramètre, et l'écran lit **les deux**.
 */
export function lienVersLeFilDirect(threadId: string): string {
  return `/dashboard/messages?direct=${threadId}`;
}

/**
 * Ce que le bouton doit faire, **nommé plutôt que déduit à l'écran**.
 *
 * Les quatre états sont exclusifs et couvrent tout, ce qui rend l'écran
 * incapable d'en inventer un cinquième :
 *
 *   · `connexion`    — le visiteur n'est pas connecté : la porte d'identité ;
 *   · `chargement`   — **on ne sait pas encore** quels fils existent ;
 *   · `ouvrir`       — un fil de DEAL existe : on y va ;
 *   · `ouvrirDirect` — aucun fil de deal : on en **ouvre un direct**, et c'est
 *     une **ACTION, pas un lien** — elle poste sur `/messages/direct`.
 *
 * ── `conditionne` A DISPARU, ET CE N'EST PAS UN OUBLI ───────────────────────
 * Il disait « la discussion s'ouvre dès qu'une demande est acceptée » — *la
 * vraie condition* au moment de R56.1, parce que le produit n'avait rien décidé
 * d'autre. **D338 a décidé**, et #753 l'a livré : la condition a cessé d'exister,
 * donc la phrase qui l'énonçait aussi. *Nommer ce que le produit n'a pas décidé
 * est juste ; continuer à le nommer après la décision est un second mensonge.*
 *
 * ── ET `chargement` EST APPARU, PARCE QUE LA CONFUSION COÛTE MAINTENANT ─────
 * Avant, une liste absente et une liste vide menaient au MÊME écran : le bouton
 * inerte. **Elles mènent désormais à deux destinations différentes** — le fil du
 * deal, ou un fil direct tout neuf. Cliquer pendant le chargement ouvrirait donc
 * un fil direct avec quelqu'un dont on a déjà le fil de deal : *« je ne sais pas
 * encore » n'est pas « il n'y en a pas »*, et ce module l'écrivait déjà pour
 * `filAvecUnMembre` sans en tirer d'état.
 *
 * ── ET `ouvrir` PORTE UN IDENTIFIANT, PLUS UN LIEN (R56.4) ──────────────────
 * Jusqu'au 16/12 cet état rendait `lien: string`, c'est-à-dire
 * `/dashboard/messages?conversation=…` — **une route du SITE**. Le téléphone
 * navigue par `expo-router` : il aurait dû redécouper le `bookingId` dans une
 * chaîne que ce module venait de composer, ou se passer de ces quatre états et
 * en inventer un cinquième.
 *
 * *Un module pur décide ; l'écran navigue.* L'état porte donc le `bookingId`, et
 * chaque front en fait son adresse — `lienVersLeFil` sur le site, un `push` sur
 * le téléphone. C'est ce qui rend ce fichier **partageable à l'octet** au lieu
 * d'être partageable en apparence.
 */
export type EtatDuBoutonDeDiscussion =
  | { readonly quoi: "connexion" }
  | { readonly quoi: "chargement" }
  | { readonly quoi: "ouvrir"; readonly bookingId: string }
  | { readonly quoi: "ouvrirDirect"; readonly membreId: string };

export function etatDuBoutonDeDiscussion(
  connecte: boolean,
  fils: readonly FilConnu[] | null | undefined,
  membreId: string | null | undefined,
): EtatDuBoutonDeDiscussion {
  if (!connecte) return { quoi: "connexion" };
  // Un membre sans identifiant n'est appariable ni ouvrable : on attend plutôt
  // que de proposer un geste qui échouerait.
  if (typeof membreId !== "string" || membreId.trim() === "") return { quoi: "chargement" };
  if (!Array.isArray(fils)) return { quoi: "chargement" };
  const fil = filAvecUnMembre(fils, membreId);
  return fil === null ? { quoi: "ouvrirDirect", membreId } : { quoi: "ouvrir", bookingId: fil };
}
