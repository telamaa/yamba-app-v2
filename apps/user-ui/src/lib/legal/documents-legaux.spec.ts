/**
 * documents-legaux.spec.ts — R41.6, D342 : un document accepté doit être lisible.
 * ==============================================================================
 * **Le défaut que cette fiche existe pour empêcher.** Le 13/12/2026, mesuré dans
 * Chrome, la case du tunnel faisait accepter TROIS documents et **les trois liens
 * rendaient 404**. Aucun contrôle n'avait rien dit : les adresses étaient des
 * littéraux dans un composant, et un littéral ne se vérifie pas tout seul.
 *
 * ── CE QU'ELLE GARDE, ET POURQUOI DANS CET ORDRE ────────────────────────────
 *   ① **un lien mène quelque part** — chaque slug déclaré a sa `page.tsx` dans
 *      l'arborescence réelle. C'est la garde qui aurait parlé le 13/12 ;
 *   ② **la case ne nomme que des documents servis** — on lit `StepCharter.tsx`,
 *      pas la table : c'est le composant qui mentait, pas la table ;
 *   ③ **le texte existe dans les deux langues**, et il porte son avertissement ;
 *   ④ **les chiffres cités dans les CGV** valent ceux du catalogue de réglages ;
 *   ⑤ **l'adresse de contact** vaut celle des mentions légales ;
 *   ⑥ **les liens INTERNES des documents** pointent vers des slugs déclarés.
 *
 * ⚠️ Les fichiers du produit sont lus avec `readFileSync`, **jamais importés**
 * (D93 : un import à travers une frontière de projet est une dépendance de
 * build, et `targetDefaults.test.dependsOn` ferait construire une app entière).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { SETTINGS_CATALOG } from "@packages/api-contracts";
import { MENTIONS_LEGALES } from "@packages/legal/mentions";

import {
  SLUGS_DE_DOCUMENT,
  adresseDuDocument,
  cleDuDocument,
  texteDuDocument,
  titreDuDocument,
  versionDuDocument,
  type SlugDeDocument,
} from "./documents-legaux";

const SRC = resolve(__dirname, "../..");
const LEGAL = resolve(SRC, "../../../packages/libs/legal");
const PAGES = join(SRC, "app/[locale]/(marketing)/legal");

const lire = (chemin: string): string => readFileSync(chemin, "utf8");

/**
 * Le dépouilleur de commentaires, volontairement PRUDENT.
 *
 * ⚠️ Il ne vise que les commentaires de LIGNE et les blocs `/** … *\/`, et
 * **jamais `/*` isolé** : c'est le défaut de #769, où le motif a mangé
 * `accept="image/*"` et la moitié d'un composant — *un balayage qui voit moins
 * n'est pas un balayage qui a moins à voir.*
 */
const sansCommentaires = (source: string): string =>
  source.replace(/\/\*\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, " ");

