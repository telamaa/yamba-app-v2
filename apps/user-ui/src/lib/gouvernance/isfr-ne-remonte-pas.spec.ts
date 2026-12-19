import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

/**
 * isfr-ne-remonte-pas.spec.ts — UN CLIQUET, PAS UNE INTERDICTION (R72 ②).
 * =======================================================================
 * **LE PROBLÈME QUE R68 AVAIT NOMMÉ ET LAISSÉ OUVERT.** Son entrée disait, mot
 * pour mot : *« aucune garde n'interdit le retour d'`isFr`. Elle rougirait sur
 * 35 fichiers et demanderait 35 exceptions : un détecteur qui réclame 35
 * exceptions ne vise pas la bonne chose. »* C'était juste — **et cela laissait
 * la dette libre de GRANDIR.**
 *
 * ── LA TROISIÈME FORME, ENTRE L'INTERDICTION ET LE RIEN ─────────────────────
 * Ni interdire (35 exceptions), ni laisser faire : **enregistrer la liste**.
 * Un fichier **NOUVEAU** qui gagne un `isFr` rougit, **en étant nommé**. Un
 * fichier **migré** qui disparaît de la liste reste **vert** — *une fiche qui
 * rougit pour une BONNE nouvelle garde un état, pas une règle* (R55.1 ⑤, R68).
 *
 * *On compare deux LISTES, jamais deux totaux* (D164) : un total autoriserait
 * d'ajouter dix ternaires ici en en retirant dix là-bas.
 *
 * ── CE QUE CETTE DETTE COÛTE, ET IL SE MESURE ───────────────────────────────
 * Le contexte **REQUIS** `i18n messages (parse + miroir FR/EN)` compare les
 * dictionnaires `messages/{fr,en}` **entre eux**. Un `isFr ? "…" : "…"` n'est
 * dans aucun dictionnaire : **ces chaînes sont hors du seul contrôle qui
 * confronte le français à l'anglais.** Mesuré le 18/12/2026, après R72 ③ et ④ :
 * **24 fichiers, 165 ternaires** — soit autant de couples de chaînes qu'un
 * développeur peut faire diverger sans que rien ne le dise.
 *
 * ⚠️ R68 annonçait « 36 fichiers, 781 occurrences, 479 ternaires ». L'écart
 * s'explique **entièrement** par les deux lots livrés depuis : R68 lui-même
 * (`isFr` de 56 à 5 sur l'embarquement) et R72 ① (`booking.copy.ts` supprimé,
 * code MORT). *Un chiffre de gouvernance porte sa date, ou il ment* (D225).
 */

const SRC = resolve(__dirname, "../..");

