/**
 * bagage-sans-place.spec.ts — le tunnel pose les DEUX questions (R41.1)
 * ======================================================================
 * **Ce que ce balayage garde, et pourquoi il ne teste pas une règle.** La règle
 * — RG-B-29, « un forfait n'est actif que si son prix est posé ET que la
 * capacité peut contenir la franchise » — existe depuis D228 dans
 * `bag-products.ts`, **dupliqué à l'octet près entre les deux fronts**, et elle
 * a ses propres fiches. Ce qui manquait n'était pas la règle : **c'était son
 * appel**.
 *
 * *Une source de vérité que l'on n'importe pas est un commentaire* (D110) — et
 * c'est la forme exacte du défaut : `bagActive` était appelée à la CRÉATION du
 * trajet (contre `capacityKg`, « ce trajet peut-il un jour offrir ce bagage ? »)
 * et jamais à la RÉSERVATION (contre `remainingKg`, « le peut-il encore
 * maintenant ? »). Deux questions, deux nombres, un seul appel.
 *
 * ── LE SECOND DÉFAUT DU MÊME BLOC ───────────────────────────────────────────
 * `bagLabelKey` (D228) choisit le MOT selon le mode de transport — « Coffre
 * (23 kg) » en voiture, « Grande valise (23 kg) » en train. Il était appelé sur
 * la fiche du trajet et à la création, **jamais dans le tunnel** : le même
 * bagage portait deux noms à deux écrans d'intervalle, et le tunnel annonçait
 * « soute » sur un trajet en voiture. *Après avoir corrigé un écran, grep son
 * jumeau* (D97) — le tunnel était le jumeau que D228 n'avait pas regardé.
 *
 * ── CE QUE CE FICHIER NE PRÉTEND PAS ────────────────────────────────────────
 * Il lit du TEXTE. Il prouve que l'appel est écrit et que la raison a un
 * domicile ; il ne prouve pas que la pastille est grisée à l'écran — cela se
 * joue au cahier. *Une fiche de source dit ce que le code DEMANDE, jamais ce
 * que la plateforme FAIT.*
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const RACINE = resolve(__dirname, "../../../../..");
const lire = (relatif: string): string => readFileSync(resolve(RACINE, relatif), "utf8");

/** Le tunnel, des deux côtés. Lu au FICHIER et jamais importé (frontière de projet, D93). */
const SITE = "apps/user-ui/src/components/booking/steps/StepParcel.tsx";
const TELEPHONE = "apps/mobile/src/app/booking/parcel.tsx";
const MODULE_SITE = "apps/user-ui/src/lib/bag-products.ts";
const MODULE_TELEPHONE = "apps/mobile/src/lib/bag-products.ts";

/**
 * Les ARGUMENTS d'un appel, de sa parenthèse ouvrante à sa fermante, imbrication
 * comprise. Écrit parce qu'une fenêtre de N caractères attrape le voisinage —
 * ici le tableau de dépendances d'un `useCallback` (contre-essai ①).
 */
function argumentsDe(source: string, appel: string): string {
  const debut = source.indexOf(appel);
  if (debut === -1) return "";
  let profondeur = 0;
  for (let i = debut + appel.length - 1; i < source.length; i += 1) {
    if (source[i] === "(") profondeur += 1;
    else if (source[i] === ")") {
      profondeur -= 1;
      if (profondeur === 0) return source.slice(debut + appel.length, i);
    }
  }
  return "";
}

/** Un appel CITÉ dans un commentaire n'est pas un appel. */
function sansCommentaires(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/^\s*\/\/[^\n]*/gm, "");
}

