"use client";

/**
 * PrivacySection.tsx — « Mes données » (C-PR8b, D63) : télécharger, supprimer, préférence de relance
 * ==================================================================================================
 * Deux gestes sensibles derrière la porte sudo (D65 : SudoGate, fenêtre de 15 min). L'effacement est immédiat
 * et irréversible : on le dit, on fait taper SUPPRIMER, et le serveur refuse tant qu'un deal vit
 * (liste fermée de motifs, traduite ici).
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Link } from "@/i18n/navigation"; // D245
import { useQueryClient } from "@tanstack/react-query";
import type { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import { CardSection } from "@/components/dashboard/DashboardUI";
import useUser from "@/hooks/useUser";
import { ErasureBlockedError, downloadMyData, eraseMyAccount, fetchErasureBlockers, updateMyPreferences, type ErasureBlocker } from "@/services/privacy.api";
import { isSudoRequired } from "@/services/account.api";
import { detailDuRefus, lireLeCodeDErreur, messageDuRefus } from "@/lib/api/refus-de-l-api";
import {
  CODE_DU_PLAFOND,
  attenteEnCours,
  delaiAvant,
  gesteDuBouton,
  texteDuDelai,
  type EtatDeLExport,
} from "@/lib/plafond-de-l-export";
import { useLocale, useTranslations } from "next-intl";
import SudoGate from "@/components/dashboard/sections/SudoGate";
import { analyticsConfigured, disableAnalytics, ensureAnalytics, readConsent, writeConsent } from "@/lib/analytics";
import { CIBLE_TACTILE } from "@/lib/boutons/cible-tactile";

type Flow = "idle" | "export" | "erase";

export default function PrivacySection({ copy }: { copy: DashboardCopy }) {
  const locale = useLocale();
  /**
   * D245 — la rangée LIT les textes de sa page (D177) : *une clé recopiée dans
   * deux espaces de noms est une clé qui va diverger* (D241 4A).
   */
  const tBlocage = useTranslations("blocage");
  const p = copy.privacy;
  const router = useRouter();
  const qc = useQueryClient();
  const { user } = useUser();
  const [flow, setFlow] = useState<Flow>("idle");
  const [gate, setGate] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [blockers, setBlockers] = useState<ErasureBlocker[] | null>(null);
  /**
   * **R30.5 / D300 — LA MÉMOIRE DU PLAFOND.** On garde la date SERVIE par le
   * refus (`details.nextAt`), jamais un booléen « plafonné » : *un état dérivé
   * d'une donnée n'a pas besoin d'être entretenu*, et passé cette date le bouton
   * redevient actif sans rechargement. Aucune durée n'est écrite ici.
   */
  const [plafondJusquA, setPlafondJusquA] = useState<unknown>(null);
  const [reminders, setReminders] = useState<boolean>(true);
  const [analytics, setAnalytics] = useState<boolean>(false); // D66

  useEffect(() => {
    if (user && typeof (user as { messagingReminderEmails?: boolean }).messagingReminderEmails === "boolean") setReminders((user as { messagingReminderEmails?: boolean }).messagingReminderEmails as boolean);
  }, [user]);
  // ANO-WEB-81 (recette 5.25) : la bascule reflétait le consentement du NAVIGATEUR (localStorage) ; la vérité est la
  // préférence du compte (`analyticsOptIn`, D66) — elle gouverne aussi la capture SERVEUR et suit le membre d'un
  // appareil à l'autre. Le consentement local ne sert que de repli (visiteur, préférence jamais posée).
  useEffect(() => {
    const serveur = user?.analyticsOptIn;
    setAnalytics(typeof serveur === "boolean" ? serveur : readConsent() === "granted");
  }, [user]);

  async function start(next: Flow) {
    setFlow(next);
    setMsg(null);
    setConfirmation("");
    setGate(false);
    if (next === "erase") {
      try {
        const check = await fetchErasureBlockers();
        setBlockers(check.blockers);
      } catch {
        setBlockers(null);
      }
    }
  }

  /**
   * **R30.5 / D300 — L'ÉTAT SE DÉRIVE À CHAQUE RENDU.** Il n'y a pas de
   * minuterie : passé `nextAt`, `attenteEnCours` rend `null` et le bouton
   * redevient actif de lui-même. *Un écran qui garde un refus périmé est le même
   * défaut dans l'autre sens.*
   */
  const attente = attenteEnCours(plafondJusquA, Date.now());
  const etatDeLExport: EtatDeLExport = attente !== null ? "plafonne" : busy ? "en-cours" : "pret";

  async function runExport() {
    setBusy(true);
    setMsg(null);
    try {
      const { filename } = await downloadMyData();
      setMsg({ tone: "ok", text: `${p.exportDone} (${filename})` });
      // Un export qui RÉUSSIT lève la mémoire : le signal de fin d'un état est
      // le succès de ce qu'il empêchait (D293 1E).
      setPlafondJusquA(null);
      setFlow("idle");
    } catch (e) {
      if (isSudoRequired(e)) setGate(true);
      else if (lireLeCodeDErreur(e) === CODE_DU_PLAFOND) {
        // R30.5 / D300 — on MÉMORISE la date servie : l'écran cessera de
        // proposer le geste jusque-là, au lieu de le reproposer aussitôt.
        setPlafondJusquA(detailDuRefus(e, "nextAt"));
        setMsg({ tone: "err", text: phraseDuPlafond(e, locale === "fr", p) });
      }
      else setMsg({ tone: "err", text: messageDuRefus(locale === "fr", e, p.error) });
    } finally {
      setBusy(false);
    }
  }

  async function runErase() {
    setBusy(true);
    setMsg(null);
    try {
      await eraseMyAccount(confirmation);
      qc.clear();
      router.replace("/");
    } catch (e) {
      if (isSudoRequired(e)) {
        setGate(true);
      } else if (e instanceof ErasureBlockedError) {
        setBlockers(e.check.blockers);
        setMsg({ tone: "err", text: p.blocked });
      } else {
        setMsg({ tone: "err", text: messageDuRefus(locale === "fr", e, p.error) });
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleAnalytics() {
    const next = !analytics;
    setAnalytics(next);
    writeConsent(next ? "granted" : "denied");
    if (analyticsConfigured()) {
      if (next) void ensureAnalytics(); else disableAnalytics();
    }
    try {
      await updateMyPreferences({ analyticsOptIn: next });
      qc.invalidateQueries({ queryKey: ["user"] });
    } catch {
      setAnalytics(!next); // la préférence n'a pas pris : la bascule ne ment pas
    }
  }
  async function toggleReminders() {
    const next = !reminders;
    setReminders(next);
    try {
      await updateMyPreferences({ messagingReminderEmails: next });
      qc.invalidateQueries({ queryKey: ["user"] });
    } catch {
      setReminders(!next);
    }
  }

  const blocked = blockers && blockers.length > 0;

  return (
    <div className="space-y-4">
      <CardSection>
        <div className="px-4 py-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{p.title}</h3>
          <p className="mt-0.5 text-corps text-slate-500 dark:text-slate-400">{p.sub}</p>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          <div>
            <p className="text-corps font-medium text-slate-900 dark:text-white">{p.reminders}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{p.remindersSub}</p>
          </div>
          <button type="button" role="switch" aria-checked={reminders} onClick={toggleReminders} className="flex h-9 shrink-0 items-center">
            <span className={`relative block h-6 w-11 rounded-full transition ${reminders ? "bg-teal-700" : "bg-slate-300 dark:bg-slate-700"}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${reminders ? "left-[22px]" : "left-0.5"}`} />
            </span>
          </button>
        </div>
        {/* ANO-WEB-81 : la bascule était masquée sans clé PostHog côté FRONT, alors que `analyticsOptIn` gouverne aussi la
            mesure côté SERVEUR (D66) : sur un déploiement où seul le serveur mesure, le membre ne pouvait plus se retirer. */}
        {(
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
            <div>
              <p className="text-corps font-medium text-slate-900 dark:text-white">{p.analytics}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{p.analyticsSub}</p>
            </div>
            <button type="button" role="switch" aria-checked={analytics} onClick={toggleAnalytics} className="flex h-9 shrink-0 items-center">
            <span className={`relative block h-6 w-11 rounded-full transition ${analytics ? "bg-teal-700" : "bg-slate-300 dark:bg-slate-700"}`}>
              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${analytics ? "left-[22px]" : "left-0.5"}`} />
            </span>
          </button>
          </div>
        )}
        {/* **D245 — la liste des membres bloqués se RELIT, et elle est ICI.**

            Dans « Mes données » et pas dans un groupe de navigation à elle :
            un blocage est une donnée personnelle qu'on a posée, au même titre
            que l'audience de son profil. Et c'est **la même maison que sur le
            téléphone** (bloc « Mes données » des réglages) : *le membre qui
            passe d'un écran à l'autre ne doit pas réapprendre où regarder*
            (D134 1A / D180 lot 4a).

            Aucun compteur sur la rangée : seul le serveur connaît la liste, et
            afficher « 0 » avant de l'avoir lue serait affirmer qu'elle est
            vide — *un contrôle qui affiche une valeur qu'il n'a pas lue est
            pire qu'un contrôle sans valeur* (D99 3C). */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          <div>
            <p className="text-corps font-medium text-slate-900 dark:text-white">{tBlocage("reglages.rangee")}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{tBlocage("liste.description")}</p>
          </div>
          <Link
            href="/dashboard/blocked"
            className={`${CIBLE_TACTILE} shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-corps font-medium dark:border-slate-700`}
          >
            {tBlocage("liste.titre")}
          </Link>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          <div>
            <p className="text-corps font-medium text-slate-900 dark:text-white">{p.export}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{p.exportSub}</p>
          </div>
          <button type="button" onClick={() => start("export")} className={`${CIBLE_TACTILE} rounded-lg border border-slate-300 px-3 py-1.5 text-corps font-medium dark:border-slate-700`}>{p.exportAction}</button>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          <div>
            <p className="text-corps font-medium text-red-700 dark:text-red-400">{p.erase}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{p.eraseSub}</p>
          </div>
          <button type="button" onClick={() => start("erase")} className={`${CIBLE_TACTILE} rounded-lg border border-red-300 px-3 py-1.5 text-corps font-medium text-red-700 dark:border-red-800 dark:text-red-400`}>{p.eraseAction}</button>
        </div>
      </CardSection>

      {msg && <p className={`rounded-lg px-3 py-2 text-corps ${msg.tone === "ok" ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200" : "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200"}`}>{msg.text}</p>}

      {flow !== "idle" && (
        <CardSection>
          <div className="space-y-3 px-4 py-4 text-corps">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{flow === "export" ? p.export : p.erase}</h3>
            {flow === "erase" && (
              <>
                <p className="text-slate-700 dark:text-slate-300">{p.eraseExplain}</p>
                {blocked && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    <p className="font-medium">{p.blocked}</p>
                    <ul className="mt-1 list-disc pl-5">{blockers!.map((b) => <li key={b}>{p.blockers[b]}</li>)}</ul>
                  </div>
                )}
              </>
            )}
            {!blocked && gate && <SudoGate copy={copy.sudo} onVerifiedAction={() => { setGate(false); return flow === "export" ? runExport() : runErase(); }} onCancelAction={() => setGate(false)} />}
            {!blocked && !gate && (
              <>
                {flow === "erase" && (
                  <label className="block">
                    <span className="text-slate-700 dark:text-slate-300">{p.confirmLabel}</span>
                    <input value={confirmation} onChange={(e) => setConfirmation(e.target.value.toUpperCase())} placeholder="SUPPRIMER" className="mt-1 w-48 rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-900" />
                  </label>
                )}
                <div className="flex gap-2">
                  {/* **R30.5 / D300 — LE BOUTON SUIT L'ÉTAT, pas le seul `busy`.**
                      `gesteDuBouton` est le miroir de celui du téléphone (D279) :
                      il n'a **pas** de branche « réessayer » depuis `plafonne`.
                      Et l'attente est le LIBELLÉ du bouton, pas une phrase à
                      côté : *une information qui explique un geste impossible
                      appartient au geste.* */}
                  {flow === "export" && (
                    <button
                      type="button"
                      disabled={gesteDuBouton(etatDeLExport) !== "demander"}
                      onClick={runExport}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-corps font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
                    >
                      {attente === null
                        ? p.exportConfirm
                        : p.exportRateLimitedIn.replace("{delai}", texteDuDelai(attente, locale === "fr"))}
                    </button>
                  )}
                  {flow === "erase" && <button type="button" disabled={busy || confirmation !== "SUPPRIMER"} onClick={runErase} className="rounded-lg bg-red-700 px-3 py-1.5 text-corps font-semibold text-white disabled:opacity-40">{p.eraseConfirm}</button>}
                  <button type="button" onClick={() => setFlow("idle")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-corps dark:border-slate-700">{p.cancel}</button>
                </div>
              </>
            )}
            {blocked && <button type="button" onClick={() => setFlow("idle")} className="rounded-lg border border-slate-300 px-3 py-1.5 text-corps dark:border-slate-700">{p.cancel}</button>}
          </div>
        </CardSection>
      )}
    </div>
  );
}

/**
 * **`codeDe` A ÉTÉ SUPPRIMÉE (R30.1, D287), et c'est la quatrième copie locale
 * retirée de ce fichier.**
 *
 * Elle lisait `details.code` à la main, vingt lignes au-dessus du commentaire
 * qui raconte la suppression de `errorText`, `getApiErrorMessage` et
 * `apiMessage` — alors que `lireLeCodeDErreur` **existait, exportée, éprouvée
 * par ses propres fiches et importée par deux écrans d'authentification**.
 * *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
 *
 * Et elle était **plus faible** : elle ne déballait que `response.data`, là où
 * la partagée accepte aussi bien l'erreur que son corps. Le jour où un appelant
 * lui passait le corps, elle rendait `null` et l'écran retombait sur sa phrase
 * générique — un défaut muet.
 */

/**
 * **Le refus du plafond, en phrase — et il DIT L'HEURE que le serveur a servie.**
 *
 * Le choix de la phrase est ici parce qu'il lit l'erreur ; le choix de l'UNITÉ
 * et les mots sont dans `lib/plafond-de-l-export.ts`, qui est pur et éprouvé.
 * Aucune durée n'est écrite de ce côté : *une limite recopiée côté client
 * devient une seconde vérité, et la mauvaise* (D279).
 */
function phraseDuPlafond(e: unknown, fr: boolean, p: DashboardCopy["privacy"]): string {
  const delai = delaiAvant(detailDuRefus(e, "nextAt"), Date.now());
  return delai === null
    ? p.exportRateLimited
    : p.exportRateLimitedIn.replace("{delai}", texteDuDelai(delai, fr));
}

/**
 * **`errorText` A ÉTÉ SUPPRIMÉE.** Troisième copie locale du même défaut (après
 * `getApiErrorMessage` et `apiMessage`) : elle rendait le `message` anglais du
 * serveur. *Trois chemins pour un seul tort, c'est le signe que la règle n'avait
 * pas de domicile obligatoire* — elle en a un, `messageDuRefus`.
 */
