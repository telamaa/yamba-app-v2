/**
 * web-rsv.spec.ts — cahier 01-WEB, chapitre 5.12 « Réserver : l'assistant en quatre étapes »
 * ==========================================================================================
 * Commence par la porte : ce que voit un visiteur qui clique « Réserver » sans être connecté.
 *
 * ── REMISE À NIVEAU DU 28/11/2026 ────────────────────────────────────────────────────────────
 * Ces trois scénarios décrivaient un produit disparu depuis SIX SEMAINES, et rien ne l'avait dit —
 * le harnais n'est pas un contrôle de CI. Deux décisions les ont périmés, et toutes deux sont
 * ASSUMÉES : on met la fiche à jour, on ne « répare » pas le produit pour la faire passer.
 *
 *   • **#389 (17/10)** — `/trips/:id/book` sans session n'affiche plus une PAGE de connexion :
 *     il renvoie à la fiche du trajet avec `?auth=book` (`BookingClient.tsx:57`) et c'est
 *     `TripDetailView` qui ouvre LA MÊME modale que le bouton « Réserver » (A58/A63). Le
 *     scénario qui attendait une navigation vers `/fr/login?redirect=…` attendait donc une
 *     page qui n'existe plus.
 *   • **D96 (11/11)** — la connexion est passée à DEUX marches, et la porte les porte EN LIGNE :
 *     un champ e-mail et « Continuer », puis « Continuer avec e-mail et mot de passe » qui
 *     révèle le mot de passe et « Se connecter ». Les deux boutons d'origine — « Se connecter »
 *     et « Créer un compte » — n'existent plus ; l'inscription est un LIEN.
 *
 * Ce que les scénarios PROUVENT, lui, n'a pas changé, et c'est ce qu'on préserve : ANO-WEB-02
 * (la porte affiche des libellés, jamais les clés `booking.authGate.*`) et le fait que la porte
 * ramène au tunnel de réservation une fois la connexion faite.
 */
import { test, expect } from "../fixtures/yamba";
import { MOT_DE_PASSE_SEED } from "../fixtures/comptes";
import { AssistantReservation } from "../pages/reservation";

test.describe("WEB-RSV — la porte de la réservation", () => {
  test("ANO-WEB-02 · la porte affiche des libellés, pas des clés de traduction", async ({
    navigateurVisiteur,
    jeuEssai,
  }) => {
    const { page } = await navigateurVisiteur();
    const trajet = jeuEssai.trajet("bzv-perkg"); // « le trajet de démonstration » du cahier (§ 2.4)

    await page.goto(`/fr/trips/${trajet}/book`, { waitUntil: "networkidle" });
    // #389 — on ne reste pas sur `/book` : on est renvoyé à la fiche, modale ouverte.
    await expect.poll(() => page.url(), { timeout: 30_000 }).toContain(`/fr/trips/${trajet}?auth=book`);

    const porte = page.getByRole("dialog").first();
    await expect(porte.getByText("Connecte-toi pour réserver")).toBeVisible({ timeout: 30_000 });

    // Avant correction, les deux boutons d'action de la porte s'intitulaient
    // « booking.authGate.login » et « booking.authGate.register » — les clés de traduction
    // elles-mêmes, faute de messages, dans les DEUX langues. C'est CELA que le scénario garde.
    await expect(page.getByText(/booking\.authGate\./)).toHaveCount(0);

    // D96 — les deux marches, en ligne, et l'inscription en lien.
    await expect(porte.getByRole("button", { name: "Continuer", exact: true })).toBeVisible();
    await expect(
      porte.getByRole("button", { name: "Continuer avec e-mail et mot de passe" })
    ).toBeVisible();
    await expect(porte.getByRole("link", { name: "Inscris-toi" })).toBeVisible();
  });

  test("ANO-WEB-02 · la même porte en anglais", async ({ navigateurVisiteur, jeuEssai }) => {
    const { page } = await navigateurVisiteur();
    const trajet = jeuEssai.trajet("bzv-perkg");

    await page.goto(`/en/trips/${trajet}/book`, { waitUntil: "networkidle" });
    await expect.poll(() => page.url(), { timeout: 30_000 }).toContain(`/en/trips/${trajet}?auth=book`);

    const porte = page.getByRole("dialog").first();
    await expect(porte.getByText("Sign in to book")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText(/booking\.authGate\./)).toHaveCount(0);
    await expect(porte.getByRole("button", { name: "Continue", exact: true })).toBeVisible();
    await expect(porte.getByRole("button", { name: "Continue with email and password" })).toBeVisible();
  });

  test("la porte ramène bien à la réservation une fois connecté", async ({
    navigateurVisiteur,
    jeuEssai,
  }) => {
    const { page } = await navigateurVisiteur();
    const trajet = jeuEssai.trajet("bzv-perkg");

    await page.goto(`/fr/trips/${trajet}/book`, { waitUntil: "networkidle" });
    const porte = page.getByRole("dialog").first();
    await expect(porte.getByText("Connecte-toi pour réserver")).toBeVisible({ timeout: 30_000 });

    // Le chemin « mot de passe » évite la marche de confirmation par adresse : c'est la voie
    // courte de D96, et la seule qui se joue entièrement DANS la porte.
    await porte.getByRole("button", { name: "Continuer avec e-mail et mot de passe" }).click();
    await porte.locator("#email").fill("aminata.shipper@seed.yamba.dev");
    await porte.locator("#password").fill(MOT_DE_PASSE_SEED);
    await porte.getByRole("button", { name: "Se connecter", exact: true }).click();

    // `BookingAuthGateModal` passe `redirect={bookingRedirectFor(tripId)}` : une fois la
    // session ouverte, on arrive sur le tunnel — la porte a tenu sa promesse.
    await expect.poll(() => page.url(), { timeout: 60_000 }).toContain(`/trips/${trajet}/book`);
  });
});

