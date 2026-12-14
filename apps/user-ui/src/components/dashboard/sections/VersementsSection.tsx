"use client";

/**
 * VersementsSection.tsx — les cinq états du compte de versement (D168 lot 1b)
 * ===========================================================================
 * **Pourquoi une section à elle seule, alors que « Finances » existe.** La
 * configuration du compte de versement était atteignable par exactement UN
 * chemin sur le site : le bouton « Ouvrir mon tableau de bord Stripe » de
 * `WalletTab`. Or `WalletTab` commence par `if (data.items.length === 0) return
 * <EmptyState …>` — **un Voyageur sans aucun versement passé ne voit jamais ce
 * bouton.** C'est-à-dire : celui qui doit configurer son compte est précisément
 * celui qui ne peut pas y accéder. *Un réglage placé derrière un retour
 * anticipé conditionné par l'usage du réglage est inatteignable par définition*
 * — la forme exacte du défaut de D104 (la règle juste, du mauvais côté de la
 * condition), transposée à une porte au lieu d'une sortie.
 *
 * D'où une destination PERMANENTE dans la barre, qui ne dépend d'aucune donnée :
 * elle existe pour un membre sans compte Stripe, sans versement et même sans
 * rôle Voyageur, et c'est dans ce cas-là qu'elle sert le plus.
 *
 * **Le serveur décide, cette page reflète.** Les cinq états viennent du lot 1a
 * (`statut-de-versement.rules.ts`) ; `lib/etat-de-versement.ts` — dupliqué octet
 * pour octet avec le téléphone — dit le ton et le geste. Aucun booléen Stripe
 * n'est relu ici pour recomposer un verdict : c'était le défaut d'avant (deux
 * booléens pour cinq situations).
 */

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, ExternalLink, Loader2, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import apiClient from "@/lib/api-client";
import SectionHeader from "@/components/dashboard/SectionHeader";
import SudoGate from "@/components/dashboard/sections/SudoGate";
import { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import { isSudoRequired } from "@/services/account.api";
import {
  apparenceDeVersement,
  cleDeLEtat,
  nombreDExigences,
  type GesteDeVersement,
  type TonDeVersement,
} from "@/lib/etat-de-versement";
import { lireLeCalendrier } from "@/lib/calendrier-de-versement"; // R41.14 ③ / D326

/** Ce que `GET /carrier/onboarding/stripe/status` sert depuis le lot 1a. */
type EtatServi = {
  statut?: string;
  /**
   * R41.14 ③ / D326 — le calendrier de versement du compte connecté, SERVI.
   * `unknown` à dessein : la forme est validée par `lireLeCalendrier`, qui rend
   * `null` sur tout ce qu'il ne reconnaît pas. *Typer ce qui vient du réseau
   * comme si on en était sûr, c'est cacher la question, pas y répondre.*
   */
  calendrier?: unknown;
  exigences?: {
    dusMaintenant?: string[];
    dusEnRetard?: string[];
    enVerification?: string[];
    erreurs?: string[];
  };
};

/**
 * Le ton, en jetons Tailwind. **Les cinq noms viennent de `ton-du-statut.ts`**
 * (D133), qui tient déjà le miroir entre les deux fronts pour les statuts
 * d'envoi et de trajet ; les valeurs ci-dessous sont celles que ce fichier dit
 * être les nôtres, reprises telles quelles plutôt que choisies à nouveau. *Deux
 * produits qui colorient le même sens différemment sont pires qu'un produit qui
 * ne le colorie pas.*
 *
 * La couleur n'est qu'une ACCÉLÉRATION : le titre dit tout, même en niveaux de
 * gris (WCAG 1.4.1).
 */
const PEINTURE: Record<TonDeVersement, string> = {
  neutre:
    "border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  encours:
    "border-teal-200 bg-teal-50 text-teal-800 dark:border-teal-900/40 dark:bg-teal-950/30 dark:text-teal-300",
  attention:
    "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300",
  fait:
    "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300",
  alerte:
    "border-red-200 bg-red-50 text-red-800 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300",
};

const ICONE: Record<TonDeVersement, typeof Wallet> = {
  neutre: Wallet,
  encours: Loader2,
  attention: AlertTriangle,
  fait: Check,
  alerte: AlertTriangle,
};

/** Les trois gestes qui ouvrent le formulaire Stripe. `aucun` n'ouvre rien. */
const GESTES_QUI_OUVRENT: readonly GesteDeVersement[] = ["configurer", "reprendre", "corriger"];

export default function VersementsSection({ copy }: { copy: DashboardCopy }) {
  const t = useTranslations("versements");

  const [etat, setEtat] = useState<EtatServi | null>(null);
  /**
   * **« pas encore lu » et « pas RÉUSSI à lire » ne sont pas le même vide.** Un
   * échec présenté comme « compte à créer » enverrait dans un formulaire
   * d'inscription quelqu'un dont le compte est peut-être déjà actif.
   */
  const [echec, setEchec] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [porteSudo, setPorteSudo] = useState(false);

  const relire = useCallback(async () => {
    try {
      const res = await apiClient.get<EtatServi>("/carrier/onboarding/stripe/status", {
        requireAuth: true,
      });
      setEtat(res.data);
      setEchec(false);
    } catch {
      setEchec(true);
    }
  }, []);

  useEffect(() => {
    void relire();
  }, [relire]);

  /**
   * Ouvrir le formulaire d'inscription. **Le lien est refabriqué à chaque
   * geste** : la documentation Stripe le dit à usage unique et de durée très
   * courte (« chaque URL temporaire de lien de compte ne peut être utilisée
   * qu'une seule fois »), donc il ne se met jamais en cache.
   *
   * Le navigateur QUITTE la page ici — pas de `_blank` : le flux Stripe revient
   * par `return_url`, et un onglet orphelin laisserait le membre devant une page
   * dont l'état ne bougera plus.
   */
  const ouvrirLeFormulaire = useCallback(async () => {
    if (occupe) return;
    setOccupe(true);
    setMessage(null);
    try {
      const res = await apiClient.post<{ url?: string }>(
        "/carrier/onboarding/stripe",
        {},
        { requireAuth: true }
      );
      if (typeof res.data.url === "string" && res.data.url.length > 0) {
        window.location.href = res.data.url;
        return;
      }
      setMessage(t("ouverture.echec"));
    } catch {
      setMessage(t("ouverture.echec"));
    } finally {
      setOccupe(false);
    }
  }, [occupe, t]);

  /**
   * Le tableau de bord Stripe Express. **Geste sensible : fenêtre sudo (D65 1A)**
   * — l'IBAN vit chez Stripe et ce lien y donne accès. Un 403 `SUDO_REQUIRED`
   * n'est pas une erreur à afficher : le front AGIT (`SudoGate`), il ne traduit
   * pas le code.
   */
  const ouvrirLeTableauDeBord = useCallback(async () => {
    if (occupe) return;
    setOccupe(true);
    setMessage(null);
    try {
      const res = await apiClient.post<{ url?: string }>(
        "/carrier/stripe/dashboard-link",
        {},
        { requireAuth: true }
      );
      setPorteSudo(false);
      if (typeof res.data.url === "string" && res.data.url.length > 0) {
        window.open(res.data.url, "_blank", "noopener,noreferrer");
        return;
      }
      setMessage(t("ouverture.echec"));
    } catch (e) {
      if (isSudoRequired(e)) setPorteSudo(true);
      else setMessage(t("ouverture.echec"));
    } finally {
      setOccupe(false);
    }
  }, [occupe, t]);

  if (etat === null && !echec) {
    return (
      <div>
        <SectionHeader section="payouts" subtitle={t("sousTitre")} />
        <div
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-corps text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
          aria-busy="true"
        >
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
          {t("chargement")}
        </div>
      </div>
    );
  }

  /**
   * **Un échec de lecture n'est pas un état du compte** : il ne traverse donc
   * pas la table des apparences, ne peint rien et ne propose aucun geste — il
   * offre de réessayer. *Afficher le premier des cinq faute de réponse serait
   * affirmer quelque chose que le serveur n'a pas dit.*
   */
  const cle = echec ? "inconnu" : cleDeLEtat(etat?.statut);
  const apparence = apparenceDeVersement(echec ? null : etat?.statut);
  const exigences = echec ? 0 : nombreDExigences(etat?.exigences ?? {});
  const Icone = ICONE[apparence.ton];
  const ouvre = GESTES_QUI_OUVRENT.includes(apparence.geste);
  const actif = !echec && etat?.statut === "ACTIF";
  /**
   * **Le segment du milieu, et seulement quand il a un sens.** Un compte qui
   * n'est pas encore actif ne verse rien : annoncer son calendrier répondrait à
   * une question que personne ne pose (même arbitrage que RG-BNK-06). Et un
   * calendrier illisible rend `null` : l'écran ne dit alors **rien**, plutôt que
   * de supposer le rythme le plus fréquent (D325 1C, D326 1E).
   */
  const calendrier = actif ? lireLeCalendrier(etat?.calendrier) : null;

  return (
    <div>
      <SectionHeader section="payouts" subtitle={t("sousTitre")} />

      {porteSudo && (
        <div className="mb-5">
          <SudoGate
            copy={copy.sudo}
            onVerifiedAction={ouvrirLeTableauDeBord}
            onCancelAction={() => setPorteSudo(false)}
          />
        </div>
      )}

      <div className={`rounded-xl border p-4 ${PEINTURE[apparence.ton]}`}>
        <div className="flex items-start gap-2.5">
          <Icone
            size={18}
            className={apparence.ton === "encours" ? "mt-0.5 animate-spin" : "mt-0.5"}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <h2 className="text-intertitre font-semibold">{t(`etats.${cle}.titre`)}</h2>
            <p className="mt-1 text-corps leading-relaxed opacity-90">
              {t(`etats.${cle}.texte`)}
            </p>
            {/* Le NOMBRE d'exigences, jamais leur nom : ce sont des identifiants
                techniques de Stripe que le membre ne doit pas lire (D83), et que
                Stripe peut renommer sans nous prévenir. */}
            {exigences > 0 && (
              <p className="mt-2 text-corps font-semibold">
                {t("exigences.compte", { nombre: exigences })}
              </p>
            )}
          </div>
        </div>
      </div>

      {calendrier !== null && (
        <div
          className={`mt-3 rounded-xl border p-4 ${
            calendrier.avertissement ? PEINTURE.attention : PEINTURE.neutre
          }`}
        >
          <div className="flex items-start gap-2.5">
            {calendrier.avertissement && (
              <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <h3 className="text-intertitre font-semibold">{t("calendrier.titre")}</h3>
              <p className="mt-1 text-corps leading-relaxed opacity-90">
                {t(calendrier.cle, {
                  ...(calendrier.cleDuJour !== null ? { jour: t(calendrier.cleDuJour) } : {}),
                  ...(calendrier.quantieme !== null ? { quantieme: calendrier.quantieme } : {}),
                })}
              </p>
              {/* Les jours de battement : le délai que le Voyageur VIT en plus de
                  la fenêtre de Yamba. Zéro n'est pas affiché — il ne retient
                  rien, et sa phrase inquiéterait pour rien. */}
              {calendrier.battement !== null && (
                <p className="mt-1 text-corps leading-relaxed opacity-90">
                  {t("calendrier.battement", { jours: calendrier.battement })}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {message !== null && (
        <p role="alert" className="mt-3 text-corps text-red-700 dark:text-red-400">
          {message}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        {ouvre && (
          <button
            type="button"
            onClick={() => void ouvrirLeFormulaire()}
            disabled={occupe}
            aria-busy={occupe}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-mango px-4 text-corps font-semibold text-slate-900 transition-colors hover:bg-mango-hover disabled:opacity-60"
          >
            {occupe ? t("ouverture.encours") : t(`gestes.${apparence.geste}`)}
          </button>
        )}

        {actif && (
          <button
            type="button"
            onClick={() => void ouvrirLeTableauDeBord()}
            disabled={occupe}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-corps font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            <ExternalLink size={13} aria-hidden="true" />
            {t("gestes.tableauDeBord")}
          </button>
        )}

        {/* Réessayer n'est offert QUE sur un échec de lecture : ailleurs, l'état
            affiché est celui que le serveur a donné. */}
        {echec && (
          <button
            type="button"
            onClick={() => void relire()}
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-corps font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            {t("reessayer")}
          </button>
        )}
      </div>

      {/* À QUOI SERVENT CES DONNÉES, dit une fois et en clair. Le membre
          s'apprête à confier une pièce d'identité et un IBAN à un tiers : la
          phrase nomme la raison, l'obligation légale, et ce que Yamba ne voit
          pas. *Un parcours de vérification sans sa raison se lit comme une
          intrusion.* */}
      <p className="mt-8 max-w-prose text-corps leading-relaxed text-slate-500 dark:text-slate-400">
        {t("aQuoiCaSert")}
      </p>
    </div>
  );
}
