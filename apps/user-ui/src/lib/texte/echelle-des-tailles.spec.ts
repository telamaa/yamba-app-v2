/**
 * echelle-des-tailles.spec.ts — R40 / D312
 * ========================================
 * **LA TABLE N'EST PAS CRUE, ELLE EST RECALCULÉE** depuis le thème de Tailwind,
 * comme celle des contrastes (D306). *Un chiffre qu'une fiche ne recalcule pas est
 * un chiffre qu'on finira par croire à tort.*
 */

import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import themeDeTailwind from "tailwindcss/defaultTheme";

import {
  MOTIF_DE_TAILLE,
  PAS_DE_TAILWIND,
  pasDeLEchelle,
  roleDeLaTaille,
  ROLES_DE_TAILLE,
  taillesEnDur,
} from "@/lib/texte/echelle-des-tailles";

const SRC = resolve(__dirname, "..", "..");
const lire = (relatif: string) => readFileSync(join(SRC, relatif), "utf-8");

function sources(): string[] {
  const trouves: string[] = [];
  const marcher = (dossier: string) => {
    for (const e of readdirSync(join(SRC, dossier), { withFileTypes: true })) {
      const chemin = dossier ? `${dossier}/${e.name}` : e.name;
      if (e.isDirectory()) marcher(chemin);
      else if (/\.tsx?$/.test(e.name) && !/\.spec\.tsx?$/.test(e.name)) trouves.push(chemin);
    }
  };
  for (const racine of ["app", "components", "lib", "hooks"]) marcher(racine);
  // les modules de RÈGLE citent les tailles qu'ils régissent : ils ne sont pas du code d'écran.
  return trouves.filter((f) => !f.startsWith("lib/texte/"));
}

describe("① l’échelle vient de Tailwind, et la racine fait 16 px", () => {
  const RACINE = 16;

  it("chaque pas annoncé vaut ce que le thème dit", () => {
    for (const [nom, px] of Object.entries(PAS_DE_TAILWIND)) {
      const declare = (themeDeTailwind.fontSize as Record<string, [string, unknown]>)[nom];
      const rem = Number.parseFloat(Array.isArray(declare) ? declare[0] : String(declare));
      expect({ nom, px: rem * RACINE }).toEqual({ nom, px });
    }
  });

  it("et la table ne manque aucun pas utile du thème", () => {
    const utiles = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl"];
    for (const nom of utiles) expect(Object.keys(PAS_DE_TAILWIND)).toContain(nom);
  });

  it("la reconnaissance d’un pas est exacte, jamais approchée", () => {
    expect(pasDeLEchelle(12)).toBe("xs");
    expect(pasDeLEchelle(30)).toBe("3xl");
    // 12,5 est à un demi-pixel d'un pas : ce n'en est pas un.
    expect(pasDeLEchelle(12.5)).toBeNull();
    expect(pasDeLEchelle(13)).toBeNull();
  });
});

describe("② aucune taille en dur ne vaut un pas de l’échelle", () => {
  /**
   * **C'EST LA GARDE DU LOT.** 513 occurrences écrivaient `text-[12px]` là où
   * `text-xs` rend le même pixel. *Une valeur arbitraire qui vaut exactement un
   * jeton n'est pas un choix, c'est un jeton qu'on n'a pas employé.*
   */
  it("un littéral qui tombe sur un pas est INTERDIT — le jeton existe", () => {
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      for (const px of taillesEnDur(lire(fichier))) {
        const pas = pasDeLEchelle(Number(px));
        if (pas) fautifs.push(`${fichier} · text-[${px}px] → text-${pas}`);
      }
    }
    expect(fautifs).toEqual([]);
  });
});

