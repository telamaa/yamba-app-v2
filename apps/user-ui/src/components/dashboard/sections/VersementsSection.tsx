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
import { AlertTriangle, Check, ExternalLink, Loader2, Pencil, Wallet } from "lucide-react";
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
// R77.4 — le jumeau web de « Mes versements ». Les quatre règles sont dupliquées
// OCTET POUR OCTET avec le téléphone, et une fiche compare les copies (D93 : un
// `import` au travers d'une frontière de projet est une dépendance de BUILD).
import { useLocale } from "next-intl";
import { useWallet } from "@/hooks/useWallet";
import { intlTagFor } from "@/lib/number-format";
import { formatMoneyFromCents } from "@/lib/pricing-example";
import { synthetiser } from "@/lib/versements/synthese-des-versements";
import {
  dernierVirementJoue, historiqueParMois, versementsActifs, versementsEnMediation,
  type LigneDeVersement as LigneServie,
} from "@/lib/versements/lignes-de-versement";
import { prochaineMiseADisposition } from "@/lib/versements/etapes-du-virement";
import { construireLeMois, moisCourant, moisVoisin } from "@/lib/versements/mois-du-calendrier";
import BlocRepliable from "@/components/dashboard/versements/BlocRepliable";
import CarteDeSynthese from "@/components/dashboard/versements/CarteDeSynthese";
import GrilleDuCalendrier from "@/components/dashboard/versements/GrilleDuCalendrier";
import LigneDeVirement from "@/components/dashboard/versements/LigneDeVirement";
// R77.3 — le parcours RIB **en page**. Le composant existe depuis R62 lot 2 ; il
// vivait sur l'écran « Finances ». Il rejoint « Mes versements », l'écran dont
// c'est le sujet — *deux portes vers le même geste obligent le Voyageur à
// choisir sans savoir sur quoi* (D341, mot pour mot).
import dynamic from "next/dynamic";
import { USAGE_DU_RIB } from "@/lib/stripe/virements-integres";
import { peutMonterUnComposantConnect } from "@/lib/stripe/connect-integre";

/** `ssr: false` : le script de Stripe n'a rien à faire dans le rendu serveur. */
const VirementsIntegres = dynamic(
  () => import("@/components/dashboard/sections/VirementsIntegres"),
  { ssr: false }
);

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

/**
 * ⛔ **R77.18 — le calendrier attend une autre version.** Le drapeau porte son
 * nom et sa raison : *on ne supprime pas un point, on le marque* — et le même
 * drapeau existe sur le téléphone, pour que le produit ne dise pas deux choses.
 */
const LE_CALENDRIER_ATTEND_UNE_AUTRE_VERSION = true;

