/**
 * selecteur-de-date.android.tsx — la même date, la grammaire de Material (D182)
 * ==============================================================================
 * Le jumeau (`selecteur-de-date.tsx`) sert iOS, où le `DatePicker` de SwiftUI en
 * style `compact` EST le contrôle de droite d'une rangée de Réglages.
 *
 * **Android n'a pas cet équivalent compact.** `@expo/ui/jetpack-compose` offre
 * deux formes — vérifié dans le paquet installé
 * (`build/jetpack-compose/DatePicker/index.d.ts`), pas supposé :
 *
 *   · `DateTimePicker`     → un calendrier Material 3 **en ligne**, pleine
 *                            hauteur. Dans une rangée de 44 pt, impossible.
 *   · `DatePickerDialog`   → le calendrier dans une fenêtre modale, avec ses
 *                            boutons de confirmation. **C'est le motif des
 *                            Réglages d'Android** pour une date.
 *
 * D'où la forme de ce fichier : la rangée montre la date courante, et le toucher
 * ouvre le dialogue — exactement ce que fait `selecteur-de-reglage.android.tsx`
 * pour un choix fermé. *« Universel » décrit la signature, jamais la justesse*
 * (A207).
 *
 * ── DEUX DIFFÉRENCES AVEC iOS, ASSUMÉES ─────────────────────────────────────
 * **① LA DATE EST CONFIRMÉE PAR LE SYSTÈME.** Le dialogue Material a « OK » et
 * « Annuler » ; iOS valide au geste. Les deux rendent la même chose à l'écran
 * (un `YYYY-MM-DD`), donc l'écran appelant n'a pas à savoir lequel il a sous les
 * doigts. C'est le contrat qui est partagé, pas l'interaction — et c'est le but.
 *
 * **② LA MANGUE PASSE PAR `color`, et elle est EXACTE.** `DatePickerDialogProps`
 * porte un `color: ColorValue` que Compose applique au jour sélectionné, au
 * titre et au bord d'aujourd'hui. On n'emploie donc PAS le `seedColor` d'un
 * `Host`, qui GÉNÈRE une palette et rend le mangue brun — le défaut mesuré à
 * l'écran par `interrupteur-de-reglage.android.tsx`.
 *
 * ── LE `Host` EST DE TAILLE NULLE, et c'est voulu ────────────────────────────
 * `DatePickerDialog` se présente dans sa propre fenêtre (même mécanique que
 * l'`AlertDialog` du sélecteur de réglage) : il n'occupe aucune place dans la
 * mise en page. L'hôte n'a rien à mesurer, et la rangée garde sa hauteur.
 */
import { DatePickerDialog, Host } from '@expo/ui/jetpack-compose';
import { useState } from 'react';

import { useLocale } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { Brand } from '@/constants/theme';
import { dateDepuisISO, isoDepuisDate } from '@/lib/date-de-naissance';
import { formatDayMonthYear } from '@/lib/trip-format';
import type { ProprietesDeSelecteurDeDate } from '@/components/reglages/selecteur-de-date';

export function SelecteurDeDate({
  icone,
  libelle,
  valeur,
  onChangeAction,
  bornes,
  ouverture,
  libelleVide,
}: ProprietesDeSelecteurDeDate) {
  /**
   * **D205 — `langue` N'EST PAS LUE ICI, et c'est une limite, pas un oubli.**
   *
   * Le rendu iOS reçoit la langue de l'app par l'environnement SwiftUI
   * (`environment({ key: 'locale', … })`), parce que son `DatePicker` compact
   * EST la valeur affichée : sans elle, il écrivait « 5 Dec 2010 » sous une
   * interface française.
   *
   * `@expo/ui` n'expose **aucun** équivalent pour le `DatePickerDialog` de
   * Jetpack Compose : `CompositionLocalProvider` ne porte que
   * `minimumInteractiveComponentSize` — vérifié dans le `.d.ts` du paquet
   * installé. L'intérieur de la boîte suivra donc la langue de l'appareil.
   *
   * **Ce que le membre LIT dans la rangée, lui, est déjà juste** :
   * `formatDayMonthYear(valeur, locale)` formate avec la langue de l'app. Le
   * défaut vu sur iOS n'a donc pas d'équivalent visible ici.
   *
   * *Une limite nommée vaut mieux qu'un silence qui ressemble à un oubli.*
   * **Dette nommée (D205 1B).**
   */
  // `useLocale()` rend une chaîne ; le formateur veut la langue FERMÉE du
  // contrat (D-1 : la liste des langues n'a qu'un domicile).
  const locale = useLocale() as SupportedLocale;
  const [ouvert, setOuvert] = useState(false);

  return (
    <>
      <RangeeDeReglage
        icone={icone}
        libelle={libelle}
        valeur={formatDayMonthYear(valeur, locale) || libelleVide}
        onPressAction={() => setOuvert(true)}
      />
      {ouvert ? (
        <Host matchContents>
          <DatePickerDialog
            initialDate={(dateDepuisISO(valeur) ?? ouverture).toISOString()}
            selectableDates={{ start: bornes.debut, end: bornes.fin }}
            color={Brand.mango}
            onDateSelected={(d) => {
              const iso = isoDepuisDate(d);
              if (iso !== null) onChangeAction(iso);
              setOuvert(false);
            }}
            onDismissRequest={() => setOuvert(false)}
          />
        </Host>
      ) : null}
    </>
  );
}
