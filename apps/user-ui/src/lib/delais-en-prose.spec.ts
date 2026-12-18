import { readdirSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

/**
 * delais-en-prose.spec.ts — LE NOMBRE DE JOURS N'HABITE QU'UN SEUL ENDROIT (D325)
 * ================================================================================
 * La fenêtre de vérification est **réglable** depuis D323
 * (`dispute.verificationWindowDays`, portée BUSINESS, défaut 4). Elle était
 * pourtant écrite **en toutes lettres** dans les dictionnaires des deux fronts et
 * dans deux e-mails : **32 textes visibles par un membre**, dont **22 énonçaient
 * un nombre FAUX** — l'Expéditeur lisait « trois jours » quand la fenêtre en vaut
 * quatre, le Voyageur « J+4 », et la page des versements **« deux jours »**.
 * *Trois nombres pour un même fait, et c'est le côté qui DÉCIDE — confirmer tout
 * de suite ou attendre — qui lisait le faux.*
 *
 * ── CE QUE CETTE FICHE EXIGE ────────────────────────────────────────────────
 * Toute chaîne de dictionnaire qui porte une **quantité de jours** est soit
 * **paramétrée** (elle interpole `{days}`, donc elle suit le réglage), soit
 * **NOMMÉE ci-dessous avec sa raison**. Il n'y a pas de troisième cas : un texte
 * ni paramétré ni nommé fait rougir cette fiche.
 *
 * ── POURQUOI UNE LISTE NOMMÉE PLUTÔT QU'UN MOTIF PLUS FIN ───────────────────
 * Le produit annonce légitimement **sept autres durées** en jours (décision d'un
 * litige, délai bancaire, session, notation, rendez-vous, vérification KYC,
 * durée d'ouverture d'une conversation). Un motif qui prétendrait distinguer la
 * fenêtre de vérification des sept autres **par la tournure** rougirait à faux —
 * et *une fiche à faux positifs finit désactivée* (D110). On nomme donc, une
 * fois, ce qui n'est pas elle : la raison est obligatoire, et une clé nommée qui
 * **n'existe plus** fait rougir elle aussi (A224 lot 5 : une exception qui
 * survit à son objet devient un mensonge archivé).
 *
 * ── CE QU'ELLE NE FAIT PAS, ET C'EST DÉLIBÉRÉ ───────────────────────────────
 * Elle ne balaie **que les jours**. Les « 24 h » de la fenêtre d'acceptation et
 * les « 48 h » de l'annulation tardive sont d'autres réglages, chacun son lot —
 * *un balayage qui s'élargit à tous les nombres du produit ne se termine jamais.*
 */

const RACINE = resolve(__dirname, "../../../..");

/** Les deux dictionnaires, le site et le téléphone. D93 : on LIT l'autre front,
 *  on ne l'importe jamais (un import à travers une frontière de projet est une
 *  dépendance de build, et couple deux contrôles de CI). */
const FRONTS = [
  { label: "user-ui", dossier: "apps/user-ui/messages" },
  { label: "mobile", dossier: "apps/mobile/messages" },
] as const;

const LANGUES = ["fr", "en"] as const;

/**
 * Une QUANTITÉ de jours : « 3 jours », « trois jours », « J+4 », « D+4 ».
 *
 * `un / une / one` sont volontairement absents : « Choisis un jour » n'est pas
 * une durée, et la fenêtre réglable commence à 1 sans qu'aucun texte ne l'écrive
 * ainsi. *On vise un usage, jamais une orthographe.*
 */
const QUANTITE_DE_JOURS =
  /(?:\b\d+\s*(?:jours?|days?)\b|\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|quatorze|two|three|four|five|six|seven|eight|nine|ten|fourteen)\s+(?:jours?|days?)\b|\b[JD]\s*\+\s*\d+)/i;

/**
 * La FENÊTRE écrite en toutes lettres — 3 ou 4 jours, en chiffres ou en mots.
 * Les bornes sont nécessaires : « 14 jours » (la notation) contient « 4 jours ».
 */
