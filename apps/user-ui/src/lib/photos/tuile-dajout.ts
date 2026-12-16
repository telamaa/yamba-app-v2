/**
 * tuile-dajout.ts — les nombres de la tuile d'ajout de photo, et ils sont PURS (R48.2).
 * =======================================================================================
 * Le jumeau de `apps/mobile/src/lib/tuile-de-photo.ts` (R48.1 / D337), et il
 * existe pour la même raison, payée pour la **cinquième** fois dans ce dépôt :
 * une fiche de ce harnais **ne peut pas charger** `components/ui/TuileDAjoutDePhoto.tsx`,
 * qui tire `lucide-react`.
 *
 * *Quand une fiche ne peut pas charger ton code, elle te dit où est la frontière :
 * déplace le code, pas la frontière* (A223, puis D102, D105, D337).
 *
 * ── CE QUE CE MODULE NE DÉCLARE PAS, ET C'EST VOLONTAIRE ────────────────────
 * **Pas de 44.** Le plancher tactile de la maison a déjà un domicile,
 * `lib/boutons/cible-tactile.ts` (R40.5 / D316), et ce fichier l'IMPORTE. Y
 * recopier le nombre serait commettre, dans le lot qui supprime cinq copies
 * d'une tuile, une sixième copie d'une constante. *Une source de vérité qu'on
 * n'importe pas est un commentaire* (D110) — et une qu'on recopie est pire.
 */
import { CIBLE_DE_LA_MAISON_PX } from "@/lib/boutons/cible-tactile";

/**
 * Le rayon de la tuile, **en pixels**, et il vient du téléphone.
 *
 * La feuille native pose `borderRadius: 12`. `rounded-xl` vaut `0.75rem`, soit
 * **12 px** à la racine de 16 — `rounded-lg` en vaut 8, et c'est ce que deux des
 * cinq surfaces portaient. *Deux fronts ne se mettent d'accord que sur des
 * nombres, jamais sur des adjectifs* : la fiche lit le 12 dans le fichier natif.
 */
export const RAYON_DE_LA_TUILE_PX = 12;

/** La classe Tailwind qui vaut ce rayon. Une seule, et la fiche l'épingle. */
export const CLASSE_DU_RAYON = "rounded-xl";

/**
 * Le côté de la tuile en régime `vignette` : 64 px, parce que les vignettes de
 * « Ma version » en font 64 (`h-16 w-16`) et qu'*une grille dont un élément n'a
 * pas la taille des autres boite*.
 */
export const COTE_DE_LA_VIGNETTE_PX = 64;

/**
 * Les cinq surfaces du site qui ajoutent une photo **de colis**, par chemin
 * relatif à `apps/user-ui/src`.
 *
 * La liste est écrite plutôt que devinée par balayage : *un balayage qui
 * découvre lui-même son périmètre ne peut pas signaler une surface MANQUANTE* —
 * il la compterait comme absente du problème. Une sixième surface qui ajoute une
 * photo devra donc être ajoutée ici, et la fiche exige que chaque entrée existe.
 */
export const SURFACES_QUI_AJOUTENT_UNE_PHOTO: readonly string[] = [
  "components/booking/BookingFormUi.tsx",
  "components/booking/booking-tracker/views/report/ReportPhotosBlock.tsx",
  "components/carrier/deal/views/deliver/DeliverPhotosBlock.tsx",
  "components/carrier/deal/views/pickup/PickupPhotosGrid.tsx",
  "components/carrier/deal/views/settled/DisputeStatementCard.tsx",
];

/**
 * Les surfaces qui portent une bordure pointillée **sans** être une tuile
 * d'ajout de photo, et leur raison.
 *
 * Même forme que le recensement d'A224 lot 5 : *une exception sans raison est
 * une omission déguisée*, donc la fiche exige que la raison dépasse vingt
 * caractères, et **rougit si le fichier nommé a disparu**.
 */
export const POINTILLES_QUI_NE_SONT_PAS_DES_TUILES: Record<string, string> = {
  "components/trips/create/DocumentUpload.tsx":
    "Zone de dépôt d'un BILLET, pas d'une photo : le glisser-déposer justifie une surface large, et l'objet déposé est un document dont on lit la référence.",
  "components/trips/create/TripDocumentsManager.tsx":
    "Même zone de dépôt que ci-dessus, dans l'écran de gestion des billets d'un trajet déjà publié.",
};

