"use client";

/**
 * PasskeysSection.tsx — mes clés d'accès (D155, lot 1 ③)
 * ======================================================
 * Ajouter, renommer, retirer. Les deux gestes qui CHANGENT un moyen de se
 * connecter passent par la porte sudo (D65), exactement comme le mot de passe et
 * l'adresse juste au-dessus ; **lire la liste, non** — elle ne change rien, et
 * l'exiger rendrait la page Sécurité inouvrable sans code e-mail.
 *
 * ── UN SEUL VOCABULAIRE POUR LES DEUX ÉCRANS ────────────────────────────────
 * Les textes viennent de `auth.passkeys`, **le même namespace que le formulaire
 * de connexion**. Une seconde copie dans `DashboardCopy` aurait divergé au
 * premier ajout — c'est le défaut que D110 a compté 51 fois sur ce front.
 */
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound, ShieldAlert } from "lucide-react";

import type { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import { CardSection } from "@/components/dashboard/DashboardUI";
import SudoGate from "@/components/dashboard/sections/SudoGate";
import { formatRelativeDate } from "@/lib/public-user.helpers";
import { cleDeMessage, doitAvertirDeLaFragilite, NAMESPACE_DES_MESSAGES } from "@/lib/auth/passkeys";
import { isSudoRequired } from "@/services/account.api";
import {
  codeDuNavigateur,
  codeDuServeur,
  enregistrerUneClef,
  fetchMyPasskeys,
  renommerUneClef,
  revoquerUneClef,
  type Passkey,
} from "@/services/passkeys.api";
import { CIBLE_TACTILE } from "@/lib/boutons/cible-tactile";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";

export default function PasskeysSection({ copy }: { copy: DashboardCopy }) {
  const t = useTranslations(NAMESPACE_DES_MESSAGES);
  /**
   * ⛔ R72 ⑤ — ce rétrécissement se faisait ICI, à la main, et son commentaire
   * l'avouait : *« `formatRelativeDate` ne connaît que les deux langues de
   * Yamba »*. Il est fait **une fois** dans `UiPreferencesProvider`
   * (`useLocale() as UiLang`) ; le refaire localement, c'est trancher à nouveau
   * une question que rien n'oblige à trancher deux fois (D110).
   */
  const { lang: locale } = useUiPreferences();
  const [clefs, setClefs] = useState<Passkey[] | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [porte, setPorte] = useState(false);
  const [message, setMessage] = useState<{ ton: "ok" | "err"; texte: string } | null>(null);
  const [renomme, setRenomme] = useState<{ id: string; nom: string } | null>(null);
  /**
   * `true` quand la création est impossible — et **pour deux raisons
   * distinctes**, qui ne se découvrent pas au même moment :
   *
   *   · le NAVIGATEUR ne sait pas faire → connu au montage ;
   *   · le SERVEUR répond `PASSKEYS_UNAVAILABLE` (environnement non configuré,
   *     D153 bis 1A) → **connu seulement au premier essai.**
   *
   * Vu à l'écran le 02/12 : le bouton restait offert dans le second cas, donc le
   * membre pouvait cliquer deux fois sur une fonction éteinte. *Un contrôle qui
   * affirme ce que le produit ne fait pas* (D100) — on cesse donc de l'offrir
   * dès que le serveur l'a dit une fois.
   */
  const [incapable, setIncapable] = useState(false);

  const charger = useCallback(
    () => fetchMyPasskeys().then(setClefs).catch(() => setClefs([])),
    []
  );
  useEffect(() => {
    void charger();
    // `browserSupportsWebAuthn` est synchrone, mais il touche `navigator` : il ne
    // peut pas être appelé au rendu serveur, d'où cet effet.
    void import("@simplewebauthn/browser").then((m) => setIncapable(!m.browserSupportsWebAuthn()));
  }, [charger]);

  /** Joue un geste sensible ; sur 403 SUDO_REQUIRED, ouvre la porte et le rejouera. */
  const sensible = useCallback(
    async (geste: () => Promise<void>) => {
      setOccupe(true);
      setMessage(null);
      try {
        await geste();
      } catch (e) {
        if (isSudoRequired(e)) {
          setPorte(true);
        } else if (codeDuServeur(e) === "PASSKEYS_UNAVAILABLE") {
          // Un refus d'ENVIRONNEMENT, pas un refus de geste : on le dit une fois
          // et on retire le bouton.
          setIncapable(true);
          setMessage({ ton: "err", texte: t("errors.PASSKEYS_UNAVAILABLE") });
        } else {
          // **Jamais le `message` brut de l'API** (A146, D96) : on lit les deux
          // sortes de code et le dictionnaire fait la phrase.
          setMessage({ ton: "err", texte: t(cleDeMessage({ codeServeur: codeDuServeur(e), codeNavigateur: codeDuNavigateur(e) })) });
        }
      } finally {
        setOccupe(false);
      }
    },
    [t]
  );

  const ajouter = useCallback(
    () =>
      sensible(async () => {
        await enregistrerUneClef();
        await charger();
        setMessage({ ton: "ok", texte: t("added") });
      }),
    [charger, sensible, t]
  );

  const retirer = useCallback(
    (clef: Passkey) =>
      sensible(async () => {
        const { noPasskeyLeft } = await revoquerUneClef(clef.id);
        await charger();
        // `noPasskeyLeft` est une INFORMATION, pas un refus : retirer sa dernière
        // clé est permis (D153 bis 3A), et c'est au membre de le savoir.
        setMessage({ ton: "ok", texte: noPasskeyLeft ? t("noneLeft") : t("revoked") });
      }),
    [charger, sensible, t]
  );

  const valider = useCallback(
    (id: string, nom: string) =>
      sensible(async () => {
        await renommerUneClef(id, nom);
        await charger();
        setRenomme(null);
        setMessage({ ton: "ok", texte: t("renamed") });
      }),
    [charger, sensible, t]
  );

  const fragile = clefs !== null && doitAvertirDeLaFragilite(clefs);

  return (
    <CardSection>
      <div className="flex items-start justify-between gap-3 px-1 py-1">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <KeyRound size={15} aria-hidden="true" />
            {t("title")}
          </h3>
          <p className="text-corps text-slate-500 dark:text-slate-400">{t("intro")}</p>
        </div>
        {/* Un bouton qui ne peut pas marcher ne s'affiche pas (D100). */}
        {!incapable && (
          <button
            type="button"
            onClick={ajouter}
            disabled={occupe}
            aria-busy={occupe}
            className={`${CIBLE_TACTILE} shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-corps font-medium disabled:opacity-40 dark:border-slate-700`}
          >
            {occupe ? t("adding") : t("add")}
          </button>
        )}
      </div>

      {/* Le texte « ce navigateur ne sait pas » ne vaut QUE pour le navigateur :
          un refus du serveur porte déjà son propre message dans le bloc
          ci-dessous. Afficher les deux ferait lire deux causes pour un effet. */}
      {incapable && message === null && (
        <p className="mt-2 px-1 text-corps text-slate-500 dark:text-slate-400">{t("unsupported")}</p>
      )}

      {message && (
        <p
          role={message.ton === "err" ? "alert" : "status"}
          className={`mt-2 rounded-lg px-3 py-2 text-corps ${message.ton === "ok" ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200" : "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200"}`}
        >
          {message.texte}
        </p>
      )}

      {porte && (
        <div className="mt-3">
          <SudoGate copy={copy.sudo} onVerifiedAction={() => setPorte(false)} onCancelAction={() => setPorte(false)} />
        </div>
      )}

      {/* L'avertissement de fragilité n'apparaît QUE s'il apprend quelque chose :
          une clé non sauvegardée parmi d'autres ne met personne en danger. */}
      {fragile && (
        <p className="mt-2 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-corps text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldAlert size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t("fragile")}
        </p>
      )}

      <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
        {clefs === null ? (
          <li className="py-2 text-corps text-slate-500">…</li>
        ) : clefs.length === 0 ? (
          <li className="py-2 text-corps text-slate-500 dark:text-slate-400">{t("empty")}</li>
        ) : (
          clefs.map((clef) => (
            <li key={clef.id} className="flex items-center justify-between gap-3 py-2 text-corps">
              {renomme?.id === clef.id ? (
                <>
                  <input
                    value={renomme.nom}
                    onChange={(e) => setRenomme({ id: clef.id, nom: e.target.value.slice(0, 60) })}
                    placeholder={t("namePlaceholder")}
                    aria-label={t("rename")}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    disabled={occupe || renomme.nom.trim().length === 0}
                    onClick={() => valider(clef.id, renomme.nom)}
                    className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-corps font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
                  >
                    {t("rename")}
                  </button>
                </>
              ) : (
                <>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900 dark:text-white">{clef.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {/* **`formatRelativeDate` EXISTE DÉJÀ, et il est durci** (A224
                          lot 4 : sans son garde, une date illisible rendait « il y a
                          NaN mois »). On le réutilise, on ne le recopie pas. */}
                      {clef.lastUsedAt === null ? t("neverUsed") : t("lastUsed", { when: formatRelativeDate(clef.lastUsedAt, locale) })}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <button type="button" onClick={() => setRenomme({ id: clef.id, nom: clef.name })} className={`${CIBLE_TACTILE} text-corps underline`}>
                      {t("rename")}
                    </button>
                    <button type="button" disabled={occupe} onClick={() => retirer(clef)} className={`${CIBLE_TACTILE} text-corps text-red-700 underline disabled:opacity-40 dark:text-red-400`}>
                      {t("revoke")}
                    </button>
                  </div>
                </>
              )}
            </li>
          ))
        )}
      </ul>
    </CardSection>
  );
}
