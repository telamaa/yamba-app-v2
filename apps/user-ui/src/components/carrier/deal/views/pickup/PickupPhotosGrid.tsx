/**
 * PickupPhotosGrid.tsx
 * ====================
 * Bloc 2 — photos du Voyageur au pickup (min 1 obligatoire).
 * VRAI upload : input file caché + preview via URL.createObjectURL.
 * La persistance R2 arrive en PR backend (le File est conservé dans le draft).
 */

"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import type { PickupPhotoDraft } from "@/components/carrier/deal/deal.types";
import { TuileDAjoutDePhoto } from "@/components/ui/TuileDAjoutDePhoto"; // R48.2
import { casesDeLaGrille } from "@/lib/photos/tuile-dajout"; // R48.2 ②
import PickupBlock from "./PickupBlock";

const MAX_PHOTOS = 5;

type Props = {
  photos: PickupPhotoDraft[];
  onAddAction: (photo: PickupPhotoDraft) => void;
  onRemoveAction: (photoId: string) => void;
  compact?: boolean;
};

export default function PickupPhotosGrid({
                                           photos,
                                           onAddAction,
                                           onRemoveAction,
                                           compact = false,
                                         }: Props) {
  const t = useTranslations("carrierDealPickup");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Libère les object URLs au démontage (anti memory-leak)
  useEffect(() => {
    return () => {
      photos.forEach((p) => {
        if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openPicker = () => {
    if (photos.length >= MAX_PHOTOS) return;
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const index = photos.length;
    const context =
      index === 0 ? "PICKUP_CONTENT" : index === 1 ? "PICKUP_PACKAGED" : "PICKUP_OTHER";
    const label =
      context === "PICKUP_CONTENT"
        ? t("photos.tagContent")
        : context === "PICKUP_PACKAGED"
          ? t("photos.tagPackaged")
          : t("photos.tagOther");
    onAddAction({
      id: `pickup_photo_${Date.now()}`,
      context,
      label,
      previewUrl: URL.createObjectURL(file),
      file,
    });
    e.target.value = ""; // permet de re-sélectionner le même fichier
  };

  const handleRemove = (photo: PickupPhotoDraft) => {
    if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl);
    onRemoveAction(photo.id);
  };

  /**
   * R48.2 ② — **UNE seule invite.** C'est CETTE surface qui en montrait **quatre** à zéro photo
   * (trois en compact) — le backlog les attribuait à la remise, qui n'en montrait que deux.
   * *Un constat qui nomme la mauvaise surface fait chercher au mauvais endroit.*
   *
   * `compact` ne décide donc plus du nombre de cases : il ne décidait que du PLANCHER, et le
   * plancher est ce qui multipliait les invites.
   */
  const visibleSlots = casesDeLaGrille(photos.length, MAX_PHOTOS);

  return (
    <PickupBlock
      num={2}
      state={photos.length >= 1 ? "done" : "active"}
      title={
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {t("photos.title")}
          <span
            className={`inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-800 dark:bg-red-950/50 dark:text-red-300 ${
              compact ? "text-xs" : "text-xs"
            }`}
          >
            {compact ? t("photos.requiredBadgeShort") : t("photos.requiredBadge")}
          </span>
        </span>
      }
      sub={compact ? t("photos.subShort") : t("photos.sub")}
      compact={compact}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className={`grid gap-2.5 ${compact ? "grid-cols-3" : "grid-cols-4"}`}>
        {Array.from({ length: visibleSlots }).map((_, i) => {
          const photo = photos[i];
          if (photo) {
            return (
              <div
                key={photo.id}
                className="relative aspect-square overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800"
              >
                {photo.previewUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo.previewUrl}
                    alt={photo.label || ""}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                )}
                {photo.label && (
                  <div className="absolute inset-x-1.5 bottom-1.5 z-10 rounded bg-black/65 px-1.5 py-0.5 text-center text-puce font-medium text-white">
                    {photo.label}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleRemove(photo)}
                  aria-label={t("photos.remove")}
                  className="group absolute right-0 top-0 z-10 flex h-9 w-9 items-center justify-center"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/50 text-white transition-colors group-hover:bg-black/70">
                  <X size={12} aria-hidden="true" />
                  </span>
                </button>
              </div>
            );
          }
          return (
            <TuileDAjoutDePhoto
              key="ajout"
              onClickAction={openPicker}
              libelle={t("photos.add")}
            />
          );
        })}
      </div>
      {!compact && (
        <p className="mt-2.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
          {/**
            * R48.2 ② — **LE MAXIMUM ENTRE DANS LE LIBELLÉ, PARCE QUE LA GRILLE NE LE DIT PLUS.**
            *
            * La grille pleine annonçait implicitement *combien de photos sont attendues*. Mesuré :
            * trois des quatre libellés d'aide le disaient déjà (« Jusqu'à {max} photos ») — celui-ci
            * était le seul à ne pas le dire. *Un compteur qui disparaît sans être remplacé est une
            * information perdue ; les trois autres n'avaient rien à remplacer.*
            */}
          {t("photos.hint", { max: MAX_PHOTOS })}
        </p>
      )}
    </PickupBlock>
  );
}
