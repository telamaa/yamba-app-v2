import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { sansCommentaires } from "@packages/source/sans-commentaires";

/**
 * le-rib-reste-chez-stripe.spec.ts — YAMBA NE COLLECTE AUCUNE COORDONNÉE BANCAIRE (R77.3).
 * ==========================================================================================
 * **La garde qui transforme une promesse en propriété.** L'écran dit au membre
 * *« Yamba ne voit jamais ton IBAN »*. Jusqu'ici, c'était une phrase ; c'est
 * désormais une **contrainte vérifiée à chaque exécution de la CI**.
 *
 * ── POURQUOI ELLE EXISTE MAINTENANT ────────────────────────────────────────
 * R77.3 a branché le parcours de modification du RIB **dans la page**. Le cadre
 * appartient à Stripe (composant Connect intégré), et la saisie aussi — mais
 * *« dans la page » décrit où le membre RESTE, pas qui DÉTIENT la donnée*, et
 * la confusion entre les deux est exactement ce qui ferait glisser un champ
 * IBAN dans Yamba au lot suivant, « puisque c'est déjà dans la page ».
 *
 * > **Une promesse qu'aucune garde ne tient devient fausse le jour où quelqu'un
 * > de bien intentionné a une bonne raison.**
 *
 * ── CE QU'ELLE INTERDIT, ET CE QU'ELLE N'INTERDIT PAS ──────────────────────
 * Elle interdit un **champ de saisie** de coordonnées bancaires dans le code du
 * site : un `input` nommé `iban`, `accountNumber`, `bic`… Elle n'interdit pas le
 * **mot** `IBAN` — il est dans les textes, et il doit y être : c'est ainsi qu'on
 * explique au membre ce que Yamba ne voit pas. *On vise un usage, jamais une
 * orthographe* — et viser le mot attraperait la phrase qui rassure.
 */

const SRC = resolve(__dirname, "../..");

/**
 * Les noms de champs qui trahiraient une collecte. `iban` et `bic` sont les
 * formes européennes ; `accountNumber` et `routingNumber` celles que le SDK de
 * Stripe réclame — *une collecte se reconnaît au nom de son champ.*
 */
const CHAMPS_BANCAIRES = ["iban", "bic", "accountNumber", "routingNumber", "swift"];

/** Un champ de SAISIE, pas une mention : `name=`, `id=`, ou une clé d'état. */
const MOTIFS = CHAMPS_BANCAIRES.flatMap((champ) => [
  new RegExp(`(name|id|htmlFor|placeholder)\\s*=\\s*["'\`]${champ}["'\`]`, "i"),
  new RegExp(`\\b(useState|setState)\\s*<[^>]*>\\s*\\(\\s*\\)\\s*;?\\s*//\\s*${champ}`, "i"),
  new RegExp(`\\b${champ}\\s*:\\s*(string|z\\.string)`, "i"),
]);

function fichiers(dossier: string): string[] {
  const out: string[] = [];
  for (const entree of readdirSync(dossier)) {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) out.push(...fichiers(chemin));
    else if (/\.tsx?$/.test(entree) && !entree.includes(".spec.")) out.push(chemin);
  }
  return out;
}

describe("⛔ Yamba ne collecte aucune coordonnée bancaire, et c'est vérifié", () => {
  it("le balayage lit bien le site — sinon tout le reste est vert pour rien", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(fichiers(SRC).length).toBeGreaterThanOrEqual(300);
  });

  it("⛔ aucun champ de saisie de coordonnées bancaires dans tout le site", () => {
    const fautifs: string[] = [];
    for (const chemin of fichiers(SRC)) {
      // Les commentaires sont dépouillés : ce fichier-ci en est la preuve
      // vivante — il NOMME les champs interdits pour les interdire.
      const code = sansCommentaires(readFileSync(chemin, "utf8"));
      for (const motif of MOTIFS) {
        if (motif.test(code)) {
          fautifs.push(`${chemin.slice(SRC.length + 1)} → ${motif.source.slice(0, 48)}`);
          break;
        }
      }
    }
    expect(fautifs).toEqual([]);
  });

  it("⛔ et le détecteur attrape bien ce qu'il doit attraper — contre-essai", () => {
    /**
     * *Une garde qu'on n'a pas vue rougir n'a rien prouvé.* On lui soumet les
     * formes qu'aurait une vraie collecte, et celles qu'elle ne doit PAS
     * accuser.
     */
    const attrape = (code: string) => MOTIFS.some((m) => m.test(sansCommentaires(code)));

    expect(attrape('<input name="iban" />')).toBe(true);
    expect(attrape("<input id='accountNumber' />")).toBe(true);
    expect(attrape('type Form = { bic: string };')).toBe(true);

    // ⛔ Et ce qu'elle ne doit PAS accuser : le mot dans une PHRASE. C'est ainsi
    // qu'on explique au membre ce que Yamba ne voit pas.
    expect(attrape('const texte = "Yamba ne voit jamais ton IBAN.";')).toBe(false);
    expect(attrape('// on ne collecte pas l’iban ici')).toBe(false);
  });

  it("la promesse est bien ÉCRITE au membre — sinon la garde protège un silence", () => {
    /**
     * *Une garde qui tient une promesse que personne n'a faite ne protège
     * rien.* On vérifie donc que la phrase existe, dans les deux langues.
     *
     * ⚠️ **LE MOT N'EST PAS LE MÊME DANS LES DEUX LANGUES, ET C'EST JUSTE.**
     * « IBAN » est le terme européen ; l'anglais du produit dit **« bank
     * details »**, et le texte historique (`aQuoiCaSert`) l'écrivait déjà ainsi.
     *
     * ⛔ C'est cette fiche qui a trouvé que mon nouveau texte anglais disait
     * « IBAN » là où le voisin disait « bank details » — *une divergence de
     * vocabulaire introduite en voulant bien faire.* On vise donc la PROMESSE,
     * pas l'orthographe, et le mot attendu dépend de la langue.
     */
    const PROMESSE: Record<string, RegExp> = {
      fr: /IBAN/,
      en: /bank details/i,
    };
    for (const langue of ["fr", "en"]) {
      const dico = JSON.parse(
        readFileSync(resolve(SRC, "..", `messages/${langue}/versements.json`), "utf8")
      ) as { aQuoiCaSert: string; compteBancaire: { pourquoiStripeTexte: string } };
      expect(dico.aQuoiCaSert).toMatch(PROMESSE[langue]);
      expect(dico.compteBancaire.pourquoiStripeTexte).toMatch(PROMESSE[langue]);
      // Et la promesse elle-même, dans les deux langues.
      expect(dico.compteBancaire.pourquoiStripeTexte).toMatch(/jamais|never/i);
    }
  });

  it("⛔ et le parcours intégré demande un USAGE, jamais une liste de composants", () => {
    /**
     * *Un secret de session est une autorisation : il se demande par USAGE,
     * jamais « pour tout »* (D341). Si le client choisissait les composants, le
     * serveur signerait ce qu'on lui demande — un futur écran négligent
     * obtiendrait `financial_account` pour la page « mon RIB ».
     */
    const section = sansCommentaires(
      readFileSync(resolve(SRC, "components/dashboard/sections/VersementsSection.tsx"), "utf8")
    );
    expect(section).toContain("usage: USAGE_DU_RIB");
    expect(section).not.toMatch(/components\s*:\s*\[/);
  });
});