/* ══ R41.7 — on ne revient pas sur un paiement déjà fait ═════════════════════════════════════ */

test.describe("WEB-RSV — après le paiement, le tunnel n'est plus dans l'historique (R41.7)", () => {
  /**
   * **Ce scénario est la SEULE preuve qui compte pour R41.7.** La fiche de source
   * (`apps/user-ui/src/lib/booking/sortie-de-paiement.spec.ts`) prouve que le code écrit
   * `router.replace` ; elle ne prouve pas ce que le NAVIGATEUR fait de l'historique. *Une fiche
   * de source dit ce que le code demande, jamais ce que la plateforme fait.*
   *
   * Le défaut mesuré : `finishWithBooking` faisait `router.push`, donc le bouton Précédent
   * ramenait sur l'étape 4 d'une réservation déjà créée et déjà pré-autorisée. Rien ne s'y
   * doublait — le serveur refuse de rattacher deux fois la même empreinte
   * (`PAYMENT_ALREADY_USED`) — mais l'Expéditeur revoyait un écran qui lui réclame un paiement
   * qu'il venait de faire.
   *
   * ⚠️ **Prérequis** : deal-service sur le fournisseur **FAKE** (`PAYMENT_PROVIDER=fake`), sans
   * quoi `payer()` s'arrête en nommant la cause. Le trajet `bzv-perkg` perd 2,5 kg de capacité à
   * chaque exécution : `seed-deals.ts` remet le jeu d'essai à zéro.
   */
  test("WEB-RSV-R41-7 · le bouton Précédent ne ramène pas sur l'étape de paiement", async ({
    navigateurConnecte,
    jeuEssai,
  }) => {
    const { page } = await navigateurConnecte("aminata");
    const trajet = jeuEssai.trajet("bzv-perkg");
    const assistant = new AssistantReservation(page);

    await assistant.reserver(
      trajet,
      { famille: "Vêtements & textile", taille: "S", poidsKg: "2,5", valeurEuros: "150", description: "3 t-shirts, 1 pull, du chocolat" },
      { prenom: "Clarisse", nom: "Mabiala", indicatif: "+242", telephone: "061234567" }
    );

    // La demande est créée : on arrive sur son suivi.
    await expect.poll(() => page.url(), { timeout: 60_000 }).toMatch(/\/bookings\/[0-9a-f]{24}/);
    const suivi = page.url();

    // LE GESTE DU CAHIER : le bouton Précédent du navigateur.
    await page.goBack({ waitUntil: "networkidle" });

    // On vise l'EFFET, pas une URL précise : « un retour mène à la réservation ou à l'accueil »,
    // et surtout jamais au tunnel. Le tunnel étant une seule route, `replace` fait remonter à ce
    // qui le précédait — la fiche du trajet.
    expect(page.url(), "le retour ne doit jamais ramener dans le tunnel").not.toContain("/book");
    await expect(page.getByRole("button", { name: /^Payer / })).toHaveCount(0);

    // Et le suivi reste atteignable : on a retiré une entrée d'historique, pas une page.
    await page.goto(suivi, { waitUntil: "networkidle" });
    await expect(page.getByRole("button", { name: /^Payer / })).toHaveCount(0);
  });
});

