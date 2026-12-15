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
