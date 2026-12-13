/**
 * badge-de-verification.spec.ts — R41.15 / D322 : le badge dit ce qui est vérifié.
 * ================================================================================
 * `CarrierPage.isVerified` s'affichait sous le libellé **« Profil vérifié »** —
 * qui promet l'identité d'une personne — alors que rien ne le posait jamais à
 * `true`, et que le seul contrôle réel est celui de **Stripe sur le compte de
 * paiement** du Voyageur.
 *
 * D322 : *un badge dit ce qui a été vérifié et par qui, jamais un « vérifié »
 * nu*, et le mot « identité vérifiée » est **réservé à l'échelon 4** de
 * l'échelle (un contrôle de pièce déclenché au seuil), qui n'existe pas encore.
 *
 * ── DEUX CHAÎNES ÉTAIENT CODÉES EN DUR, EN FRANÇAIS ────────────────────────
 * `BookingCarrierCard.tsx` rendait `" · Vérifié"` et `DealAcceptedRecap.tsx`
 * `" · Vérifiée"` — en clair dans le JSX d'un site **bilingue**. Un lecteur
 * anglophone lisait « Vérifié ». Ni `tsc`, ni le contrôle i18n de la CI (qui
 * compare FR et EN **entre eux**) ne peuvent voir une chaîne qui n'est dans
 * aucun dictionnaire : *ce qu'aucun contrôle requis ne regarde, une fiche doit
 * le regarder.*
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RACINE = resolve(__dirname, "../..");
const lire = (chemin: string) => readFileSync(join(RACINE, chemin), "utf8");
const dico = (chemin: string) => JSON.parse(lire(chemin)) as Record<string, never>;

const COMPOSANTS = [
  "src/components/booking/booking-tracker/views/accepted/BookingCarrierCard.tsx",
  "src/components/carrier/deal/views/accepted/DealAcceptedRecap.tsx",
  "src/components/users/profile/UserHero.tsx",
  "src/components/trips/detail/ItineraryCard.tsx",
];

const sansCommentaires = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/^\s*\/\/.*$/gm, "");

describe("aucun libellé de vérification n'est écrit en dur", () => {
  it.each(COMPOSANTS)("%s ne contient aucun « Vérifié » littéral", (chemin) => {
    const src = sansCommentaires(lire(chemin));
    expect(src).not.toMatch(/"[^"]*Vérifi/);
    expect(src).not.toMatch(/'[^']*Vérifi/);
    expect(src).not.toMatch(/`[^`]*Vérifi/);
  });

  it("la fiche a bien lu quatre composants réels", () => {
    for (const chemin of COMPOSANTS) expect(lire(chemin).length).toBeGreaterThan(500);
    expect(COMPOSANTS.length).toBeGreaterThanOrEqual(4);
  });
});

describe("le libellé ne promet plus l'identité", () => {
  const CIBLES: ReadonlyArray<readonly [string, readonly string[]]> = [
    ["user-profile.json", ["badges", "verified"]],
    ["search.json", ["badges", "profileVerified"]],
    ["trip-detail.json", ["badges", "profileVerified"]],
    ["bookingTracker.json", ["carrierCard", "verified"]],
  ];

  const valeur = (d: Record<string, never>, chemin: readonly string[]): unknown =>
    chemin.reduce<unknown>((acc, cle) => (acc as Record<string, unknown>)?.[cle], d);

  it.each(CIBLES)("%s — le libellé parle de PAIEMENT, pas de profil ni d'identité", (fichier, chemin) => {
    for (const locale of ["fr", "en"] as const) {
      const texte = valeur(dico(`messages/${locale}/${fichier}`), chemin);
      expect(typeof texte).toBe("string");
      const t = String(texte).toLowerCase();
      expect(t).toMatch(/paiement|payment/);
      // « Profil vérifié » promettait la personne ; « identité » est l'échelon 4.
      expect(t).not.toMatch(/profil|profile/);
      expect(t).not.toMatch(/identit/);
    }
  });

  /** La phrase longue nomme le VÉRIFICATEUR : c'est la moitié de la règle. */
  it("l'infobulle du profil public nomme Stripe", () => {
    for (const locale of ["fr", "en"] as const) {
      const d = dico(`messages/${locale}/user-profile.json`) as unknown as {
        badges: { verifiedTitle?: string };
      };
      expect(d.badges.verifiedTitle ?? "").toMatch(/Stripe/);
    }
  });
});

describe("la page d'accueil ne promet plus un badge que personne ne pose", () => {
  /**
   * Elle disait : « Identité contrôlée via Stripe, billets de transport
   * vérifiables — **le badge le montre sur chaque trajet** ». Le badge n'avait
   * aucun écrivain : il ne pouvait jamais s'afficher. Et « Profils » promettait
   * TOUS les profils, Expéditeurs compris, que personne ne vérifie.
   */
  it.each(["fr", "en"])("%s — la promesse ne dit ni « profils » ni « identité »", (locale) => {
    const d = dico(`messages/${locale}/home.json`) as unknown as {
      hero: { trust: { verified: string } };
      trust: { items: { verified: { title: string; description: string } } };
    };
    const textes = [d.hero.trust.verified, d.trust.items.verified.title, d.trust.items.verified.description];
    for (const texte of textes) {
      expect(texte.toLowerCase()).not.toMatch(/identité contrôlée|identity checked/);
      expect(texte.toLowerCase()).not.toMatch(/profils vérifiés|verified profiles/);
    }
    // et elle nomme les DEUX contrôles qui existent vraiment
    expect(d.trust.items.verified.description.toLowerCase()).toMatch(/stripe/);
    expect(d.trust.items.verified.description.toLowerCase()).toMatch(/yamba/);
  });
});