/* ══ R41.1 — un bagage dont la franchise ne tient plus ══════════════════════════════════════ */

test.describe("WEB-RSV — le bagage entier qui ne tient plus (R41.1)", () => {
  /**
   * **CE SCÉNARIO FABRIQUE LA SITUATION, PARCE QU'ELLE N'EXISTE PAS AU REPOS.** `bzv-perkg` offre un
   * bagage en soute de **23 kg** pour une capacité de **23 kg** : à vide, le forfait tient EXACTEMENT,
   * et le proposer est juste. Le défaut n'apparaît qu'une fois qu'une première demande a consommé des
   * kilos — ce qui est précisément le cas décrit par la demande (« 23 kg proposés alors qu'il n'en
   * reste que 20,7 »).
   *
   * On crée donc une demande de 2,5 kg (qui en réserve davantage : le poids FACTURÉ est le plus grand
   * des trois, D81), puis on rouvre le tunnel et on regarde la pastille.
   *
   * ⚠️ **Le jeu d'essai est remis à zéro dans le `finally`** : sans cela, ce scénario rend le suivant
   * faux en lui laissant un trajet entamé.
   */
  test("WEB-RSV-R41-1 · la pastille du bagage est DÉSACTIVÉE, avec sa raison", async ({
    navigateurConnecte,
    jeuEssai,
  }) => {
    test.setTimeout(6 * 60_000);
    const { page } = await navigateurConnecte("aminata");
    const trajet = jeuEssai.trajet("bzv-perkg");
    const assistant = new AssistantReservation(page);
    const COLIS = { famille: "Vêtements & textile" as const, taille: "S" as const, poidsKg: "2,5", valeurEuros: "150", description: "3 t-shirts, 1 pull, du chocolat" };
    const CLARISSE = { prenom: "Clarisse", nom: "Mabiala", indicatif: "+242", telephone: "061234567" };

    try {
      // À vide, la franchise tient : la pastille doit être ACTIVE. On le vérifie,
      // sinon le scénario pourrait passer sur un trajet déjà plein et ne rien prouver.
      await assistant.ouvrir(trajet);
      const soute = page.getByRole("button", { name: /Soute \(23 kg\)/ });
      await expect(soute, "le libellé suit le MODE de transport (D228) : avion → « Soute »").toBeVisible({ timeout: 60_000 });
      await expect(soute).toBeEnabled();

      // On consomme de la place.
      await assistant.reserver(trajet, COLIS, CLARISSE);
      await expect.poll(() => page.url(), { timeout: 60_000 }).toMatch(/\/bookings\/[0-9a-f]{24}/);

      // Et on rouvre le tunnel : la franchise de 23 kg ne tient plus.
      await assistant.ouvrir(trajet);
      const souteApres = page.getByRole("button", { name: /Soute \(23 kg\)/ });
      await expect(souteApres).toBeVisible({ timeout: 60_000 });
      await expect(souteApres, "la franchise nominale ne tient plus : la pastille est désactivée").toBeDisabled();

      // **LA RAISON EST ÉCRITE, pas seulement survolée** : un `title` ne se lit ni au doigt ni au
      // lecteur d'écran.
      await expect(page.getByText("Plus assez de place sur ce trajet pour ce bagage")).toBeVisible();

      // Et le colis au kilo, lui, reste choisissable : on ne ferme pas l'écran, on ferme une option.
      await expect(page.getByRole("button", { name: /Un colis \(au kilo\)/ })).toBeEnabled();
    } finally {
      jeuEssai.rejouer();
    }
  });
});

/* ══ R41.3 — les kilos restants, et ce qui change pendant qu'on remplit ═════════════════════ */

