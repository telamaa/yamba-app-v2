import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

/**
 * une-phrase-un-domicile.spec.ts — LA MÊME PHRASE, ÉCRITE DEUX FOIS, DIVERGE (R72 ④).
 * ===================================================================================
 * **Née d'une mesure, pas d'une intuition.** En faisant entrer les 141 ternaires de
 * `dashboard.copy.ts` dans `dashboard.json`, un comptage a trouvé **neuf phrases
 * présentes DEUX fois** dans le dictionnaire — et, signe qu'il ne s'agit pas de
 * coïncidences, **les mêmes neuf dans les deux langues** :
 *
 *     « Impossible pour le moment, réessaie. »  → profilePage.error ET securityPage.error ET privacy.error
 *     « Annuler »                               → securityPage.cancel ET privacy.cancel ET sudo.cancel
 *     « M'envoyer le code »                     → privacy.codeSend  ET sudo.send
 *     « Renvoyer le code »                      → privacy.codeResend ET sudo.resend
 *     « Code envoyé : regarde ta boîte mail… »  → privacy.codeSent  ET sudo.sent
 *     « Code reçu par e-mail »                  → privacy.codeLabel ET sudo.codeLabel
 *     « Nouveau mot de passe »                  → securityPage.passwordTitle ET securityPage.newPassword
 *
 * ── POURQUOI C'EST EXACTEMENT LE DÉFAUT QUE CE FICHIER A DÉJÀ PAYÉ ──────────────────
 * D190 a trouvé `copy.settings.title` à « Paramètres » **après** que le dictionnaire
 * eut été renommé « Préférences » : la barre latérale et le titre de la page disaient
 * deux mots différents, à 400 px l'un de l'autre, sur le même écran. *Une phrase
 * écrite deux fois ne reste pas égale ; elle attend qu'on en corrige une seule.*
 *
 * ── CE QUE CETTE FICHE FAIT, ET CE QU'ELLE NE FAIT PAS ──────────────────────────────
 * Elle **ne déduplique rien** et n'exige aucune fusion. Aligner de force voudrait dire
 * réécrire les chemins lus par vingt écrans, pour un gain cosmétique — et la mesure
 * dit que le motif dépasse largement ce domaine : **« Annuler » est écrit dans
 * QUATORZE dictionnaires du site**, `common.json` compris. *Un balayage qui réclame
 * une refonte n'est pas une garde, c'est une pétition.*
 *
 * Elle fait donc ce que le recensement d'A224 lot 5 fait : **elle NOMME**. Chaque
 * doublon connu est déclaré avec sa raison ; **un doublon de plus rougit, en étant
 * nommé** ; et **un doublon déclaré qui a disparu rougit aussi**, sinon la liste
 * survit à son objet et devient un mensonge tranquille.
 *
 * ── ⛔ ET SON PREMIER JEU A TROUVÉ AUTRE CHOSE QU'UN DOUBLON : UNE CLÉ MORTE ────────
 * Le comptage initial ne regardait que les 141 clés qui ARRIVAIENT ; cette fiche
 * compare le dictionnaire ENTIER, donc aussi les 26 clés qui y vivaient déjà entre
 * elles. Elle a nommé **trois paires de plus**, dont
 * `sections.yamber` ↔ `sections.becomeYamber` — et la seconde n'était lue par
 * PERSONNE : `sections.*` se lit par clé calculée (`t(\`sections.${section}\`)`), et
 * « becomeYamber » n'est **ni une `SectionKey`, ni un `labelKey`** d'aucune des trois
 * navigations. **D190 avait supprimé 146 clés mortes ; celle-ci avait survécu au
 * nettoyage.** Elle est retirée des deux dictionnaires.
 *
 * ⚠️ **Et la mesure a corrigé ma propre conclusion en chemin.** Le premier verdict
 * disait `sections.activity` morte elle aussi — faux : une TROISIÈME liste de
 * navigation (la barre du mobile, `dashboard.config.ts`) la produit. *Une clé lue par
 * une clé calculée ne se déclare morte qu'après avoir énuméré TOUS ses producteurs*,
 * et il y en avait trois là où j'en avais lu deux.
 */

const MESSAGES = resolve(__dirname, "../../..", "messages");

