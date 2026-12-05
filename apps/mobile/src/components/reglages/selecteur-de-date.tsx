/**
 * selecteur-de-date.tsx — une rangée dont la droite est une DATE (D182)
 * ======================================================================
 * Ce fichier sert **iOS** ; Android a son jumeau, et la raison est écrite plus
 * bas. Le motif est celui de `selecteur-de-reglage` (D149) et
 * d'`interrupteur-de-reglage` : un couple `.tsx` / `.android.tsx`, choisi par
 * Metro, parce que *« universel » décrit la SIGNATURE, jamais la justesse*
 * (A207, relu par D143).
 *
 * ── LE CONTRÔLE EST CELUI DU SYSTÈME, PAS UN CALENDRIER REDESSINÉ ───────────
 * `DatePicker` de SwiftUI, en style **`compact`** : un champ court « 3 déc.
 * 1994 » qui ouvre le calendrier d'iOS en infobulle. C'est exactement le
 * contrôle de droite d'une rangée de Réglages — et une date de naissance est le
 * cas où le natif gagne largement : la molette d'iOS saute de décennie, un
 * calendrier maison fait défiler quatre cents mois.
 *
 * `labelsHidden` : le libellé est déjà la rangée, à gauche. Le laisser
 * l'écrirait deux fois et un lecteur d'écran l'annoncerait deux fois (la même
 * décision qu'`interrupteur-de-reglage` prend pour son `label`).
 *
 * ── LES BORNES NE SONT PAS DÉCORATIVES ──────────────────────────────────────
 * `range` interdit au sélecteur de proposer une date que le serveur refusera.
 * *Un contrôle qui affiche une valeur qu'il n'applique pas est pire qu'un
 * contrôle vide* (D99 3C, D100) — et ici le refus serait un `TOO_YOUNG` que le
 * membre ne peut pas relier à son geste. Les bornes viennent de l'APPELANT, qui
 * les tient du serveur.
 *
 * ── D197 — CE QU'IL NE SAIT PLUS, ET C'EST UN GAIN ──────────────────────────
 * Écrit pour un seul écran, ce composant portait **deux règles de cet écran** :
 * il ouvrait le calendrier sur `dateDOuverture(valeur, maintenant)` — le plafond
 * des seize ans, qui n'a de sens que pour une date de NAISSANCE — et il lisait
 * « aucune » dans le dictionnaire `profil`. Les deux étaient justes pour son
 * unique appelant, et fausses pour le deuxième : une alerte de trajet s'ouvre
 * sur DEMAIN, et ne parle pas du profil.
 *
 * *Une justification de composant vaut pour le contexte qui l'a motivée* (D104),
 * et un composant devenu partagé décrit encore son PREMIER appelant (D105). La
 * correction suit la forme du `BackButton` : ce qui compte passe par la
 * SIGNATURE — `ouverture` et `libelleVide` sont requis, donc chaque appelant
 * dit ce qu'il veut au lieu d'hériter de ce que voulait le premier.
 *
 * ── CE QU'IL NE FAIT PAS ────────────────────────────────────────────────────
 * Il ne valide pas, il ne rend jamais une date hors bornes, et il n'ENREGISTRE
 * pas : il remonte un `YYYY-MM-DD` à l'écran, qui l'enregistre avec les autres
 * saisies, au bouton. *Un geste s'applique, une saisie se confirme* (D182 2A).
 */
import { DatePicker, Host } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  datePickerStyle,
  environment,
  labelsHidden,
  tint,
} from '@expo/ui/swift-ui/modifiers';

import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { Brand } from '@/constants/theme';
import { dateDepuisISO, isoDepuisDate } from '@/lib/date-de-naissance';
import type { NomDIcone } from '@/lib/icones';

