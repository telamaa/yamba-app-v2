"use client";

/**
 * StripeCallbackPage.tsx — le retour du formulaire Stripe (D168 lot 1b)
 * ======================================================================
 * Cette page est l'adresse que Stripe appelle quand le Voyageur quitte ou
 * termine le formulaire d'inscription. Elle a été entièrement réécrite, et les
 * trois raisons sont trois phrases de la documentation Stripe, vérifiées le
 * 04/12/2026.
 *
 * ── ① LE RETOUR NE VEUT PAS DIRE « RÉUSSI » ─────────────────────────────────
 * *« Stripe redirige le compte connecté vers cette URL lorsqu'il termine le flux
 * d'inscription ou qu'il clique sur Enregistrer pour plus tard à n'importe quel
 * moment du flux. Cela **ne signifie pas** que toutes les informations ont été
 * recueillies […] Aucun état n'est transmis avec cette URL. »*
 *
 * La version précédente décidait avec `data.detailsSubmitted && data.chargesEnabled`
 * et n'affichait donc que deux issues — « connecté avec succès » ou
 * « configuration incomplète ». Pour les cinq situations réelles que le serveur
 * sait distinguer depuis le lot 1a, c'était **deux booléens pour cinq états** :
 * un compte en cours de vérification (tout est envoyé, rien à faire) et un compte
 * à qui Stripe réclame une pièce d'identité recevaient le même écran, avec le
 * même bouton « Réessayer Stripe ». Cette page ne juge plus : elle renvoie vers
 * `/dashboard/payouts`, qui porte les cinq états.
 *
 * ── ② LA refresh_url DOIT REFABRIQUER UN LIEN, PAS AFFICHER UNE IMPASSE ─────
 * *« La refresh_url doit appeler une méthode sur votre serveur pour créer un
 * nouveau lien de compte avec les mêmes paramètres et rediriger le compte
 * connecté vers la nouvelle URL de lien de compte. »*
 *
 * Elle est appelée quand le lien a expiré (quelques minutes), a déjà été visité,
 * ou a été prévisualisé par un client de messagerie. La version précédente
 * affichait « configuration incomplète » et attendait un clic : le membre
 * revenait d'un lien périmé et devait redemander lui-même ce que le contrat dit
 * de refaire automatiquement. **C'est le seul cas où cette page agit** — et son
 * échec, lui, se dit, parce que la même doc l'exige : *« si un nouveau lien ne
 * peut pas être généré ou si la redirection échoue, vous devez afficher une
 * erreur utile. »*
 *
 * ── ③ LE RETOUR DANS L'APPLICATION PASSE PAR ICI ────────────────────────────
 * *« Le mode production n'accepte que HTTPS »* pour les deux URL : un schéma
 * applicatif (`yamba://`) est donc impossible comme URL de retour Stripe. Quand
 * la demande vient du téléphone, le serveur ajoute `app=1` et cette page rebondit
 * vers l'application.
 *
 * **L'adresse du rebond est une CONSTANTE, et c'est une décision de sécurité** :
 * si l'application avait envoyé son adresse pour la faire replacer dans l'URL,
 * cette page deviendrait une redirection ouverte — un lien fabriqué renverrait
 * le membre n'importe où. Rien ne voyage ; les deux côtés écrivent la même
 * chaîne, et une fiche vérifie qu'elle est la même des deux côtés.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import useUser from "@/hooks/useUser";
import apiClient from "@/lib/api-client";
import { AlertTriangle, Loader2 } from "lucide-react";

/**
 * **Doit être identique à `RETOUR_DANS_L_APP` dans `apps/mobile/src/app/versements.tsx`.**
 * Une fiche compare les deux fichiers : deux chaînes à garder en phase sans rien
 * qui l'oblige, c'est le défaut de D110.
 */
const RETOUR_DANS_L_APP = "yamba://versements";

/** Là où le membre atterrit sur le site : la page qui porte les cinq états. */
const PAGE_DES_VERSEMENTS = "/dashboard/payouts";

export default function StripeCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isLoading: userLoading } = useUser();
  const t = useTranslations("versements");

  const depuisLApp = searchParams.get("app") === "1";
  const lienAExpire = searchParams.get("refresh") === "true";

  const [echec, setEchec] = useState(false);
  /** Une seule tentative : cette page est appelée une fois, pas en boucle. */
  const dejaFait = useRef(false);

  /** ② Refabriquer un lien et y aller — le contrat de la `refresh_url`. */
  const refabriquerLeLien = useCallback(async () => {
    try {
      const res = await apiClient.post<{ url?: string }>(
        "/carrier/onboarding/stripe",
        // La plateforme VOYAGE avec le nouveau lien : un rafraîchissement parti
        // du téléphone doit y revenir, sans quoi le membre finirait le parcours
        // dans un navigateur et l'application ne saurait jamais que c'est fait.
        { plateforme: depuisLApp ? "app" : "web" },
        { requireAuth: true }
      );
      if (typeof res.data.url === "string" && res.data.url.length > 0) {
        window.location.href = res.data.url;
        return;
      }
      setEchec(true);
    } catch {
      setEchec(true);
    }
  }, [depuisLApp]);

  useEffect(() => {
    if (userLoading || !user) return;
    if (dejaFait.current) return;
    dejaFait.current = true;

    if (lienAExpire) {
      void refabriquerLeLien();
      return;
    }

    /**
     * ① On ne LIT PAS le statut ici pour en juger. Le cache du membre est
     * invalidé (son rôle ou son état d'inscription a pu changer), et la page des
     * versements relira le serveur elle-même. *Deux lectures du même état à deux
     * endroits sont deux occasions de ne pas dire la même chose.*
     */
    void queryClient.invalidateQueries({ queryKey: ["user"] });

    // ③ Le rebond vers l'application. `window.location` et non `router` : la
    // cible n'est pas une route Next.
    if (depuisLApp) {
      window.location.href = RETOUR_DANS_L_APP;
      /**
       * **Et on continue quand même vers la page du site.** Si le schéma n'est
       * pas enregistré — Expo Go, un navigateur de bureau ouvert par erreur —
       * le rebond ne fait rien du tout et ne lève rien : sans cette ligne, le
       * membre resterait sur une page de chargement perpétuelle. *Un rebond qui
       * échoue en silence doit laisser derrière lui un chemin qui marche.*
       */
    }
    router.replace(PAGE_DES_VERSEMENTS);
  }, [user, userLoading, lienAExpire, depuisLApp, queryClient, refabriquerLeLien, router]);

  if (echec) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="max-w-sm text-center">
          <AlertTriangle
            size={32}
            className="mx-auto text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <p className="mt-4 text-[13px] text-slate-600 dark:text-slate-400">
            {t("ouverture.echec")}
          </p>
          <button
            type="button"
            onClick={() => router.replace(PAGE_DES_VERSEMENTS)}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {t("titre")}
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="text-center" aria-busy="true">
        <Loader2 size={32} className="mx-auto animate-spin text-mango-deep" aria-hidden="true" />
        <p className="mt-4 text-[13px] text-slate-500 dark:text-slate-400">{t("chargement")}</p>
      </div>
    </main>
  );
}
