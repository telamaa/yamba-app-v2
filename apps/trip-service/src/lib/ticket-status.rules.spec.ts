import { changedTicketFacts, ticketNotReviewableReason, tripTicketRejectionReason, tripTicketStatusFromDocuments } from "./ticket-status.rules";

const billet = (status: string) => ({ type: "TICKET_PROOF", status });

describe("ticket-status.rules (recette 02-ADMIN § 5.8)", () => {
  describe("ANO-ADM-19 — le statut du trajet est la synthèse de ses billets", () => {
    it("un billet vérifié suffit, même à côté d'un rejet ou d'une attente", () => {
      expect(tripTicketStatusFromDocuments([billet("VERIFIED"), billet("REJECTED")])).toBe("VERIFIED");
      expect(tripTicketStatusFromDocuments([billet("REJECTED"), billet("PENDING"), billet("VERIFIED")])).toBe("VERIFIED");
    });
    it("sans vérifié : une attente (ou un expiré) prime sur un rejet ; un rejet seul ; rien → non soumis", () => {
      expect(tripTicketStatusFromDocuments([billet("REJECTED"), billet("PENDING")])).toBe("PENDING");
      expect(tripTicketStatusFromDocuments([billet("EXPIRED")])).toBe("PENDING");
      expect(tripTicketStatusFromDocuments([billet("REJECTED")])).toBe("REJECTED");
      expect(tripTicketStatusFromDocuments([])).toBe("NOT_SUBMITTED");
    });
    it("les autres documents ne comptent pas", () => {
      expect(tripTicketStatusFromDocuments([{ type: "IDENTITY_PROOF", status: "VERIFIED" }, { type: "OTHER", status: "PENDING" }])).toBe("NOT_SUBMITTED");
    });
  });

  describe("ANO-ADM-21 (A158) — les faits vérifiés", () => {
    const avant = { departureAt: new Date("2026-10-01T08:00:00Z"), originCity: "Bruxelles", destinationCity: "Kinshasa" };
    it("date ou ville réellement changée → nommée", () => {
      expect(changedTicketFacts(avant, { departureAt: "2026-10-02T08:00:00Z" })).toEqual(["departureAt"]);
      expect(changedTicketFacts(avant, { destinationCity: "Lubumbashi", originCity: "Bruxelles" })).toEqual(["destinationCity"]);
    });
    it("même instant, même ville (casse, espaces), champ absent ou autre champ → rien", () => {
      expect(changedTicketFacts(avant, { departureAt: new Date("2026-10-01T08:00:00.000Z"), originCity: "  bruxelles ", pricePerKgCents: 1200 })).toEqual([]);
      expect(changedTicketFacts(avant, { departureAt: undefined })).toEqual([]);
    });
    it("une date posée sur un trajet qui n'en avait pas est un changement", () => {
      expect(changedTicketFacts({ ...avant, departureAt: null }, { departureAt: "2026-10-01T08:00:00Z" })).toEqual(["departureAt"]);
    });
  });

  describe("un billet ne se décide que sur un trajet à venir et vivant", () => {
    const now = new Date("2026-09-14T10:00:00Z");
    it("brouillon, publié, en pause, à venir ou sans date → décidable", () => {
      for (const status of ["DRAFT", "PUBLISHED", "PAUSED"]) expect(ticketNotReviewableReason({ status, isDeleted: false, departureAt: new Date("2026-09-20T00:00:00Z") }, now)).toBeNull();
      expect(ticketNotReviewableReason({ status: "DRAFT", isDeleted: false, departureAt: null }, now)).toBeNull();
    });
    it("parti → TICKET_TRIP_DEPARTED ; annulé, terminé, archivé, supprimé → TICKET_TRIP_CLOSED", () => {
      expect(ticketNotReviewableReason({ status: "PUBLISHED", isDeleted: false, departureAt: new Date("2026-09-13T00:00:00Z") }, now)).toBe("TICKET_TRIP_DEPARTED");
      for (const status of ["CANCELLED", "COMPLETED", "ARCHIVED"]) expect(ticketNotReviewableReason({ status, isDeleted: false, departureAt: new Date("2026-09-20T00:00:00Z") }, now)).toBe("TICKET_TRIP_CLOSED");
      expect(ticketNotReviewableReason({ status: "PUBLISHED", isDeleted: true, departureAt: new Date("2026-09-20T00:00:00Z") }, now)).toBe("TICKET_TRIP_CLOSED");
    });
  });
  /* ══ D129 — le motif suit la SYNTHÈSE, pas le dernier document ══ */
  describe("D129 1A — le motif du refus accompagne la synthèse", () => {
    const rejete = (motif: string | null, rejectedAt?: string) => ({
      type: "TICKET_PROOF",
      status: "REJECTED",
      rejectionReason: motif,
      ...(rejectedAt === undefined ? {} : { rejectedAt }),
    });

    it("un rejet seul donne son motif", () => {
      expect(tripTicketRejectionReason([rejete("ILLEGIBLE")])).toBe("ILLEGIBLE");
    });

    it("UN BILLET REDÉPOSÉ REND LE REJET CADUC : aucun motif", () => {
      // C'est tout l'objet de la règle. Lire « le dernier rejet » aurait
      // affiché un refus sur un trajet en cours de nouvelle vérification.
      expect(tripTicketStatusFromDocuments([rejete("ILLEGIBLE"), billet("PENDING")])).toBe("PENDING");
      expect(tripTicketRejectionReason([rejete("ILLEGIBLE"), billet("PENDING")])).toBeNull();
      expect(tripTicketRejectionReason([rejete("ILLEGIBLE"), billet("VERIFIED")])).toBeNull();
      expect(tripTicketRejectionReason([])).toBeNull();
    });

    it("entre deux rejets, le plus RÉCENT parle", () => {
      const documents = [
        rejete("ILLEGIBLE", "2026-11-01T10:00:00Z"),
        rejete("NAME_MISMATCH", "2026-11-20T10:00:00Z"),
      ];
      expect(tripTicketRejectionReason(documents)).toBe("NAME_MISMATCH");
      expect(tripTicketRejectionReason([...documents].reverse())).toBe("NAME_MISMATCH");
    });

    it("un rejet SANS date ne gagne pas par hasard", () => {
      // `rejectedAt` peut manquer sur un document ancien : les sans-date
      // passent en dernier, sinon l'ordre de la base déciderait du message.
      expect(
        tripTicketRejectionReason([rejete("SUSPICIOUS"), rejete("DATES_MISMATCH", "2026-11-20T10:00:00Z")])
      ).toBe("DATES_MISMATCH");
    });

    it("un rejet sans motif lisible rend null — jamais un identifiant", () => {
      // D83 : l'écran préfère sa phrase générique à un code qu'il ne sait pas
      // traduire. Deux cas réels : le motif absent (rejets d'avant C-PR4) et
      // une valeur hors de l'énumération.
      expect(tripTicketRejectionReason([rejete(null)])).toBeNull();
      expect(tripTicketRejectionReason([rejete("MOTIF_INVENTE")])).toBeNull();
      expect(tripTicketRejectionReason([rejete("illegible")])).toBeNull(); // la casse compte
    });

    it("et un rejet sans motif laisse parler un rejet qui en a un", () => {
      expect(
        tripTicketRejectionReason([
          rejete(null, "2026-11-25T10:00:00Z"),
          rejete("NAME_MISMATCH", "2026-11-20T10:00:00Z"),
        ])
      ).toBe("NAME_MISMATCH");
    });

    it("les autres documents ne refusent rien", () => {
      expect(
        tripTicketRejectionReason([{ type: "IDENTITY_PROOF", status: "REJECTED", rejectionReason: "ILLEGIBLE" }])
      ).toBeNull();
    });
  });
});
