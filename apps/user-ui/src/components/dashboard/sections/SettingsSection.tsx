"use client";

/**
 * SettingsSection.tsx — « Paramètres » : langue, thème, notifications (ANO-WEB-86, recette 5.26)
 * ==============================================================================================
 * L'écran était un reste de maquette : quatre lignes, un « Changer » sans gestionnaire et deux
 * bascules à `useState` local. Rien n'était enregistré, et l'état repartait à zéro au
 * rechargement — un membre pouvait croire avoir coupé ses emails.
 *
 * Chaque ligne porte maintenant le VRAI réglage, et chaque réglage vit là où il a un effet :
 *
 *   - « Langue » → la préférence du COMPTE (`PATCH /auth/me/locale`, D44 : c'est elle qui décide
 *     la langue des emails). On réutilise le sélecteur de l'en-tête, un seul geste dans le code ;
 *   - « Thème » → une préférence d'AFFICHAGE, sans effet serveur : le provider de thème, donc le
 *     navigateur (`localStorage`), avec le choix « Automatique » que le libellé annonçait déjà ;
 *   - « Notifications email » → `messagingReminderEmails` (D61), la seule préférence email qui
 *     existe côté serveur. Les emails transactionnels d'un Deal en cours ne se coupent pas : on
 *     le DIT, au lieu de proposer une bascule qui ne les couperait pas ;
 *   - « Notifications push » → rien n'est branché : la ligne informe, sans contrôle décoratif.
 *
 * Préférences email plus fines (par famille d'événement) et push : candidat au registre (D-next).
 */
import { useEffect, useState } from "react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { ORDRE_DAFFICHAGE, type Theme } from "@/components/theme/theme";
import { useQueryClient } from "@tanstack/react-query";
import { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";
import SectionHeader from "@/components/dashboard/SectionHeader";
import { CardSection, SettingRow, ToggleRow } from "@/components/dashboard/DashboardUI";
import HeaderLocaleSwitcher from "@/components/layout/header/HeaderLocaleSwitcher";
import useUser from "@/hooks/useUser";
import { updateMyPreferences } from "@/services/privacy.api";

/**
 * D147 — l'ordre d'affichage vient de `components/theme/theme.ts`, qui le porte pour les
 * deux consommateurs du site. La liste était recopiée ici ; `theme.ts` en avait déjà une,
 * dans un autre ordre, pour un autre usage (l'ensemble VALIDE). *Deux listes des mêmes
 * trois mots dans deux ordres est exactement comment une interface finit par proposer un
 * choix que le contrat ne connaît pas* (D110).
 */
const THEMES = ORDRE_DAFFICHAGE;
type ChoixTheme = Theme;

export default function SettingsSection({ copy }: { copy: DashboardCopy }) {
  const { lang } = useUiPreferences();
  const { user } = useUser();
  const qc = useQueryClient();
  const { theme, setTheme } = useTheme();
  const [monte, setMonte] = useState(false);
  const [relances, setRelances] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);

  // le thème n'est connu qu'au montage (anti-flash) : avant, on n'affiche aucun choix
  // comme actif plutôt que d'en désigner un au hasard.
  useEffect(() => setMonte(true), []);

  useEffect(() => {
    const serveur = (user as { messagingReminderEmails?: boolean } | null | undefined)?.messagingReminderEmails;
    if (typeof serveur === "boolean") setRelances(serveur);
  }, [user]);

  /**
   * D147 — **LE CHOIX DE THÈME REMONTE AU COMPTE, ET SON ÉCHEC EST SILENCIEUX.**
   *
   * `SettingsSection` disait jusqu'ici « une préférence d'AFFICHAGE, sans effet serveur ».
   * C'était vrai et c'était le trou : rien ne suivait le membre d'un appareil à l'autre.
   * L'écriture sert d'AMORCE pour un navigateur neuf (D147 1A) — le navigateur courant,
   * lui, est déjà servi par `localStorage`, donc un échec réseau ne change RIEN à ce que
   * le membre voit. Il ne remonte donc pas à l'écran.
   *
   * C'est l'inverse de `basculerRelances` juste en dessous, qui revient en arrière quand
   * l'écriture rate : *une bascule n'affiche que ce qui est enregistré* — mais celle-là
   * décide d'un ENVOI réel, pas d'une couleur. **La même mécanique mérite deux traitements
   * quand les conséquences d'un échec diffèrent.**
   */
  async function choisirLeTheme(choix: ChoixTheme) {
    setTheme(choix);
    if (!user) return; // visiteur : le choix vit dans son navigateur, et c'est tout
    try {
      await updateMyPreferences({ themePreference: choix });
      qc.invalidateQueries({ queryKey: ["user"] });
    } catch {
      /* le thème affiché est déjà le bon : rien à dire, rien à annuler */
    }
  }

  /** La bascule n'affiche que ce qui est ENREGISTRÉ : en cas d'échec, elle revient et le dit. */
  async function basculerRelances(suivant: boolean) {
    setRelances(suivant);
    setErreur(null);
    try {
      await updateMyPreferences({ messagingReminderEmails: suivant });
      qc.invalidateQueries({ queryKey: ["user"] });
    } catch {
      setRelances(!suivant);
      setErreur(copy.emailNotifError);
    }
  }

  const choixActif: ChoixTheme | null = monte ? ((THEMES as readonly string[]).includes(theme ?? "") ? (theme as ChoixTheme) : "system") : null;
  const libelleTheme: Record<ChoixTheme, string> = {
    system: copy.themeAuto,
    light: copy.themeLight,
    dark: copy.themeDark,
  };

  return (
    <>
      <SectionHeader title={copy.settings.title} subtitle={copy.settings.sub} />

      <CardSection>
        <SettingRow
          label={copy.language}
          description={lang === "fr" ? "Français" : "English"}
          control={<HeaderLocaleSwitcher variant="inline" />}
        />
        <SettingRow
          label={copy.theme}
          description={choixActif === "system" || choixActif === null ? copy.themeAutoSub : libelleTheme[choixActif]}
          control={
            <div className="flex rounded-full bg-slate-100 p-0.5 dark:bg-slate-900">
              {THEMES.map((choix) => (
                <button
                  key={choix}
                  type="button"
                  aria-pressed={choixActif === choix}
                  onClick={() => void choisirLeTheme(choix)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                    choixActif === choix
                      ? "bg-white text-slate-900 shadow-sm dark:bg-white dark:text-slate-900"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  {libelleTheme[choix]}
                </button>
              ))}
            </div>
          }
        />
        <ToggleRow
          label={copy.emailNotif}
          description={copy.emailNotifSub}
          checked={relances}
          onChangeAction={basculerRelances}
        />
        {erreur && <p className="pb-2 text-xs text-red-600 dark:text-red-400">{erreur}</p>}
        {/* Aucun contrôle : le push n'est pas branché, et une bascule inerte serait un mensonge. */}
        <SettingRow label={copy.pushNotif} description={copy.pushNotifSub} />
      </CardSection>
    </>
  );
}
