/**
 * preference-de-theme.ts — la règle du thème sur le téléphone (D147)
 * ==================================================================
 * **PUR, et c'est la frontière A223** : aucun import de module Expo ou React
 * Native, pour que le harnais (`testEnvironment: node`) puisse le charger. Le
 * seul import est un fichier TypeScript pur — la liste partagée de D147.
 * Tout ce qui TOUCHE au système (SecureStore, `Appearance`) vit dans
 * `theme-store.ts`, que le harnais ne charge pas.
 *
 * ── DEUX VOCABULAIRES, ET ILS NE SE RENCONTRENT QU'ICI ──────────────────────
 * Yamba dit **`system`**. React Native dit **`auto`**. Ce n'est pas un détail de
 * nommage : `Appearance.setColorScheme('system')` ne lève pas, **elle ne fait
 * rien** — la valeur n'est pas dans son union, et une surcharge silencieusement
 * ignorée se lit exactement comme une surcharge appliquée. C'est le défaut que
 * ce dépôt a payé sur les Material Symbols (`favorite_border` avec un souligné
 * pour `expo-router`, un tiret pour `@expo/vector-icons`) et sur les icônes de
 * D143 1B. D'où `pourAppearance()` : **un seul endroit traduit**, et une fiche
 * prouve que la traduction est totale.
 *
 * ── LA RÈGLE DE CONFLIT (D147 1A) ───────────────────────────────────────────
 * **L'appareil gagne, le compte amorce.** `choisirLaPreference()` prend le choix
 * LOCAL s'il existe, sinon celui du compte, sinon le défaut. Un thème est une
 * propriété de l'écran qu'on regarde — téléphone OLED la nuit, poste de bureau
 * en plein jour — là où la langue est une propriété de la personne qui lit, et
 * l'emporte donc sur l'appareil (D44).
 *
 * *Pourquoi « local absent » et non « local = system »* : les deux ne disent pas
 * la même chose. **Absent** signifie « ce membre n'a jamais réglé le thème sur
 * CET appareil », donc le compte a quelque chose à dire. **`system`** signifie
 * « il a réglé, et il a choisi de suivre l'OS » — et ce choix doit survivre à la
 * valeur du compte, sinon on le lui reprend à chaque synchronisation. C'est la
 * leçon de D106 mot pour mot : *quand on persiste un état, on se demande ce que
 * sa valeur VIDE signifie* — ici elle a deux sens, donc elle ne peut pas être
 * `system`.
 */
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_PREFERENCES,
  isThemePreference,
  type ThemePreference,
} from '@packages/api-contracts/theme';

export { DEFAULT_THEME_PREFERENCE, THEME_PREFERENCES, isThemePreference };
export type { ThemePreference };

/** La clé de stockage. Préfixée par le produit : un trousseau est partagé. */
export const CLE_DU_THEME = 'yamba.themePreference';

/**
 * Le vocabulaire d'`Appearance` (React Native 0.88, `ColorSchemeOverride`) :
 * `'light' | 'dark' | 'auto' | 'unspecified'`. On n'en utilise que trois —
 * `unspecified` est le cas « plateforme hors arbre », jamais un choix de membre.
 */
export type SurchargeDApparence = 'light' | 'dark' | 'auto';

/** Yamba → React Native. `system` devient `auto`, qui RETIRE la surcharge. */
export function pourAppearance(preference: ThemePreference): SurchargeDApparence {
  return preference === 'system' ? 'auto' : preference;
}

/**
 * L'ordre dans lequel les trois choix se présentent à l'écran. Il n'appartient
 * PAS au contrat partagé (`theme.ts` le dit) : c'est une décision d'interface,
 * et le défaut vient en tête parce qu'on lit d'abord ce qu'on a déjà.
 */
export const ORDRE_DAFFICHAGE: readonly ThemePreference[] = ['system', 'light', 'dark'];

export type SourcesDeTheme = {
  /** Ce que CET appareil a mémorisé. `null` = jamais réglé ici. */
  local?: ThemePreference | null;
  /** `User.themePreference`, appris au login et à `/auth/me`. */
  compte?: string | null;
};

/** D147 1A — l'appareil gagne, le compte amorce, le défaut ferme la marche. */
export function choisirLaPreference({ local, compte }: SourcesDeTheme): ThemePreference {
  if (isThemePreference(local)) return local;
  if (isThemePreference(compte)) return compte;
  return DEFAULT_THEME_PREFERENCE;
}

/**
 * Faut-il pousser ce choix au serveur ? Seulement s'il DIFFÈRE de ce que le
 * compte porte déjà — sinon chaque ouverture d'écran écrirait en base.
 *
 * *Une fonction qui répond à une question n'écrit jamais* (CQS, leçon D88) :
 * celle-ci décide, l'appelant écrit.
 */
export function faudraitPousser(choix: ThemePreference, compte?: string | null): boolean {
  return choix !== compte;
}
