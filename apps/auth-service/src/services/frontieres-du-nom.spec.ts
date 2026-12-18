/**
 * frontieres-du-nom.spec.ts — un nom se normalise à CHAQUE frontière (D196)
 * ==========================================================================
 * **CE QUI A MANQUÉ À D172 N'EST PAS UNE CORRECTION, C'EST UNE LISTE.**
 *
 * D172 a eu raison sur la méthode : plutôt que corriger la capitale à
 * l'affichage — **487 lectures de `.firstName` dans 196 fichiers**, dont
 * aucune ne couvrirait les e-mails, les reçus ni les notifications, qui ne
 * passent par aucun composant —, il a normalisé à l'**écriture**. *Une donnée
 * correcte rend corrects les consommateurs qu'on n'a pas recensés.*
 *
 * Mais une architecture par frontières ne vaut que si on les a **toutes**, et
 * rien ne disait combien il y en avait. Il y en a quatre ; trois
 * normalisaient. *Une règle appliquée à trois portes sur quatre n'est pas une
 * règle, c'est une habitude.*
 *
 * La porte oubliée — la connexion tierce — n'était pas la moins exposée : chez
 * Google le nom vient de `given_name`, souvent propre ; chez **Apple** il vient
 * du CLIENT, donc de ce que le membre a tapé, et la feuille système ne le donne
 * qu'à la PREMIÈRE autorisation. Un « jean-pierre » saisi ce jour-là restait
 * « jean-pierre » à vie — sur ses e-mails, ses reçus, et dans son pseudonyme
 * public.
 *
 * Trois gardes :
 *
 * ① **LES QUATRE FRONTIÈRES NORMALISENT**, et le balayage se compte lui-même.
 * ② **LA PORTE QUI MANQUAIT EST FERMÉE**, et au bon endroit — avant le
 *    pseudonyme public, qui dérive du même nom.
 * ③ **LA RÈGLE RESTE NON DESTRUCTRICE** : on capitalise, on ne décapitalise
 *    jamais.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { nomMisEnForme } from "@packages/noms";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), "utf8");

/** Le code, sans les commentaires — ils citent la règle pour l'expliquer. */

/* ───────────────────── ① l'inventaire des frontières ────────────────────── */

/**
 * **Toutes** les portes par lesquelles un nom entre en base.
 *
 * C'est l'objet du lot : sans cette liste, rien ne pouvait dire qu'il restait
 * une porte ouverte. *Ce qui manque à une architecture par frontières, ce n'est
 * jamais la règle : c'est l'inventaire des frontières.*
 */
type Ecriture =
  /** Elle met le nom en forme ELLE-MÊME : c'est une frontière. */
  | { readonly quoi: string; readonly fichier: string; readonly nature: "frontiere" }
  /**
   * Elle écrit un nom DÉJÀ mis en forme par une frontière — la distinction
   * compte : exiger `nomMisEnForme` ici le ferait appliquer deux fois, et
   * surtout ferait croire que cette ligne protège quelque chose.
   */
  | {
      readonly quoi: string;
      readonly fichier: string;
      readonly nature: "consommateur";
      readonly recoitDe: string;
    };

const FRONTIERES: readonly Ecriture[] = [
  {
    quoi: "l'inscription par e-mail",
    fichier: "apps/auth-service/src/utils/auth.helper.ts",
    nature: "frontiere",
  },
  {
    quoi: "l'édition du profil",
    fichier: "apps/auth-service/src/utils/profile.rules.ts",
    nature: "frontiere",
  },
  {
    quoi: "la connexion tierce (Google · Facebook · Apple)",
    fichier: "apps/auth-service/src/services/social-auth.service.ts",
    nature: "frontiere",
  },
  {
    quoi: "le destinataire d'un colis",
    fichier: "apps/deal-service/src/services/booking-request.ts",
    nature: "frontiere",
  },
  {
    quoi: "la création du compte après vérification du code",
    fichier: "apps/auth-service/src/controller/auth.controller.ts",
    nature: "consommateur",
    recoitDe: "apps/auth-service/src/utils/auth.helper.ts",
  },
] as const;