test.describe("WEB-RSV — les kilos restants (R41.3)", () => {
  const COLIS = { famille: "Vêtements & textile" as const, taille: "S" as const, poidsKg: "2,5", valeurEuros: "150", description: "3 t-shirts, 1 pull, du chocolat" };
  const CLARISSE = { prenom: "Clarisse", nom: "Mabiala", indicatif: "+242", telephone: "061234567" };

  /**
   * Le compteur a CHANGÉ DE PLACE, et c'est tout ce que ce premier scénario vérifie : il vivait sous
   * le libellé « Poids », où il se lit comme une contrainte du champ ; il est désormais à droite du
   * titre de la carte, où il dit ce qu'il est — l'état du trajet.
   */
  test("WEB-RSV-R41-3 · le compteur est au titre, et le champ dit « Kg à envoyer »", async ({
    navigateurConnecte,
    jeuEssai,
  }) => {
    test.setTimeout(4 * 60_000);
    const { page } = await navigateurConnecte("aminata");
    const assistant = new AssistantReservation(page);
    await assistant.ouvrir(jeuEssai.trajet("bzv-perkg"));

    // Le titre de la carte et son compteur se lisent sur la MÊME ligne.
    // ⚠️ `exact: true` : `getByRole({ name })` matche par SOUS-CHAÎNE, et le titre
    // de la page est « Décris ton colis ». Sans lui, deux éléments répondent.
    const titre = page.getByRole("heading", { name: "Ton colis", exact: true });
    await expect(titre).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(/^\d+([,.]\d+)? kg restants$/)).toBeVisible();

    // ⚠️ Et il ne dit plus « sur ce trajet » : à côté du titre, c'est redondant.
    await expect(page.getByText(/kg restants sur ce trajet/)).toHaveCount(0);

    // Sous « Poids », ce qui est écrit est ce qu'on SAISIT.
    await expect(page.getByText("Kg à envoyer")).toBeVisible();
  });

  /**
   * **LE CŒUR DE R41.3, ET IL DEMANDE DEUX ACTEURS.** La règle de concurrence ne se voit pas sur un
   * seul navigateur : il faut que quelqu'un d'autre réserve PENDANT que l'écran est ouvert.
   *
   * Aminata ouvre le tunnel. Joao réserve sur le même trajet. Aminata revient sur son onglet — le
   * tunnel est le seul écran qui redemande la capacité au retour (`surveillerLaCapacite`) — et doit
   * lire que des kilos viennent de partir.
   *
   * ⚠️ **Ce que ce scénario ne prouve PAS** : que le serveur refuse. Cela se joue ailleurs (la garde
   * atomique de CAP-01 a ses fiches), et c'est délibéré : ici on regarde ce que l'Expéditeur LIT.
   */
  test("WEB-RSV-R41-3b · quelqu'un réserve pendant que je remplis, et l'écran me le dit", async ({
    navigateurConnecte,
    jeuEssai,
  }) => {
    test.setTimeout(8 * 60_000);
    const trajet = jeuEssai.trajet("bzv-perkg");
    const aminata = await navigateurConnecte("aminata");
    const joao = await navigateurConnecte("joao");

    try {
      // ① Aminata ouvre le tunnel et lit la place du moment.
      const assistant = new AssistantReservation(aminata.page);
      await assistant.ouvrir(trajet);
      await expect(aminata.page.getByText(/^\d+([,.]\d+)? kg restants$/)).toBeVisible({ timeout: 60_000 });

      // ② Joao réserve sur le même trajet : les kilos sont réservés DÈS PENDING (CAP-01).
      await new AssistantReservation(joao.page).reserver(trajet, COLIS, CLARISSE);
      await expect.poll(() => joao.page.url(), { timeout: 60_000 }).toMatch(/\/bookings\/[0-9a-f]{24}/);

      // ③ Aminata revient sur son onglet. Le tunnel redemande la capacité au retour.
      // ⚠️ **L'ÉVÉNEMENT N'EST PAS `focus`, MESURÉ.** TanStack Query écoute
      // `visibilitychange` (son `focusManager`), pas `focus` : le premier jet
      // envoyait `focus` et rien ne se rafraîchissait. *On envoie l'événement
      // que la bibliothèque écoute, pas celui dont le nom nous arrange.*
      await aminata.page.bringToFront();
      await aminata.page.evaluate(() => {
        window.dispatchEvent(new Event("visibilitychange"));
        document.dispatchEvent(new Event("visibilitychange"));
      });

      // ④ Et l'écran le DIT — « c'est arrivé », distinct de « ça te concerne ».
      await expect(
        aminata.page.getByText(/kg viennent d'être réservés par quelqu'un d'autre/)
      ).toBeVisible({ timeout: 60_000 });
    } finally {
      jeuEssai.rejouer();
    }
  });
});
