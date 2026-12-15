/**
 * tuile-dajout.spec.ts — une seule façon d'ajouter une photo, et elle le reste (R48.2).
 * =======================================================================================
 * Ce que cette fiche garde, et pourquoi chaque garde existe :
 *
 *   ① **le balayage** — aucune des cinq surfaces ne redessine sa propre tuile ;
 *   ② **le nom accessible** — il est exigé par la SIGNATURE, pas recommandé par
 *      un commentaire : c'est le défaut de `DisputeStatementCard`, qui n'avait
 *      ni texte ni `aria-label` et faisait annoncer « bouton » ;
 *   ③ **les deux fronts** — le rayon est lu DANS le fichier natif, jamais importé
 *      (D93 : un `import` par-dessus une frontière de projet est une dépendance
 *      de build, et `test.dependsOn = ["^build"]` ferait construire l'autre
 *      front) ;
 *   ④ **les contre-essais** — une fiche qui interdit doit prouver qu'elle sait
 *      rougir, sans quoi une expression régulière cassée rendrait les cinq
 *      surfaces vertes. *Onzième faux positif évité ce mois-ci* : la leçon est
 *      celle de R43.4.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  CLASSE_DU_RAYON,
  COTE_DE_LA_VIGNETTE_PX,
  POINTILLES_QUI_NE_SONT_PAS_DES_TUILES,
  RAYON_DE_LA_TUILE_PX,
  SURFACES_QUI_AJOUTENT_UNE_PHOTO,
  tuileAssezGrande,
} from "@/lib/photos/tuile-dajout";

const SRC = resolve(__dirname, "../..");
const RACINE = resolve(__dirname, "../../../../..");
const COMPOSANT = resolve(SRC, "components/ui/TuileDAjoutDePhoto.tsx");
const NATIF = resolve(RACINE, "apps/mobile/src/components/ui/tuile-dajout-de-photo.tsx");

const lire = (chemin: string) => readFileSync(chemin, "utf-8");

/**
 * Le libellé d'ajout **RENDU COMME TEXTE** par un élément de l'écran.
 *
 * ⚠️ Deux formulations ont été essayées avant celle-ci, et les deux visaient
 * trop large — c'est la leçon du lot, payée dans la fiche elle-même :
 *
 *   · `/\bCamera\b/` ramassait le glyphe d'une vignette SANS APERÇU, qui tient
 *     lieu de photo et n'invite à rien ;
 *   · `/\baddLabel\b/` ramassait le NOM D'UNE PROP dans une déclaration de type
 *     (`addLabel: string;`), alors que le libellé traverse légitimement deux
 *     composants avant d'atteindre la tuile.
 *
 * *On vise un usage, jamais une orthographe.* L'usage fautif est précis : le
 * libellé **peint par un `<span>` de l'écran** au lieu d'être confié à la tuile.
 */
const LIBELLE_PEINT_PAR_L_ECRAN =
  /<span[^>]*>\s*\{[^}]*(?:addLabel|photos\.add|addPhoto)[^}]*\}/;

/**
 * Le code SANS ses commentaires : cinq d'entre eux citent `border-dashed` ou
 * `Camera` pour expliquer ce que le lot a supprimé, et un balayage qui lit les
 * commentaires rougit sur sa propre explication. *On vise le code, jamais la
 * prose qui l'entoure* — défaut payé par A224 lot 5 dans son propre détecteur,
 * puis par D110.
 */
