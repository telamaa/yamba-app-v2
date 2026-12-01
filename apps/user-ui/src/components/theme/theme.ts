/**
 * theme.ts — la règle du thème, partagée entre le script anti-flash (serveur) et le provider (client)
 * ====================================================================================================
 * Remplace `next-themes` (recette manuelle du 18/09/2026). La bibliothèque rendait son script
 * anti-flash comme UN ÉLÉMENT REACT à l'intérieur d'un composant client : dès que ce sous-arbre est
 * (re)monté côté client, React 19.2 signale « Encountered a script tag while rendering React
 * component » — un script créé par React côté client ne s'exécute jamais. La parade d'alors
 * (monter le provider dans le layout racine « qui ne se remonte jamais », voir l'historique du
 * commentaire de `app/layout.tsx`) ÉVITAIT l'avertissement au lieu de le rendre impossible : la
 * recette l'a revu à l'écran. Aucune version corrigée de next-themes n'est publiée (0.4.6,
 * mars 2025).
 *
 * Ici, le script est une CHAÎNE, rendue par le layout RACINE — un composant serveur : son HTML est
 * adopté à l'hydratation et échappe à tout remontage client. Plus aucun `<script>` ne vit dans un
 * composant client. Une limite, vue à l'écran le 18/09 : une HYDRATATION QUI ÉCHOUE fait régénérer
 * l'arbre entier par React, script compris — l'avertissement y redevient possible, mais comme
 * symptôme de l'écart d'hydratation lui-même, à corriger à sa source.
 *
 * ── D147 — DEUX CHANGEMENTS, ET LE PREMIER SE VOIT À L'ŒIL ──────────────────────────────────────
 *
 * **① LE DÉFAUT N'EST PLUS `light`, C'EST `system`.** Le site FORÇAIT le clair à tout visiteur qui
 * n'avait rien choisi — y compris un visiteur dont l'appareil annonçait le sombre. Ce n'était pas
 * un oubli de code, c'était un littéral : `DEFAULT_THEME = "light"`. *Un réglage absent se lit
 * comme un choix, alors que personne ne l'a fait* (D100). La liste et le défaut viennent désormais
 * du CONTRAT partagé — `@packages/api-contracts/theme`, le même que Prisma, le schéma Zod et le
 * mobile. Les trois noms conservés ici (`THEMES`, `DEFAULT_THEME`, `estUnTheme`) sont des alias :
 * *un déménagement de règle ne doit pas se payer en renommages chez ses appelants.*
 *
 * **② LE SCRIPT ACCEPTE UNE AMORCE.** Sur un appareil NEUF, `localStorage` est vide : sans amorce,
 * le membre qui a réglé « sombre » sur son téléphone recevrait le site en clair à sa première
 * visite. L'amorce est la préférence du COMPTE, portée par un cookie — lisible par le serveur sans
 * aucun appel réseau, exactement comme next-intl porte la langue dans `NEXT_LOCALE`.
 *
 * L'ordre est celui de D147 1A, et c'est le même que sur mobile : **`localStorage` d'abord**
 * (l'appareil gagne), **l'amorce ensuite** (le compte amorce), **le défaut enfin**. Le script et le
 * provider partagent `choisirLeTheme`, donc ils ne peuvent pas diverger d'une ligne.
 *
 * Sémantique conservée du reste : clé de stockage `theme` (les préférences déjà enregistrées
 * survivent), classe `light`/`dark` sur <html> (stratégie Tailwind), `color-scheme` posé pour les
 * composants natifs (ascenseurs, formulaires).
 */
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_PREFERENCES,
  choisirLeTheme,
  isThemePreference,
  type ThemePreference,
} from "@packages/api-contracts/theme";

export const THEME_STORAGE_KEY = "theme";

/** Le cookie qui porte la préférence du COMPTE jusqu'au serveur. Lu par le layout racine. */
export const THEME_COOKIE = "yamba_theme";

export const THEMES = THEME_PREFERENCES;
export type Theme = ThemePreference;
export type ThemeResolu = "light" | "dark";
export const DEFAULT_THEME: Theme = DEFAULT_THEME_PREFERENCE;

export const estUnTheme = isThemePreference;

/** L'ordre d'affichage des trois choix — décision d'INTERFACE, pas de contrat (cf. `theme.ts` partagé). */
export const ORDRE_DAFFICHAGE: readonly Theme[] = ["system", "light", "dark"];

/**
 * Le thème retenu, les deux sources arbitrées — la MÊME fonction que le mobile, puisque
 * l'arbitrage est une décision de contrat (D147 1A) et non d'écran.
 */
export function themeRetenu(local: unknown, amorce: unknown): Theme {
  return choisirLeTheme({ local, compte: amorce });
}

/**
 * Le script anti-flash — exécuté pendant le PARSE du HTML, avant le premier rendu du contenu,
 * donc avant tout éclair de thème.
 *
 * Il doit rester **autonome** : aucune référence extérieure dans le JavaScript ÉMIS. L'amorce et
 * le défaut y sont donc INTERPOLÉS par `JSON.stringify` au rendu, ce qui est une interpolation de
 * build et non une dépendance d'exécution — la distinction qui permet d'importer le contrat
 * partagé sans casser l'autonomie du script.
 *
 * `try/catch` : `localStorage` peut lever (navigation privée, stockage bloqué). Dans ce cas
 * l'amorce prend le relais, ce qui est exactement le bon repli — le compte sait encore quelque
 * chose quand l'appareil ne sait plus rien.
 */
export function themeInitScript(amorce?: string | null): string {
  const amorceRetenue = isThemePreference(amorce) ? amorce : DEFAULT_THEME;
  return (
    "(function(){var t;try{t=localStorage.getItem(" +
    JSON.stringify(THEME_STORAGE_KEY) +
    ")}catch(e){}" +
    'if(t!=="light"&&t!=="dark"&&t!=="system")t=' +
    JSON.stringify(amorceRetenue) +
    ";" +
    'var r=t==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):t;' +
    "var c=document.documentElement.classList;" +
    'c.remove("light","dark");c.add(r);' +
    "document.documentElement.style.colorScheme=r;" +
    "})()"
  );
}
