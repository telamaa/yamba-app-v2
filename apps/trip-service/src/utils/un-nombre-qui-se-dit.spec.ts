/**
 * un-nombre-qui-se-dit.spec.ts — trois surfaces, un seul nombre (D215)
 * =====================================================================
 * **UN FRONT LE FAISAIT BIEN, LES DEUX AUTRES RECOPIAIENT LE NOMBRE.**
 *
 * `PROLONGATION_EN_MOIS = 6` et `PREAVIS_EN_JOURS = 7` vivent dans
 * `@packages/alertes/cycle-de-vie`, partagé. Mesuré le 05/12 :
 *
 * ```
 * téléphone : t('wishes.extended', { mois: PROLONGATION_EN_MOIS })   ← lit
 * site      : « Alerte prolongée de 6 mois »                          ← recopie
 * e-mail    : « Tu veux la prolonger de 6 mois ? »                    ← recopie
 *             « Ton alerte expirera dans 7 jours. »                   ← recopie
 * ```
 *
 * **Changer la constante aurait fait dire « 12 mois » au téléphone et
 * « 6 mois » au site, le même jour, pour la même alerte.** Ce n'est pas une
 * dette de configuration : c'est un mensonge en attente.
 *
 * ── CE QUE CETTE FICHE REND POSSIBLE ────────────────────────────────────────
 * Le passage au catalogue de paramètres (D62) reste une dette nommée — et elle
 * devient **possible** une fois ce lot fusionné, pas avant. *On rend une valeur
 * interpolable avant de la rendre configurable* : tant qu'un texte l'écrit en
 * dur, la rendre réglable ne ferait que déplacer le mensonge dans
 * l'administration. C'est la règle de D214, transposée d'un paramètre d'URL à
 * un paramètre de produit.
 *
 * ── L'E-MAIL EST LE CAS LE PLUS GRAVE ───────────────────────────────────────
 * Ses phrases ne passent par **aucun dictionnaire** : elles sont écrites dans
 * le gabarit EJS, en ternaire sur la langue. Ni le contrôle i18n de la CI ni
 * le miroir FR/EN ne les voient — l'angle mort que D83 a nommé pour les clés
 * calculées, transposé aux chaînes d'un gabarit.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { PREAVIS_EN_JOURS, PROLONGATION_EN_MOIS } from "@packages/alertes/cycle-de-vie";

const TRIP = resolve(__dirname, "..");
const RACINE = resolve(TRIP, "../../..");
const lire = (chemin: string) => readFileSync(chemin, "utf8");
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");

const GABARIT = lire(
  join(TRIP, "utils", "templates", "trip-notifications", "saved-route-expiry-warning.ejs")
);
const CONSTRUCTEUR = sansCommentaires(lire(join(TRIP, "utils", "email", "trip-notifications.email.ts")));

describe("① la source est unique, et elle est partagée", () => {
  it("les deux constantes valent ce que le produit annonce aujourd'hui", () => {
    expect(PROLONGATION_EN_MOIS).toBe(6);
    expect(PREAVIS_EN_JOURS).toBe(7);
  });

  it("le constructeur de l'e-mail les LIT d'UNE source, il ne les recopie pas", () => {
    /**
     * **D216 — LA FICHE ÉPINGLE LA RÈGLE, PLUS LA SOURCE DU JOUR.**
     *
     * Elle exigeait `preavisEnJours: PREAVIS_EN_JOURS`, c'est-à-dire la
     * constante partagée. D216 a branché les deux nombres sur le catalogue de
     * paramètres — dont ces constantes sont le DÉFAUT — et la fiche a rougi
     * **sur un progrès**. Quatrième fois cette semaine.
     *
     * La règle ne bouge pas : *les deux nombres viennent d'une source, jamais
     * d'un littéral.* Les deux sources légitimes sont nommées ici ; en ajouter
     * une troisième demande d'y penser, ce qui est exactement le but.
     */
    const sources = [/@packages\/alertes\/cycle-de-vie/, /platformSettings\(\)/];
    expect(sources.some((motif) => motif.test(CONSTRUCTEUR))).toBe(true);
    for (const champ of ["preavisEnJours", "prolongationEnMois"]) {
      const ligne = new RegExp(`${champ}:\\s*([^,\\n]+)`).exec(CONSTRUCTEUR)?.[1] ?? "";
      expect(`${champ} = ${ligne}`).not.toMatch(/=\s*\d+\s*$/);
      expect(ligne.length).toBeGreaterThan(0);
    }
  });
});