export default function VersementsSection({ copy }: { copy: DashboardCopy }) {
  const t = useTranslations("versements");
  /** R77.4 — les mots de la banque, partagés avec le Bilan : *deux copies des
   *  mêmes phrases divergent* (D110). Même domaine que le téléphone. */
  const tb = useTranslations("banque");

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
  /**
   * ⛔ **CE QUE LA PORTE SUDO DOIT REPRENDRE APRÈS LE CODE.**
   *
   * Elle n'en servait qu'un : le tableau de bord hébergé. Il y en a deux
   * désormais, et les confondre enverrait le membre ailleurs qu'où il a
   * demandé — *une porte qui oublie ce qu'on lui demandait ouvre au hasard.*
   */
  const [gesteApresSudo, setGesteApresSudo] = useState<"tableauDeBord" | "rib">("tableauDeBord");
  const [montrerLeRib, setMontrerLeRib] = useState(false);
  const [echecDuRib, setEchecDuRib] = useState(false);
  /** R77.4 — le mois affiché par le calendrier, en UTC. Le membre en est maître. */
  const [moisAffiche, setMoisAffiche] = useState<string>(() => moisCourant());
  const [jourChoisi, setJourChoisi] = useState<string | null>(null);
  const locale = useLocale();
  const portefeuille = useWallet();
  const bank = portefeuille.data?.carrier.bank ?? null;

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
  /**
   * **R77.3 — OUVRIR LE RIB DANS LA PAGE.**
   *
   * Le secret est demandé ICI, pas dans le composant tiers : *la porte se joue
   * du côté qui la connaît.* Un 403 `SUDO_REQUIRED` ouvre la fenêtre de code ;
   * tout autre échec retombe sur le tableau de bord hébergé, qui reste
   * disponible — *un échec silencieux est une boîte vide*, mais un échec qui
   * ferme la seule issue est pire.
   *
   * ⚠️ `fetchClientSecret` sera **rappelée** par Stripe à l'expiration de la
   * session : l'appel repassera par cette route, qui redemandera sudo si la
   * fenêtre s'est refermée. *Un secret qui se renouvelle renouvelle aussi sa
   * condition* — c'est voulu, et c'est écrit dans `virements-integres.ts`.
   */
  const demanderLeSecretDuRib = useCallback(async (): Promise<string> => {
    const res = await apiClient.post<{ success: boolean; clientSecret: string }>(
      "/carrier/account-session",
      { usage: USAGE_DU_RIB },
      { requireAuth: true },
    );
    return res.data.clientSecret;
  }, []);

  const ouvrirLeRib = useCallback(async () => {
    if (occupe) return;
    setOccupe(true);
    setMessage(null);
    try {
      await demanderLeSecretDuRib(); // la porte se joue ICI
      setPorteSudo(false);
      setEchecDuRib(false);
      setMontrerLeRib(true);
    } catch (e) {
      if (isSudoRequired(e)) {
        setGesteApresSudo("rib");
        setPorteSudo(true);
      } else {
        // On ne crie pas : le tableau de bord hébergé reste offert juste en
        // dessous, et c'est le même geste par un autre chemin.
        setEchecDuRib(true);
      }
    } finally {
      setOccupe(false);
    }
  }, [demanderLeSecretDuRib, occupe]);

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
      if (isSudoRequired(e)) {
        setGesteApresSudo("tableauDeBord");
        setPorteSudo(true);
      }
      else setMessage(t("ouverture.echec"));
    } finally {
      setOccupe(false);
    }
  }, [occupe, t]);

  if (etat === null && !echec) {
    return (
      <div>
        {/* ⛔ **LE SOUS-TITRE A QUITTÉ L'EN-TÊTE.** Il disait « le compte sur
          lequel Yamba t'envoie l'argent » juste au-dessus d'une carte qui dit
          « À recevoir — ce que Yamba te doit ». *Deux lignes qui disent la même
          chose n'en disent pas plus : elles repoussent le chiffre vers le bas.*
          Il vit dans l'accordéon d'informations, avec la réponse longue. */}
      <SectionHeader section="payouts" />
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

  /* ══ R77.4 — ce que l'écran tire du portefeuille ════════════════════════
   * ⛔ **Lecture SÉPARÉE du statut, et c'est délibéré.** `useWallet` sert
   * l'ARGENT, `.../stripe/status` sert l'ÉTAT DU COMPTE. *Un compte actif et un
   * virement refusé peuvent coexister* — critère d'acceptation —, donc un échec
   * sur l'un ne doit pas effacer l'autre. TanStack isole déjà les deux.
   */
  const etiquette = intlTagFor(locale);
  const lignes: LigneServie[] = (portefeuille.data?.carrier.items ?? []) as LigneServie[];
  const synthese = portefeuille.data ? synthetiser(portefeuille.data.carrier) : null;
  const actifs = versementsActifs(lignes);
  const enMediation = versementsEnMediation(lignes);
  const groupes = historiqueParMois(lignes);
  const dernier = dernierVirementJoue(lignes);
  const prochaine = prochaineMiseADisposition(lignes);
  const grille = construireLeMois(moisAffiche, lignes);
  const lignesDuJour = jourChoisi === null
    ? []
    : grille.semaines.flat().find((j) => j.cle === jourChoisi)?.lignes ?? [];

  /** Une date ISO, écrite dans la langue du lecteur. `null` reste `null`. */
  const enDate = (iso: string | null): string | null => {
    if (iso === null) return null;
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return null;
    return d.toLocaleDateString(etiquette, { day: "numeric", month: "long" });
  };

  const quandDeLEtape = (iso: string | null, estUnePrevision: boolean): string => {
    const texte = enDate(iso);
    if (texte === null) return t("etapes.sansDate");
    return estUnePrevision ? t("etapes.prevue", { date: texte }) : t("etapes.le", { date: texte });
  };

  const motsDUneLigne = (ligne: LigneServie) => ({
    etat: t(`etatsDuVirement.${ligne.state}`),
    etape: (cleDeLEtape: string) => t(`etapes.${cleDeLEtape}`),
    quand: quandDeLEtape,
    destination: bank?.last4 != null ? t("suivi.destination", { last4: bank.last4 }) : null,
    arriveeEnBanque: t("suivi.arriveeEnBanque"),
    /**
     * R77.16 — la date, **telle que l'état la fait lire** : le SENS de `date`
     * dépend de l'état (contrat A83), et une date future s'annonce comme
     * prévue, jamais comme faite. Même calcul que sur le téléphone.
     */
    sousTitre: (() => {
      const quand = enDate(ligne.date);
      if (quand === null) return null;
      return ligne.state === "UPCOMING"
        ? t("etapes.prevue", { date: quand })
        : t("etapes.le", { date: quand });
    })(),
  });

  return (
    <div>
      <SectionHeader section="payouts" subtitle={t("sousTitre")} />

      {porteSudo && (
        <div className="mb-5">
          <SudoGate
            copy={copy.sudo}
            onVerifiedAction={gesteApresSudo === "rib" ? ouvrirLeRib : ouvrirLeTableauDeBord}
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

      {/* ══ R77.4 — LA SYNTHÈSE, LUE SANS OUVRIR UN SEUL ACCORDÉON ═════
          *Le Voyageur comprend où est son argent sans ouvrir un accordéon* —
          premier critère d'acceptation de la refonte. */}
      {synthese !== null && (
        <div className="mt-3">
          <CarteDeSynthese
            synthese={synthese}
            etiquette={etiquette}
            mots={{
              aRecevoir: t("synthese.aRecevoir"),
              enCours: t("synthese.enCours"),
              aVenir: t("synthese.aVenir"),
              recusCeMois: t("synthese.recusCeMois"),
              explication: t("synthese.explication"),
              aide: t("synthese.aide"),
            }}
          />
        </div>
      )}

      {synthese !== null && (
        <div className="mt-3 flex flex-col gap-3">
          {/* ══ SUIVI ═══════════════════════════════════════════════════ */}
          <BlocRepliable
            titre={t("suivi.titre")}
            resume={t("suivi.resume", { nombre: actifs.length })}
            signale={synthese.demandeUnGeste}
            ouvertParDefaut={actifs.length > 0}
          >
            {actifs.length === 0 ? (
              <p className="text-corps text-slate-500 dark:text-slate-400">{t("suivi.vide")}</p>
            ) : (
              actifs.map((ligne) => (
                <LigneDeVirement
                  key={ligne.bookingId}
                  ligne={ligne}
                  etiquette={etiquette}
                  mots={motsDUneLigne(ligne)}
                />
              ))
            )}

            {/* ⛔ `HELD` a sa propre place : son montant est `null` par
                contrat, *rien n'est encore décidé*. */}
            {enMediation.length > 0 && (
              <div className="flex flex-col gap-1">
                <p className="text-corps font-semibold">{t("suivi.mediation")}</p>
                <p className="text-corps text-slate-500 dark:text-slate-400">
                  {t("suivi.mediationTexte")}
                </p>
              </div>
            )}
          </BlocRepliable>

          {/* ══ HISTORIQUE — groupé par mois civil UTC ═══════════════════ */}
          <BlocRepliable
            titre={t("historique.titre")}
            resume={
              dernier !== null && enDate(dernier.date) !== null
                ? t("historique.resume", { date: enDate(dernier.date) as string })
                : null
            }
          >
            {groupes.length === 0 ? (
              <p className="text-corps text-slate-500 dark:text-slate-400">{t("historique.vide")}</p>
            ) : (
              groupes.map((groupe) => (
                <div key={groupe.mois === "" ? "sans-date" : groupe.mois} className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-corps font-semibold">
                      {groupe.mois === ""
                        ? t("historique.sansDate")
                        : new Date(`${groupe.mois}-01T00:00:00.000Z`).toLocaleDateString(etiquette, {
                            month: "long", year: "numeric", timeZone: "UTC",
                          })}
                    </p>
                    <p className="text-corps text-slate-500 tabular-nums dark:text-slate-400">
                      {t("historique.totalDuMois", {
                        total: formatMoneyFromCents(
                          groupe.totalCents,
                          etiquette,
                          portefeuille.data?.carrier.currencyCode ?? "EUR"
                        ),
                      })}
                    </p>
                  </div>
                  {/* ⛔ R77.16 — `rang="enfant"` : une RANGÉE, pas un
                      repliable. Un repliable dans un repliable fait lire un
                      niveau d'arborescence qui n'existe pas. */}
                  {groupe.lignes.map((ligne) => (
                    <LigneDeVirement
                      key={ligne.bookingId}
                      ligne={ligne}
                      etiquette={etiquette}
                      rang="enfant"
                      mots={motsDUneLigne(ligne)}
                    />
                  ))}
                </div>
              ))
            )}
          </BlocRepliable>

          {/* ══ CALENDRIER — et il n'invente aucune date ═════════════════
              Le résumé dit « prochaine MISE À DISPOSITION », pas « prochaine
              arrivée » : le serveur sert `payoutDueAt`. *Un délai inventé reste
              inventé même quand il est plausible* (R30.1).

              ⛔ **R77.18 — MASQUÉ, PAS SUPPRIMÉ, ET SUR LES DEUX FRONTS.**
              *« supprime le calendrier »*, puis *« ou masque »*, puis *« on le
              fera dans une autre version »* : c'est un report. La règle, la
              grille et leurs fiches restent entières ; seul le rendu s'arrête.
              *On ne supprime pas un point, on le marque avec sa raison.*

              Et il s'arrête **ici aussi** : un calendrier retiré du téléphone
              mais laissé sur le site, c'est le produit qui dit deux choses. */}
          {!LE_CALENDRIER_ATTEND_UNE_AUTRE_VERSION && (
            <BlocRepliable
              titre={t("calendrierDesVirements.titre")}
              resume={
                prochaine !== null && enDate(prochaine) !== null
                  ? t("calendrierDesVirements.resume", { date: enDate(prochaine) as string })
                  : t("calendrierDesVirements.resumeSansDate")
              }
            >
              <GrilleDuCalendrier
                mois={grille}
                jourChoisi={jourChoisi}
                onJour={setJourChoisi}
                onMois={(pas) => { setMoisAffiche((m) => moisVoisin(m, pas)); setJourChoisi(null); }}
                mots={{
                  titreDuMois: new Date(`${grille.cle}-01T00:00:00.000Z`).toLocaleDateString(etiquette, {
                    month: "long", year: "numeric", timeZone: "UTC",
                  }),
                  jour: (c) => t(`calendrierDesVirements.jours.${c}`),
                  moisPrecedent: t("calendrierDesVirements.moisPrecedent"),
                  moisSuivant: t("calendrierDesVirements.moisSuivant"),
                  nomDuJour: (quantieme, nombre) => `${quantieme} — ${t("suivi.resume", { nombre })}`,
                }}
              />
              {jourChoisi === null ? (
                <p className="text-corps text-slate-500 dark:text-slate-400">
                  {t("calendrierDesVirements.aucunJourChoisi")}
                </p>
              ) : lignesDuJour.length === 0 ? (
                <p className="text-corps text-slate-500 dark:text-slate-400">
                  {t("calendrierDesVirements.jourVide")}
                </p>
              ) : (
                lignesDuJour.map((ligne) => (
                  <LigneDeVirement
                    key={ligne.bookingId}
                    ligne={ligne}
                    etiquette={etiquette}
                    rang="enfant"
                    mots={motsDUneLigne(ligne)}
                  />
                ))
              )}
            </BlocRepliable>
          )}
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

      {/* ══ R77.4 — LE COMPTE BANCAIRE, NOMMÉ PAR SES QUATRE CHIFFRES ══
          *Yamba n'a jamais eu l'IBAN* : le serveur ne sert que `last4`, et on
          ne reconstitue rien à partir de lui (spécification §2). */}
      {bank !== null && (
        <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-intertitre font-semibold">{t("compteBancaire.titre")}</h3>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            {/* R77.8 — le numéro masqué est la VALEUR de la carte : il
                s'écrit en gras et en chiffres tabulaires, comme sur le
                téléphone. Le titre de la carte le nomme déjà. */}
            <p className="text-corps font-semibold tabular-nums text-slate-900 dark:text-white">
              {bank.last4 !== null
                ? t("compteBancaire.masque", { last4: bank.last4 })
                : t("compteBancaire.aucun")}
            </p>
            <p className="text-corps text-slate-500 dark:text-slate-400">{tb(bank.state)}</p>
          </div>

          {/* ⛔ R77.5 — l'arrivée en banque, affichée. C'est l'étape que la
              maquette réclamait PAR VIREMENT, posée là où la donnée la met :
              au niveau du Voyageur, une fois. */}
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            {bank.lastPayoutAt !== null && enDate(bank.lastPayoutAt) !== null && (
              <span>{tb("lastPayoutAt", { date: enDate(bank.lastPayoutAt) as string })}</span>
            )}
            {bank.accountChangedAt !== null && enDate(bank.accountChangedAt) !== null && (
              <span>{tb("changedAt", { date: enDate(bank.accountChangedAt) as string })}</span>
            )}
          </div>

          {/**
            * ⛔ **« MODIFIER » OUVRE LE PARCOURS DU PRESTATAIRE, ET C'EST
            * FAISABLE EN PAGE ICI.**
            *
            * Contrairement au téléphone — où Stripe interdit sa page hébergée
            * en WebView et n'offre aucune liaison React Native —, **le site a
            * déjà tout** : `@stripe/connect-js`, `POST /carrier/account-session`
            * avec l'usage `rib` **sous fenêtre sudo**, et
            * `external_account_collection` actif (R62/D341).
            *
            * `VirementsIntegres.tsx` rend déjà un composant intégré. Le relier
            * à ce bouton est **R77.3**, après l'arbitrage sécurité : *on ne
            * branche pas un parcours bancaire au milieu d'un lot d'interface.*
            * En attendant, le geste existant mène au tableau de bord, derrière
            * le même code à six chiffres.
            */}
          <div className="mt-3 flex flex-col gap-3">
            {/**
              * ⛔ **R77.3 — « MODIFIER » OUVRE LE PARCOURS DANS LA PAGE.**
              *
              * C'est ce que les maquettes demandaient, et c'était **déjà
              * faisable** : `POST /carrier/account-session` avec l'usage `rib`
              * sous fenêtre sudo, `external_account_collection` actif, et le
              * composant écrit depuis R62 lot 2. Il vivait sur l'écran
              * « Finances » ; il rejoint celui dont c'est le sujet.
              *
              * ⚠️ **Ce que Yamba ne fait toujours PAS, et c'est le fond de
              * l'affaire** : elle ne dessine aucun champ IBAN et n'en reçoit
              * aucun. Le cadre appartient à Stripe, la saisie aussi. *« Dans la
              * page » décrit où le membre reste, pas qui détient la donnée.*
              */}
            {!montrerLeRib && peutMonterUnComposantConnect(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) && !echecDuRib && (
              <button
                type="button"
                onClick={() => void ouvrirLeRib()}
                disabled={occupe}
                aria-busy={occupe}
                className="inline-flex min-h-[44px] w-fit items-center justify-center gap-1.5 rounded-xl bg-mango px-4 text-corps font-semibold text-slate-900 transition-colors hover:bg-mango-hover disabled:opacity-60"
              >
                <Pencil size={13} aria-hidden="true" />
                {t("compteBancaire.modifier")}
              </button>
            )}

            {/* ⛔ *Un échec silencieux est une boîte vide.* Le premier jet se
                contentait de masquer le bouton : le membre voyait une carte
                sans geste, sans savoir pourquoi. */}
            {echecDuRib && (
              <p className="text-corps text-slate-600 dark:text-slate-400">
                {t("compteBancaire.indisponible")}
              </p>
            )}

            {montrerLeRib && (
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
                <VirementsIntegres
                  fetchClientSecretAction={demanderLeSecretDuRib}
                  onLoadErrorAction={() => {
                    // *Un échec silencieux est une boîte vide* : on retombe sur
                    // le tableau de bord hébergé, qui reste offert juste dessous.
                    setMontrerLeRib(false);
                    setEchecDuRib(true);
                  }}
                />
              </div>
            )}

            {/* Le repli hébergé. Il n'est pas une seconde porte vers le même
                geste : il est **la même porte par un autre chemin**, offerte
                quand l'intégré ne peut pas se monter (clé absente, script
                bloqué, échec de chargement). */}
            <button
              type="button"
              onClick={() => void ouvrirLeTableauDeBord()}
              disabled={occupe}
              className="inline-flex min-h-[44px] w-fit items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-corps font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              <ExternalLink size={13} aria-hidden="true" />
              {t("compteBancaire.ouvrirChezStripe")}
            </button>

            {/* ⛔ **R77.8 — UN ACCORDÉON DANS UNE CARTE DANS UNE SECTION.**
                « Pourquoi chez Stripe ? » se repliait ICI, sous le bouton
                « Modifier », et l'avertissement de changement juste dessous.
                Les deux sont descendus dans « Informations et sécurité », où
                la spécification range les réponses longues — **et le téléphone
                a fait le même geste dans le même lot** : *deux fronts qui
                rangent différemment la même phrase divergeront sur la
                suivante.* */}
          </div>
        </div>
      )}

      {/* ══ INFORMATIONS — le paragraphe juridique QUITTE le fil ═════════
          *Aucun paragraphe juridique permanent* (spécification §2) : il répond
          à une question qu'on se pose une fois, pas à chaque visite. Les
          avertissements qui exigent une action, eux, restent dehors. */}
      <div className="mt-3">
        <BlocRepliable titre={t("infos.titre")} resume={t("infos.resume")}>
          <p className="max-w-prose text-corps leading-relaxed text-slate-500 dark:text-slate-400">
            {t("sousTitre")}
          </p>
          <p className="max-w-prose text-corps leading-relaxed text-slate-500 dark:text-slate-400">
            {t("aQuoiCaSert")}
          </p>
          <p className="max-w-prose text-corps leading-relaxed text-slate-500 dark:text-slate-400">
            {t("compteBancaire.pourquoiStripeTexte")}
          </p>
          <p className="max-w-prose text-corps leading-relaxed text-slate-500 dark:text-slate-400">
            {t("compteBancaire.apresChangement")}
          </p>
        </BlocRepliable>
      </div>
    </div>
  );
}