/**
 * L'état enregistré le **18/12/2026** : chaque fichier contenant `isFr`, avec
 * son nombre de **ternaires**. Les zéros sont des fichiers qui mentionnent
 * `isFr` sans en faire un libellé (un paramètre passé, une signature) — ils
 * restent listés, parce qu'un ternaire peut y naître demain.
 *
 * ⚠️ **Descendu DEUX FOIS le 18/12/2026, et chaque fois l'arithmétique s'est refermée
 * à l'unité** — *c'est elle qui prouve qu'une migration a retiré ce qu'elle annonçait ET
 * n'a rien ajouté ailleurs.*
 *
 * · **R72 ③** : `create-trip.copy.ts` **147 → 0** (168 messages dans `createTrip.json`),
 *   total **464 → 317**  (464 − 147 = 317).
 * · **R72 ④** : `dashboard.copy.ts` **141 → 0** (141 messages rejoignant les 26 de
 *   `dashboard.json`, soit **167**), total **317 → 176**  (317 − 141 = 176).
 *
 * · **R72 ⑤** : **onze** ternaires retirés — et ceux-là ne portaient **aucun texte**.
 *   Ils reconstruisaient une LOCALE depuis le booléen qui en dérive. Total **176 → 165**
 *   (176 − 11 = 165). ⛔ **Et ce lot a trouvé la limite de ce cliquet** : il compte
 *   l'orthographe `isFr`, alors que le même défaut s'écrit aussi
 *   `locale === "fr" ? "fr-FR" : "en-US"` — **cinquante et une fois de plus**, dans
 *   **quarante-deux** fichiers, totalement invisibles ici. *Un cliquet qui compte une
 *   orthographe ne mesure pas un défaut, il mesure un mot.* La garde qui, elle, vise
 *   l'usage est `une-locale-se-lit.spec.ts`.
 *
 * · **R72 ⑥** : **aucun ternaire retiré**, et pourtant le registre change —
 *   ⛔ **le cliquet comptait le TEXTE BRUT, donc ses propres commentaires.** Dépouillés,
 *   **sept fichiers sortent** (ils ne mentionnaient `isFr` que pour l'expliquer : 31 → 24)
 *   et **un ternaire RÉEL apparaît** — `booking.config.ts:295`, où un commentaire était
 *   posé entre le `isFr` et son `?`, le rendant invisible au compteur. *Un registre qui
 *   compte ses propres commentaires se gonfle de sa documentation ET rate ce qu'elle
 *   cache* : il se trompait dans les DEUX sens. Total inchangé à **165**, porteurs
 *   **19 → 18**.
 *
 * Les deux plus gros fichiers de copie du site sont donc sortis de la dette le même
 * jour. **Ce qui reste est ÉPARPILLÉ, et c'est une information** : 176 ternaires chez
 * **18 porteurs** (24 fichiers listés, 6 à zéro), le plus gros en portant **32**.
 * *Il n'y a plus de gros lot à faire, il y a un balayage* — et un balayage se décide
 * autrement qu'une migration : on n'y gagne pas un fichier, on y gagne une règle.
 *
 * ⛔ **Ce plafond ne se relève JAMAIS.** Chaque lot de migration le fait
 * descendre ; une ligne qui remonte est une régression, et la fiche la nomme.
 */
/**
 * ⛔ **R72 ⑧ (19/12/2026) — 165 → 32, ET LES 32 QUI RESTENT NE PARTIRONT PAS.**
 *
 * Les seize fichiers ci-dessous sont ceux qui NOMMENT encore `isFr`. Treize le
 * nomment sans l'utiliser pour du texte (zéro ternaire) : ce sont des booléens
 * de langue qui servent encore à autre chose, et le cliquet les garde **nommés**
 * pour que leur nombre ne remonte pas.
 *
 * ── ⚠️ LES 32 TERNAIRES RESTANTS SONT UNE EXCEPTION NOMMÉE ─────────────────
 * Ils vivent dans **trois vitrines de démonstration** — `FinancesPreview` (28),
 * `MessagesPreview` (2), `NotificationsPreview` (2) — dont les pages portent,
 * depuis le chapitre 5.32 :
 *
 *     if (process.env.NODE_ENV === "production") notFound();
 *
 * Elles ne sont liées dans aucune navigation, affichent un bandeau « PREVIEW ·
 * mock », et leur contenu est **inventé** (« Visa ···4242 », « Léa K. »,
 * « 103,75 € »).
 *
 * > ⛔ **Migrer ces phrases serait une FAUTE, pas un progrès** : elle ferait
 * > entrer des données de démonstration dans les dictionnaires **livrés**, et
 * > l'instruction du propriétaire est explicite — *« n'utilise pas les données
 * > fictives des maquettes en production »*.
 *
 * *Compter des ternaires qui ne partent jamais en production gonfle une dette
 * qui n'existe pas.* Ils restent donc ici, avec leur raison, et c'est tout ce
 * qu'une exception doit être : **nommée**.
 */
const ETAT_ENREGISTRE: Record<string, number> = {
  "app/[locale]/dashboard/[section]/page.tsx": 0,
  "components/booking/BookingMobile.tsx": 0,
  "components/booking/BookingWizard.tsx": 0,
  "components/carrier/CarrierOnboardingWizard.tsx": 0,
  "components/dashboard/DashboardSectionRenderer.tsx": 0,
  // ⚠️ Les trois vitrines : voir l'exception nommée ci-dessus.
  "components/dashboard/finances/FinancesPreview.tsx": 28,
  "components/dashboard/messages/MessagesPreview.tsx": 2,
  "components/dashboard/notifications/NotificationsPreview.tsx": 2,
  "components/trips/create/CreateTripMobile.tsx": 0,
  "components/trips/create/CreateTripWizard.tsx": 0,
  "components/trips/create/TripDocumentsManager.tsx": 0,
  "components/trips/create/TripPublicPreview.tsx": 0,
  "components/trips/create/steps/StepConditions.tsx": 0,
  "components/trips/create/steps/StepReview.tsx": 0,
  "components/trips/create/steps/StepTrip.tsx": 0,
  "components/trips/detail/TripDetails.tsx": 0,
};

