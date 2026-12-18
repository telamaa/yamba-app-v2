/**
 * cles-servies.spec.ts — toute clé appelée existe dans le dictionnaire (R68).
 * ===========================================================================
 * **Le défaut visé est de la famille D83** : une clé absente ne casse rien, elle
 * fait LIRE LE CHEMIN DE LA CLÉ au visiteur (`carrier.onboarding.stripeTitle`
 * au lieu de « Reçois tes paiements »). Un défaut qui s'affiche sans se
 * signaler.
 *
 * ── POURQUOI AUCUN CONTRÔLE NE LE DIT ───────────────────────────────────────
 * | contrôle | pourquoi il est aveugle |
 * |---|---|
 * | `TypeScript (user-ui)` | `t("…")` prend une chaîne : toute chaîne se type |
 * | `i18n messages (miroir FR/EN)` | il compare les deux dictionnaires **entre eux** — une clé absente des DEUX est un miroir parfait |
 * | `parametres-fournis.spec.ts` | elle ne regarde que les clés **à paramètre**, et SAUTE celles qu'elle ne résout pas |
 * | le harnais | frontière A224 : il ne rend aucun composant, donc n'appelle jamais `t` |
 *
 * *Quand une frontière empêche d'éprouver un appel, on éprouve le TEXTE de
 * l'appel* — la méthode de R54.1, appliquée à l'autre moitié de la question.
 *
 * ── ⚠️ DEUX ANGLES MORTS, ET ILS ONT COÛTÉ DEUX FAUX DIAGNOSTICS ────────────
 * Le premier jet de cette fiche a annoncé **201 clés absentes**, le deuxième
 * **54**. Les deux se trompaient, et pour deux raisons différentes :
 *
 *   ① **deux `const t` de portées différentes partagent leur nom.**
 *      `TrackingClient.tsx` déclare `useTranslations("tracking")` à la ligne 31
 *      et `useTranslations("tracking.acquisition")` à la 107. Une table à plat
 *      indexée par nom de variable garde la DERNIÈRE, donc tous les appels de la
 *      première portée sont résolus sous le mauvais namespace. **201 → 54.**
 *   ② **le namespace n'est pas le nom du fichier.** `trip-detail.json` est servi
 *      sous `tripDetail`, `user-profile.json` sous `userProfile` — la
 *      correspondance ne vit que dans `i18n/request.ts`. **54 → 0.**
 *
 * *Un détecteur à faux positifs coûte autant qu'un trou, parce qu'on finit par
 * le désactiver* — et ici il aurait fallu **201 exceptions** pour un détecteur
 * qui ne visait tout simplement pas juste.
 *
 * ── CE QU'ELLE N'EXAMINE PAS, ET C'EST ÉCRIT ────────────────────────────────
 * Les fichiers portant **plusieurs** `useTranslations` sont écartés : sans
 * analyse de portée, leur résolution est fausse (angle mort ①). Mesuré au
 * 18/12/2026 : **202 fichiers examinés** sur les 36 écartés — et c'est la même
 * limite que `parametres-fournis.spec.ts`, où elle produit des faux NÉGATIFS au
 * lieu de faux positifs. *La même approximation est tolérable d'un côté et
 * inutilisable de l'autre, parce que ses erreurs tombent du côté opposé.*
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { sansCommentaires } from "@packages/source/sans-commentaires";

import { namespaceDuFichier, namespaceParFichier } from "@/lib/i18n/namespaces";

const SRC = resolve(__dirname, "../..");
const MESSAGES = resolve(SRC, "../messages/fr");
const REQUEST = resolve(SRC, "i18n/request.ts");

const lire = (c: string) => readFileSync(c, "utf-8");

/** Tous les chemins de message servis, namespace compris. */
export function messagesServis(): Set<string> {
  const espaces = namespaceParFichier(lire(REQUEST));
  const tous = new Set<string>();
  for (const fichier of readdirSync(MESSAGES).filter((f) => f.endsWith(".json"))) {
    const racine = namespaceDuFichier(fichier, espaces);
    const plonge = (noeud: unknown, chemin: string): void => {
      if (typeof noeud === "string") {
        tous.add(chemin);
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
  return tous;
}

/**
 * Les clés appelées par `code` et absentes de `servis`.
 *
 * Rend `[]` pour tout fichier portant **plusieurs** `useTranslations` : sans
 * analyse de portée, la résolution y est fausse (angle mort ①).
 */
export function clesAbsentes(code: string, servis: Set<string>): string[] {
  const nu = sansCommentaires(code);
  const declarations = [...nu.matchAll(/useTranslations\(/g)].length;
  if (declarations !== 1) return [];
  const liens = new Map<string, string>();
  for (const m of nu.matchAll(/(?:const|let)\s+(\w+)\s*=\s*useTranslations\(\s*["']([^"']+)["']/g)) {
    liens.set(m[1] as string, m[2] as string);
  }
  if (liens.size === 0) return [];
  const manquantes: string[] = [];
  for (const m of nu.matchAll(/\b(\w+)\(\s*["']([^"']+)["']\s*[,)]/g)) {
    const espace = liens.get(m[1] as string);
    if (!espace) continue;
    const complet = `${espace}.${m[2]}`;
    if (!servis.has(complet)) manquantes.push(complet);
  }
  return manquantes;
}

function sources(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return sources(chemin);
    return /\.tsx?$/.test(chemin) && !chemin.includes(".spec.") ? [chemin] : [];
  });
}

describe("① toute clé appelée est servie", () => {
  const servis = messagesServis();

  it("le dictionnaire est bien lu — la contre-mesure du zéro", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire raison.*
    expect(servis.size).toBeGreaterThan(2000);
    expect(servis.has("carrier.onboarding.stripeTitle")).toBe(true);
  });

  it("la table fichier → namespace est lue, pas devinée", () => {
    const table = namespaceParFichier(lire(REQUEST));
    expect(table.size).toBeGreaterThan(30);
    // Les deux seuls dont le nom de fichier diffère du namespace, au 18/12/2026.
    expect(table.get("trip-detail")).toBe("tripDetail");
    expect(table.get("user-profile")).toBe("userProfile");
  });

  it("aucun appel du site ne vise une clé absente", () => {
    const fautifs: string[] = [];
    let examines = 0;
    for (const fichier of sources(SRC)) {
      const code = lire(fichier);
      if (!code.includes("useTranslations")) continue;
      const manquantes = clesAbsentes(code, servis);
      if (sansCommentaires(code).match(/useTranslations\(/g)?.length === 1) examines += 1;
      for (const cle of manquantes) {
        fautifs.push(`${relative(SRC, fichier).split("\\").join("/")} → ${cle}`);
      }
    }
    // Le plancher d'examen : si la résolution casse, le balayage rend zéro
    // fautif ET zéro examiné — le second le dit, le premier non.
    expect(examines).toBeGreaterThan(150);
    expect([...new Set(fautifs)]).toEqual([]);
  });
});

describe("② les contre-essais : la fiche sait rougir, et ne rougit pas à tort", () => {
  const servis = messagesServis();

  it("une clé inventée est vue", () => {
    const faux = 'const t = useTranslations("carrier.onboarding");\nt("cetteCleNExistePas");';
    expect(clesAbsentes(faux, servis)).toEqual(["carrier.onboarding.cetteCleNExistePas"]);
  });

  it("une clé réelle ne l'est pas, PARAMÈTRE compris", () => {
    const vrai =
      'const t = useTranslations("carrier.onboarding");\nt("stripeTitle");\nt("bioTooLong", { max: 500 });';
    expect(clesAbsentes(vrai, servis)).toEqual([]);
  });

  it("un fichier à DEUX traducteurs est écarté plutôt que mal résolu", () => {
    // Le faux positif de 201 entrées : sans analyse de portée, les appels de la
    // première portée seraient résolus sous le namespace de la seconde.
    const deux =
      'const t = useTranslations("tracking");\nt("notFound.title");\n' +
      'function Autre() { const t = useTranslations("tracking.acquisition"); return t("title"); }';
    expect(clesAbsentes(deux, servis)).toEqual([]);
  });

  it("un appel dans un COMMENTAIRE n'est pas un appel", () => {
    const commente =
      'const t = useTranslations("carrier.onboarding");\n// jadis : t("cleRetiree")\nt("stripeTitle");';
    expect(clesAbsentes(commente, servis)).toEqual([]);
  });
});