describe("③ la dette est ÉTEINTE : plus un seul littéral de taille (R40.2, D313)", () => {
  /**
   * **L'INVENTAIRE DEVIENT UN INVARIANT**, comme pour le plancher (D311). La carte
   * gelée de D312 était l'outil d'une dette **qui décroît** : 15 valeurs, 808
   * occurrences, « aucune valeur n'en gagne ». Les 809 littéraux sont devenus des
   * **rôles nommés** — alors la garde tient en une phrase :
   *
   * *aucune taille de texte du site ne s'écrit en littéral ; toutes sont des pas
   * de l'échelle ou des rôles nommés.*
   *
   * Et c'est la fiche « aucune valeur du recensement n'est déjà réglée » qui a
   * **obligé** à ce changement de forme : elle refusait de rester verte avec un
   * recensement périmé. *Un inventaire se périme ; un invariant se vérifie.*
   */
  it("aucun littéral de taille ne subsiste dans le code d’écran", () => {
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      for (const px of taillesEnDur(lire(fichier))) {
        const role = roleDeLaTaille(px) ?? pasDeLEchelle(Number(px));
        fautifs.push(`${fichier} · text-[${px}px] → text-${role ?? "(rôle à nommer)"}`);
      }
    }
    expect(fautifs).toEqual([]);
  });

  it("et le balayage voit bien le code d’écran — sinon il serait vert pour rien", () => {
    // il doit voir des TAILLES, sous leur forme nommée : on compte les jetons.
    let vues = 0;
    for (const fichier of sources()) {
      vues += [...lire(fichier).matchAll(MOTIF_DE_TAILLE())].length;
    }
    expect(vues).toBeGreaterThan(900);
  });

  /**
   * **ET LES RÔLES SONT CEUX QUE LA MESURE A RELEVÉS**, pas une intention : la
   * configuration de Tailwind les IMPORTE, elle ne les recopie pas (D110/D185).
   */
  it("les rôles ont un domicile, et la configuration l’importe", () => {
    const config = lire("../tailwind.config.ts");
    expect(config).toContain('from "./src/lib/texte/echelle-des-tailles"');
    expect(config).toContain("fontSize: ROLES_DE_TAILLE");
    expect(Object.keys(ROLES_DE_TAILLE)).toHaveLength(15);
    // le corps du site est bien le pas le plus employé, et il vaut 13 px
    expect(ROLES_DE_TAILLE.corps).toBe("13px");
  });

  /**
   * **UN NOM DE RÔLE NE DIT PAS UNE TAILLE — R40.3, D314.**
   *
   * D313 avait écrit `codeMoyen`, `codeGrand`, `codeTresGrand`, `codeEnorme`,
   * c'est-à-dire un **nuancier**, pendant que D185 écrivait dans ce même dépôt
   * que *« `mango600` aurait été un nuancier, c'est-à-dire une invitation à
   * inventer `mango650` »* et que `lib/icones.ts` nomme une icône par ce qu'elle
   * VEUT DIRE (D143). *Une règle qu'on applique à un domaine et qu'on oublie dans
   * le domaine voisin n'est pas apprise — alors on la fait tenir par une fiche.*
   *
   * ── CE QUE LA GARDE VISE, ET CE QU'ELLE LAISSE PASSER ─────────────────────
   * **Le nuancier se reconnaît à ce qu'il TERMINE un nom par une grandeur.** D'où
   * l'ancre de fin, et elle n'est pas un détail :
   *
   * | nom | verdict | ce que le nom dit |
   * |---|---|---|
   * | `codeGrand` | **refusé** | la taille du TEXTE |
   * | `grandTitre` | permis | **lequel** des titres (22 px, rôle établi) |
   * | `codeAMontrerSurGrandEcran` | permis | **l'écran**, pas le texte |
   *
   * *Un premier jet visait le mot n'importe où dans le nom et refusait les trois :
   * on vise un USAGE, jamais une orthographe* — cinquième fois dans ce dépôt.
   */
  it("aucun rôle ne se nomme par sa grandeur", () => {
    const NUANCIER = /(Moyen|Grand|Petit|Enorme|Mini|Minuscule|Gros|Micro|XL)$/;
    for (const nom of Object.keys(ROLES_DE_TAILLE)) {
      expect({ nom, nuancier: NUANCIER.test(nom) }).toEqual({ nom, nuancier: false });
    }
  });

  /**
   * **ET CHAQUE RÔLE DIT CE QU'IL SERT** — la forme du recensement d'A224 lot 5 :
   * *une exception sans raison est une omission déguisée*, et un rôle sans phrase
   * est un rôle que le prochain emploiera au hasard.
   *
   * ── UNE PHRASE PEUT COUVRIR UNE FAMILLE, ET SON NOM LE PROUVE ─────────────
   * `codeRappel` n'a pas de phrase à lui : il suit celle de `codeRappelCompact`,
   * dont il **partage le radical** — même rôle, autre contexte. La garde accepte
   * cet héritage-là et refuse l'autre, celui où un rôle emprunte la phrase d'un
   * VOISIN qui ne lui ressemble pas. Et le critère n'est pas « l'un préfixe
   * l'autre » (`codeAMontrerAuLarge` et `codeAMontrerCompact` sont frères, aucun
   * n'est le préfixe de l'autre) mais : **leur radical commun est lui-même un
   * rôle de la table.** `titreDePage` et `titreDEcran` partagent `titreD`, qui
   * n'en est pas un — ils n'héritent donc de rien.
   *
   * **Deux contre-essais ont écrit cette règle, pas un raisonnement.** Le premier
   * jet prenait le dernier `/**` rencontré : retirer la phrase de `titreDePage`
   * laissait la fiche VERTE. Le second, qui exigeait une phrase collée au rôle,
   * rougissait sur les trois pas légitimes d'un code. *Un contre-essai vert
   * vérifie qu'on a compris la GRANULARITÉ de sa garde* — ici il a fallu les deux
   * pour la trouver.
   */
  it("chaque rôle dit ce qu’il sert, seul ou par sa famille", () => {
    const source = readFileSync(resolve(__dirname, "echelle-des-tailles.ts"), "utf-8");
    const table = source.slice(source.indexOf("export const ROLES_DE_TAILLE"));
    for (const nom of Object.keys(ROLES_DE_TAILLE)) {
      const avant = table.slice(0, table.indexOf(`${nom}: "`));
      // la prose du commentaire le plus proche, étoiles et délimiteurs retirés
      const prose = avant
        .slice(avant.lastIndexOf("/**"))
        .replace(/\/\*\*|\*\//g, "")
        .replace(/^\s*\*/gm, "")
        .trim();
      // **VINGT CARACTÈRES, le seuil du recensement d'A224 lot 5** — et pas un de
      // plus : un seuil de SOIXANTE a rougi sur « Sous-titres, jalons d'un suivi,
      // prix. 87 emplois. », qui dit exactement ce qu'il faut. *Une fiche qui
      // mesure la LONGUEUR d'une phrase au lieu de son existence sur-spécifie.*
      expect({ nom, decrit: prose.length >= 20 }).toEqual({ nom, decrit: true });

      // et ce commentaire parle bien de LUI, ou de sa famille
      const apres = table.slice(table.lastIndexOf("*/", table.indexOf(`${nom}: "`)) + 2);
      const documente = /^\s*(\w+):\s*"/.exec(apres)?.[1] ?? "";
      let radical = "";
      while (radical.length < Math.min(nom.length, documente.length)) {
        const suivant = nom.slice(0, radical.length + 1);
        if (suivant !== documente.slice(0, radical.length + 1)) break;
        radical = suivant;
      }
      const memeFamille = documente === nom || radical in ROLES_DE_TAILLE;
      expect({ nom, documente, radical, memeFamille }).toEqual({
        nom,
        documente,
        radical,
        memeFamille: true,
      });
    }
  });

  /**
   * **LE DEMI-PIXEL DU TITRE DE CARTE EST FERMÉ — l'arbitrage du propriétaire.**
   *
   * `corpsAppuye` (13,5 px, 49 emplois) rejoint `corps` (13 px) et garde sa
   * graisse : **37 de ses 49 emplois portaient déjà `font-bold`/`semibold`**.
   * *Une hiérarchie d'un demi-pixel n'est pas une hiérarchie : c'est la graisse
   * qui la porte* — écho de D99 5C sur le pays écrit à la taille de la ville.
   */
  it("plus aucun rôle ne vaut 13,5 px", () => {
    const valeurs = Object.values(ROLES_DE_TAILLE);
    expect(valeurs).not.toContain("13.5px");
    expect(Object.keys(ROLES_DE_TAILLE)).not.toContain("corpsAppuye");
  });

  /**
   * **CONTRE-ESSAI VERT : deux rôles ONT LE DROIT de partager une valeur.**
   *
   * `codeRappelCompact` et `reference` valent 28 px, `codeRappel` et
   * `montantEnAvant` valent 32 px — et les fusionner serait l'erreur que D314
   * nomme : *changer l'un changerait l'autre par accident.* Cette fiche existe
   * pour qu'un futur nettoyage se heurte à une garde plutôt qu'à un silence, et
   * elle **teste ce que la règle PERMET**, pas ce qu'elle interdit.
   */
  it("deux rôles partagent une valeur, et c’est voulu", () => {
    const parValeur = new Map<string, string[]>();
    for (const [nom, px] of Object.entries(ROLES_DE_TAILLE)) {
      parValeur.set(px, [...(parValeur.get(px) ?? []), nom]);
    }
    expect(parValeur.get("28px")).toEqual(["codeRappelCompact", "reference"]);
    expect(parValeur.get("32px")).toEqual(["codeRappel", "montantEnAvant"]);
  });

  /**
   * **PLUS AUCUNE DEMI-UNITÉ DANS L'ÉCHELLE — R40.4, D315.**
   *
   * `secondaire` (12,5 px, 140 emplois) rejoint `corps` : c'est la réponse
   * symétrique de D314. *Si la graisse et la couleur hiérarchisent déjà, le
   * demi-pixel ne hiérarchise rien.*
   *
   * ── ET C'EST LA MESURE QUI A RÉFUTÉ L'ÉNONCÉ DE LA DETTE ───────────────────
   * D314 écrivait ici même que *« la couleur ne porte pas la distinction : 54 des
   * 140 contre 109 des 451, 39 % contre 24 % »*. **Ce pourcentage compte des
   * lignes de code.** Mesuré dans le DOM, sur les paires que l'œil lit ENSEMBLE
   * (boîtes qui se recouvrent en largeur, séparées de moins de 28 px) :
   *
   * | paires voisines à l'écran | 18 |
   * |---|---|
   * | distinguées par la graisse **et** la couleur | **17** |
   * | distinguées par rien d'autre que le demi-pixel | **1** |
   *
   * *Un pourcentage calculé sur des lignes de code ne dit rien de ce qu'un œil
   * lit* — et le relevé du SOURCE disait le contraire (32 paires à moins de six
   * lignes, dont 18 sans graisse du côté `corps`), parce que la proximité dans le
   * FICHIER n'est pas la proximité à l'ÉCRAN.
   *
   * **Une dette mal énoncée est pire qu'une dette tue : elle oriente le lot
   * suivant vers la mauvaise question.**
   */
  it("l’échelle ne porte plus aucune demi-unité", () => {
    for (const [nom, px] of Object.entries(ROLES_DE_TAILLE)) {
      expect({ nom, entier: Number.isInteger(Number.parseFloat(px)) }).toEqual({
        nom,
        entier: true,
      });
    }
    expect(Object.keys(ROLES_DE_TAILLE)).not.toContain("secondaire");
  });

  /**
   * **ET LES PAS DE L'ÉCHELLE SONT SÉPARÉS D'AU MOINS UN PIXEL** — l'invariant qui
   * remplace les deux dettes de demi-pixel (D314 puis D315), *un inventaire se
   * périme ; un invariant se vérifie* (quatrième fois de la série).
   *
   * Il ne dit pas « un pixel suffit » : il dit qu'**en-dessous, ce n'est plus une
   * marche**. Deux rôles qui partagent exactement une valeur sont permis et
   * gardés par la fiche voisine ; c'est l'écart de 0,5 px qui ne veut rien dire.
   */
  it("deux pas voisins diffèrent d’au moins un pixel, ou pas du tout", () => {
    const valeurs = [...new Set(Object.values(ROLES_DE_TAILLE).map(Number.parseFloat))].sort(
      (a, b) => a - b
    );
    for (let i = 1; i < valeurs.length; i += 1) {
      const ecart = valeurs[i] - valeurs[i - 1];
      expect({ de: valeurs[i - 1], a: valeurs[i], suffisant: ecart >= 1 }).toEqual({
        de: valeurs[i - 1],
        a: valeurs[i],
        suffisant: true,
      });
    }
  });
});