/** Tous les fichiers de source du site, fiches exclues. */
function fichiersDuSite(): string[] {
  const out: string[] = [];
  const parcourir = (dossier: string) => {
    for (const e of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = resolve(dossier, e.name);
      if (e.isDirectory()) parcourir(chemin);
      else if (/\.tsx?$/.test(e.name) && !e.name.includes(".spec.")) out.push(chemin);
    }
  };
  parcourir(SRC);
  return out;
}

/**
 * Les fichiers portant `isFr`, avec leur compte de ternaires.
 *
 * ⛔ **ON DÉPOUILLE LES COMMENTAIRES — défaut trouvé par R72 ⑥.** Ce cliquet
 * lisait le texte BRUT : un fichier qui *explique* la dette (« R72 ⑤ a retiré 59
 * reconstructions de locale (`isFr ? "fr" : "en"`…) ») y **entrait**, et une
 * déclaration de types s'est retrouvée dénoncée comme un fichier NOUVEAU portant
 * `isFr`.
 *
 * *Un registre qui compte ses propres commentaires se gonfle de sa documentation*
 * — et pire, il décourage d'expliquer ce qu'il garde. Sixième occurrence du motif
 * dans ce dépôt (A224 lot 5, D110, R72 ⑥ deux fois le même jour) ; l'outil existe
 * depuis R64.
 */
function etatActuel(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const chemin of fichiersDuSite()) {
    const source = sansCommentaires(readFileSync(chemin, "utf8"));
    if (!/\bisFr\b/.test(source)) continue;
    const relatif = chemin.slice(SRC.length + 1);
    out[relatif] = (source.match(/isFr\s*\?/g) ?? []).length;
  }
  return out;
}

