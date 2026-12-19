import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * traducteur-de-fiche.ts — LIRE LES VRAIS DICTIONNAIRES DEPUIS UNE FICHE (R72 ③).
 * ===============================================================================
 * Posé pour la même raison que `namespaces.ts` (R70) : trois fiches en avaient
 * besoin, et *une duplication évitable se déclare, elle ne se recopie pas*.
 *
 * ── POURQUOI UNE FICHE NE PEUT PAS APPELER `useTranslations` ────────────────
 * C'est un **hook React**, et le harnais du site est `testEnvironment: node` —
 * il ne rend aucun composant (A223/A224). Une fiche qui veut éprouver un module
 * prenant un traducteur doit donc lui en fournir un.
 *
 * ── CE QUE CE TRADUCTEUR FAIT, ET CE QU'IL NE FAIT PAS ──────────────────────
 * Il **lit les dictionnaires réels** (`messages/{fr,en}/<domaine>.json`) et
 * résout les paramètres simples `{nom}` **ainsi que les nombres annoncés
 * `{nom, number}`** — ces derniers par `Intl.NumberFormat`, c'est-à-dire par le
 * moteur que next-intl appelle lui aussi (`{kg, number}` délègue à `Intl`, qui
 * est dans Node ; c'est l'argument de la fiche D108, repris ici tel quel).
 *
 * ⛔ **Cette forme a été ajoutée APRÈS coup, et c'est la garde d'en face qui l'a
 * exigée** : la migration de R72 ③ avait posé des gabarits `{kg}` NUS, que
 * `apps/mobile/src/lib/nombres-dans-la-langue.spec.ts` refuse sur les deux
 * fronts (D108). Corriger les dictionnaires rendait ce traducteur aveugle à dix
 * messages — *un outil de fiche suit la règle du produit, il ne la contourne pas.*
 *
 * **Il ne sait PAS les pluriels ICU**
 * (`{n, plural, …}`) : ce n'est pas un moteur ICU, et prétendre le contraire
 * donnerait des fiches vertes sur un rendu qui n'est pas celui du produit.
 *
 * ⛔ **La limite est donc DÉCLARÉE plutôt que tue** : une clé à pluriel rend sa
 * forme brute, et `contientUnPluriel` permet à une fiche de s'en apercevoir
 * plutôt que de comparer des chaînes qui n'existeront jamais à l'écran.
 * *Une imitation qui ne dit pas ce qu'elle n'imite pas est un piège.*
 *
 * Les messages NON paramétrés et les cartes imbriquées (`bags.*`, `zones.*`,
 * `categories.*`) sont rendus exactement comme le produit les rendra : ce sont
 * les mêmes chaînes, lues au même endroit.
 */

const RACINE = resolve(__dirname, "../../..");

/** Les messages d'un domaine, dans une langue, tels que le produit les servira. */
export function messagesDuDomaine(domaine: string, langue: "fr" | "en"): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(RACINE, `messages/${langue}/${domaine}.json`), "utf8")) as Record<string, unknown>;
}

/** Résout un chemin pointé (`bags.checked-TRAIN`) dans l'arbre des messages. */
function auChemin(arbre: Record<string, unknown>, chemin: string): unknown {
  return chemin.split(".").reduce<unknown>((noeud, part) => {
    if (noeud === null || typeof noeud !== "object") return undefined;
    return (noeud as Record<string, unknown>)[part];
  }, arbre);
}

/** Un message porte-t-il un pluriel ICU, que ce traducteur ne sait pas rendre ? */
export function contientUnPluriel(message: string): boolean {
  return /\{\s*\w+\s*,\s*plural\s*,/.test(message);
}

/**
 * Un traducteur utilisable là où le produit passe `useTranslations(domaine)`.
 *
 * ⛔ **Une clé absente JETTE**, elle ne rend pas la clé : *un traducteur de
 * fiche qui rend silencieusement le chemin de la clé ferait passer une fiche
 * sur un message qui n'existe pas* — exactement le défaut D83 que le produit
 * évite déjà.
 */
export function traducteurDeFiche(domaine: string, langue: "fr" | "en") {
  const arbre = messagesDuDomaine(domaine, langue);
  return (cle: string, valeurs?: Record<string, string | number>): string => {
    const brut = auChemin(arbre, cle);
    if (typeof brut !== "string") {
      throw new Error(`message absent : ${langue}/${domaine}.json → ${cle}`);
    }
    if (!valeurs) return brut;
    return Object.entries(valeurs).reduce((texte, [nom, valeur]) => {
      // `{nom, number}` AVANT `{nom}` : l'inverse laisserait le nombre annoncé
      // intact et ne remplacerait rien — une substitution silencieusement
      // partielle rend une phrase qui porte encore sa syntaxe.
      const nombre = new RegExp(`\\{\\s*${nom}\\s*,\\s*number\\s*\\}`, "g");
      return texte
        .replace(nombre, new Intl.NumberFormat(langue).format(Number(valeur)))
        .replaceAll(`{${nom}}`, String(valeur));
    }, brut);
  };
}