describe("① un lien accepté mène quelque part — le défaut du 13/12", () => {
  /** Les routes servies, déduites de l'arborescence réelle des pages. */
  const servies = new Set(
    readdirSync(PAGES)
      .filter((nom) => statSync(join(PAGES, nom)).isDirectory())
      .filter((nom) => {
        try {
          return statSync(join(PAGES, nom, "page.tsx")).isFile();
        } catch {
          return false;
        }
      })
      .map((nom) => `/legal/${nom}`)
  );

  it("le balayage VOIT les pages — un balayage qui ne trouve rien est vert pour rien", () => {
    expect(servies.size).toBeGreaterThanOrEqual(5);
  });

  it.each(SLUGS_DE_DOCUMENT)("/legal/%s est servie", (slug) => {
    expect(servies.has(adresseDuDocument(slug))).toBe(true);
  });

  /**
   * Les pages de `/legal/` qui ne sont PAS des documents versionnés, avec leur
   * raison. **Elle a trouvé `notice` à son premier jeu**, et c'était la bonne
   * réponse : une exception se nomme, elle ne s'absorbe pas en élargissant la
   * garde. *Une exception sans raison écrite est une omission déguisée* (A224
   * lot 5), et une raison qui est un COÛT plutôt qu'une propriété est une dette
   * déguisée en exception (D109).
   */
  const PAS_UN_DOCUMENT: Record<string, string> = {
    notice: "mentions légales — rendues depuis la DONNÉE `MENTIONS_LEGALES` (R57.1), pas depuis un markdown versionné : elles n'ont ni version ni acceptation",
  };

  it("chaque exception porte une raison, pas un simple nom", () => {
    // La forme du recensement d'A224 lot 5 : la raison doit dépasser le NOM de
    // vingt caractères, sinon elle ne fait que le répéter.
    for (const [nom, raison] of Object.entries(PAS_UN_DOCUMENT)) {
      expect(raison.length).toBeGreaterThan(nom.length + 20);
    }
  });

  it("aucune exception ne nomme une page DISPARUE", () => {
    // Une exception qui survit à son objet devient un mensonge silencieux.
    for (const nom of Object.keys(PAS_UN_DOCUMENT)) {
      expect(servies.has(`/legal/${nom}`)).toBe(true);
    }
  });

  it("et aucune page légale n'est servie sans figurer dans la table", () => {
    /**
     * La garde SYMÉTRIQUE, et c'est elle qui vieillit le mieux : une page créée
     * à côté de la table serait invisible du produit — personne ne lui ferait
     * de lien, et rien ne le dirait. *Une table que l'arborescence dépasse
     * n'est plus une table, c'est un sous-ensemble.*
     */
    const declarees = new Set<string>([
      ...SLUGS_DE_DOCUMENT.map(adresseDuDocument),
      ...Object.keys(PAS_UN_DOCUMENT).map((nom) => `/legal/${nom}`),
    ]);
    const orphelines = [...servies].filter((route) => !declarees.has(route));
    expect(orphelines).toEqual([]);
  });
});

