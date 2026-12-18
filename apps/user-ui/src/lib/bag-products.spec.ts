/**
 * bag-products.spec.ts — le mot juste pour une franchise de bagage, côté SITE.
 * =============================================================================
 * Le téléphone a la sienne et elle compare les deux copies à l'octet. Celle-ci
 * garde ce que le SITE décide : sa table de mots (`copy.bagLabel`), et la
 * traduction entre son vocabulaire de brouillon (« plane ») et celui du
 * contrat (« PLANE »).
 *
 * *L'égalité de deux fichiers garde leur ÉGALITÉ, jamais le COMPORTEMENT de la
 * règle* (A224) — une table de mots incomplète des deux côtés resterait verte
 * sous une comparaison d'octets.
 */
import {
  BAG_LABEL_KEYS,
  bagActive,
  bagLabelKey,
  bagPerKg,
} from "@/lib/bag-products";
import {
  bagEquivalentPerKg,
  isBagActive,
} from "@/components/trips/create/create-trip.config";
import { buildCreateTripCopy } from "@/components/trips/create/create-trip.copy";
// R72 ③ — les libellés viennent désormais des dictionnaires RÉELS. Une fiche ne
// peut pas appeler `useTranslations` (un hook, et le harnais ne rend rien) : elle
// fournit donc un traducteur qui LIT `messages/{fr,en}/createTrip.json`.
import { traducteurDeFiche } from "@/lib/i18n/traducteur-de-fiche";

const fr = buildCreateTripCopy(traducteurDeFiche("createTrip", "fr") as never, "fr-FR");
const en = buildCreateTripCopy(traducteurDeFiche("createTrip", "en") as never, "en-GB");

describe("① la table de mots couvre les huit clés calculées", () => {
  it("le catalogue se garde lui-même", () => {
    expect(BAG_LABEL_KEYS).toHaveLength(8);
  });

  for (const [nom, copy] of [
    ["fr", fr],
    ["en", en],
  ] as const) {
    it(`aucune clé ne retombe sur le repli en ${nom}`, () => {
      // `bagLabel` rend le libellé NEUTRE quand il ne connaît pas la clé : une
      // clé oubliée ne JETTE donc pas, elle affiche un autre mot. C'est
      // exactement le genre de défaut qu'un rendu ne signale jamais — on
      // vérifie que les huit rendent huit libellés DISTINCTS.
      const libelles = BAG_LABEL_KEYS.map((cle) => copy.bagLabel(cle));
      expect(new Set(libelles).size).toBe(8);
      for (const libelle of libelles) expect(libelle.trim().length).toBeGreaterThan(0);
    });
  }

  it("le mot de l'AVION ne sort pas du mode avion", () => {
    expect(fr.bagLabel("checked.TRAIN").toLowerCase()).not.toContain("soute");
    expect(fr.bagLabel("checked.CAR").toLowerCase()).not.toContain("soute");
    expect(fr.bagLabel("cabin.TRAIN").toLowerCase()).not.toContain("cabine");
    expect(fr.bagLabel("cabin.CAR").toLowerCase()).not.toContain("cabine");
    expect(fr.bagLabel("checked.neutral").toLowerCase()).not.toContain("soute");
    expect(fr.bagLabel("cabin.neutral").toLowerCase()).not.toContain("cabine");
  });

  it("une clé INCONNUE retombe sur le neutre plutôt que de rendre vide", () => {
    // Un libellé vide laisserait une ligne de forfait sans nom, cliquable.
    expect(fr.bagLabel("n'importe.quoi")).toBe(fr.bagLabel("checked.neutral"));
  });

  it("les deux franchises gardent leurs kilos DANS le libellé", () => {
    // Le Voyageur vend des kilos : le nombre doit rester lisible quel que soit
    // le mot choisi pour le contenant.
    for (const cle of BAG_LABEL_KEYS) {
      const attendu = cle.startsWith("checked") ? "23" : "12";
      expect(fr.bagLabel(cle)).toContain(attendu);
      expect(en.bagLabel(cle)).toContain(attendu);
    }
  });
});

describe("② la phrase d'état dit CE QU'ON accepte", () => {
  it("elle nomme le nombre de familles, et elle n'est plus « tout accepté »", () => {
    const phrase = fr.familiesAllAccepted(8);
    expect(phrase).toContain("8");
    expect(phrase.toLowerCase()).not.toBe("toutes les familles acceptées");
  });

  it("et elle garde le tutoiement de l'écran", () => {
    // Tout l'écran dit « ton prix », « tes kilos » : une seule phrase à la
    // première personne au milieu se lit comme une erreur de copier-coller.
    expect(fr.familiesAllAccepted(8).toLowerCase()).toMatch(/\btu\b/);
  });
});

describe("③ les règles de forfait n'ont plus qu'une implémentation", () => {
  it("`isBagActive` délègue, y compris sur le vide du formulaire (`\"\"`)", () => {
    // Le champ du site porte `""` pour « vide », le module partagé `null` :
    // la traduction se fait dans la config, et on la vérifie aux deux bornes.
    expect(isBagActive("", 23, 30)).toBe(false);
    expect(isBagActive(40, 23, "")).toBe(false);
    for (const prix of [0, 1, 40]) {
      for (const capacite of [0, 22, 23, 30]) {
        expect(isBagActive(prix, 23, capacite)).toBe(bagActive(prix, 23, capacite));
      }
    }
  });

  it("`bagEquivalentPerKg` délègue aussi, et ne rend jamais l'infini", () => {
    expect(bagEquivalentPerKg(46, 23)).toBe(bagPerKg(46, 23));
    expect(bagEquivalentPerKg("", 23)).toBeNull();
    expect(bagEquivalentPerKg(46, 0)).toBeNull();
  });
});

describe("④ le vocabulaire du contrat est le seul que le module connaisse", () => {
  it("il ignore le minuscule du brouillon du site", () => {
    // `bagLabelKey` est dupliqué à l'octet près avec le téléphone, qui n'a que
    // le vocabulaire du contrat. Le site TRADUIT avant d'appeler — et si un
    // jour il oubliait, le libellé neutre sortirait, jamais un mot faux.
    expect(bagLabelKey("CHECKED_BAG_23KG", "plane" as never)).toBe("checked.neutral");
    expect(bagLabelKey("CHECKED_BAG_23KG", "PLANE")).toBe("checked.PLANE");
  });
});