/**
 * Les doublons CONNUS de `dashboard.json`, et pourquoi ils survivent.
 *
 * La clé est la phrase FRANÇAISE ; la valeur dit les chemins et la raison. Le
 * français fait foi parce que c'est la langue d'écriture du produit — et parce que
 * les neuf doublons sont les mêmes dans les deux langues, ce qui est précisément ce
 * qui prouve qu'ils sont réels.
 */
const DOUBLONS_DECLARES: Record<string, { chemins: string[]; raison: string }> = {
  "Impossible pour le moment, réessaie.": {
    chemins: ["profilePage.error", "securityPage.error", "privacy.error"],
    raison:
      "Le refus générique de trois pages distinctes. Les fusionner ferait dépendre trois écrans d'une même clé, et le jour où l'un veut préciser son échec, il devra la dédoubler.",
  },
  Annuler: {
    chemins: ["securityPage.cancel", "privacy.cancel", "sudo.cancel"],
    raison:
      "Le libellé d'un bouton, écrit dans QUATORZE dictionnaires du site (common.json compris) : le motif dépasse ce domaine, et sa solution est un lot de mutualisation, pas une fusion locale.",
  },
  "M'envoyer le code": {
    chemins: ["privacy.codeSend", "sudo.send"],
    raison:
      "Deux parcours de confirmation par code e-mail coexistent (suppression de compte, fenêtre sudo). Les mots sont les mêmes parce que le geste l'est ; les écrans, eux, sont séparés.",
  },
  "Renvoyer le code": {
    chemins: ["privacy.codeResend", "sudo.resend"],
    raison: "Même paire que « M'envoyer le code » : deux parcours de code e-mail, un vocabulaire commun.",
  },
  "Code envoyé : regarde ta boîte mail (et les spams).": {
    chemins: ["privacy.codeSent", "sudo.sent"],
    raison: "Même paire : la confirmation d'envoi des deux parcours de code e-mail.",
  },
  "Code reçu par e-mail": {
    chemins: ["privacy.codeLabel", "sudo.codeLabel"],
    raison: "Même paire : l'étiquette du champ de saisie des deux parcours de code e-mail.",
  },
  Suivi: {
    chemins: ["groups.activity", "sections.activity"],
    raison:
      "Le nom d'un GROUPE de la barre latérale et celui d'une entrée de la barre mobile : deux lectures différentes (groups.* et sections.*) d'un même mot, chacune par une clé calculée. Les fusionner couplerait deux navigations distinctes.",
  },
  "Créer un trajet": {
    chemins: ["sections.create", "createTrip"],
    raison:
      "Le nom de la PORTE (sections.create, lu par la barre et l'en-tête) et un libellé de bouton partagé par les écrans du tableau de bord. D190 a séparé le nom d'un lieu de son contenu ; cette paire est le prix de cette séparation.",
  },
  "Nouveau mot de passe": {
    chemins: ["securityPage.passwordTitle", "securityPage.newPassword"],
    raison:
      "Le TITRE du bloc et l'ÉTIQUETTE du champ. Deux rôles qui se ressemblent aujourd'hui et qui n'ont aucune raison de rester identiques — le plus proche d'une vraie dette de cette liste.",
  },
};

/** Toutes les paires (chemin, valeur) d'un dictionnaire, chemins pointés. */
function paires(objet: Record<string, unknown>, prefixe = ""): Array<[string, string]> {
  return Object.entries(objet).flatMap(([cle, valeur]) =>
    valeur !== null && typeof valeur === "object"
      ? paires(valeur as Record<string, unknown>, `${prefixe}${cle}.`)
      : [[`${prefixe}${cle}`, String(valeur)] as [string, string]]
  );
}

const dictionnaire = (langue: "fr" | "en", domaine: string) =>
  JSON.parse(readFileSync(join(MESSAGES, langue, `${domaine}.json`), "utf8")) as Record<string, unknown>;

/** Les phrases écrites plus d'une fois, avec TOUS leurs chemins. */
function doublons(langue: "fr" | "en", domaine: string): Map<string, string[]> {
  const parPhrase = new Map<string, string[]>();
  for (const [chemin, valeur] of paires(dictionnaire(langue, domaine))) {
    parPhrase.set(valeur, [...(parPhrase.get(valeur) ?? []), chemin]);
  }
  return new Map([...parPhrase].filter(([, chemins]) => chemins.length > 1));
}