describe("② la case du tunnel ne nomme que des documents servis", () => {
  const stepCharter = sansCommentaires(
    lire(join(SRC, "components/booking/steps/StepCharter.tsx"))
  );

  it("elle ne porte plus aucune adresse légale écrite en dur", () => {
    /**
     * Le défaut en une ligne : `const CGV_HREF = "/legal/cgv"` vivait ici, donc
     * la vérité de l'adresse vivait dans un composant — *une règle écrite DANS
     * le composant qui s'en sert ne protège qu'une page* (D93).
     *
     * On vise un **usage** (une chaîne littérale commençant par `/legal/`) et
     * non une orthographe, et le dépouilleur a retiré les commentaires qui
     * citent l'ancienne adresse pour l'expliquer — sixième fois ce mois-ci.
     */
    expect(stepCharter).not.toMatch(/["'`]\/legal\//);
  });

  it("elle passe par la table, et nomme les TROIS documents", () => {
    expect(stepCharter).toContain("adresseDuDocument");
    for (const slug of ["sales-terms", "transport-contract", "shipper-charter"]) {
      expect(stepCharter).toContain(`adresseDuDocument("${slug}")`);
    }
  });

  it("et elle dit ce que cocher ENGAGE", () => {
    // La demande de l'utilisateur, mot pour mot : « dire ce qu'elle engage ».
    expect(stepCharter).toContain("step3.accept.engagement");
    for (const langue of ["fr", "en"]) {
      const dico = JSON.parse(lire(join(SRC, `../messages/${langue}/booking.json`)));
      const phrase: string = dico.step3.accept.engagement;
      expect(phrase.length).toBeGreaterThan(60);
    }
  });

  it("les fragments de phrase ont disparu des DEUX dictionnaires", () => {
    /**
     * `descPrefix` + lien + `descJoin` + lien + `descSuffix` tenait à DEUX liens
     * et imposait au traducteur l'ordre des mots français. Une clé laissée dans
     * un seul dictionnaire est pire qu'une clé absente : le miroir i18n de la
     * CI compare FR et EN entre EUX, donc il se tairait.
     */
    for (const langue of ["fr", "en"]) {
      const dico = JSON.parse(lire(join(SRC, `../messages/${langue}/booking.json`)));
      for (const mort of ["descPrefix", "descJoin", "descSuffix"]) {
        expect(dico.step3.accept[mort]).toBeUndefined();
      }
    }
  });
});

describe("③ le texte existe, dans les deux langues, et il s'annonce comme bêta", () => {
  it.each(SLUGS_DE_DOCUMENT)("%s a un texte dans les deux langues", (slug) => {
    for (const locale of ["fr", "en"]) {
      expect(texteDuDocument(slug, locale).length).toBeGreaterThan(1000);
    }
  });

  it.each(SLUGS_DE_DOCUMENT)("%s a un titre distinct dans chaque langue", (slug) => {
    expect(titreDuDocument(slug, "fr").length).toBeGreaterThan(5);
    expect(titreDuDocument(slug, "en").length).toBeGreaterThan(5);
  });

  it.each(SLUGS_DE_DOCUMENT)("%s a une version datée", (slug) => {
    expect(versionDuDocument(slug)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("les trois documents nés de R41.6 portent l'avertissement de relecture", () => {
    /**
     * **Proposer n'est pas valider** (D342 1E). Le bandeau est dans le MARKDOWN
     * et pas seulement dans le composant, parce que celui du composant est
     * masqué en production (`!isProduction`) — *un avertissement qui disparaît
     * là où il compte n'est pas un avertissement.*
     */
    for (const slug of ["sales-terms", "transport-contract", "shipper-charter"]) {
      expect(texteDuDocument(slug as SlugDeDocument, "fr")).toContain("VERSION BÊTA");
      expect(texteDuDocument(slug as SlugDeDocument, "en")).toContain("BETA VERSION");
    }
  });

  it("une langue inconnue rend le français plutôt que rien", () => {
    // *Un document juridique absent est pire qu'un document dans la mauvaise
    // langue* — le membre a le droit de lire ce qu'il a accepté.
    expect(texteDuDocument("sales-terms", "de")).toBe(texteDuDocument("sales-terms", "fr"));
  });

  it("la clé dérivée du slug est bien celle du module généré", () => {
    expect(cleDuDocument("sales-terms")).toBe("sales_terms");
    const genere = lire(join(LEGAL, "documents.generated.ts"));
    for (const slug of SLUGS_DE_DOCUMENT) {
      expect(genere).toContain(`${cleDuDocument(slug)}_fr: \``);
      expect(genere).toContain(`${cleDuDocument(slug)}_en: \``);
    }
  });
});

describe("④ les chiffres des CGV valent ceux du catalogue de réglages", () => {
  /**
   * **Pourquoi cette garde, alors que le document DIT que les valeurs peuvent
   * changer.** Parce qu'il les cite quand même, et qu'un chiffre cité est lu
   * comme un engagement. Le catalogue porte d'ailleurs un drapeau
   * `contractual: true` dont le commentaire dit, depuis D62 : *« Figure dans les
   * CGU : la page prévient qu'il faut mettre le texte à jour »* — **le drapeau
   * existait, rien ne le vérifiait.**
   *
   * ⚠️ Elle compare au **défaut du catalogue**, pas à la valeur en vigueur : un
   * administrateur qui bouge un curseur ne fait pas rougir une fiche. Ce qu'elle
   * attrape est le changement de défaut sans le texte.
   */
  const defaut = (cle: string): number => {
    const entree = SETTINGS_CATALOG.find((r) => r.key === cle);
    if (!entree) throw new Error(`clé absente du catalogue : ${cle}`);
    return entree.default;
  };

  it("le catalogue est bien lu — contre-mesure du compte", () => {
    expect(SETTINGS_CATALOG.length).toBeGreaterThan(20);
  });

  it.each(["fr", "en"])("la commission citée (%s) est celle du catalogue", (locale) => {
    const texte = texteDuDocument("sales-terms", locale);
    expect(defaut("pricing.commissionPct")).toBe(12);
    expect(texte).toMatch(/\*\*12\s?%\*\*/);
    expect(defaut("pricing.commissionFloorCents")).toBe(300);
    expect(texte).toMatch(/\*\*(3 €|€3)\*\*/);
  });

  it.each(["fr", "en"])("le barème d'annulation cité (%s) est celui du catalogue", (locale) => {
    const texte = texteDuDocument("sales-terms", locale);
    expect(defaut("cancellation.fullRefundUntilHours")).toBe(48);
    expect(texte).toContain("48");
    expect(defaut("cancellation.lateRetentionPct")).toBe(50);
    expect(texte).toMatch(/\*\*50\s?%\*\*/);
  });
});

describe("⑤ l'adresse de contact est celle des mentions légales", () => {
  /**
   * ⚠️ **Dette nommée, non corrigée ici** : le dépôt porte DEUX adresses de
   * support — `support@yamba.app` (mentions légales, `.env.example`, le
   * téléphone) et `support@yamba.com` (les quatre markdown d'origine et trois
   * envois d'e-mail d'auth-service). *Deux adresses de support valent moins
   * qu'une*, et celle qui fait foi est celle des mentions légales.
   *
   * Les trois documents de R41.6 adoptent donc la bonne ; les anciens restent à
   * reprendre, et la garde ne porte que sur les nouveaux pour ne pas rougir sur
   * une dette qu'elle ne corrige pas — *une fiche qui rougit pour un défaut
   * connu finit désactivée.*
   */
  it.each(["sales-terms", "transport-contract", "shipper-charter"])(
    "%s écrit l'adresse qui fait foi",
    (slug) => {
      const attendue = MENTIONS_LEGALES.contactEmail;
      expect(attendue).toBeTruthy();
      for (const locale of ["fr", "en"]) {
        const texte = texteDuDocument(slug as SlugDeDocument, locale);
        expect(texte).toContain(attendue as string);
        expect(texte).not.toContain("support@yamba.com");
      }
    }
  );
});

describe("⑥ les liens internes des documents mènent à des documents déclarés", () => {
  /**
   * Les trois documents se citent les uns les autres (*« ce qui est protégé est
   * le paiement — CGV article 4 »*). Un renvoi vers un slug inexistant
   * reproduirait, À L'INTÉRIEUR du texte juridique, le défaut même de R41.6.
   */
  it("aucun renvoi ne pointe vers un slug inconnu", () => {
    const declares = new Set<string>(SLUGS_DE_DOCUMENT);
    const inconnus: string[] = [];
    let renvois = 0;
    for (const slug of SLUGS_DE_DOCUMENT) {
      for (const locale of ["fr", "en"]) {
        for (const trouve of texteDuDocument(slug, locale).matchAll(/\]\(\/legal\/([a-z-]+)\)/g)) {
          renvois += 1;
          if (!declares.has(trouve[1])) inconnus.push(`${slug}/${locale} → ${trouve[1]}`);
        }
      }
    }
    expect(renvois).toBeGreaterThanOrEqual(10);
    expect(inconnus).toEqual([]);
  });
});

describe("⑦ ce que le tunnel ENVOIE au serveur — R41.6 ③ (D343)", () => {
  const api = sansCommentaires(lire(join(SRC, "services/booking.api.ts")));
  const contrat = lire(
    resolve(SRC, "../../../packages/libs/api-contracts/src/booking/booking-request.schema.ts")
  );

  it("il envoie les VERSIONS, et plus les deux booléens", () => {
    /**
     * `charterAccepted` / `termsAccepted` étaient des `z.literal(true)` : le
     * serveur les exigeait et n'en écrivait rien. *Un booléen qui ne peut valoir
     * que `true` ne prouve pas un consentement, il prouve qu'un client sait lire
     * un schéma.*
     */
    expect(api).toContain("acceptedLegalVersions");
    expect(api).not.toMatch(/charterAccepted:\s*draft/);
    expect(api).not.toMatch(/termsAccepted:\s*draft/);
  });

  it("et les versions sont LUES dans la table, jamais recopiées", () => {
    // *Une valeur recopiée est une valeur qui dérive* (D110) — et ici elle ferait
    // refuser la réservation par le serveur, au pire moment.
    expect(api).toContain("versionDuDocument(");
    for (const slug of ["shipper-charter", "sales-terms", "transport-contract"]) {
      expect(api).toContain(`versionDuDocument("${slug}")`);
    }
  });

  it("la forme recopiée a EXACTEMENT les champs du contrat Zod", () => {
    /**
     * Le front n'importe pas `@packages/api-contracts` (zod hors du bundle du
     * navigateur), donc il RECOPIE la forme. Une recopie non gardée dérive — on
     * lit donc le contrat avec `readFileSync`, **jamais par un import** : un
     * import à travers une frontière de projet est une dépendance de build (D93).
     */
    // ⚠️ Le premier jet visait `.object(` : il a rougi le jour où le schéma est
    // passé en `.strictObject(`. *On vise un usage, jamais une orthographe* —
    // septième fois ce mois-ci, et la mienne.
    const bloc = /AcceptedLegalVersionsSchema = z[\s\S]*?\{([\s\S]*?)\}\)/.exec(contrat)?.[1];
    expect(bloc).toBeTruthy();
    const duContrat = [...(bloc as string).matchAll(/^\s*(\w+):/gm)].map(([, c]) => c).sort();
    expect(duContrat).toEqual(["salesTerms", "shipperCharter", "transportContract"]);

    const local = /type AcceptedLegalVersions = \{([\s\S]*?)\};/.exec(api)?.[1];
    expect(local).toBeTruthy();
    const duFront = [...(local as string).matchAll(/^\s*(\w+):/gm)].map(([, c]) => c).sort();
    expect(duFront).toEqual(duContrat);
  });

  it("le refus `LEGAL_VERSION_OUTDATED` est ATTEIGNABLE — liste blanche ET dictionnaires", () => {
    /**
     * Le défaut A179, écrit en commentaire dans `useBookingCheckout.ts` :
     * *« une liste blanche qui oublie un code rend sa traduction
     * inatteignable »*. On vérifie les trois maillons, pas un seul.
     */
    expect(sansCommentaires(lire(join(SRC, "components/booking/useBookingCheckout.ts")))).toContain(
      "LEGAL_VERSION_OUTDATED"
    );
    expect(sansCommentaires(lire(join(SRC, "components/booking/booking.types.ts")))).toContain(
      "LEGAL_VERSION_OUTDATED"
    );
    for (const langue of ["fr", "en"]) {
      const dico = JSON.parse(lire(join(SRC, `../messages/${langue}/booking.json`)));
      expect(dico.step4.errors.LEGAL_VERSION_OUTDATED.length).toBeGreaterThan(30);
    }
  });

  it("et le code est bien celui que le CONTRAT déclare", () => {
    // Un code inventé côté front serait traduit… et jamais reçu.
    expect(contrat).toContain('"LEGAL_VERSION_OUTDATED"');
  });
});

describe("⑧ le bloc d'acceptation du VOYAGEUR — R41.6 ⑥ (D344)", () => {
  const bloc = sansCommentaires(
    lire(join(SRC, "components/carrier/deal/views/request/DealCarrierCharter.tsx"))
  );
  const api = sansCommentaires(lire(join(SRC, "components/carrier/deal/deal.api.ts")));

  it("il rend enfin les documents, et ils passent par la table", () => {
    /**
     * Le fichier disait lui-même que le pavé i18n *« pourra être branché plus
     * tard avec des liens cliquables »*. Il ne l'a pas été pendant des mois, et
     * les clés sont restées. **Des clés mortes qui affirment une acceptation
     * sont pires que des clés absentes** : elles font croire le travail fait.
     */
    expect(bloc).toContain("adresseDuDocument");
    expect(bloc).toContain('"carrier-charter"');
    expect(bloc).toContain('"transport-contract"');
  });

  it("et il ne nomme PAS les CGV — elles lient l'Expéditeur", () => {
    // D344 1G : le libellé a été RETIRÉ, pas branché.
    expect(bloc).not.toContain("acceptCgvLabel");
    expect(bloc).not.toContain("sales-terms");
  });

  it("les SEPT clés mortes ont disparu des DEUX dictionnaires", () => {
    /**
     * Le miroir i18n de la CI compare FR et EN **entre eux** : une clé morte
     * présente des deux côtés lui est invisible. Seule une fiche qui lit le
     * COMPOSANT peut dire qu'elle ne sert à rien.
     */
    for (const langue of ["fr", "en"]) {
      const dico = JSON.parse(lire(join(SRC, `../messages/${langue}/carrierDealRequest.json`)));
      for (const morte of [
        "viewFullLink",
        "acceptDescPrefix",
        "acceptDescJoin",
        "acceptCgvLabel",
        "acceptDescSuffix",
        // ⚠️ Ces deux-là, c'est la garde de fond ci-dessous qui les a trouvées,
        // pas moi : j'en avais listé cinq. *Un recensement répond « qu'est-ce
        // que personne ne regarde », une liste répond « ai-je pensé à tout ».*
        "blockTitle",
        "subtitleShort",
      ]) {
        expect(dico.charter[morte]).toBeUndefined();
      }
    }
  });

  it("toute clé `charter.*` encore déclarée est RENDUE quelque part", () => {
    /**
     * La garde de fond, et elle vaut mieux que la liste ci-dessus : au lieu de
     * nommer les cinq clés mortes d'hier, elle refuse la sixième de demain.
     * *Un recensement répond « qu'est-ce que personne ne regarde », une liste
     * répond « ai-je pensé à tout ».*
     */
    const vues = [
      bloc,
      sansCommentaires(lire(join(SRC, "components/carrier/deal/views/request/DealRequestDesktop.tsx"))),
      sansCommentaires(lire(join(SRC, "components/carrier/deal/views/request/DealRequestMobile.tsx"))),
    ].join("\n");
    const dico = JSON.parse(lire(join(SRC, "../messages/fr/carrierDealRequest.json")));
    const oubliees = Object.keys(dico.charter).filter((cle) => !vues.includes(cle));
    expect(oubliees).toEqual([]);
  });

  it("l'appel d'acceptation envoie les DEUX versions, lues dans la table", () => {
    expect(api).toContain("acceptedLegalVersions");
    expect(api).toContain('versionDuDocument("carrier-charter")');
    expect(api).toContain('versionDuDocument("transport-contract")');
    expect(api).not.toMatch(/charterAccepted:\s*payload/);
  });
});

describe("⑨ « sans perdre la saisie » — R41.6 ④ (D345)", () => {
  /**
   * **Ce lot n'a rien construit, et c'est sa conclusion.** R41.6 autorisait
   * *« liens ou sections dépliables »* ; les liens sont livrés, et la vraie
   * question — *la saisie survit-elle ?* — a été **mesurée** : oui des deux
   * côtés. Reste à **empêcher sa contradiction**.
   *
   * ⚠️ **Le champ qui ne survivrait pas.** `usePersistedFormState` exclut
   * `photos` (des `File` ne sont pas sérialisables). Tant que les liens ouvrent
   * un NOUVEL onglet, l'exposition est nulle. Le jour où quelqu'un retire
   * `target="_blank"` pour « rester dans le tunnel », l'Expéditeur perd **ses
   * photos, et elles seules** — en silence. *Un défaut qui n'emporte qu'un champ
   * sur vingt est un défaut qu'on met des semaines à relier à sa cause.*
   */
  const blocs = [
    { nom: "le tunnel Expéditeur", chemin: "components/booking/BookingFormUi.tsx" },
    {
      nom: "l'acceptation Voyageur",
      chemin: "components/carrier/deal/views/request/DealCarrierCharter.tsx",
    },
  ] as const;

  it.each(blocs)("$nom ouvre ses documents dans un NOUVEL onglet", ({ chemin }) => {
    const source = sansCommentaires(lire(join(SRC, chemin)));
    // On vise l'USAGE : un lien légal, et sa cible. Le dépouilleur a retiré les
    // commentaires qui expliquent la règle — sinon la garde se lit elle-même.
    expect(source).toContain('target="_blank"');
    expect(source).toContain('rel="noopener noreferrer"');
  });

  it("et le brouillon survit même à une navigation de MÊME onglet, sauf les photos", () => {
    /**
     * La seconde moitié de la mesure : `useBookingDraft` persiste en
     * `sessionStorage`, clé portée par le trajet — donc quitter la page ne perd
     * rien **sauf** ce qui est explicitement exclu. La fiche épingle cette
     * exclusion : le jour où `photos` devient sérialisable (des URLs plutôt que
     * des `File`), cette garde doit être revue, pas contournée.
     */
    const hook = sansCommentaires(lire(join(SRC, "hooks/useBookingDraft.ts")));
    expect(hook).toContain("usePersistedFormState");
    expect(hook).toContain('exclude: ["photos"]');
  });

  it("le téléphone, lui, empile — l'écran de réservation reste monté dessous", () => {
    const MOBILE = resolve(SRC, "../../mobile/src");
    const brouillon = sansCommentaires(readFileSync(join(MOBILE, "lib/booking-draft.ts"), "utf8"));
    // Mémoire de PROCESSUS + abonnement : un remontage relit le brouillon.
    expect(brouillon).toContain("useSyncExternalStore");
    for (const ecran of ["app/booking/charter.tsx", "app/deal/[id]/index.tsx"]) {
      const source = sansCommentaires(readFileSync(join(MOBILE, ecran), "utf8"));
      expect(source).toContain("router.push(`/legal/");
      // `replace` remplacerait l'écran au lieu de l'empiler : la réservation
      // serait démontée, et le retour reconstruirait tout.
      expect(source).not.toContain("router.replace(`/legal/");
    }
  });
});
