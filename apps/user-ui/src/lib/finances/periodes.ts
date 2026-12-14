/**
 * periodes.ts — les périodes que le sélecteur de Finances propose (R42 / D328)
 * ============================================================================
 * Le serveur sert les **mois** qui contiennent au moins une ligne
 * (`availablePeriods`), calculés sur la projection **non filtrée**. Ce module
 * en déduit ce que l'écran propose, et rien de plus : *le sélecteur ne propose
 * que des périodes qui ont quelque chose à montrer*, donc une liste vide est
 * impossible — le piège nommé dans la demande (« une liste vide se lit *tu n'as
 * rien gagné* ») disparaît.
 *
 * ── POURQUOI LES ANNÉES SONT DÉDUITES ICI ET NON SERVIES ───────────────────
 * Une année est le **préfixe** d'un mois : `2026-07` → `2026`. La déduction est
 * donc exacte et locale. Servir les deux listes ferait deux sources pour un même
 * fait, et la seconde finirait par contredire la première. *On sert la
 * granularité la plus fine, jamais les deux* (D328 1C).
 *
 * ── L'ORDRE EST HIÉRARCHIQUE, ET C'EST LA MOITIÉ DE LA LISIBILITÉ ──────────
 * Une année est suivie de SES mois, du plus récent au plus ancien :
 * `2026 · juil. 2026 · juin 2026 · 2025 · déc. 2025 …`. Trier à plat mélangerait
 * `2026` et `2025` entre des mois, et la rangée deviendrait illisible.
 *
 * Zéro import : ce module est pur, et il est éprouvé par le harnais du site.
 */

/** La valeur de « toutes les périodes ». Vide, parce que le paramètre est alors ABSENT. */
export const TOUTES_LES_PERIODES = "";

/** `true` pour une année (`2026`), `false` pour un mois (`2026-07`). */
export function estUneAnnee(periode: string): boolean {
  return /^\d{4}$/.test(periode);
}

/** L'année d'une période, quelle que soit sa granularité. */
export function anneeDe(periode: string): string {
  return periode.slice(0, 4);
}

/**
 * La rangée du sélecteur : « tout », puis chaque année suivie de ses mois.
 *
 * Les entrées illisibles sont **écartées sans bruit** : elles viennent du
 * réseau, et une application déjà installée doit survivre à une valeur que le
 * serveur n'a pas encore cessé d'envoyer. *Ce qu'on ne sait pas lire, on ne
 * l'affiche pas* — on ne le devine pas non plus.
 */
export function periodesAProposer(moisDisponibles: readonly string[]): string[] {
  const mois = [...new Set(moisDisponibles.filter((m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m)))]
    .sort()
    .reverse();
  const sortie: string[] = [TOUTES_LES_PERIODES];
  let anneeCourante: string | null = null;
  for (const m of mois) {
    const annee = anneeDe(m);
    if (annee !== anneeCourante) {
      sortie.push(annee);
      anneeCourante = annee;
    }
    sortie.push(m);
  }
  return sortie;
}

/**
 * Le libellé d'une période, dans la langue du lecteur (D108 : *un nombre
 * affiché s'écrit dans la langue de celui qui le lit*).
 *
 * `Intl` reçoit le **1ᵉʳ du mois à midi UTC** : le 1ᵉʳ à minuit bascule d'un mois
 * dans un fuseau négatif, et le sélecteur afficherait « juin » pour `2026-07`.
 */
export function libelleDeLaPeriode(periode: string, langue: string, tout: string): string {
  if (periode === TOUTES_LES_PERIODES) return tout;
  if (estUneAnnee(periode)) return periode;
  const [annee, mois] = periode.split("-");
  const date = new Date(Date.UTC(Number(annee), Number(mois) - 1, 1, 12));
  return new Intl.DateTimeFormat(langue, { month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}
