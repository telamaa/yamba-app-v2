import type { formats } from "@/i18n/formats";
import type { routing } from "@/i18n/routing";

/**
 * next-intl.d.ts — LA LOCALE EST TYPÉE, DONC INCONSTRUCTIBLE PAR ERREUR (R72 ⑥).
 * ===============================================================================
 * **C'est la seconde moitié de R72 ⑤, et elle était CHIFFRÉE avant d'être faite.**
 *
 * R72 ⑤ a retiré 59 reconstructions de locale (`isFr ? "fr" : "en"`,
 * `locale === "fr" ? "fr-FR" : "en-US"`) et posé une fiche pour les interdire.
 * Une fiche est une garde ; **ceci est une impossibilité** — *ce qu'un contrôle
 * requis peut attraper, il doit l'attraper* (D126).
 *
 * `useLocale()` rendait `string`. Il rend désormais **`"fr" | "en"`**, parce que
 * `use-intl` dérive son type de cette interface :
 *
 *     export type Locale = AppConfig extends { Locale: infer L } ? L : string;
 *
 * ── CE QUE CECI EST, ET CE QUE CE N'EST PAS ────────────────────────────────
 * ⚠️ **Ce n'est PAS la correction d'un défaut d'exécution, et c'est important de
 * l'écrire.** Le premier jet de ce commentaire affirmait que `/de/dashboard`
 * servait un `locale = "de"` replié en silence sur l'anglais. **Mesuré sur le
 * site qui tournait : faux.** Le middleware de next-intl (`localePrefix:
 * "always"`) traite un préfixe inconnu comme un CHEMIN —
 *
 *     curl -I http://localhost:3000/de/dashboard
 *       → 307  Location: http://localhost:3000/fr/de/dashboard
 *
 * — et `request.ts` revalide de son côté (`routing.locales.includes(…)`).
 * *Une cause plausible n'est pas une cause* (D107) : on mesure avant d'écrire.
 *
 * ── CE QUE CELA CORRIGE ALORS, ET C'EST RÉEL ───────────────────────────────
 * **L'invariant EXISTAIT, garanti à l'exécution, et le type ne le savait pas.**
 * `useLocale()` et `params.locale` rendaient `string` : chaque appelant devait
 * donc redémontrer localement ce que le middleware garantissait déjà — par un
 * `as`, par un repli, ou par les **59 reconstructions** que R72 ⑤ a retirées
 * (`locale === "fr" ? "fr-FR" : "en-US"`, cinquante et une fois).
 *
 * > *Un invariant absent du type doit être redémontré à chaque usage — et
 * > chaque démonstration locale est une occasion de diverger.*
 *
 * Depuis cette déclaration, le rétrécissement se fait **une fois, à la
 * frontière** (le middleware le garantit, le type le dit), et plus jamais au
 * point d'emploi. *Ce qu'un contrôle requis peut attraper, il doit l'attraper*
 * (D126) : les 21 endroits qui tenaient la locale pour une chaîne quelconque
 * sont désormais nommés par `tsc` au lieu d'être invisibles.
 */
declare module "use-intl" {
  interface AppConfig {
    Locale: (typeof routing.locales)[number];
    /**
     * R72 ⑦ — les formats de date nommés, TYPÉS : `format.dateTime(d, "jourMoisHeure")`
     * compile, une faute de frappe non. *Ce qu'un contrôle requis peut attraper, il
     * doit l'attraper* (D126).
     */
    Formats: typeof formats;
  }
}
