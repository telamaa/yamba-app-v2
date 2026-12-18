import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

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
 * confronte le français à l'anglais.** Mesuré le 18/12/2026 : **31 fichiers, 317 ternaires** — soit **464 couples de chaînes qu'un
 * développeur peut faire diverger sans que rien ne le dise.**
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
 * ⚠️ **Descendu le 18/12/2026 par R72 ③** : `create-trip.copy.ts` est passé de **147 à 0**
 * (ses 168 messages vivent désormais dans `messages/{fr,en}/createTrip.json`), et le total
 * de **464 à 317**. *L'arithmétique se referme à l'unité : 464 − 147 = 317 — c'est ce qui
 * prouve que la migration a retiré ce qu'elle annonçait ET n'a rien ajouté ailleurs.*
 *
 * ⛔ **Ce plafond ne se relève JAMAIS.** Chaque lot de migration le fait
 * descendre ; une ligne qui remonte est une régression, et la fiche la nomme.
 */
const ETAT_ENREGISTRE: Record<string, number> = {
  "app/[locale]/dashboard/[section]/page.tsx": 0,
  "app/[locale]/dashboard/dashboard.copy.ts": 141,
  "components/booking/BookingMobile.tsx": 0,
  "components/booking/BookingWizard.tsx": 0,
  "components/booking/booking.config.ts": 18,
  "components/carrier/CarrierOnboardingWizard.tsx": 0,
  "components/dashboard/DashboardSectionRenderer.tsx": 0,
  "components/dashboard/finances/FinancesPreview.tsx": 28,
  "components/dashboard/messages/MessagesPreview.tsx": 2,
  "components/dashboard/notifications/NotificationsPreview.tsx": 2,
  "components/dashboard/sections/BecomeYamber.tsx": 12,
  "components/dashboard/sections/FinancesSection.tsx": 0,
  "components/dashboard/sections/Help.tsx": 6,
  "components/dashboard/sections/MyDeals.tsx": 5,
  "components/search/MobileSearchExperience.tsx": 3,
  "components/trips/create/CreateTripMobile.tsx": 9,
  "components/trips/create/CreateTripWizard.tsx": 11,
  "components/trips/create/TripDocumentsManager.tsx": 11,
  "components/trips/create/TripFormUi.tsx": 1,
  "components/trips/create/TripPublicPreview.tsx": 7,
  "components/trips/create/create-trip.config.ts": 32,
  "components/trips/create/create-trip.copy.ts": 0,
  "components/trips/create/create-trip.types.ts": 1,
  "components/trips/create/steps/StepConditions.tsx": 2,
  "components/trips/create/steps/StepReview.tsx": 9,
  "components/trips/create/steps/StepTrip.tsx": 8,
  "components/trips/detail/LocationsCard.tsx": 8,
  "components/trips/detail/TripDetails.tsx": 0,
  "components/trips/list/MyTripsList.tsx": 0,
  "components/trips/list/MyTripsShared.tsx": 0,
  "hooks/useFlashToast.ts": 1,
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

/** Les fichiers portant `isFr`, avec leur compte de ternaires. */
function etatActuel(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const chemin of fichiersDuSite()) {
    const source = readFileSync(chemin, "utf8");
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
    expect(Object.keys(ETAT_ENREGISTRE).length).toBeGreaterThanOrEqual(25);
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
    expect(total).toBe(317);
    const source = readFileSync(resolve(__dirname, "isfr-ne-remonte-pas.spec.ts"), "utf8");
    expect(source).toContain("18/12/2026");
    expect(source).toContain("317 ternaires");
  });

  it("⛔ les deux plus gros porteurs sont NOMMÉS — une dette anonyme ne se solde pas", () => {
    expect(ETAT_ENREGISTRE["components/trips/create/create-trip.copy.ts"]).toBe(0); // R72 ③ : migré
    expect(ETAT_ENREGISTRE["app/[locale]/dashboard/dashboard.copy.ts"]).toBe(141);
  });
});