const FENETRE_EN_PROSE = [
  /(?<!\d)3\s*jours?\b/i,
  /(?<!\d)4\s*jours?\b/i,
  /(?<!\d)3\s*days?\b/i,
  /(?<!\d)4\s*days?\b/i,
  /\btrois\s+jours?\b/i,
  /\bquatre\s+jours?\b/i,
  /\bthree\s+days?\b/i,
  /\bfour\s+days?\b/i,
];

/** Une chaîne qui interpole `{days}` suit le réglage par construction. */
const PARAMETREE = /\{days[,}]/;

/**
 * LES AUTRES DURÉES DU PRODUIT, NOMMÉES AVEC LEUR RAISON.
 *
 * La clé est `<front>:<espace de noms>.<chemin>` — la même dans les deux
 * langues, parce que la CI i18n garantit déjà le miroir des CLÉS ; ce qui est
 * gardé ici, c'est le TEXTE.
 */
const DECISION_DE_LITIGE = "le délai de DÉCISION d'un litige (cinq jours ouvrés) — autre règle, autre réglage, autre lot";
const DELAI_BANCAIRE = "le délai de la BANQUE une fois l'argent parti (2 à 7 jours) — Yamba ne le fixe pas et ne peut pas le régler";
const FENETRE_DE_NOTATION = "la fenêtre de NOTATION de quatorze jours (B5) — elle n'a rien à voir avec le versement";
const DUREE_DE_SESSION = "la durée d'une session « Rester connecté » (7 jours) — un réglage de sécurité, pas d'argent";

const AUTRES_DELAIS: Record<string, string> = {
  // ── Le délai de décision d'un litige ──────────────────────────────────────
  "user-ui:bookingTracker.report.process.step3": DECISION_DE_LITIGE,
  "user-ui:bookingTracker.report.process.step3Short": DECISION_DE_LITIGE,
  "user-ui:bookingTracker.disputed.carrierSide.received": DECISION_DE_LITIGE,
  "user-ui:carrierDealAccepted.settled.disputed.steps.3": DECISION_DE_LITIGE,
  "user-ui:mediation.statement.sentText": DECISION_DE_LITIGE,
  "mobile:shipment.next.disputed.two": DECISION_DE_LITIGE,
  "mobile:shipment.dispute.carrierResponded": DECISION_DE_LITIGE,
  "mobile:shipment.report.process.three": DECISION_DE_LITIGE,

  // ── Le délai bancaire, une fois le virement parti ─────────────────────────
  "user-ui:carrierDealAccepted.payment.note": DELAI_BANCAIRE,
  "user-ui:carrierDealAccepted.payoutStatus.sent.text": DELAI_BANCAIRE,
  "user-ui:carrierDealAccepted.payoutStatus.sentLate.text": DELAI_BANCAIRE,
  "user-ui:carrierDealDeliver.sidebar.payoutNote": DELAI_BANCAIRE,
  "user-ui:carrierDealDeliver.success.payoutText": DELAI_BANCAIRE,
  "user-ui:finances.wallet.state.SENT": DELAI_BANCAIRE,
  "user-ui:myTrips.deal.completedSentSub": DELAI_BANCAIRE,
  "user-ui:notifications.copy.booking_payout_sent.CARRIER.line": DELAI_BANCAIRE,
  "user-ui:mediation.decision.payoutLine": DELAI_BANCAIRE,
  "user-ui:mediation.decision.refundLine":
    "le délai de remboursement d'une CARTE (5 à 10 jours) — c'est l'émetteur qui le fixe, pas Yamba",

  // ── La durée d'une session ────────────────────────────────────────────────
  "user-ui:auth.login.rememberHelper": DUREE_DE_SESSION,
  "mobile:auth.login.rememberHelper": DUREE_DE_SESSION,
  "user-ui:common.authGate.sessionExpired.subtitle": DUREE_DE_SESSION,

  // ── La fenêtre de notation ────────────────────────────────────────────────
  "user-ui:rating.visibility.text": FENETRE_DE_NOTATION,
  "user-ui:rating.done.closedText": FENETRE_DE_NOTATION,
  "mobile:shipment.rating.intro": FENETRE_DE_NOTATION,
  "mobile:shipment.rating.visibility": FENETRE_DE_NOTATION,
  "mobile:shipment.rating.state.closedBody": FENETRE_DE_NOTATION,

  // ── Les durées qui ne tiennent à aucun deal ───────────────────────────────
  "user-ui:messaging.errors.meetupTooFar":
    "l'horizon maximal d'un rendez-vous (90 jours) — une borne de saisie, pas une retenue d'argent",
  "mobile:messaging.closed.fenetre":
    "la durée d'ouverture d'une conversation après la clôture d'un deal (quatorze jours)",
  "user-ui:versements.etats.VERIFICATION_EN_COURS.texte":
    "le délai de vérification du dossier CHEZ STRIPE (jusqu'à deux jours ouvrés) — hors du produit",
  "mobile:versements.etats.VERIFICATION_EN_COURS.texte":
    "le délai de vérification du dossier CHEZ STRIPE (jusqu'à deux jours ouvrés) — hors du produit",
};

