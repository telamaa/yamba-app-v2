"use client";

/**
 * FavoriteButton — le cœur (D46, A59)
 * ===================================
 * Reflète `isFavorite` servi par l'API et bascule de façon optimiste
 * (useToggleFavorite). Visiteur → porte d'identité EN MODALE (AuthGateModal,
 * A60) « Connecte-toi pour enregistrer un favori », retour sur la page
 * courante. Les refus serveur (propre trajet, trajet non publié) sont
 * traduits depuis `details.code` et annulent la bascule.
 *
 * Posé DANS une carte-lien : stopPropagation + preventDefault pour ne pas
 * ouvrir le trajet au clic sur le cœur.
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { usePathname } from "@/i18n/navigation";
import useUser from "@/hooks/useUser";
import { useToggleFavorite } from "@/hooks/useFavoriteMutations";
import { FENETRE_DANNULATION_MS } from "@/lib/retrait-annulable";
import { getApiErrorData } from "@/services/auth.api";
import AuthGateModal from "@/components/auth/shared/AuthGateModal";

type Props = {
  tripId: string;
  isFavorite: boolean | undefined;
  /** `card` = rond compact sur une carte ; `detail` = pilule avec libellé */
  variant?: "card" | "detail";
  className?: string;
};

export default function FavoriteButton({ tripId, isFavorite, variant = "card", className = "" }: Props) {
  const t = useTranslations("favorites.button");
  const tGate = useTranslations("common.authGate.favorite");
  const pathname = usePathname();
  const { user, isLoading: userLoading } = useUser();
  const toggle = useToggleFavorite();
  const [gateOpen, setGateOpen] = useState(false);


  const active = !!isFavorite;
  const label = active ? t("remove") : t("add");

  const failWith = (error: unknown) => {
    const details = getApiErrorData(error).details as { type?: string; code?: string } | undefined;
    if (details?.type === "favorite" && details.code === "OWN_TRIP") toast.error(t("ownTrip"));
    else if (details?.type === "favorite" && details.code === "TRIP_NOT_FAVORITABLE") toast.error(t("notFavoritable"));
    else toast.error(t("error"));
  };

  const gate = (
    <AuthGateModal
      open={gateOpen}
      onCloseAction={() => setGateOpen(false)}
      title={tGate("title")}
      subtitle={tGate("subtitle")}
      redirect={pathname || "/search"}
      onSignedInAction={() => toggle.mutate({ tripId, next: true }, { onError: (error) => failWith(error) })}
    />
  );

  /**
   * P1 — **LE RETRAIT S'ANNONCE, ET S'ANNULE.** Le retrait était déjà optimiste
   * (`useFavoriteMutations` patche les trois caches et revient en arrière sur
   * erreur) : la ligne quittait la liste au clic. Ce qui manquait est l'autre
   * moitié, demandée par le retour de recette — *un toast « Retiré des favoris ·
   * Annuler »*.
   *
   * **Pourquoi seulement sur le RETRAIT.** Ajouter un favori se voit : le cœur
   * se remplit, et la ligne apparaît dans la liste. Retirer fait DISPARAÎTRE
   * la chose qu'on regardait — et c'est le seul des deux gestes qu'on puisse
   * faire par erreur sans s'en apercevoir. *Un accusé de réception pour chaque
   * geste est un accusé de réception pour aucun.*
   *
   * La durée vient de la règle partagée avec le téléphone (`retrait-annulable.ts`,
   * dupliqué octet pour octet) : les deux produits n'ont pas deux fenêtres
   * d'annulation.
   */
  const annoncerLeRetrait = () => {
    toast(t("removed"), {
      duration: FENETRE_DANNULATION_MS,
      action: {
        label: t("undo"),
        // L'annulation repasse par la MÊME mutation : elle est donc optimiste,
        // elle revient en arrière si le serveur refuse, et elle remet la ligne
        // dans les trois caches. *Une annulation qui n'emprunte pas le chemin
        // normal est un second chemin à maintenir.*
        onClick: () =>
          toggle.mutate({ tripId, next: true }, { onError: (error) => failWith(error) }),
      },
    });
  };

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (userLoading || toggle.isPending) return;
    if (!user) {
      setGateOpen(true);
      return;
    }
    const retrait = active;
    toggle.mutate(
      { tripId, next: !active },
      {
        onError: (error) => failWith(error),
        // **Sur `onSuccess`, pas dans le corps du clic** : annoncer avant la
        // réponse promettrait un retrait que le serveur peut refuser (son
        // propre trajet, trajet non favorisable), et le toast resterait à
        // l'écran à côté du message d'erreur.
        onSuccess: () => {
          if (retrait) annoncerLeRetrait();
        },
      }
    );
  };

  const iconClass = active ? "fill-mango text-mango-on-tint dark:text-mango-on-dark" : "text-slate-500 dark:text-slate-400";

  if (variant === "detail") {
    return (
      <>
      {gate}
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        aria-label={label}
        title={label}
        className={`inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${
          active
            ? "border-mango/40 bg-mango/10 text-slate-900 dark:text-white"
            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
        } ${className}`}
      >
        <Heart size={16} className={iconClass} aria-hidden />
        {label}
      </button>
      </>
    );
  }

  return (
    <>
    {gate}
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/90 shadow-sm ring-1 ring-slate-200 transition-transform hover:scale-105 active:scale-95 dark:bg-slate-900/90 dark:ring-slate-700 ${className}`}
    >
      <Heart size={16} className={iconClass} aria-hidden />
    </button>
    </>
  );
}
