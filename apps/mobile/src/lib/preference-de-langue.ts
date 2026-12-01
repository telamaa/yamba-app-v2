/**
 * preference-de-langue.ts — la règle de la langue sur le téléphone (D44 · D147)
 * =============================================================================
 * **PUR** (frontière A223) : seul import, un fichier TypeScript pur. Les effets
 * — trousseau, en-tête `x-locale` — vivent ailleurs.
 *
 * ── L'ORDRE EST L'INVERSE DE CELUI DU THÈME, ET C'EST LE CŒUR DU FICHIER ────
 * Thème (`preference-de-theme.ts`) : **local › compte › défaut**.
 * Langue (ici) : **compte › local › appareil**.
 *
 * Ce n'est pas une incohérence, c'est D147 1A. *Un thème est une propriété de
 * l'écran qu'on regarde ; une langue est une propriété de la personne qui lit.*
 * D44 l'écrit depuis des mois pour le serveur — « une locale par UTILISATEUR,
 * pas par appareil » — et ajoute la raison décisive : `preferredLocale` décide
 * aussi **la langue des e-mails et des notifications**. Un membre qui a choisi
 * l'anglais lit l'anglais, même depuis un téléphone en français.
 *
 * ── POURQUOI LE CHOIX LOCAL NE SE FAIT PAS ÉCRASER POUR AUTANT ──────────────
 * Parce qu'il n'entre jamais en conflit avec le compte : **changer la langue
 * ÉCRIT dans le compte** quand on est connecté (`PATCH /auth/me/locale`, comme
 * le site). Les deux sources disent alors la même chose. Le choix local ne sert
 * donc qu'au visiteur SANS compte — et il survit à son inscription, puisque
 * `preferredLocale` est initialisée depuis l'en-tête `x-locale`, que ce même
 * choix alimente.
 *
 * *Deux sources qui ne divergent jamais n'ont pas besoin d'arbitre ; l'ordre
 * n'est là que pour le cas où elles divergeraient quand même* — un compte
 * modifié depuis le site pendant que le téléphone dormait, par exemple. Et dans
 * ce cas, c'est le compte qui a raison.
 */
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  isSupportedLocale,
  resolveLocale,
  type SupportedLocale,
} from '@packages/api-contracts/locale';

export { DEFAULT_LOCALE, SUPPORTED_LOCALES, isSupportedLocale, resolveLocale };
export type { SupportedLocale };

/** La clé de stockage. Même préfixe que le thème : un trousseau est partagé. */
export const CLE_DE_LA_LANGUE = 'yamba.preferredLocale';

export type SourcesDeLangue = {
  /** `User.preferredLocale`, appris au login et à `/auth/me`. PRIORITAIRE (D44). */
  compte?: string | null;
  /** Ce que CET appareil a mémorisé — le choix d'un visiteur sans compte. */
  local?: string | null;
  /** L'étiquette de langue de l'appareil (`fr-FR`, `en-US,en;q=0.9`…). */
  appareil?: string | null;
};

/** D44 — le compte d'abord, puis l'appareil, puis le défaut. */
export function choisirLaLangue({ compte, local, appareil }: SourcesDeLangue): SupportedLocale {
  for (const brut of [compte, local, appareil]) {
    if (brut == null) continue;
    const resolu = resolveLocale(brut);
    // `resolveLocale` rend TOUJOURS une locale supportée : elle replie sur le
    // défaut. On ne peut donc pas s'en servir pour distinguer « absent » de
    // « inconnu », et une source illisible retomberait silencieusement sur le
    // français en coupant court aux sources suivantes. D'où le garde STRICT
    // avant elle — c'est la même nuance que `isThemePreference` face à
    // `resolveThemePreference`, et c'est elle qui rend l'ordre réel.
    if (isSupportedLocale(basePremiere(brut))) return resolu;
  }
  return DEFAULT_LOCALE;
}

/**
 * La base de la PREMIÈRE étiquette d'une liste `Accept-Language`, en minuscules
 * et sans région : `"en-US,en;q=0.9,fr"` → `"en"`. Recopiée de la logique de
 * `resolveLocale` parce qu'elle n'expose pas cette étape, et que c'est elle qui
 * permet de dire « cette source ne sait rien » au lieu de « elle dit fr ».
 */
function basePremiere(brut: string): string {
  const premiere = brut.split(',')[0]?.trim() ?? '';
  return premiere.split(';')[0]?.split('-')[0]?.split('_')[0]?.toLowerCase() ?? '';
}

/**
 * Faut-il pousser ce choix au serveur ? Comme pour le thème : seulement s'il
 * diffère de ce que le compte porte. Elle DÉCIDE, elle n'écrit pas (CQS, D88).
 */
export function faudraitPousserLaLangue(choix: SupportedLocale, compte?: string | null): boolean {
  return choix !== compte;
}

/**
 * L'ordre d'affichage des langues et leur nom DANS la langue elle-même.
 *
 * *Une langue se nomme dans sa propre langue, jamais traduite* : un membre qui
 * ne lit pas le français doit reconnaître « Français » pour en sortir. C'est la
 * raison pour laquelle ces deux libellés ne vivent PAS dans les dictionnaires —
 * ils seraient alors traduits, et « English » deviendrait « Anglais » sur un
 * téléphone français, invisible pour qui le cherche.
 */
export const LANGUES_AFFICHEES: readonly { code: SupportedLocale; nom: string }[] = [
  { code: 'fr', nom: 'Français' },
  { code: 'en', nom: 'English' },
];
