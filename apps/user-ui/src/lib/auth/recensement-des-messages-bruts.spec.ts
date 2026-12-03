/**
 * recensement-des-messages-bruts.spec.ts — le message du serveur n'atteint pas l'écran
 * ======================================================================================
 * **CE N'EST PAS UN SEUIL, C'EST UN RECENSEMENT** — même forme que le
 * `recensement.spec.ts` d'A224 lot 5, et pour la même raison : *un seuil dit
 * « combien », un recensement dit « lequel personne ne surveille », et c'est la
 * seconde question qui coûte.*
 *
 * ── LE CONSTAT, QUI SE COMPTE ──────────────────────────────────────────────────
 * L'en-tête de `auth-error-codes.ts` énonce la règle depuis le premier jour :
 * *« le front ne montre JAMAIS un `message` brut de l'API à l'utilisateur »*.
 * Elle était violée **18 fois sur le site et 3 fois sur le téléphone**, par
 * QUATRE chemins (`getApiErrorMessage`, `apiMessage`, `errorText`, et des
 * lectures en ligne). *Une règle écrite dans un module ne protège personne si
 * rien n'oblige à s'en servir* (D110).
 *
 * ── CE QUE CETTE FICHE TIENT, ET CE QU'ELLE NE PEUT PAS TENIR ─────────────────
 * Elle ne sait pas distinguer mécaniquement « lu pour l'écran » de « porté pour
 * le journal ». Elle ne tranche donc pas : **tout fichier qui lit le `message`
 * d'une erreur d'API est soit CONVERTI, soit NOMMÉ avec sa raison.** Deux
 * garde-fous rendent la liste honnête :
 *
 *   · la raison est OBLIGATOIRE et fait plus de vingt caractères — *une
 *     exception sans raison est une omission déguisée* ;
 *   · une exception qui nomme un fichier DISPARU rougit — sinon elle survit à
 *     son objet et devient un mensonge silencieux.
 *
 * *Une fiche de recensement avec des faux positifs est inconfortable mais
 * récupérable ; une avec des faux NÉGATIFS est pire qu'absente, parce qu'elle
 * rassure* (A224 lot 5, dont le détecteur contenait lui-même une omission).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const RACINE = join(__dirname, "..", "..");

/**
 * Les fichiers qui lisent encore le `message` d'une erreur d'API, avec la raison
 * pour laquelle c'est acceptable. **Un chemin retiré de cette liste doit avoir
 * été converti**, sinon la fiche rougit.
 */
const EXCEPTIONS: Record<string, string> = {
  "components/carrier/deal/deal.api.ts":
    "Porté par DealApiError pour le journal, jamais affiché : c'est son `code` (liste fermée KNOWN_CODES + GENERIC) qui décide de la phrase.",
  "components/booking/booking-tracker/booking-tracker.api.ts":
    "Même patron que DealApiError : le message alimente l'erreur pour le diagnostic, l'écran lit le code.",
  "services/booking.api.ts":
    "Porté par BookingApiError ; useBookingCheckout ne lit que son `code` contre une liste fermée, avec repli GENERIC.",
  "components/rating/rating.api.ts":
    "Porté par RatingApiError ; les écrans de notation branchent sur RatingApiErrorCode, jamais sur le message.",
  "components/carrier/CarrierOnboardingWizard.tsx":
    "Lot ①b, non converti : les codes de l'onboarding Stripe doivent d'abord être relevés route par route (trois sites).",
  "components/trips/detail/TripDetails.tsx":
    "Lot ①b, non converti : dépend du relevé des codes de trip-service sur l'activation d'un trajet.",
  "components/trips/create/TripDocumentsManager.tsx":
    "Lot ①b, non converti : dépend du relevé des codes de trip-service sur le dépôt de billet.",
  "components/trips/create/CreateTripWizard.tsx":
    "Lot ①b, non converti : trois sites, dépend du relevé des codes de publication de trip-service.",
  "components/trips/create/CreateTripMobile.tsx":
    "Lot ①b, non converti : trois sites, jumeau mobile de CreateTripWizard — les deux se convertiront ensemble.",
};

