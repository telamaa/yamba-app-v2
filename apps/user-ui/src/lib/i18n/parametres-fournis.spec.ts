/**
 * parametres-fournis.spec.ts — un message à paramètre est appelé AVEC son paramètre (R54.1).
 * ===========================================================================================
 * ── LE DÉFAUT QUI A FAIT NAÎTRE CETTE FICHE ─────────────────────────────────
 * R50.2 a livré `semaine: t("datePicker.week")` pour un message qui vaut
 * `"Semaine {n}"`. **`next-intl` valide et formate à l'APPEL**, donc :
 *
 *     FORMATTING_ERROR: The intl string context variable "n" was not provided
 *     to the string "Semaine {n}"
 *
 * Le crash est arrivé **jusqu'à la page de recherche du site**, en production
 * locale, deux PR après sa fusion. *L'interpolation appartient à celui qui
 * traduit, pas à celui qui compose.*
 *
 * ── POURQUOI AUCUN CONTRÔLE NE POUVAIT LE DIRE ──────────────────────────────
 * | contrôle | pourquoi il est aveugle |
 * |---|---|
 * | `TypeScript (user-ui)` | `t(cle)` accepte un second argument **facultatif** |
 * | `i18n messages (miroir FR/EN)` | il compare les deux dictionnaires **entre eux** ; le message est présent des deux côtés, et correct |
 * | la fiche de R50.2 | elle éprouvait la **composition** avec un objet de test — elle n'a **jamais appelé `t`** |
 *
 * **C'est la frontière A223 qui a coûté** : la fiche ne peut pas charger le
 * composant, donc le site d'appel n'était éprouvé par rien. *Quand une frontière
 * empêche d'éprouver un appel, on éprouve le TEXTE de l'appel.*
 *
 * ── CE QUE CETTE FICHE VISE, ET À QUEL PRIX ─────────────────────────────────
 * Elle résout le **namespace réel** de chaque traducteur (`useTranslations("x")`
 * → la variable qui le porte), puis vérifie que toute clé dont le message
 * contient un paramètre ICU est appelée avec un second argument.
 *
 * ⚠️ **Le premier jet n'a pas résolu le namespace et a rendu 3 371 « suspects »** :
 * il appariait toute clé *finissant* par `.title`, donc `t("title")` touchait
 * cinquante messages. *Un détecteur à faux positifs coûte autant qu'un trou,
 * parce qu'on finit par le désactiver* — la résolution exacte en rend **zéro**,
 * et le contre-essai prouve qu'il voit le défaut du 15/12.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

import { namespaceDuFichier, namespaceParFichier } from "@/lib/i18n/namespaces";

const SRC = resolve(__dirname, "../..");
const MESSAGES = resolve(SRC, "../messages/fr");

const lire = (c: string) => readFileSync(c, "utf-8");

/** Un paramètre ICU : `{n}`, `{count, plural, …}`, `{ firstName }`. */
const PARAMETRE = /\{\s*[a-zA-Z]\w*/;

/** Les messages qui PORTENT un paramètre, par chemin complet (namespace inclus). */
export function messagesAParametre(): Map<string, string> {
  // ⚠️ R68 — le namespace était DEVINÉ par le nom du fichier, et deux ne
  // coïncident pas : `trip-detail.json` est servi sous `tripDetail`,
  // `user-profile.json` sous `userProfile`. Leurs clés ne se résolvaient donc
  // pas, et cette fiche les SAUTAIT en silence — un faux NÉGATIF. Mesuré avant
  // la correction : l'angle mort ne cachait aucun défaut réel (0 appel sans
  // paramètre), *mais un angle mort qui ne cache rien aujourd'hui reste un
  // angle mort.* La table est désormais LUE, dans un module partagé avec
  // `scripts/check-i18n-messages.mjs` (R70) — on ne la recopie pas une
  // troisième fois. ⚠️ Et ce script, le contrôle REQUIS `i18n messages`, la
  // portait DÉJÀ : R68 avait écrit une fiche entière en croyant le contraire.
  const espaces = namespaceParFichier(lire(resolve(SRC, "i18n/request.ts")));
  const trouves = new Map<string, string>();
  for (const fichier of readdirSync(MESSAGES).filter((f) => f.endsWith(".json"))) {
    const racine = namespaceDuFichier(fichier, espaces);
    const plonge = (noeud: unknown, chemin: string) => {
      if (typeof noeud === "string") {
        if (PARAMETRE.test(noeud)) trouves.set(chemin, noeud);
        return;
      }
      if (noeud && typeof noeud === "object") {
        for (const [cle, valeur] of Object.entries(noeud)) {
          plonge(valeur, chemin ? `${chemin}.${cle}` : cle);
        }
      }
    };
    plonge(JSON.parse(lire(join(MESSAGES, fichier))), racine);
  }
  return trouves;
}

/**
 * Les appels `t("clé")` SANS second argument dont le message porte un paramètre.
 *
 * Le namespace vient de `useTranslations("x")` : sans lui, la clé `"title"` est
 * ambiguë entre cinquante messages, et c'est exactement le faux positif écarté.
 */
export function appelsSansParametre(code: string, aParametre: Map<string, string>): string[] {
  const nu = sansCommentaires(code);
  const liens = new Map<string, string>();
  for (const m of nu.matchAll(/(?:const|let)\s+(\w+)\s*=\s*useTranslations\(\s*["']([^"']+)["']/g)) {
    liens.set(m[1], m[2]);
  }
  if (liens.size === 0) return [];
  const fautifs: string[] = [];
  for (const m of nu.matchAll(/\b(\w+)\(\s*["']([^"']+)["']\s*\)/g)) {
    const espace = liens.get(m[1]);
    if (!espace) continue;
    const complet = `${espace}.${m[2]}`;
    if (aParametre.has(complet)) fautifs.push(complet);
  }
  return fautifs;
}

function sources(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return sources(chemin);
    return /\.tsx?$/.test(chemin) && !chemin.includes(".spec.") ? [chemin] : [];
  });
}

