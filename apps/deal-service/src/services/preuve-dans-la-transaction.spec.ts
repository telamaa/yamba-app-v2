/**
 * preuve-dans-la-transaction.spec.ts — R41.6 ③, D343 1E/1F
 * =========================================================
 * **Ce qu'une fonction pure ne peut pas prouver.** `consentement-de-reservation.spec.ts`
 * éprouve CE QUI est écrit ; elle ne dit rien de l'ENDROIT où ça l'est. Or tout
 * l'intérêt de la preuve tient à cet endroit : *une preuve écrite en best effort
 * est une preuve qu'on découvre absente le jour où elle sert* (D54).
 *
 * Cette fiche est donc un **filet à mailles larges** : elle lit la source, ne
 * pilote rien, et vérifie une propriété syntaxique — plus faible qu'un
 * comportement mesuré, mais qui couvre **ce qui n'est pas encore écrit**. Même
 * famille que `d2-ecrivains-outbox.spec.ts`, et pour la même raison.
 *
 * ⚠️ **Aucun découpage par `indexOf` sur une ancre ambiguë** : on compare des
 * POSITIONS, parce qu'une ancre mal choisie a coûté trois erreurs en deux lots
 * (#774, #775). Les trois ancres utilisées sont uniques, et une fiche le vérifie
 * **avant** de s'en servir.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SERVICE = resolve(__dirname, "../..");
const CREATION = join(SERVICE, "src/services/deal-request.service.ts");

const source = (): string => readFileSync(CREATION, "utf8");

/** Dépouille les commentaires — un balayage qui lit ses propres explications rougit sur lui-même. */

describe("① les ancres sont uniques — on le vérifie AVANT de s'en servir", () => {
  it.each([
    "prisma.$transaction(async (tx) => {",
    "tx.booking.create(",
    "tx.consentLog.createMany(",
    "tx.outboxEvent.create(",
  ])("« %s » n'apparaît qu'une fois", (ancre) => {
    expect(sansCommentaires(source()).split(ancre)).toHaveLength(2);
  });
});

describe("② la preuve est écrite DANS la transaction de la réservation", () => {
  it("après la création du Booking, et avant la fin de la transaction", () => {
    /**
     * L'ordre compte : `bookingId` n'existe qu'une fois le `Booking` créé. Et
     * l'écriture doit précéder l'outbox, qui est le dernier geste de la
     * transaction — si elle passait APRÈS, elle serait hors du bloc.
     */
    const s = sansCommentaires(source());
    const debutTransaction = s.indexOf("prisma.$transaction(async (tx) => {");
    const creationBooking = s.indexOf("tx.booking.create(");
    const consentement = s.indexOf("tx.consentLog.createMany(");
    const outbox = s.indexOf("tx.outboxEvent.create(");

    expect(debutTransaction).toBeGreaterThan(-1);
    expect(creationBooking).toBeGreaterThan(debutTransaction);
    expect(consentement).toBeGreaterThan(creationBooking);
    expect(outbox).toBeGreaterThan(consentement);
  });

  it("elle passe par `tx`, jamais par le client global", () => {
    /**
     * **Le défaut que cette ligne attrape vaut la fiche entière** : `prisma.
     * consentLog.create(...)` compilerait, passerait tous les tests métier, et
     * écrirait la preuve HORS de la transaction. Une annulation de la
     * réservation laisserait alors une preuve orpheline — ou l'inverse.
     */
    expect(sansCommentaires(source())).not.toMatch(/\bprisma\.consentLog\b/);
  });
});