describe("R41.1 — le tunnel demande si la franchise tient ENCORE", () => {
  /**
   * ⚠️ **`it.each` ET NON UNE BOUCLE, POUR UNE RAISON MESURÉE.** Le premier jet
   * bouclait et passait le nom du front en SECOND argument d'`expect` — ce que
   * Playwright accepte et que **Jest refuse** (« Expect takes at most one
   * argument »). Les deux bibliothèques exportent un `expect` de même nom et de
   * signatures différentes, et ce dépôt se sert des deux. Avec `it.each`, le
   * nom du front est dans le nom du TEST : il apparaît dans l'échec sans
   * qu'aucun argument ne le porte.
   */
  it.each([
    ["site", SITE],
    ["téléphone", TELEPHONE],
  ])("① %s appelle la règle partagée, et avec `remainingKg`", (_nom, chemin) => {
    const source = sansCommentaires(lire(chemin));
    expect(source).toMatch(/from ['"]@\/lib\/bag-products['"]/);
    expect(source).toContain("bagActive(");
    // la franchise vient du module, jamais d'un littéral 23 ou 12
    expect(source).toContain("BAG_FRANCHISE_KG[");

    // **LE CŒUR DE LA FICHE** : c'est `remainingKg` qui décide, pas `capacityKg`.
    // Les deux nombres existent et répondent à deux questions différentes ;
    // appeler la bonne règle avec le mauvais nombre serait vert partout et faux
    // à l'écran.
    //
    // ⚠️ **FAUX NÉGATIF CORRIGÉ, TROUVÉ PAR LE CONTRE-ESSAI ①.** Le premier jet
    // prenait 160 caractères après `bagActive(` et y cherchait le mot — or le
    // tableau de dépendances du `useCallback` (`[trip.remainingKg]`) tombe dans
    // cette fenêtre. Remplacer l'argument par `999` laissait la fiche VERTE.
    // *On vise un USAGE, jamais une orthographe* : on lit donc les ARGUMENTS de
    // l'appel, jusqu'à sa parenthèse fermante.
    expect(argumentsDe(source, "bagActive(")).toMatch(/remainingKg/);
  });

  it("② la franchise nominale n'est écrite nulle part en dur dans le tunnel", () => {
    // *Une valeur recopiée d'un module partagé en sort le jour où elle change.*
    // On vise les littéraux 23 / 12 accolés à un kilo, jamais le chiffre nu —
    // `py-12` ou `size={23}` ne sont pas des franchises (on vise un USAGE).
    for (const chemin of [SITE, TELEPHONE]) {
      const source = sansCommentaires(lire(chemin));
      expect(source).not.toMatch(/\b(?:23|12)\s*\*\s*1000\b/);
      expect(source).not.toMatch(/franchise\w*\s*[=:]\s*(?:23|12)\b/i);
    }
  });

  it.each([
    ["site", SITE],
    ["téléphone", TELEPHONE],
  ])("③ %s nomme le bagage par son MODE DE TRANSPORT", (_nom, chemin) => {
    const source = sansCommentaires(lire(chemin));
    expect(source).toContain("bagLabelKey(");
    // et les libellés restent dans leur domicile unique
    expect(source).toContain("offer.bagNames.");
  });

  it("④ le refus a un LIBELLÉ dans les deux langues, jamais un ternaire de langue", () => {
    // `CLAUDE.md`, règle non négociable : « Never write a new `fr ? … : …` — add
    // a dictionary entry ». Le tunnel du site en compte déjà 80 : ce lot n'en
    // ajoute pas un 81ᵉ.
    for (const locale of ["fr", "en"] as const) {
      const dico = JSON.parse(lire(`apps/user-ui/messages/${locale}/booking.json`));
      expect(typeof dico.step1?.product?.noRoom).toBe("string");
      expect(dico.step1.product.noRoom.length).toBeGreaterThan(10);

      const natif = JSON.parse(lire(`apps/mobile/messages/${locale}/booking.json`));
      expect(typeof natif.parcel?.errors?.NOT_ENOUGH_CAPACITY).toBe("string");
    }
    // La phrase du site n'est pas construite dans le composant.
    expect(sansCommentaires(lire(SITE))).toContain('t("step1.product.noRoom")');
  });

  it("⑤ le refus est ÉCRIT, et pas seulement porté par une infobulle", () => {
    // *Un refus qui n'existe que dans un `title` est un refus que personne ne
    // lit* : ni au doigt, ni au lecteur d'écran.
    //
    // ⚠️ **SECOND FAUX NÉGATIF CORRIGÉ, TROUVÉ PAR LE CONTRE-ESSAI ③.** Le
    // premier jet tranchait à partir de `productBlock` et cherchait
    // `text-amber-700` — qui existe aussi dans le bloc des FAMILLES, vingt
    // lignes plus bas — puis la clé, qui reste dans le `title=`. Retirer la
    // ligne écrite laissait la fiche VERTE. *Une assertion qui cherche une
    // chaîne dans tout un fichier trouve le voisin* (D281 ②).
    //
    // On COMPTE donc : la clé doit paraître **deux fois** — une pour
    // l'infobulle, une pour la ligne lisible. Un compte ne se laisse pas
    // satisfaire par un voisin.
    const site = sansCommentaires(lire(SITE));
    const occurrences = [...site.matchAll(/t\("step1\.product\.noRoom"\)/g)].length;
    expect(occurrences).toBeGreaterThanOrEqual(2);

    const natif = sansCommentaires(lire(TELEPHONE));
    expect(natif).toContain("parcel.errors.NOT_ENOUGH_CAPACITY");
  });

  it("⑥ et la carte native annonce son refus au LECTEUR D'ÉCRAN, pas seulement à l'œil", () => {
    // *Une cible grisée qu'un lecteur d'écran annonce comme active est un piège.*
    const natif = sansCommentaires(lire(TELEPHONE));
    const carte = natif.slice(natif.indexOf("function ProductCard"));
    expect(carte.length).toBeGreaterThan(200);
    expect(carte).toContain("disabled: disabled === true");
    expect(carte).toContain("opacity:");
  });

  it("⑦ le module partagé reste identique À L'OCTET entre les deux fronts", () => {
    // Le lot ne l'a pas touché — et c'est la garde qui le prouve. Cinquième
    // fichier du dépôt sous ce régime (D228), et la duplication est VOULUE : un
    // `import` par-dessus la frontière des projets est une dépendance de build.
    expect(lire(MODULE_SITE)).toBe(lire(MODULE_TELEPHONE));
  });
});