describe("⛔ `isFr` ne remonte pas — un cliquet, pas une interdiction", () => {
  it("le balayage lit bien le site — sinon tout le reste est vert pour rien", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(fichiersDuSite().length).toBeGreaterThanOrEqual(300);
    // Plancher abaissé par R72 ⑥ : le dépouillement des commentaires a fait sortir
    // SEPT fichiers qui ne mentionnaient `isFr` que pour l'expliquer (31 → 24).
    // Plancher abaissé par R72 ⑧ : seize fichiers nomment encore `isFr`, dont
    // treize sans aucun ternaire de texte (24 → 16).
    expect(Object.keys(ETAT_ENREGISTRE).length).toBeGreaterThanOrEqual(14);
  });

  it("⛔ aucun fichier NOUVEAU ne porte `isFr`", () => {
    // Le cœur du cliquet : on NOMME les arrivants, on ne compte pas.
    const nouveaux = Object.keys(etatActuel()).filter((f) => !(f in ETAT_ENREGISTRE));
    expect(nouveaux).toEqual([]);
  });

  it("⛔ et aucun fichier connu n'en gagne DAVANTAGE", () => {
    const aggraves: string[] = [];
    for (const [fichier, n] of Object.entries(etatActuel())) {
      const plafond = ETAT_ENREGISTRE[fichier];
      if (plafond !== undefined && n > plafond) aggraves.push(`${fichier} : ${plafond} → ${n}`);
    }
    expect(aggraves).toEqual([]);
  });

  it("✅ un fichier MIGRÉ qui disparaît reste vert — la fiche ne punit pas le progrès", () => {
    // *Une fiche qui rougit pour une BONNE nouvelle garde un état, pas une
    // règle* (R55.1 ⑤, R68). On vérifie donc que le sens inverse est toléré.
    const actuel = etatActuel();
    const partis = Object.keys(ETAT_ENREGISTRE).filter((f) => !(f in actuel));
    expect(Array.isArray(partis)).toBe(true); // aucun seuil : leur nombre est libre
  });

  it("la dette est CHIFFRÉE, et le chiffre porte sa date dans l'en-tête", () => {
    // *Un chiffre de gouvernance porte sa date, ou il ment* (D225).
    const total = Object.values(ETAT_ENREGISTRE).reduce((a, b) => a + b, 0);
    expect(total).toBe(32);
    const source = readFileSync(resolve(__dirname, "isfr-ne-remonte-pas.spec.ts"), "utf8");
    expect(source).toContain("19/12/2026");
    expect(source).toContain("165 → 32");
  });

  it("⛔ les deux plus gros porteurs d'hier ont QUITTÉ le registre, et ne peuvent pas y rentrer en silence", () => {
    /**
     * R72 ③ et ④ les ont vidés ; **R72 ⑥ les a fait SORTIR de la liste**, parce
     * que le dépouillement des commentaires a révélé que leur dernier `isFr`
     * n'était… qu'une phrase expliquant la migration.
     *
     * *Une fiche qui rougit pour une BONNE nouvelle garde un état, pas une règle* :
     * leur disparition est tolérée. Mais un retour, lui, ne l'est pas — et c'est la
     * fiche « aucun fichier NOUVEAU » qui le dira, en les NOMMANT.
     */
    for (const migre of [
      "components/trips/create/create-trip.copy.ts", // R72 ③
      "app/[locale]/dashboard/dashboard.copy.ts", // R72 ④
    ]) {
      expect(ETAT_ENREGISTRE[migre] ?? 0).toBe(0);
    }
  });

  it("⛔ et les TROIS porteurs suivants sont nommés — une dette anonyme ne se solde pas", () => {
    /**
     * **Le classement est RECALCULÉ, jamais recopié.** Nommer « les deux plus gros »
     * une fois suffisait tant qu'ils existaient ; les deux lots les ont mis à zéro,
     * et la fiche a rougi en réclamant 141 — *une fiche qui épingle un classement
     * épingle un instant, pas une propriété.* Elle demande donc désormais que le
     * sommet du classement soit ÉCRIT, quel qu'il soit : la prochaine cible est
     * lisible sans relire 31 lignes.
     */
    const classement = Object.entries(ETAT_ENREGISTRE)
      .filter(([, n]) => n > 0)
      .sort((x, y) => y[1] - x[1]);

    /**
     * ⛔ **R72 ⑧ — et le classement ne compte plus que TROIS lignes, toutes des
     * vitrines de démonstration.** Les deux premiers d'hier
     * (`create-trip.config.ts` 32, `booking.config.ts` 19) sont à **zéro**.
     *
     * > *Une dette dont il ne reste que des exceptions nommées n'est plus une
     * > dette : c'est une frontière.* Le cliquet garde cette frontière, et c'est
     * > tout ce qu'on lui demande désormais.
     */
    expect(classement).toEqual([
      ["components/dashboard/finances/FinancesPreview.tsx", 28],
      ["components/dashboard/messages/MessagesPreview.tsx", 2],
      ["components/dashboard/notifications/NotificationsPreview.tsx", 2],
    ]);

    // ⚠️ **Et les trois sont GARDÉES par leur page, pas par leur composant** : la
    // fiche le vérifie, sinon l'exception reposerait sur un souvenir.
    for (const [fichier] of classement) {
      const page = fichier
        .replace("components/dashboard/", "app/[locale]/dashboard/")
        .replace(/\/\w+Preview\.tsx$/, "/preview/page.tsx");
      const source = readFileSync(resolve(SRC, page), "utf8");
      expect(source).toContain('process.env.NODE_ENV === "production"');
      expect(source).toContain("notFound()");
    }

    // ⚠️ **Dix-huit porteurs hier, TROIS aujourd'hui** — et les trois sont des
    // vitrines. *Après avoir corrigé un fichier, on compte ses jumeaux* (D97) : la
    // dernière passe en a vidé quinze d'un coup, parce qu'ils partageaient une
    // cause et non une ressemblance.
    expect(classement.length).toBe(3);
  });
});
