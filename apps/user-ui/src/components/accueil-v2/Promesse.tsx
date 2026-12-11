"use client";

import { useLocale, useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@/i18n/navigation";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { conteneurDePage } from "@/lib/layout/largeur-de-page";
import { formatMoney } from "@/lib/pricing-example";
import { searchTrips } from "@/services/trip.api";
import { POIDS_DE_REFERENCE_KG, prixDAppel } from "@/lib/accueil/regles-de-l-accueil";

/**
 * Promesse.tsx — le premier écran, et il fait UNE chose (R33, D289)
 * =================================================================
 * **Ce que l'accueil du 18/09 empile au-dessus du pli** : une promesse, une
 * illustration décorative de 260 px, un lien Voyageur, la barre de recherche
 * **et** trois mentions de confiance. *Un premier écran qui propose cinq choses
 * n'en propose aucune.*
 *
 * Ici, trois blocs seulement, et la liste est fermée dans
 * `regles-de-l-accueil.ts` (`AU_DESSUS_DU_PLI`) : la promesse, la recherche
 * (montée par la page juste en dessous) et **une** preuve. Ajouter un quatrième
 * bloc demande de modifier la constante, donc de le décider — et une fiche
 * confronte la constante à ce fichier.
 *
 * ── LA PROMESSE EST LE PLUS GROS TEXTE DE LA PAGE ───────────────────────────
 * Mesuré sur l'ancienne : `h1` à 24/36 px contre un `h2` de fin à 30/48 px,
 * soit **+33 %** pour le dernier bloc. Les tailles viennent d'`ECHELLE_DE_TITRES`,
 * strictement décroissante et éprouvée par une fiche.
 *
 * ── L'ILLUSTRATION DÉCORATIVE A DISPARU ─────────────────────────────────────
 * 260 à 290 px de haut, `object-cover` recadré à 30 %, `hidden md:block` : elle
 * prenait la moitié du pli sur bureau et ne répondait à aucune question. *Une
 * image qui ne répond à aucune question du visiteur occupe la place de celle qui
 * y répondrait* — ici, le prix.
 *
 * ── CE FICHIER NE FAIT AUCUN APPEL RÉSEAU, et c'est une correction ───────────
 * Mon premier jet en faisait un, dont il n'utilisait pas le résultat, plus un
 * `sr-only` vide. *Un appel dont on jette la réponse est du code mort qui coûte
 * une requête.* Seul `AncrageDePrix` interroge l'offre.
 */
export default function Promesse() {
  const t = useTranslations("accueilV2.promesse");

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-mango-tint via-white to-white dark:from-slate-900 dark:via-slate-950 dark:to-slate-950">
      <div className={conteneurDePage("relative pb-6 pt-10 md:pb-8 md:pt-14")}>
        <div className="mx-auto max-w-3xl text-center">
          {/* La promesse — 30 px / 48 px, le plus gros texte de la page */}
          <h1 className="text-[30px] font-extrabold leading-[1.08] tracking-tight text-slate-900 dark:text-white md:text-5xl">
            {t("titre")} <span className="yamba-grad-text">{t("titreAccent")}</span>
            {t("titreFin")}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[15px] text-slate-600 dark:text-slate-300 md:text-base">
            {t("sousTitre")}
          </p>

          {/**
           * UNE preuve, et c'est celle du geste en cours (`PREUVE_DU_PLI`).
           * Le visiteur qui va taper une destination ne demande pas « qui
           * êtes-vous », il demande **« et si ça se passe mal, mon argent ? »**.
           * Les quatre mécanismes sont dits en entier plus bas, à trois écrans
           * d'ici : *une redite se mesure en distance, pas en occurrences.*
           */}
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-teal-50 px-3.5 py-1.5 text-[13px] font-medium text-teal-800 dark:bg-teal-950/50 dark:text-teal-300">
            <ShieldCheck size={15} aria-hidden />
            {t("preuve")}
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * **L'ancrage de prix, monté APRÈS la barre de recherche.**
 *
 * Il répond à la première question d'un Expéditeur — *« combien ça coûte ? »* —
 * à laquelle l'ancienne page ne répondait pas une seule fois (R33.6), alors que
 * la carte de résultat sait l'afficher et que le moteur est partagé.
 *
 * **Le prix vient du SERVEUR** : `estimateKg` lui fait calculer le total tout
 * compris par trajet (`totalForWeight`), plancher de facturation D81 et
 * commission D16 inclus. *Seul le serveur connaît les paramètres de la
 * plateforme* (D99 3C). Aucune offre → **aucun prix**, et surtout pas un nombre
 * écrit à la main.
 *
 * **Le poids est NOMMÉ à côté du prix**, et c'est la leçon de D99 bis : « pour
 * 2 kg, tout compris » se lisait comme un **seuil** (« il me faut 2 kg ? je peux
 * en envoyer moins ? »). *Un prix sans son poids est un piège.*
 *
 * **ET IL EST ANNONCÉ COMME UN NOMBRE (`{kg, number}`), pas comme un texte.**
 * Mon premier jet écrivait `{kg}` nu : une fiche du harnais MOBILE l'a refusé
 * (`nombres-dans-la-langue.spec.ts`, D108), parce qu'un gabarit nu échappe à la
 * locale et rendrait « 2.3 » là où le français écrit « 2,3 ». Le défaut ne se
 * voit PAS sur le poids de référence, qui est entier — *un défaut invisible sur
 * le cas par défaut est un défaut qui attend le premier cas réel*, et le
 * plancher de facturation (D81) vaut 2,3 kg.
 *
 * Que ce soit une fiche de l'AUTRE front qui l'ait attrapé est le dispositif qui
 * fonctionne : *une règle de présentation partagée se garde depuis les deux
 * côtés, ou elle ne se garde pas.*
 */
export function AncrageDePrix() {
  const t = useTranslations("accueilV2.promesse");
  const locale = useLocale();

  /**
   * La MÊME clé que les destinations : React Query dédoublonne, donc un seul
   * appel pour les deux blocs. *Deux composants qui interrogent la même chose
   * sous deux clés font deux requêtes pour une réponse.*
   */
  const { data } = useQuery({
    queryKey: ["accueil-v2-offre", POIDS_DE_REFERENCE_KG],
    queryFn: () => searchTrips({ limit: 50, estimateKg: POIDS_DE_REFERENCE_KG }),
    staleTime: 5 * 60 * 1000,
  });

  const depuis = prixDAppel((data?.trips ?? []).map((trip) => trip.totalForWeight));

  return (
    <div className={conteneurDePage("mt-5 flex flex-col items-center gap-3 md:mt-6")}>
      {depuis === null ? null : (
        <div className="text-center">
          <p className="text-[15px] font-semibold text-slate-900 dark:text-white">
            {t("prixDepuis", {
              prix: formatMoney(depuis, locale, "EUR"),
              kg: POIDS_DE_REFERENCE_KG,
            })}
          </p>
          <p className="mt-1 text-[12px] text-slate-500 dark:text-slate-400">{t("prixAide")}</p>
        </div>
      )}

      {/**
       * **LA PORTE VOYAGEUR N'EST PLUS UN LIEN DE 13 PX EN GRIS.**
       * L'offre est l'actif rare d'une place de marché — le backlog l'écrit
       * (« SavedRoutes = arme anti-liquidité », le recrutement de Voyageurs
       * AVANT la demande). La faire tenir dans un lien discret du hero
       * contredisait cette priorité ; elle devient un bouton nommé, sous la
       * recherche, là où arrive quelqu'un qui n'a pas de colis à envoyer.
       */}
      <Link
        href="/carrier/onboarding"
        className="group inline-flex items-center gap-2 rounded-full border border-slate-300 px-4 py-2 text-[13px] font-semibold text-slate-700 transition-colors hover:border-mango hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mango dark:border-slate-700 dark:text-slate-200 dark:hover:border-mango dark:hover:text-white"
      >
        <span className="text-slate-500 dark:text-slate-400">{t("voyageur")}</span>
        {t("voyageurAction")}
        <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
      </Link>
    </div>
  );
}