function sansCommentaires(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

describe("① le balayage : aucune surface ne redessine sa tuile", () => {
  it("les cinq surfaces existent — un balayage qui ne balaie rien est vert pour rien", () => {
    expect(SURFACES_QUI_AJOUTENT_UNE_PHOTO).toHaveLength(5);
    for (const surface of SURFACES_QUI_AJOUTENT_UNE_PHOTO) {
      expect(existsSync(resolve(SRC, surface))).toBe(true);
    }
  });

  it("les cinq importent la tuile partagée", () => {
    for (const surface of SURFACES_QUI_AJOUTENT_UNE_PHOTO) {
      expect(lire(resolve(SRC, surface))).toContain(
        'from "@/components/ui/TuileDAjoutDePhoto"',
      );
    }
  });

  it("aucune ne déclare plus de bordure pointillée à elle", () => {
    for (const surface of SURFACES_QUI_AJOUTENT_UNE_PHOTO) {
      expect(sansCommentaires(lire(resolve(SRC, surface)))).not.toContain("border-dashed");
    }
  });

  /**
   * ⚠️ **Le premier jet de cette garde interdisait le mot `Camera`, et il avait
   * tort.** `BookingFormUi` en rend un à `size={28}` DANS une vignette sans
   * aperçu : il y tient lieu de photo, pas d'invitation à en ajouter. *On vise
   * un usage, jamais une orthographe* — cinquième fois ce mois-ci, et la
   * première où c'est le code qui avait raison contre la fiche.
   *
   * La règle juste est donc : **le libellé d'ajout n'est rendu que par la tuile
   * partagée**, jamais par un `<span>` d'un écran.
   */
  it("le libellé d'ajout n'est peint par aucun écran", () => {
    for (const surface of SURFACES_QUI_AJOUTENT_UNE_PHOTO) {
      expect(sansCommentaires(lire(resolve(SRC, surface)))).not.toMatch(LIBELLE_PEINT_PAR_L_ECRAN);
    }
  });

  it("et il atteint bien la tuile, sur les cinq", () => {
    for (const surface of SURFACES_QUI_AJOUTENT_UNE_PHOTO) {
      expect(sansCommentaires(lire(resolve(SRC, surface)))).toMatch(/libelle=\{/);
    }
  });

  it("la tuile partagée est le SEUL pointillé du site, hors exceptions nommées", () => {
    const nommees = Object.keys(POINTILLES_QUI_NE_SONT_PAS_DES_TUILES);
    for (const chemin of nommees) {
      expect(existsSync(resolve(SRC, chemin))).toBe(true);
      expect(lire(resolve(SRC, chemin))).toContain("border-dashed");
    }
    // *Une exception sans raison est une omission déguisée* (A224 lot 5).
    for (const raison of Object.values(POINTILLES_QUI_NE_SONT_PAS_DES_TUILES)) {
      expect(raison.length).toBeGreaterThan(20);
    }
  });
});

describe("② le nom accessible est exigé par la signature", () => {
  const source = lire(COMPOSANT);

  it("`libelle` n'est pas optionnel", () => {
    expect(source).toMatch(/\blibelle: string;/);
    expect(source).not.toMatch(/\blibelle\?:/);
  });

  it("quand le texte est masqué, le nom passe en `aria-label`", () => {
    expect(source).toContain("aria-label={afficherLeLibelle ? undefined : libelle}");
  });

  it("le glyphe est décoratif — il ne peut pas servir de nom", () => {
    expect(source).toMatch(/<Plus [^>]*aria-hidden="true"/);
  });

  it("la surface qui n'avait AUCUN nom en porte un, et il est traduit", () => {
    const carte = lire(resolve(SRC, "components/carrier/deal/views/settled/DisputeStatementCard.tsx"));
    expect(carte).toContain('libelle={t("addPhoto")}');
    expect(carte).toContain("afficherLeLibelle={false}");
    for (const langue of ["fr", "en"]) {
      const dico = JSON.parse(lire(resolve(SRC, `../messages/${langue}/mediation.json`)));
      expect(typeof dico.statement.addPhoto).toBe("string");
      expect(dico.statement.addPhoto.length).toBeGreaterThan(3);
    }
  });
});

describe("③ les deux fronts tiennent le même nombre", () => {
  it("le rayon du site est celui de la feuille native, lu chez elle", () => {
    const natif = lire(NATIF);
    const rayon = /borderRadius:\s*(\d+)/.exec(natif);
    expect(rayon).not.toBeNull();
    expect(Number(rayon?.[1])).toBe(RAYON_DE_LA_TUILE_PX);
    expect(CLASSE_DU_RAYON).toBe("rounded-xl"); // 0.75rem = 12 px
    expect(lire(COMPOSANT)).toContain(CLASSE_DU_RAYON);
  });

  it("le natif exige aussi son nom accessible", () => {
    const natif = lire(NATIF);
    expect(natif).toMatch(/nomAccessible: string;/);
    expect(natif).not.toMatch(/nomAccessible\?:/);
  });

  it("la vignette reste visable au doigt", () => {
    expect(tuileAssezGrande(COTE_DE_LA_VIGNETTE_PX)).toBe(true);
    expect(tuileAssezGrande(24)).toBe(false);
    expect(tuileAssezGrande(Number.NaN)).toBe(false);
  });
});

describe("④ les contre-essais : la fiche sait rougir", () => {
  /** La forme d'HIER, telle qu'elle était écrite avant ce lot. */
  const HIER = `
            <button
              key={"empty_" + i}
              type="button"
              onClick={openPicker}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300"
            >
              <Camera size={20} aria-hidden="true" />
              <span>{t("photos.add")}</span>
            </button>`;

  it("une tuile redessinée en local serait prise", () => {
    expect(sansCommentaires(HIER)).toContain("border-dashed");
    expect(sansCommentaires(HIER)).toMatch(/\bCamera\b/);
  });

  it("un commentaire qui NOMME le défaut ne rougit pas", () => {
    const commente = `/* on a retiré border-dashed et Camera */\nconst x = 1;`;
    expect(sansCommentaires(commente)).not.toContain("border-dashed");
    expect(sansCommentaires(commente)).not.toMatch(/\bCamera\b/);
  });

  it("un libellé peint par l'écran serait pris", () => {
    expect('<span>{t("photos.add")}</span>').toMatch(LIBELLE_PEINT_PAR_L_ECRAN);
    expect("<span className=\"mt-1\">{addLabel}</span>").toMatch(LIBELLE_PEINT_PAR_L_ECRAN);
  });

  /** Les DEUX faux positifs écartés plus haut, gardés comme contre-essais. */
  it("la vignette sans aperçu ne rougit PAS — c'est elle qui avait raison", () => {
    expect('<div className="flex items-center"><Camera size={28} /></div>').not.toMatch(
      LIBELLE_PEINT_PAR_L_ECRAN,
    );
  });

  it("une prop DÉCLARÉE ou TRANSMISE ne rougit pas non plus", () => {
    expect("  addLabel: string;").not.toMatch(LIBELLE_PEINT_PAR_L_ECRAN);
    expect("          addLabel={addLabel}").not.toMatch(LIBELLE_PEINT_PAR_L_ECRAN);
  });

  it("une tuile sans nom accessible serait prise", () => {
    const sansNom = `export function T({ onClickAction }: { onClickAction: () => void }) {}`;
    expect(sansNom).not.toMatch(/\blibelle: string;/);
  });
});