export type ProprietesDeSelecteurDeDate = {
  icone: NomDIcone;
  libelle: string;
  /** `YYYY-MM-DD`, ou `null` quand le membre n'a rien déclaré. */
  valeur: string | null;
  onChangeAction: (iso: string) => void;
  /** Les bornes que le serveur accepte — jamais des nombres choisis ici. */
  bornes: { debut: Date; fin: Date };
  /**
   * La date sur laquelle le contrôle S'OUVRE quand `valeur` est nulle.
   *
   * Jamais « aujourd'hui » par défaut : selon l'écran, aujourd'hui est hors
   * bornes (une naissance) ou le premier jour utile (une alerte). *Le composant
   * ne peut pas le savoir, donc il ne le devine pas.*
   */
  ouverture: Date;
  /**
   * Ce qui s'écrit à droite de la rangée quand il n'y a pas encore de date.
   *
   * **Lu par le seul rendu Android**, et c'est voulu : sur iOS le `DatePicker`
   * compact PORTE sa valeur, il n'y a pas de place pour un mot. Le type est
   * commun aux deux rendus (D143 : deux rendus se justifient, deux règles non),
   * donc la prop existe des deux côtés même si une seule la lit.
   */
  libelleVide: string;
  /**
   * **D205 — LA LANGUE DE L'APP, et pas celle de l'appareil.**
   *
   * Le contrôle est natif : il n'hérite d'aucun contexte `use-intl`, et il
   * rendait « 5 **Dec** 2010 » dans une interface française — vu sur la
   * capture du 05/12. Un membre qui a mis Yamba en français sur un téléphone
   * en anglais lisait un mois anglais.
   *
   * SwiftUI expose la valeur d'environnement et `@expo/ui` la relaie :
   * `environment({ key: 'locale', value })` — vérifié dans le `.d.ts` du
   * paquet INSTALLÉ, jamais supposé (D202).
   */
  langue: string;
};

export function SelecteurDeDate({
  icone,
  libelle,
  valeur,
  onChangeAction,
  bornes,
  ouverture,
  langue,
}: ProprietesDeSelecteurDeDate) {
  return (
    <RangeeDeReglage
      icone={icone}
      libelle={libelle}
      controle={
        /**
         * **Le nom accessible passe par un MODIFICATEUR, pas par une prop du
         * `Host`.** `HostProps` n'expose pas `accessibilityLabel` — vérifié dans
         * `build/swift-ui/Host/index.d.ts`, et `tsc` l'a dit avant moi. Posé sur
         * le `DatePicker`, il nomme le contrôle que VoiceOver atteint
         * réellement, ce qui est de toute façon la bonne place : nommer l'hôte
         * aurait nommé une boîte vide.
         */
        <Host matchContents>
          <DatePicker
            selection={dateDepuisISO(valeur) ?? ouverture}
            range={{ start: bornes.debut, end: bornes.fin }}
            displayedComponents={['date']}
            onDateChange={(d) => {
              /**
               * **Une date illisible ne remonte pas.** Le sélecteur ne devrait
               * pas en produire, mais une valeur qui traverse un pont natif se
               * vérifie : `isoDepuisDate` rend `null` sur `Invalid Date`, et on
               * préfère ne rien dire qu'écrire `NaN-NaN-NaN` dans le
               * formulaire.
               */
              const iso = isoDepuisDate(d);
              if (iso !== null) onChangeAction(iso);
            }}
            /**
             * **La mangue passe par `tint`, pas par une prop `color`** :
             * `DatePickerProps` n'en a aucune — vérifié dans le paquet installé
             * (`build/swift-ui/DatePicker/index.d.ts`), pas supposé. Et `tint`
             * est la teinte SwiftUI exacte, là où le `seedColor` d'un `Host`
             * GÉNÈRE une palette (le défaut mesuré sur Android par
             * `interrupteur-de-reglage`).
             */
            modifiers={[
              datePickerStyle('compact'),
              labelsHidden(),
              tint(Brand.mango),
              accessibilityLabel(libelle),
              // D205 — la langue de l'APP. Sans elle, le mois suit l'appareil.
              environment({ key: 'locale', value: langue }),
            ]}
          />
        </Host>
      }
    />
  );
}