/**
 * LES SIX TEXTES QUI DISENT LA RÈGLE **SANS NOMBRE**, ET POURQUOI.
 *
 * Ces écrans n'ont **aucune source serveur** pour la fenêtre : il n'y a ni deal,
 * ni devis, ni réglage servi à cet endroit. Plutôt qu'un littéral — ou pire, un
 * repli qui recalculerait (le défaut même que D323 a corrigé) — ils énoncent la
 * règle sans la chiffrer. *Un repli dit moins, jamais faux.*
 */
const SANS_NOMBRE: Record<string, string> = {
  "user-ui:booking.step4.afterPayment.step5":
    "l'écran de paiement du tunnel : aucun deal n'existe encore, donc aucune vue ne sert la fenêtre",
  "mobile:booking.payment.after.step5":
    "le même écran de paiement sur le téléphone — même absence de source, même formulation",
  "mobile:publish.launch.point3":
    "l'écran de lancement de la publication d'un trajet : ni deal, ni devis, ni réglage servi",
  // Les deux pages d'ARGENT du Voyageur : elles annonçaient « deux jours », un
  // TROISIÈME nombre, et nommaient en prime le mauvais déclencheur — une
  // confirmation explicite de l'Expéditeur verse sur-le-champ (R41.14 ②).
  "user-ui:versements.etats.ACTIF.texte":
    "la page des versements : aucun deal en contexte, donc aucune vue ne sert la fenêtre ici",
  "mobile:versements.etats.ACTIF.texte":
    "la page des versements du téléphone — jumelle octet pour octet de celle du site",
  "mobile:bilan.voyageur.attenteAide":
    "l'aide du bilan des gains : un écran d'agrégat, sans deal ni échéance à lire",
};

/* ── Lecture des dictionnaires ─────────────────────────────────────────────── */

type Chaine = { cle: string; langue: string; texte: string };

function chainesDuFront(dossier: string, label: string): Chaine[] {
  const out: Chaine[] = [];
  for (const langue of LANGUES) {
    const repertoire = resolve(RACINE, dossier, langue);
    for (const fichier of readdirSync(repertoire).filter((f) => f.endsWith(".json")).sort()) {
      const espace = basename(fichier, ".json");
      const arbre: unknown = JSON.parse(readFileSync(resolve(repertoire, fichier), "utf8"));
      const descendre = (noeud: unknown, chemin: string): void => {
        if (typeof noeud === "string") {
          out.push({ cle: `${label}:${espace}.${chemin}`, langue, texte: noeud });
          return;
        }
        if (noeud && typeof noeud === "object") {
          for (const [k, v] of Object.entries(noeud as Record<string, unknown>)) {
            descendre(v, chemin ? `${chemin}.${k}` : k);
          }
        }
      };
      descendre(arbre, "");
    }
  }
  return out;
}

const TOUTES = FRONTS.flatMap((f) => chainesDuFront(f.dossier, f.label));
const EN_PROSE = TOUTES.filter((c) => !PARAMETREE.test(c.texte) && QUANTITE_DE_JOURS.test(c.texte));
const PARAMETREES = TOUTES.filter((c) => PARAMETREE.test(c.texte));

