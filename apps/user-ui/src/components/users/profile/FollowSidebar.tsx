"use client";

/**
 * FollowSidebar — suivre un profil (A64)
 * ======================================
 * Visiteur non connecté qui clique « Suivre » → porte d'identité EN MODALE
 * (AuthGateModal, A60/A63) « Connecte-toi pour suivre {prénom} », jamais une
 * redirection vers /login. Après connexion dans la fenêtre, le geste reprend :
 * le suivi est appliqué immédiatement (mutation optimiste) et le profil est
 * rechargé côté connecté (isFollowedByMe, isOwnProfile).
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import {
  Heart,
  Users,
  Flag,
  Ban,
  Settings,
} from "lucide-react";
import type { PublicUser } from "@/lib/public-user.types";
import {
  useFollowUser,
  useUnfollowUser,
  useUpdateFollowPreferences,
} from "@/hooks/useFollowMutations";
import ReportDialog from "@/components/shared/ReportDialog"; // D68
import BlockDialog from "@/components/shared/BlockDialog"; // D245
import AuthGateModal from "@/components/auth/shared/AuthGateModal";
import { HAUTEUR_DE_CIBLE } from "@/lib/boutons/cible-tactile";
import { discussionProposable, gesteDeBlocage, relationDeBlocage, signalementProposable } from "@/lib/blocage-de-membre"; // D245, R56.3
import BoutonDeDiscussion from "@/components/messagerie/BoutonDeDiscussion"; // R56.3
import { unblockMember } from "@/services/blocks.api"; // D245

type Props = {
  user: PublicUser;
};

export default function FollowSidebar({ user }: Props) {
  const t = useTranslations("userProfile.sidebar");
  const tBlocage = useTranslations("blocage"); // D245
  const tGate = useTranslations("common.authGate.follow");
  const router = useRouter();
  const pathname = usePathname();
  const [gateOpen, setGateOpen] = useState(false);

  const { mutate: follow, isPending: isFollowing } = useFollowUser();
  const { mutate: unfollow, isPending: isUnfollowing } = useUnfollowUser();
  const { mutate: updatePrefs } = useUpdateFollowPreferences();

  const isPending = isFollowing || isUnfollowing;
  const isLoggedIn = user.follow.isFollowedByMe !== null;
  const isFollowed = user.follow.isFollowedByMe === true;

  const handleToggleFollow = () => {
    if (!isLoggedIn) {
      setGateOpen(true);
      return;
    }

    if (isFollowed) {
      unfollow(user.publicSlug);
    } else {
      follow({ slug: user.publicSlug, notifyNextTrip: true });
    }
  };

  const handleToggleNotify = (next: boolean) => {
    updatePrefs({ slug: user.publicSlug, notifyNextTrip: next });
  };

  const handleEditProfile = () => {
    router.push("/dashboard/profile");
  };

  // D68 — signaler ce profil : modale générique (porte de connexion si visiteur)
  const [reportOpen, setReportOpen] = useState(false);
  const handleReport = () => setReportOpen(true);

  /**
   * **D245 — les deux recours, et la RELATION qui décide lequel.**
   *
   * `isLoggedIn` est déjà déduit de `isFollowedByMe !== null` au-dessus : on
   * ne redevine pas la connexion autrement. *Deux conditions recopiées
   * divergent* (D237).
   */
  const [blockOpen, setBlockOpen] = useState(false);
  const [unblocking, setUnblocking] = useState(false);
  const relation = relationDeBlocage({
    estSonProfil: user.isOwnProfile,
    bloqueParMoi: user.blockedByMe ?? null,
  });
  const gesteBlocage = gesteDeBlocage({ connecte: isLoggedIn, relation });
  // BLO-07 étendu (R56.3) : le geste de DISCUSSION disparaît quand J'AI bloqué,
  // exactement comme celui de réservation. Il reste quand on m'a bloqué —
  // l'interface ne le sait pas, et le serveur refusera neutrement.
  const peutDiscuter = discussionProposable(relation);
  const peutSignaler = signalementProposable({ connecte: isLoggedIn, relation });

  /**
   * Le déblocage n'a PAS de confirmation (`DEBLOCAGE_DEMANDE_CONFIRMATION`
   * vaut `false`). On recharge la route plutôt que de muter un état local :
   * `blockedByMe` appartient au serveur, et c'est lui qui fait réapparaître le
   * geste de réservation (BLO-07).
   */
  const handleUnblock = async () => {
    if (unblocking) return;
    setUnblocking(true);
    try {
      await unblockMember(user.publicSlug);
    } finally {
      router.refresh();
      setUnblocking(false);
    }
  };

  return (
    <div className="space-y-3">
      {!user.isOwnProfile && (
        <AuthGateModal
          open={gateOpen}
          onCloseAction={() => setGateOpen(false)}
          title={tGate("title", { firstName: user.firstName })}
          subtitle={tGate("subtitle", { firstName: user.firstName })}
          redirect={pathname || `/u/${user.publicSlug}`}
          onSignedInAction={() => follow({ slug: user.publicSlug, notifyNextTrip: true })}
        />
      )}

      {/* ─── Card actions ─────────────────────────── */}
      <div
        className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950"
        data-follow-cta
      >
        {user.isOwnProfile ? (
          <button
            type="button"
            onClick={handleEditProfile}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:hover:bg-slate-900"
          >
            <Settings size={13} />
            {t("editProfile")}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={handleToggleFollow}
              disabled={isPending}
              className={`mb-2 inline-flex w-full items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-colors disabled:opacity-50 ${
                isFollowed
                  ? "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:hover:bg-slate-900"
                  : "bg-mango text-slate-950 hover:bg-mango-hover"
              }`}
            >
              <Heart
                size={13}
                className={isFollowed ? "fill-current" : ""}
                strokeWidth={2.5}
              />
              {isFollowed ? t("following") : t("follow")}
            </button>

            {/**
              * **R56.3 — LE JUMEAU QUE R56.1 N'AVAIT PAS COMPTÉ.** Ce bouton
              * portait `disabled` EN DUR, sans condition, avec un badge
              * « Bientôt » : *exactement* le défaut que R56.1 a dénoncé et
              * corrigé sur la fiche d'un trajet, intact ici pendant tout ce
              * temps. *« Grep ton jumeau » contient un singulier tacite* — il ne
              * fallait pas chercher LE jumeau, il fallait COMPTER les copies
              * (A224 lot 4, troisième occurrence de `getInitials`).
              *
              * Les quatre états viennent du composant partagé, qui sert aussi la
              * fiche d'un trajet : *deux boutons qui promettent la même chose
              * divergent* (D110).
              */}
            {peutDiscuter && (
              <BoutonDeDiscussion membreId={user.id} prenom={user.firstName} variante="bloc" />
            )}

            {isFollowed && (
              <NotifyToggle
                checked={user.follow.notifyNextTrip ?? false}
                onChange={handleToggleNotify}
                firstName={user.firstName}
              />
            )}
          </>
        )}
      </div>

      {/* ─── Card stats sociales (si applicable) ─── */}
      {(user.follow.followersCount > 0 || user.follow.followingCount > 0) && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
          <p className="mb-2.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            {t("network")}
          </p>
          <div className="space-y-1.5">
            {user.follow.followersCount > 0 && (
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                <Users size={12} className="text-mango-deep" />
                <span className="font-bold">{user.follow.followersCount}</span>
                {t("followersLabel", {
                  count: user.follow.followersCount,
                })}
              </p>
            )}
            {user.follow.followingCount > 0 && (
              <p className="block text-xs text-slate-700 dark:text-slate-300">
                <span className="font-bold">{user.follow.followingCount}</span>{" "}
                {t("followingLabel", {
                  count: user.follow.followingCount,
                })}
              </p>
            )}
          </div>
        </div>
      )}

      {/* ─── D245 — « tu as bloqué cette personne », et sa page reste lisible ───
           Un geste retiré sans un mot se cherche (D104) : l'état se DIT, et il
           dit aussi ce qu'il ne fait pas (la page reste là). L'autre sens —
           « cette personne t'a bloqué » — n'existe nulle part ici, et ce n'est
           pas une lacune : le serveur ne le sert à personne (BLO-02). */}
      {relation === "bloque-par-moi" && (
        <div className="rounded-2xl border border-red-200 bg-red-50/60 p-3 dark:border-red-500/30 dark:bg-red-500/10">
          <p className="flex items-center gap-1.5 text-corps font-semibold text-red-800 dark:text-red-300">
            <Ban size={13} />
            {tBlocage("etatBloque")}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-red-700/90 dark:text-red-200/80">
            {tBlocage("etatBloqueAide")}
          </p>
        </div>
      )}

      {/* ─── Liens Signaler / Bloquer ─────────────────
           EN RETRAIT et au bas de la colonne : un recours n'est pas une
           destination, et *une invitation permanente n'est plus une
           invitation, c'est un deuxième bouton* (D240 1A). */}
      {(peutSignaler || gesteBlocage !== null) && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-1">
          {peutSignaler && (
            <button
              type="button"
              onClick={handleReport}
              className={`${HAUTEUR_DE_CIBLE} inline-flex items-center gap-1.5 text-xs text-slate-500 transition-colors hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200`}
            >
              <Flag size={12} />
              {t("reportProfile")}
            </button>
          )}
          {gesteBlocage === "bloquer" && (
            <button
              type="button"
              onClick={() => setBlockOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 transition-colors hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <Ban size={12} />
              {tBlocage("bloquer")}
            </button>
          )}
          {gesteBlocage === "debloquer" && (
            <button
              type="button"
              onClick={() => void handleUnblock()}
              aria-busy={unblocking}
              disabled={unblocking}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 transition-colors hover:text-teal-800 disabled:opacity-70 dark:text-teal-400"
            >
              <Ban size={12} />
              {unblocking ? tBlocage("enCours") : tBlocage("debloquer")}
            </button>
          )}
        </div>
      )}
      {reportOpen && (
        <ReportDialog
          target={{ type: "USER", ref: user.publicSlug, label: `${user.firstName} ${user.lastInitial}.` }}
          onCloseAction={() => setReportOpen(false)}
          /* D245 — « signaler ET bloquer » : deux gestes distincts (BLO-05), donc
             on ferme l'accusé de réception et on ouvre la fenêtre de blocage, qui
             énonce ses conséquences. Enchaîner les deux en un seul appel aurait
             posé un état sans jamais montrer ce qu'il fait. Et le second geste
             n'est proposé que s'il a un effet. */
          onAlsoBlockAction={
            relation === "bloque-par-moi"
              ? undefined
              : () => {
                  setReportOpen(false);
                  setBlockOpen(true);
                }
          }
        />
      )}
      {blockOpen && (
        <BlockDialog
          slug={user.publicSlug}
          firstName={user.firstName}
          onCloseAction={() => setBlockOpen(false)}
          onBlockedAction={() => router.refresh()}
        />
      )}
    </div>
  );
}

/* ============================================================ */
/*                       TOGGLE NOTIF                            */
/* ============================================================ */

function NotifyToggle({
                        checked,
                        onChange,
                        firstName,
                      }: {
  checked: boolean;
  onChange: (next: boolean) => void;
  firstName: string;
}) {
  const t = useTranslations("userProfile.sidebar");

  return (
    <label className="mt-3 flex cursor-pointer items-start gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${
          checked ? "bg-mango" : "bg-slate-300 dark:bg-slate-700"
        }`}
      >
        <span
          className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${
            checked ? "right-0.5" : "left-0.5"
          }`}
        />
      </button>
      <div className="flex-1">
        <p className="text-xs font-semibold leading-tight text-slate-900 dark:text-white">
          {t("notifyNextTrip")}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {t("notifyNextTripHint", { firstName })}
        </p>
      </div>
    </label>
  );
}