describe("① chaque frontière d’écriture normalise", () => {
  it("l’inventaire en compte au moins quatre", () => {
    // Un inventaire qui n'inventorie rien est vert pour la pire des raisons.
    expect(FRONTIERES.length).toBeGreaterThanOrEqual(4);
  });

  /**
   * L'enveloppeur : `nomMisEnForme` directement, ou `cleanName` qui n'est que
   * son alias (vérifié plus bas). Les deux noms doivent y passer — pas
   * seulement l'un des deux.
   */
  const ENVELOPPE = /\b(?:nomMisEnForme|cleanName)\(/;
  const assigneParEnveloppe = (source: string, champ: string): boolean =>
    new RegExp(`\\b${champ}\\s*[:=]\\s*(?:nomMisEnForme|cleanName)\\(`).test(source);

  it.each(FRONTIERES.filter((f) => f.nature === "frontiere"))(
    "$quoi met le prénom ET le nom en forme",
    ({ fichier }) => {
      /**
       * **Première version trop faible, trouvée en mutant** : elle cherchait
       * `nomMisEnForme(` n'importe où dans le fichier. Retirer l'enveloppe du
       * seul `firstName` la laissait verte, puisque `lastName` la portait
       * encore. *Une garde qui vérifie une présence ne vérifie pas une
       * couverture.*
       */
      const source = sansCommentaires(lire(fichier));
      expect(source).toMatch(ENVELOPPE);
      expect(assigneParEnveloppe(source, "firstName")).toBe(true);
      expect(assigneParEnveloppe(source, "lastName")).toBe(true);
    }
  );

  it("`cleanName` n’est qu’un alias de la règle partagée", () => {
    // Sans cela, l'enveloppe accepté ci-dessus pourrait ne rien faire.
    expect(sansCommentaires(lire("apps/auth-service/src/utils/profile.rules.ts"))).toMatch(
      /cleanName\s*=\s*\([^)]*\)\s*=>\s*nomMisEnForme\(/
    );
  });

  it.each(FRONTIERES.filter((f): f is Extract<Ecriture, { nature: "consommateur" }> => f.nature === "consommateur"))(
    "$quoi reçoit d’une frontière, et cette frontière en est une",
    ({ recoitDe }) => {
      // Un consommateur qui nomme une source qui n'est pas une frontière est
      // une fausse garantie : la chaîne doit se vérifier jusqu'au bout.
      const source = FRONTIERES.find((f) => f.fichier === recoitDe);
      expect(source?.nature).toBe("frontiere");
    }
  );

  it("aucune écriture de nom ne vit en dehors de l’inventaire", () => {
    /**
     * Le balayage cherche les créations et mises à jour qui posent un
     * `firstName`/`lastName`. Une cinquième porte qui apparaîtrait sans
     * normaliser ferait rougir ici — c'est tout l'objet de cette fiche.
     */
    const { readdirSync, statSync } = require("node:fs") as typeof import("node:fs");
    const fichiers: string[] = [];
    const pile = [join(RACINE, "apps")];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        if (["node_modules", "dist", "out-tsc", ".next"].includes(entree)) continue;
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (complet.endsWith(".ts") && !complet.includes(".spec.")) fichiers.push(complet);
      }
    }
    expect(fichiers.length).toBeGreaterThan(100);

    const connus = new Set(FRONTIERES.map((f) => f.fichier));
    const fautifs: string[] = [];
    for (const chemin of fichiers) {
      const relatif = chemin.slice(RACINE.length + 1);
      if (connus.has(relatif)) continue;
      const source = sansCommentaires(readFileSync(chemin, "utf8"));
      /**
       * Une ÉCRITURE, et pas une lecture : un `data: {` suivi de près d'un
       * `firstName:`. Le premier jet acceptait 400 caractères entre les deux et
       * ramassait des `select:` et des types — *un faux positif dans un
       * balayage coûte autant qu'un trou, parce qu'on finit par le désactiver*
       * (D110).
       */
      if (!/\bdata\s*:\s*\{[^{}]{0,200}?\bfirstName\s*:/.test(source)) continue;
      fautifs.push(relatif);
    }
    expect(fautifs).toEqual([]);
  });
});