/* ── Le balayage se garde lui-même ─────────────────────────────────────────── */

describe("le balayage prouve qu'il a balayé", () => {
  it("lit les deux fronts et les deux langues", () => {
    // Un balayage qui ne balaie rien est vert pour la pire raison.
    expect(TOUTES.length).toBeGreaterThan(8_000);
    for (const f of FRONTS) {
      for (const langue of LANGUES) {
        expect(TOUTES.filter((c) => c.cle.startsWith(`${f.label}:`) && c.langue === langue).length)
          .toBeGreaterThan(500);
      }
    }
  });

  it("trouve bien des quantités de jours à examiner", () => {
    expect(EN_PROSE.length).toBeGreaterThan(20);
    expect(PARAMETREES.length).toBeGreaterThan(10);
  });

  it("le motif reconnaît ce qu'il doit reconnaître, et pas le reste", () => {
    for (const vrai of ["3 jours", "trois jours", "J+4", "D+4", "quatorze jours", "two days"]) {
      expect(QUANTITE_DE_JOURS.test(vrai)).toBe(true);
    }
    for (const faux of ["Choisis un jour", "24 h", "48 h", "une heure", "{days} jours", "J+{days}"]) {
      expect(QUANTITE_DE_JOURS.test(faux) && !PARAMETREE.test(faux)).toBe(false);
    }
  });
});

/* ── La règle ──────────────────────────────────────────────────────────────── */

describe("aucun délai de versement écrit en prose", () => {
  it("toute quantité de jours est paramétrée, ou nommée avec sa raison", () => {
    const orphelines = EN_PROSE.filter((c) => !(c.cle in AUTRES_DELAIS)).map(
      (c) => `${c.cle} [${c.langue}] → « ${c.texte.slice(0, 80)} »`
    );
    // Le message porte la clé ET le texte : une fiche qui rougit doit dire QUOI
    // corriger, pas seulement QU'il faut corriger.
    expect(orphelines).toEqual([]);
  });

  it("chaque raison est une vraie raison", () => {
    const tropCourtes = Object.entries({ ...AUTRES_DELAIS, ...SANS_NOMBRE })
      .filter(([, raison]) => raison.length <= 20)
      .map(([cle]) => cle);
    expect(tropCourtes).toEqual([]);
  });

  it("aucune clé nommée n'a survécu à sa disparition", () => {
    const existantes = new Set(TOUTES.map((c) => c.cle));
    const fantomes = [...Object.keys(AUTRES_DELAIS), ...Object.keys(SANS_NOMBRE)].filter(
      (cle) => !existantes.has(cle)
    );
    expect(fantomes).toEqual([]);
  });

  it("une clé nommée dans AUTRES_DELAIS porte bien une quantité de jours", () => {
    // Sinon l'exception est gratuite et masquera un jour un vrai défaut.
    const gratuites = Object.keys(AUTRES_DELAIS).filter(
      (cle) => !TOUTES.filter((c) => c.cle === cle).some((c) => QUANTITE_DE_JOURS.test(c.texte))
    );
    expect(gratuites).toEqual([]);
  });
});

describe("les deux langues suivent le réglage ensemble", () => {
  it("une clé paramétrée en français l'est aussi en anglais", () => {
    const parLangue = (langue: string) =>
      new Set(PARAMETREES.filter((c) => c.langue === langue).map((c) => c.cle));
    const fr = parLangue("fr");
    const en = parLangue("en");
    // Une traduction qui re-fige le nombre serait invisible autrement : la CI
    // i18n compare les CLÉS entre elles, jamais ce qu'elles interpolent.
    expect([...fr].filter((c) => !en.has(c))).toEqual([]);
    expect([...en].filter((c) => !fr.has(c))).toEqual([]);
  });
});

describe("les textes sans source serveur n'inventent aucun nombre", () => {
  it.each(Object.keys(SANS_NOMBRE))("%s", (cle) => {
    const textes = TOUTES.filter((c) => c.cle === cle);
    expect(textes.length).toBe(LANGUES.length);
    const fautives = textes
      .filter((c) => QUANTITE_DE_JOURS.test(c.texte) || PARAMETREE.test(c.texte))
      .map((c) => `${c.langue} → « ${c.texte} »`);
    expect(fautives).toEqual([]);
  });
});