/** Un fichier lit-il le `message` d'une erreur d'API ? On vise l'USAGE, pas le mot. */
function litLeMessageDUneErreur(source: string): boolean {
  // Les commentaires sont DÉPOUILLÉS d'abord : cinq d'entre eux citent le défaut
  // pour l'expliquer, et viser la graphie au lieu de l'usage est la faute payée
  // cinq fois ce mois-ci (A224 lot 5, D110).
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
  return /\bdata\s*(\?\.|\.)\s*message\b/.test(code) || /response\s*\??\.\s*data\s*\??\.\s*message\b/.test(code);
}

function fichiers(dossier: string): string[] {
  const trouves: string[] = [];
  for (const entree of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = join(dossier, entree.name);
    if (entree.isDirectory()) {
      trouves.push(...fichiers(chemin));
      continue;
    }
    if (!/\.tsx?$/.test(entree.name) || entree.name.endsWith(".spec.ts")) continue;
    trouves.push(chemin);
  }
  return trouves;
}

const tous = fichiers(RACINE);
const coupables = tous
  .filter((f) => litLeMessageDUneErreur(readFileSync(f, "utf8")))
  .map((f) => relative(RACINE, f).split("\\").join("/"));

describe("recensement — aucun message brut de l'API n'atteint l'écran sans raison écrite", () => {
  it("le balayage a bien balayé le front entier", () => {
    // Une fiche qui compte doit prouver qu'elle a compté : un chemin cassé la
    // rendrait verte en ne regardant rien.
    expect(tous.length).toBeGreaterThan(150);
  });

  it("tout fichier qui lit le `message` d'une erreur est NOMMÉ dans les exceptions", () => {
    const oublies = coupables.filter((f) => !(f in EXCEPTIONS));
    expect(oublies).toEqual([]);
  });

  it("aucune exception ne survit à son objet", () => {
    /**
     * Une exception qui nomme un fichier converti — ou disparu — devient un
     * mensonge silencieux : elle continue d'excuser quelque chose qui n'existe
     * plus. C'est le garde-fou qui fera rougir le lot ①b au fur et à mesure.
     */
    const perimees = Object.keys(EXCEPTIONS).filter((f) => !coupables.includes(f));
    expect(perimees).toEqual([]);
  });

  /**
   * Le fichier est nommé dans le TITRE, par `it.each`. Premier jet : un
   * `expect(raison, "…")` — idiome **Vitest**, que Jest n'a pas ; il ne rougit
   * qu'à l'exécution, jamais au typecheck. Deuxième jet : un `expect(X).toBe(X)`
   * pour faire apparaître le nom, c'est-à-dire *une assertion verte qui
   * n'affirme rien* — le pire des deux. `it.each` dit le nom sans rien
   * prétendre.
   */
  it.each(Object.entries(EXCEPTIONS))(
    "%s porte une raison écrite, et une raison est une phrase",
    (_fichier, raison) => {
      // Vingt caractères : une exception sans raison est une omission déguisée.
      expect(raison.length).toBeGreaterThan(20);
      expect(raison).toMatch(/[a-zéèêàûî]{4,}/);
    }
  );

  it("les trois chemins partagés ont bien DISPARU, pas été réécrits", () => {
    /**
     * `getApiErrorMessage`, `apiMessage` et `errorText` existaient pour servir
     * l'anglais du serveur. *Une fonction dont la seule raison d'être est de
     * violer une règle ne se corrige pas, elle s'enlève* — la remplacer par un
     * repli silencieux aurait laissé un nom rassurant sur un comportement qu'on
     * ne veut plus.
     */
    const sources = [
      "services/auth.api.ts",
      "services/account.api.ts",
      "components/dashboard/sections/PrivacySection.tsx",
    ].map((f) => readFileSync(join(RACINE, f), "utf8"));

    expect(sources.length).toBe(3);
    for (const s of sources) {
      const code = s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
      expect(code).not.toMatch(/export function (getApiErrorMessage|apiMessage)\b/);
      expect(code).not.toMatch(/function errorText\b/);
    }
  });
});