/* ───────────────── ② la porte qui manquait, au bon endroit ──────────────── */

describe("② la connexion tierce normalise, et AVANT le pseudonyme public", () => {
  const source = sansCommentaires(lire("apps/auth-service/src/services/social-auth.service.ts"));

  it("elle met les deux noms en forme", () => {
    expect(source).toMatch(/profile\.firstName = nomMisEnForme\(/);
    expect(source).toMatch(/profile\.lastName = nomMisEnForme\(/);
  });

  it("la mise en forme précède `generatePublicSlug`", () => {
    /**
     * *Deux valeurs dérivées d'une même donnée doivent l'être du même état de
     * cette donnée.* Normaliser après donnerait un pseudonyme public tiré d'un
     * nom que l'on s'apprête à corriger.
     */
    const miseEnForme = source.indexOf("profile.firstName = nomMisEnForme(");
    const slug = source.indexOf("generatePublicSlug(");
    expect(miseEnForme).toBeGreaterThan(-1);
    expect(slug).toBeGreaterThan(-1);
    expect(miseEnForme).toBeLessThan(slug);
  });

  it("elle SUIT le repli d’Apple — c’est ce nom-là qui en a le plus besoin", () => {
    /**
     * Le repli d'Apple (`nomDeSecours`) comble un trou. Normaliser AVANT lui
     * laisserait passer la valeur du client sans la mettre en forme — c'est
     * précisément celle qui en a le plus besoin, puisqu'elle vient d'une
     * frappe et ne sera jamais relue.
     */
    const repli = source.indexOf("nomDeSecours");
    const miseEnForme = source.indexOf("profile.firstName = nomMisEnForme(");
    expect(repli).toBeGreaterThan(-1);
    expect(miseEnForme).toBeGreaterThan(repli);
  });

  it("le profil rendu à `CONSENT_REQUIRED` porte donc le nom mis en forme", () => {
    // Le membre voit ce qu'il accepte : le formulaire pré-rempli montre le nom
    // tel qu'il sera enregistré.
    // On vise le RETOUR, pas la déclaration de type qui vit en haut du fichier.
    const consent = source.indexOf('status: "CONSENT_REQUIRED",');
    const miseEnForme = source.indexOf("profile.firstName = nomMisEnForme(");
    expect(consent).toBeGreaterThan(-1);
    expect(miseEnForme).toBeLessThan(consent);
  });
});

/* ──────────────────── ③ la règle reste non destructrice ─────────────────── */

describe("③ on capitalise, on ne décapitalise jamais", () => {
  it.each([
    ["enrique", "Enrique"],
    ["jean-pierre", "Jean-Pierre"],
    ["o'neil", "O'Neil"],
  ])("répare « %s » → « %s »", (brut, attendu) => {
    expect(nomMisEnForme(brut)).toBe(attendu);
  });

  it.each(["McDonald", "DiCaprio", "LeBlanc", "van der Sar"])(
    "laisse « %s » intact",
    (nom) => {
      /**
       * Le réflexe `charAt(0).toUpperCase() + slice(1).toLowerCase()` détruit
       * ces noms-là — et ne répare même pas le cas visé (« jean-pierre »
       * devient « Jean-pierre »). *Un nom est la façon dont son porteur
       * l'écrit* (D172).
       */
      expect(nomMisEnForme(nom)).toBe(nom);
    }
  );

  it("une absence reste une absence", () => {
    expect(nomMisEnForme("")).toBe("");
    expect(nomMisEnForme(null)).toBe("");
    expect(nomMisEnForme(undefined)).toBe("");
  });
});