/** La tuile est-elle assez grande pour qu'un doigt la vise ? */
export function tuileAssezGrande(cote: number): boolean {
  return Number.isFinite(cote) && cote >= CIBLE_DE_LA_MAISON_PX;
}

/* ══ R48.2 ② — UNE SEULE INVITE, ET NON UNE PAR PLACE LIBRE ═══════════════════════════════════ */

/**
 * **Combien de cases la grille affiche : les photos, plus UNE invite s'il reste de la place.**
 *
 * ── LE DÉFAUT QU'ELLE CORRIGE, ET SON COMPTE EXACT ──────────────────────────
 * Trois surfaces rendaient **une tuile pointillée par place libre**
 * (`Array.from({ length: visibleSlots })` avec un `slotCount` plancher). À zéro photo, mesuré :
 *
 *   · signaler un envoi  → **5** tuiles (3 en compact) ;
 *   · prise en charge    → **4** tuiles (3 en compact) ;
 *   · remise             → **2** tuiles.
 *
 * *Quatre invitations pour un seul geste ne sont pas quatre fois plus claires.* Le téléphone en
 * rend **une** depuis toujours (`placesLibres > 0 ?`), et l'arbitrage du propriétaire (16/12) a
 * tranché pour une.
 *
 * ⚠️ **Le backlog attribuait les « quatre tuiles » à la REMISE** ; mesuré, c'est la **prise en
 * charge**, et la remise en montre deux. *Un constat qui nomme la mauvaise surface fait chercher
 * au mauvais endroit* (D280 ①, qui nommait le mauvais acteur).
 *
 * ── CE QUE LA GRILLE PLEINE DISAIT, ET QUI N'EST PAS PERDU ──────────────────
 * Elle annonçait implicitement **combien de photos sont attendues**. Mesuré : trois des quatre
 * libellés d'aide le disent déjà en toutes lettres (*« Jusqu'à {max} photos »*). La quatrième —
 * la prise en charge — ne le disait pas, et c'est la seule qui ait eu besoin d'un mot en plus.
 * *On ne remplace pas une information qu'on n'a pas perdue.*
 *
 * ── LES REFUS ───────────────────────────────────────────────────────────────
 * Un maximum atteint ne rend **aucune** invite — *un geste qui ne peut pas aboutir ne s'affiche
 * pas* (A209). Et un compte abîmé (négatif, `NaN`, au-delà du maximum) ne produit jamais une
 * grille négative : *une donnée fausse rend une grille vide, jamais une grille impossible.*
 */
export function casesDeLaGrille(nombreDePhotos: number, maximum: number): number {
  const max = Number.isFinite(maximum) && maximum > 0 ? Math.floor(maximum) : 0;
  const posees = Number.isFinite(nombreDePhotos) && nombreDePhotos > 0 ? Math.min(Math.floor(nombreDePhotos), max) : 0;
  return posees + (posees < max ? 1 : 0);
}

/**
 * ⚠️ **DETTE NOMMÉE, NON CORRIGÉE — 40 FICHES PORTENT UN DÉPOUILLEUR DE COMMENTAIRES FRAGILE.**
 *
 * R48.2 ② a révélé que `sansCommentaires` visait `/*` **partout**, y compris dans la chaîne
 * `accept="image/*"`. Deux fiches ont été corrigées (celles qui lisent les trois fichiers
 * concernés) ; **38 autres portent la même forme** et ne sont pas touchées **aujourd'hui**, parce
 * qu'elles ne lisent aucun fichier contenant cette chaîne.
 *
 * *Un dépouilleur par fiche est 40 dépouilleurs qui dérivent* — le remède est un module pur
 * partagé, et c'est un lot à part : il touche 40 fichiers de fiches dans trois projets, et chacun
 * doit rester vert. **Ni fait ni oublié : écrit.**
 *
 * ⚠️ **Et le sens de l'échec compte** : ce défaut faisait voir MOINS à un balayage, donc il
 * **rassurait**. *Un faux positif est inconfortable ; un faux négatif est pire, parce qu'il se tait.*
 */
export const DEPOUILLEURS_DE_COMMENTAIRES_A_PARTAGER = 40;

/** Reste-t-il de la place ? La même question que `casesDeLaGrille`, posée par l'écran. */
export function inviteDAjoutVisible(nombreDePhotos: number, maximum: number): boolean {
  return casesDeLaGrille(nombreDePhotos, maximum) > (Number.isFinite(nombreDePhotos) && nombreDePhotos > 0 ? Math.floor(nombreDePhotos) : 0);
}