describe("⛔ une phrase, un domicile — le doublon est NOMMÉ ou il n'existe pas", () => {
  it("le balayage lit bien le dictionnaire — sinon tout le reste est vert pour rien", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(paires(dictionnaire("fr", "dashboard")).length).toBeGreaterThanOrEqual(150);
    expect(paires(dictionnaire("en", "dashboard")).length).toBeGreaterThanOrEqual(150);
  });

  it("⛔ aucun doublon INCONNU dans `dashboard.json`", () => {
    const inconnus = [...doublons("fr", "dashboard")]
      .filter(([phrase]) => !(phrase in DOUBLONS_DECLARES))
      .map(([phrase, chemins]) => `« ${phrase.slice(0, 60)} » → ${chemins.join(", ")}`);
    expect(inconnus).toEqual([]);
  });

  it("⛔ et aucun doublon DÉCLARÉ n'a disparu — une liste survit à son objet et ment", () => {
    const actuels = doublons("fr", "dashboard");
    const fantomes = Object.keys(DOUBLONS_DECLARES).filter((p) => !actuels.has(p));
    expect(fantomes).toEqual([]);
  });

  it("les chemins déclarés sont les chemins RÉELS, à la virgule près", () => {
    // Une raison juste sur des chemins faux ne documente rien.
    const ecarts: string[] = [];
    for (const [phrase, { chemins }] of Object.entries(DOUBLONS_DECLARES)) {
      const reels = doublons("fr", "dashboard").get(phrase) ?? [];
      if ([...reels].sort().join("|") !== [...chemins].sort().join("|")) {
        ecarts.push(`« ${phrase.slice(0, 40)} » déclaré ${chemins.join(", ")} · réel ${reels.join(", ")}`);
      }
    }
    expect(ecarts).toEqual([]);
  });

  it("chaque raison est une PHRASE, pas un mot — une exception sans raison est une omission déguisée", () => {
    // Même exigence que le recensement d'A224 lot 5 : vingt caractères au moins.
    for (const [phrase, { raison }] of Object.entries(DOUBLONS_DECLARES)) {
      expect(`${phrase} → ${raison}`.length).toBeGreaterThan(phrase.length + 40);
    }
  });

  it("⛔ les deux langues portent les MÊMES doublons — sinon l'une des deux a déjà divergé", () => {
    /**
     * **C'est la fiche qui vaut le lot.** Si « Annuler » est écrit deux fois en
     * français et une seule en anglais, c'est qu'une des deux clés a déjà été
     * corrigée d'un seul côté — exactement le défaut de D190, et le miroir FR/EN
     * de la CI ne le voit PAS : il compare les CLÉS, jamais les valeurs.
     */
    const fr = doublons("fr", "dashboard");
    const en = doublons("en", "dashboard");
    const divergences: string[] = [];
    for (const [phrase, chemins] of fr) {
      const jumeau = [...en].find(([, c]) => [...c].sort().join("|") === [...chemins].sort().join("|"));
      if (!jumeau) divergences.push(`fr « ${phrase.slice(0, 50)} » (${chemins.join(", ")}) n'a pas son doublon anglais`);
    }
    expect(divergences).toEqual([]);
  });

  it("et la mesure qui a motivé cette fiche est REJOUABLE : « Annuler » dans quatorze dictionnaires", () => {
    /**
     * Le chiffre cité dans la raison d'« Annuler » n'est pas un souvenir : il se
     * recompte. *Un chiffre dans une raison vieillit comme tout autre chiffre* —
     * cette fiche accepte donc une fourchette, et rougit si le motif change
     * d'ordre de grandeur.
     */
    const domaines = readdirSync(join(MESSAGES, "fr")).filter((f) => f.endsWith(".json"));
    const porteurs = domaines.filter((f) =>
      paires(JSON.parse(readFileSync(join(MESSAGES, "fr", f), "utf8"))).some(([, v]) => v === "Annuler")
    );
    expect(porteurs.length).toBeGreaterThanOrEqual(10);
    expect(domaines.length).toBeGreaterThanOrEqual(30);
  });
});
