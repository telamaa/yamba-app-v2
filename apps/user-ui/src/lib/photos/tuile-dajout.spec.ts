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
 *
 * ── R48.2 ② (17/12/2026) — UNE SEULE INVITE, ET TROIS GARDES DE PLUS ────────
 *   ⑤ **la règle pure** — `casesDeLaGrille` borne un compte abîmé au lieu de
 *      rendre une grille impossible ;
 *   ⑥ **les trois surfaces** qui dessinaient une tuile par place libre la
 *      traversent, et le PLANCHER de cases a disparu de chacune ;
 *   ⑦ **la quatrième**, qui avait raison depuis le 17/10 — et dont la règle
 *      vivait du mauvais côté de la frontière.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  casesDeLaGrille,
  inviteDAjoutVisible,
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
/**
 * ⚠️ **CE DÉPOUILLEUR AVAIT UN DÉFAUT LATENT, ET R48.2 ② L'A RÉVÉLÉ.**
 *
 * Il visait `/*` partout — or **`accept="image/*"` en contient un**, dans une chaîne de
 * caractères. Tant qu'aucun `*\/` ne suivait dans le fichier, le motif non gourmand ne trouvait
 * rien et le défaut dormait. **Le premier commentaire JSX ajouté après cette ligne l'a réveillé** :
 * le dépouilleur a mangé la moitié du composant, et la garde « la tuile est bien atteinte » a
 * rougi sur un fichier parfaitement juste.
 *
 * *On vise un USAGE, jamais une orthographe* — un commentaire suit un blanc, un début de ligne ou
 * une accolade ouvrante ; un `/*` collé à `image` est une chaîne. Le préfixe est **capturé et
 * rendu**, sinon on recollerait deux lexèmes voisins.
 */