describe("② le gabarit de l'e-mail interpole, il n'écrit plus", () => {
  it("les deux nombres passent par une variable", () => {
    expect(GABARIT).toContain("${preavisEnJours}");
    expect(GABARIT).toContain("${prolongationEnMois}");
  });

  it.each([
    ["six mois", /\b6 (mois|months)\b/],
    ["sept jours", /\b7 (jours|days)\b/],
  ])("plus aucun « %s » écrit en dur", (_quoi, motif) => {
    // Le gabarit est du HTML : on ne peut pas dépouiller « les commentaires »
    // comme dans du TypeScript. On vise donc le nombre SUIVI de son unité,
    // ce qui écarte les tailles, les marges et les couleurs.
    expect(GABARIT).not.toMatch(motif);
  });
});

describe("③ les trois surfaces disent le même nombre", () => {
  const dico = (app: string, langue: string, espace: string): Record<string, never> =>
    JSON.parse(lire(join(RACINE, "apps", app, "messages", langue, `${espace}.json`)));

  const aPlat = (o: unknown, p = ""): [string, string][] => {
    if (typeof o === "string") return [[p, o]];
    if (o === null || typeof o !== "object") return [];
    return Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
      aPlat(v, p ? `${p}.${k}` : k)
    );
  };

  it("le site interpole la durée de prolongation", () => {
    for (const langue of ["fr", "en"]) {
      const texte = (dico("user-ui", langue, "savedRoutes") as unknown as {
        card: Record<string, string>;
      }).card["extendSuccess"];
      expect(`${langue} → ${texte}`).toContain("{mois}");
    }
  });

  it("le téléphone l'interpolait déjà — c'est lui qui avait raison", () => {
    for (const langue of ["fr", "en"]) {
      const texte = (dico("mobile", langue, "favorites") as unknown as {
        wishes: Record<string, string>;
      }).wishes["extended"];
      expect(`${langue} → ${texte}`).toContain("{mois}");
    }
  });

  it("et le site ne met PAS un littéral au point d'appel", () => {
    /**
     * **D216 — LA FICHE ÉPINGLE LA RÈGLE, PLUS LA SOURCE DU JOUR.**
     *
     * Elle exigeait `{ mois: PROLONGATION_EN_MOIS }`. D216 a rendu la durée
     * réglable : le serveur l'applique et la DIT (`extendedByMonths`), le site
     * la reflète avec la constante en repli. La fiche a rougi **sur un
     * progrès** — cinquième fois cette semaine.
     *
     * La règle ne bouge pas : *le nombre vient d'une source, jamais d'un
     * littéral.*
     */
    const carte = sansCommentaires(
      lire(join(RACINE, "apps/user-ui/src/components/saved-routes/SavedRouteCard.tsx"))
    );
    const valeur = /extendSuccess",\s*\{\s*mois:\s*([^}]+)\}/.exec(carte)?.[1]?.trim() ?? "";
    expect(valeur.length).toBeGreaterThan(0);
    expect(`mois: ${valeur}`).not.toMatch(/mois:\s*\d+$/);
  });

  it("aucun message de PROLONGATION ne réécrit le nombre à la main", () => {
    /**
     * **LE BALAYAGE VISE LES CLÉS DU CONCEPT, PAS LE NOMBRE.** « 6 mois »
     * reste légitime dans les libellés de CHOIX à la création (« 3 mois » /
     * « 6 mois ») : deux options d'un choix fermé, pas une valeur calculée.
     * *Un littéral qui nomme une option n'est pas une recopie.*
     */
    const cibles: ReadonlyArray<[string, string, string]> = [
      ["user-ui", "savedRoutes", "card."],
      ["mobile", "favorites", "wishes.extended"],
    ];
    for (const langue of ["fr", "en"]) {
      for (const [app, espace, prefixe] of cibles) {
        for (const [cle, valeur] of aPlat(dico(app, langue, espace))) {
          if (!cle.startsWith(prefixe)) continue;
          expect(`${app}/${langue} · ${cle} = ${valeur}`).not.toMatch(/\b6 (mois|months)\b/);
        }
      }
    }
  });
});
