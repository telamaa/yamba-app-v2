"use client";

/**
 * BlockDialog.tsx — poser le blocage EN DISANT ce qu'il fait (D245)
 * ==================================================================
 * Le jumeau web de `feuille-de-blocage.tsx`. Il ne demande pas « es-tu
 * sûr ? » : il énonce les **deux moitiés** de la règle, et c'est tout son
 * objet.
 *
 *   · ce que le blocage FAIT — plus aucune nouvelle affaire, ses trajets
 *     quittent les recherches du lecteur ;
 *   · ce qu'il NE FAIT PAS — la livraison en cours continue, avec sa
 *     conversation, son rendez-vous, son code et l'avis qui suivra (BLO-01).
 *
 * *Une confirmation qui n'apprend rien est un péage ; une confirmation qui
 * énonce une règle invisible est le seul endroit où cette règle sera lue.*
 *
 * Les deux listes et leurs clés viennent de `lib/blocage-de-membre.ts`, pur et
 * dupliqué à l'octet avec le téléphone : ce composant ne décide d'aucune
 * conséquence, il les récite.
 *
 * ET LE DÉBLOCAGE N'A PAS DE FENÊTRE : `DEBLOCAGE_DEMANDE_CONFIRMATION` vaut
 * `false` — réversible, sans effet de bord, et *une confirmation devant un
 * geste sans conséquence apprend à confirmer sans lire*.
 */
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Ban, CheckCircle2, X } from "lucide-react";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { blockMember } from "@/services/blocks.api";
import { cleDeLaConsequence, consequencesDuBlocage } from "@/lib/blocage-de-membre";

export default function BlockDialog({
  slug,
  firstName,
  onCloseAction,
  onBlockedAction,
}: {
  slug: string;
  firstName: string;
  onCloseAction: () => void;
  /** Appelé une seule fois, quand l'état est POSÉ (créé ou déjà présent). */
  onBlockedAction: () => void;
}) {
  const t = useTranslations("blocage");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  // ANO-WEB-94/95 — focus piégé dans la fenêtre, rendu au geste de départ, Échap ferme.
  useDialogFocus(dialogRef, true, onCloseAction);

  const { faites, epargnees } = consequencesDuBlocage();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      // BLO-03 — « déjà bloqué » n'est PAS un échec : l'état visé est atteint,
      // et un double clic après une coupure réseau ne doit pas afficher une
      // erreur. On ne lit donc même pas `alreadyBlocked` ici.
      await blockMember(slug);
      onBlockedAction();
      onCloseAction();
    } catch {
      setError(t("echec"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="block-dialog-title"
    >
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-4 shadow-xl dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="block-dialog-title"
            className="flex items-center gap-2 text-intertitre font-semibold text-slate-900 dark:text-white"
          >
            <Ban size={15} className="text-red-600" />
            {t("titre", { prenom: firstName })}
          </h2>
          <button
            type="button"
            onClick={onCloseAction}
            aria-label={t("annuler")}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={16} />
          </button>
        </div>

        <p className="mt-2 text-secondaire leading-relaxed text-slate-600 dark:text-slate-400">{t("invite")}</p>

        <Moitie titre={t("ceQuiChange")}>
          {faites.map((c) => (
            <li key={c} className="flex items-start gap-2">
              <Ban size={13} className="mt-0.5 shrink-0 text-red-600" aria-hidden />
              <span>{t(cleDeLaConsequence(c))}</span>
            </li>
          ))}
        </Moitie>

        <Moitie titre={t("ceQuiNeChangePas")}>
          {epargnees.map((c) => (
            <li key={c} className="flex items-start gap-2">
              <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-teal-700 dark:text-teal-400" aria-hidden />
              <span>{t(cleDeLaConsequence(c))}</span>
            </li>
          ))}
        </Moitie>

        {error && <p className="mt-3 text-secondaire text-red-600 dark:text-red-400">{error}</p>}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onCloseAction}
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-corps font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
          >
            {t("annuler")}
          </button>
          <button
            type="submit"
            aria-busy={busy}
            className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-corps font-semibold text-white disabled:opacity-70"
            disabled={busy}
          >
            {busy ? t("enCours") : t("bloquer")}
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * Une moitié, avec son titre. Les deux se distinguent par le GLYPHE et pas
 * seulement par l'en-tête : *deux listes qui ne diffèrent que par leur titre
 * se lisent comme une seule.*
 */
function Moitie({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div className="mt-3">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{titre}</p>
      <ul className="mt-1.5 space-y-1.5 text-secondaire leading-relaxed text-slate-700 dark:text-slate-300">
        {children}
      </ul>
    </div>
  );
}