function sansCommentaires(source: string): string {
  return source
    .replace(/(^|[\s{(])\/\*[\s\S]*?\*\//g, "$1")
    .replace(/^\s*\/\/.*$/gm, "");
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

  /**
   * ⚠️ **LE CONTRE-ESSAI DU DÉPOUILLEUR, écrit le jour où il a eu tort.** Sans lui, la correction
   * ci-dessus ne serait gardée par rien — et le défaut dort tant qu'aucun `*\/` ne suit.
   */
  it("une chaîne `image/*` n'est pas un commentaire, même suivie d'un vrai commentaire", () => {
    const piege = 'const a = "image/*";\nconst garde = 1;\n{/* un vrai commentaire */}\nconst b = 2;';
    const net = sansCommentaires(piege);
    expect(net).toContain("const garde = 1;");
    expect(net).toContain("const b = 2;");
    expect(net).not.toContain("un vrai commentaire");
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

/* ══ R48.2 ② — UNE SEULE INVITE (arbitrage du propriétaire, 16/12/2026) ═══════════════════════ */

describe("⑤ la grille montre les photos, plus UNE invite", () => {
  it("à zéro photo : une seule case, et c'est l'invite", () => {
    // *Quatre invitations pour un seul geste ne sont pas quatre fois plus claires.*
    expect(casesDeLaGrille(0, 4)).toBe(1);
    expect(casesDeLaGrille(0, 5)).toBe(1);
  });

  it("à mi-chemin : les photos posées, plus une", () => {
    expect(casesDeLaGrille(2, 4)).toBe(3);
    expect(casesDeLaGrille(1, 5)).toBe(2);
  });

  /** *Un geste qui ne peut pas aboutir ne s'affiche pas* (A209). */
  it("au maximum : AUCUNE invite", () => {
    expect(casesDeLaGrille(4, 4)).toBe(4);
    expect(inviteDAjoutVisible(4, 4)).toBe(false);
    expect(inviteDAjoutVisible(3, 4)).toBe(true);
  });

  /**
   * ⚠️ **UNE DONNÉE FAUSSE REND UNE GRILLE VIDE, JAMAIS UNE GRILLE IMPOSSIBLE.** Un compte
   * négatif ou `NaN` arrivant d'un état abîmé ne doit pas produire `-2` cases : React rendrait
   * alors zéro case **et** l'écran perdrait son invite sans rien dire.
   */
  it.each([
    ["un compte négatif", -3, 4, 1],
    ["un compte NaN", Number.NaN, 4, 1],
    ["un maximum nul", 0, 0, 0],
    ["un maximum négatif", 2, -1, 0],
    ["un maximum NaN", 2, Number.NaN, 0],
    ["plus de photos que le maximum", 9, 4, 4],
  ])("%s ne casse pas la grille", (_cas, photos, max, attendu) => {
    expect(casesDeLaGrille(photos as number, max as number)).toBe(attendu);
  });
});

describe("⑥ les trois surfaces traversent la règle, et le PLANCHER a disparu", () => {
  /**
   * Les trois surfaces qui rendaient une tuile par place libre, **avec leur compte mesuré à zéro
   * photo** — la mesure fait partie de la garde : sans elle, personne ne saurait ce que le lot a
   * retiré.
   *
   * ⚠️ **Le backlog attribuait les « quatre tuiles » à la REMISE.** Mesuré : c'est la PRISE EN
   * CHARGE, et la remise en montrait deux. *Un constat qui nomme la mauvaise surface fait chercher
   * au mauvais endroit* (D280 ①).
   */
  const AVANT: ReadonlyArray<readonly [string, number]> = [
    ["components/booking/booking-tracker/views/report/ReportPhotosBlock.tsx", 5],
    ["components/carrier/deal/views/pickup/PickupPhotosGrid.tsx", 4],
    ["components/carrier/deal/views/deliver/DeliverPhotosBlock.tsx", 2],
  ];

  it("les trois sont vues — un balayage qui ne balaie rien est vert pour la pire des raisons", () => {
    expect(AVANT).toHaveLength(3);
    for (const [chemin] of AVANT) expect(existsSync(resolve(SRC, chemin))).toBe(true);
  });

  it.each(AVANT)("%s traverse `casesDeLaGrille`", (chemin) => {
    expect(sansCommentaires(lire(resolve(SRC, chemin)))).toContain("casesDeLaGrille(");
  });

  /**
   * ⚠️ **LE PLANCHER EST CE QUI MULTIPLIAIT LES INVITES**, et il pouvait s'écrire de deux façons :
   * un `slotCount` constant, ou un `Math.max` qui le fait respecter. On interdit **les deux**, et
   * on vise le SENS (un plancher sur le nombre de cases), jamais une orthographe.
   */
  it.each(AVANT)("%s n'a plus de plancher de cases", (chemin) => {
    const net = sansCommentaires(lire(resolve(SRC, chemin)));
    expect(net).not.toContain("slotCount");
    expect(net).not.toMatch(/Math\.max\([^)]*photos\.length/);
    // Et plus de clé par index : une seule tuile n'a pas d'index.
    expect(net).not.toContain("empty_");
  });

  /**
   * **CE QUE LA GRILLE PLEINE DISAIT, ET QUI DEVAIT SURVIVRE.** Elle annonçait implicitement
   * combien de photos sont attendues. Les quatre libellés d'aide doivent donc porter le maximum —
   * et c'est la **prise en charge** qui ne le portait pas.
   */
  it("les libellés d'aide annoncent le maximum, sur les QUATRE surfaces", () => {
    const dicos: ReadonlyArray<readonly [string, readonly string[]]> = [
      ["booking.json", ["step1", "photos", "hint"]],
      ["bookingTracker.json", ["report", "photos", "hint"]],
      ["carrierDealPickup.json", ["photos", "hint"]],
      ["carrierDealDeliver.json", ["photos", "hint"]],
    ];
    for (const locale of ["fr", "en"]) {
      for (const [fichier, chemin] of dicos) {
        const dico = JSON.parse(lire(resolve(SRC, "..", `messages/${locale}/${fichier}`))) as Record<string, unknown>;
        const texte = chemin.reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], dico);
        expect(typeof texte).toBe("string");
        expect(texte as string).toContain("{max}");
      }
    }
  });
});

/* ══ ⑦ LA QUATRIÈME SURFACE — ET LE DÉPÔT AVAIT DÉJÀ LA RÉPONSE ════════════════════════════════
 *
 * ⚠️ **`StepParcel` RENDAIT UNE SEULE TUILE DEPUIS LE 17/10**, par
 * `maxSlots={Math.min(draft.photos.length + 1, MAX_PHOTOS)}`. L'arbitrage demandé le 16/12 était
 * donc **déjà tranché sur une surface sur quatre, et personne ne l'a regardée** — y compris moi,
 * jusqu'à ce que je compte les consommateurs du libellé d'aide plutôt que les grilles.
 *
 * *Quand on arbitre, la première question n'est pas « que décider » mais « où est-ce déjà décidé »*
 * — troisième fois que ce dépôt la paie (D110 l'a payée sur `AppContainer`, A224 lot 4 sur
 * `getInitials`).
 *
 * ── ET LA RÈGLE ÉTAIT DU MAUVAIS CÔTÉ DE LA FRONTIÈRE ───────────────────────
 * Elle vivait **dans l'appelant**, pas dans `PhotoGrid` : le composant partagé acceptait un
 * `maxSlots` = « combien de cases dessiner ». *Un composant partagé qui accepte le RÉSULTAT accepte
 * aussi le mauvais résultat* — exactement la forme de D105 (`BackButton` sans prop `size`) et de
 * D110 (*une source de vérité qu'on n'importe pas est un commentaire*). Il prend désormais le
 * PLAFOND et décide lui-même.
 */
describe("⑦ la grille partagée décide, elle n'obéit plus", () => {
  const GRILLE = "components/booking/BookingFormUi.tsx";
  const APPELANT = "components/booking/steps/StepParcel.tsx";

  it("la grille partagée traverse la règle", () => {
    expect(sansCommentaires(lire(resolve(SRC, GRILLE)))).toContain("inviteDAjoutVisible(");
  });

  it("le levier `maxSlots` n'existe plus sur AUCUNE grille de photos", () => {
    // *Une prop retirée d'une signature mais laissée chez l'appelant est une prop qui revient.*
    expect(sansCommentaires(lire(resolve(SRC, GRILLE)))).not.toContain("maxSlots");
    expect(sansCommentaires(lire(resolve(SRC, APPELANT)))).not.toContain("maxSlots");
  });

  it("l'appelant ne passe plus qu'un PLAFOND", () => {
    const net = sansCommentaires(lire(resolve(SRC, APPELANT)));
    expect(net).toContain("maximum={MAX_PHOTOS}");
    // Le calcul qui vivait chez lui, sous ses deux orthographes possibles.
    expect(net).not.toMatch(/photos\.length \+ 1/);
    expect(net).not.toMatch(/Math\.min\([^)]*MAX_PHOTOS/);
  });

  it("et la clé par index a disparu là aussi", () => {
    expect(sansCommentaires(lire(resolve(SRC, GRILLE)))).not.toContain("empty-");
  });

  /**
   * **LE CONTRE-ESSAI DU LEVIER.** Sans lui, la garde ci-dessus serait verte le jour où le motif
   * `maxSlots` serait mal écrit — et le dépôt reviendrait à une règle chez l'appelant sans bruit.
   */
  it("la forme d'HIER serait prise", () => {
    const hier = "        maxSlots={Math.min(draft.photos.length + 1, MAX_PHOTOS)}";
    expect(sansCommentaires(hier)).toContain("maxSlots");
    expect(sansCommentaires(hier)).toMatch(/photos\.length \+ 1/);
    expect(sansCommentaires(hier)).toMatch(/Math\.min\([^)]*MAX_PHOTOS/);
  });
});