/* ── Les e-mails disent la DATE, jamais un compte de jours ─────────────────── */

describe("les e-mails de la fenêtre de vérification", () => {
  const FICHIERS = [
    "apps/notification-service/src/emails/templates/booking/booking-delivered-shipper.ejs",
    "apps/notification-service/src/emails/settlement-emails.ts",
  ];

  it.each(FICHIERS)("%s n'écrit plus la fenêtre en toutes lettres", (relatif) => {
    const src = readFileSync(resolve(RACINE, relatif), "utf8");
    // Ces deux textes PORTENT déjà `payoutDueAt` : là où une date existe, c'est
    // la date qui est vraie (D323 1B, D325 1C).
    // On vise la FENÊTRE, pas tout nombre : « 14 jours » (notation) contient
    // « 4 jours » — un `includes` nu rougissait dessus, cinquième fois du mois
    // qu'une orthographe est visée au lieu d'un usage.
    const restants = FENETRE_EN_PROSE.filter((motif) => motif.test(src)).map(String);
    expect(restants).toEqual([]);
    expect(src).toContain("payoutDueAt");
  });
});

/* ── La boucle est fermée : qui interpole `{days}` doit le RECEVOIR ────────── */

/**
 * Une clé paramétrée dont personne ne passe la valeur affiche `{days}` tel quel.
 * On vérifie donc l'autre moitié du contrat : chaque écran qui consomme une de
 * ces clés lit `payoutDelayDays` — servi par la vue, jamais recalculé.
 */
describe("les écrans servent le nombre qu'ils interpolent", () => {
  const CONSOMMATEURS = [
    // Expéditeur — site
    "apps/user-ui/src/components/booking/booking-tracker/booking-tracker.adapter.ts",
    "apps/user-ui/src/components/booking/booking-tracker/views/accepted/BookingPaymentBlock.tsx",
    "apps/user-ui/src/components/booking/booking-tracker/views/in-transit/SenderTrackingSideCards.tsx",
    // Voyageur — site
    "apps/user-ui/src/components/carrier/deal/views/tracking/TrackingSidebarCards.tsx",
    "apps/user-ui/src/components/carrier/deal/views/deliver/DealDeliverDesktop.tsx",
    "apps/user-ui/src/components/dashboard/trips/my-deals.adapter.ts",
    "apps/user-ui/src/components/dashboard/trips/TripActionRow.tsx",
    "apps/user-ui/src/components/dashboard/trips/TripCard.tsx",
    // Expéditeur — téléphone
    "apps/mobile/src/lib/api/shipment.api.ts",
    "apps/mobile/src/app/shipment/[id]/index.tsx",
  ];

  it.each(CONSOMMATEURS)("%s lit payoutDelayDays", (relatif) => {
    expect(readFileSync(resolve(RACINE, relatif), "utf8")).toContain("payoutDelayDays");
  });

  it("l'écran d'envoi natif le passe à ses QUATRE appels de traduction", () => {
    const src = readFileSync(
      resolve(RACINE, "apps/mobile/src/app/shipment/[id]/index.tsx"),
      "utf8"
    );
    // Quatre endroits : l'état livré, « ce qui arrive ensuite », la note
    // d'argent et l'incitation à confirmer tout de suite.
    expect(src.match(/days:\s*shipment\.payoutDelayDays/g)).toHaveLength(4);
  });

  /**
   * *Un repli qui recalculerait serait le défaut de D323 qui revient* : aucun
   * de ces écrans ne doit multiplier le nombre de jours par des millisecondes
   * pour s'en fabriquer une date — `payoutDueAt` est servi pour cela.
   */
  it.each(CONSOMMATEURS)("%s ne dérive aucune date du nombre", (relatif) => {
    const src = sansCommentaires(readFileSync(resolve(RACINE, relatif), "utf8"));
    expect(src).not.toMatch(/payoutDelayDays\s*\*/);
  });
});