describe("un message à paramètre est appelé AVEC son paramètre", () => {
  const aParametre = messagesAParametre();

  it("le dictionnaire en porte beaucoup — la contre-mesure du zéro", () => {
    expect(aParametre.size).toBeGreaterThan(100);
    expect(aParametre.get("common.datePicker.week")).toBe("Semaine {n}");
  });

  it("aucun appel du site n'en oublie un", () => {
    const fautifs: string[] = [];
    for (const fichier of sources(SRC)) {
      for (const cle of appelsSansParametre(lire(fichier), aParametre)) {
        fautifs.push(`${relative(SRC, fichier).split("\\").join("/")} → ${cle}`);
      }
    }
    expect(fautifs).toEqual([]);
  });
});

describe("les contre-essais : la fiche sait rougir", () => {
  /**
   * ⚠️ Le premier jet de CE jeu d'essai contenait `common.actions.close` →
   * « Fermer », un message **sans** paramètre, dans la carte des messages **à**
   * paramètre : le contre-essai se contredisait lui-même et rougissait sur son
   * propre cas licite. *Un jeu d'essai qui ment fait douter du détecteur
   * innocent* — la carte ne contient donc que de vrais gabarits.
   */
  const aParametre = new Map([["common.datePicker.week", "Semaine {n}"]]);

  /** Le code EXACT livré par R50.2, et qui a cassé la page de recherche. */
  it("elle voit le défaut du 15/12", () => {
    const livre = `
      const t = useTranslations("common");
      const e = { semaine: t("datePicker.week") };
    `;
    expect(appelsSansParametre(livre, aParametre)).toEqual(["common.datePicker.week"]);
  });

  it("…et ne rougit plus une fois le paramètre passé", () => {
    const corrige = `
      const t = useTranslations("common");
      const e = { semaine: (n: number) => t("datePicker.week", { n }) };
    `;
    expect(appelsSansParametre(corrige, aParametre)).toEqual([]);
  });

  it("un message SANS paramètre s'appelle nu, et c'est licite", () => {
    const nu = `
      const t = useTranslations("common");
      const x = t("actions.close");
    `;
    expect(appelsSansParametre(nu, aParametre)).toEqual([]);
  });

  /**
   * ⚠️ Le faux positif du premier jet, gardé comme contre-essai : sans le
   * namespace, `t("week")` dans un AUTRE espace serait apparié à tort.
   */
  it("une clé du même NOM dans un autre namespace n'est pas appariée", () => {
    const ailleurs = `
      const t = useTranslations("booking");
      const x = t("datePicker.week");
    `;
    expect(appelsSansParametre(ailleurs, aParametre)).toEqual([]);
  });

  it("un fichier sans traducteur ne produit rien", () => {
    expect(appelsSansParametre('const x = autre("datePicker.week");', aParametre)).toEqual([]);
  });
});