describe("③ aucun autre endroit du service n'écrit un consentement hors transaction", () => {
  /** Les sources de production de deal-service (ni fiches, ni scripts). */
  function sources(): { chemin: string; code: string }[] {
    const trouvees: { chemin: string; code: string }[] = [];
    const parcourir = (dossier: string): void => {
      for (const entree of readdirSync(dossier)) {
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) {
          if (entree === "node_modules" || entree === "dist") continue;
          parcourir(complet);
          continue;
        }
        if (!entree.endsWith(".ts") || entree.endsWith(".spec.ts")) continue;
        trouvees.push({ chemin: complet, code: sansCommentaires(readFileSync(complet, "utf8")) });
      }
    };
    parcourir(join(SERVICE, "src"));
    return trouvees;
  }

  it("le balayage VOIT les sources — contre-mesure du compte", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(sources().length).toBeGreaterThanOrEqual(30);
  });

  it("aucun `prisma.consentLog` nulle part", () => {
    const fautifs = sources()
      .filter((f) => /\bprisma\.consentLog\b/.test(f.code))
      .map((f) => f.chemin.slice(SERVICE.length + 1));
    expect(fautifs).toEqual([]);
  });

  it("et aucune LECTURE de consentement ne filtre `bookingId` sur `null`", () => {
    /**
     * `bookingId` est FACULTATIF : les lignes de l'inscription et des cookies
     * n'en portent pas. Sur Mongo un champ absent n'est rattrapé par aucun
     * filtre, `not` compris. Les seules lectures admises sont donc des égalités
     * sur une valeur présente.
     *
     * ⚠️ **Le premier jet de cette fiche était un FAUX POSITIF, et c'est le
     * sixième du mois dans ce dépôt.** Il cherchait `bookingId: null` dans tout
     * le service et rougissait sur `ops-notify.service.ts`, où ces deux lignes
     * sont des **ÉCRITURES** de `Notification.bookingId` à `null` — c'est-à-dire
     * exactement la bonne pratique maison (« les writers doivent écrire `null`
     * explicitement »). *On vise un USAGE, jamais une orthographe* : la garde ne
     * regarde donc que ce qui entoure un `consentLog`.
     */
    const fautifs = sources()
      .filter((f) => {
        for (const trouve of f.code.matchAll(/consentLog\.(find\w*|count|aggregate)/g)) {
          const apres = f.code.slice(trouve.index ?? 0, (trouve.index ?? 0) + 400);
          if (/bookingId:\s*(null|\{\s*isSet)/.test(apres)) return true;
        }
        return false;
      })
      .map((f) => f.chemin.slice(SERVICE.length + 1));
    expect(fautifs).toEqual([]);
  });

  it("et la garde ci-dessus n'est pas vide de sens — contre-essai", () => {
    /**
     * Aucune lecture de `ConsentLog` n'existe encore dans ce service : la garde
     * précédente est donc verte **parce qu'il n'y a rien à voir**, ce qui est le
     * pire motif d'être vert. Ce contre-essai prouve qu'elle VERRAIT le défaut
     * le jour où une lecture arrive. *Une absence conclue sans contre-mesure est
     * une absence de mesure.*
     */
    const faux = `const l = await prisma.consentLog.findMany({ where: { bookingId: null } });`;
    const detecte = (() => {
      for (const trouve of faux.matchAll(/consentLog\.(find\w*|count|aggregate)/g)) {
        const apres = faux.slice(trouve.index ?? 0, (trouve.index ?? 0) + 400);
        if (/bookingId:\s*(null|\{\s*isSet)/.test(apres)) return true;
      }
      return false;
    })();
    expect(detecte).toBe(true);
  });
});

describe("④ le refus arrive AVANT l'argent", () => {
  it("la garde de version précède la récupération de l'autorisation", () => {
    /**
     * *On ne demande pas une empreinte bancaire pour un refus déjà acquis*
     * (forme de D341 1J). Refuser après l'autorisation obligerait à la libérer,
     * c'est-à-dire à défaire un geste d'argent pour un défaut de document.
     */
    const s = sansCommentaires(source());
    const garde = s.indexOf("documentsPerimes(");
    const argent = s.indexOf("provider.retrieve(");
    expect(garde).toBeGreaterThan(-1);
    expect(argent).toBeGreaterThan(garde);
  });
});

describe("⑤ la preuve du VOYAGEUR est écrite dans la transaction d'acceptation — R41.6 ⑥ (D344)", () => {
  const ACCEPTATION = join(SERVICE, "src/services/deal-lifecycle.service.ts");
  const acceptation = (): string => sansCommentaires(readFileSync(ACCEPTATION, "utf8"));

  it("les ancres sont uniques — on le vérifie AVANT de s'en servir", () => {
    const s = acceptation();
    for (const ancre of [
      "documentsPerimesVoyageur(",
      "lignesDeConsentementVoyageur(",
      "provider.capture(",
      "within: async (tx) => {",
    ]) {
      expect(s.split(ancre)).toHaveLength(2);
    }
  });

  it("le refus arrive AVANT la capture — on ne rembourse pas pour un défaut de document", () => {
    /**
     * Refuser après la capture obligerait à défaire un geste d'argent pour une
     * version de document. *On ne demande pas une empreinte bancaire pour un
     * refus déjà acquis.*
     */
    const s = acceptation();
    expect(s.indexOf("documentsPerimesVoyageur(")).toBeGreaterThan(-1);
    expect(s.indexOf("provider.capture(")).toBeGreaterThan(
      s.indexOf("documentsPerimesVoyageur(")
    );
  });

  it("l'écriture passe par le crochet `within`, donc par le `tx` de la transition", () => {
    /**
     * `applyBookingTransition` ouvre la transaction et passe son `tx` à
     * `within` : l'écriture y est donc atomique avec le passage PENDING →
     * ACCEPTED. Le crochet existait déjà (dossier `Dispute`, B4/D51) — *il ne
     * manquait que l'écriture.*
     */
    const s = acceptation();
    const crochet = s.indexOf("within: async (tx) => {");
    const ecriture = s.indexOf("tx.consentLog.createMany(");
    expect(crochet).toBeGreaterThan(-1);
    expect(ecriture).toBeGreaterThan(crochet);
    expect(s).not.toMatch(/\bprisma\.consentLog\b/);
  });

  it("et le paramètre n'est plus souligné — un champ exigé et ignoré est une formalité", () => {
    /**
     * `_input: AcceptDealRequest` : le souligné disait « délibérément
     * inutilisé », alors que le contrat exigeait ce champ depuis le 31/08/2026.
     * *Un champ exigé et ignoré n'est pas une garantie, c'est une formalité.*
     */
    expect(acceptation()).not.toContain("_input: AcceptDealRequest");
    expect(acceptation()).toContain("input: AcceptDealRequest");
  });
});
