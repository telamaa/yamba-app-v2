import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { canReceiveEmail, reachableRecipientWhere } from "@packages/email";
import { sansCommentaires } from "@packages/source/sans-commentaires";

describe("canReceiveEmail — la règle unique du destinataire joignable (D35 4A, ANO-ADM-10 / 11)", () => {
  it("un compte actif avec une adresse : oui", () => {
    expect(canReceiveEmail({ email: "a@b.test", isDeleted: false, emailSuppressedAt: null })).toBe(true);
    expect(canReceiveEmail({ email: "a@b.test" })).toBe(true); // champs absents (documents anciens)
  });

  it("adresse sur la liste de suppression, compte effacé, adresse vide : non", () => {
    expect(canReceiveEmail({ email: "a@b.test", emailSuppressedAt: new Date() })).toBe(false);
    expect(canReceiveEmail({ email: "a@b.test", emailSuppressedAt: "2026-09-14T08:00:00.000Z" })).toBe(false);
    expect(canReceiveEmail({ email: "a@b.test", isDeleted: true })).toBe(false);
    expect(canReceiveEmail({ email: "  " })).toBe(false);
    expect(canReceiveEmail(null)).toBe(false);
  });

  it("le fragment Prisma voit aussi le champ ABSENT (piège Mongo)", () => {
    expect(reachableRecipientWhere()).toEqual({ isDeleted: false, OR: [{ emailSuppressedAt: null }, { emailSuppressedAt: { isSet: false } }] });
  });

  /**
   * **D224 — LE LIBELLÉ A QUITTÉ LE PAQUET, SA GARDE L'A SUIVI.**
   *
   * `suppressionReasonLabel` vivait ici « pour la fiche admin » ; mesuré,
   * `admin-ui` n'importe AUCUN `@packages`, et ce paquet tire `ejs` et
   * `nodemailer`. Le front garde donc sa propre table — c'est du vocabulaire
   * d'administration, à sa place.
   *
   * **Mais le vrai risque reste** : `SuppressionReason` est une union FERMÉE,
   * et rien ne liait le front à elle. Ajouter un troisième motif compilerait
   * partout et afficherait « motif non renseigné » à l'administrateur — le
   * défaut que D83 a nommé pour les clés calculées.
   *
   * La fiche lit les deux côtés avec `readFileSync`, **jamais par un import**
   * (D93) : importer du code du site depuis un service couplerait deux
   * contrôles de CI. C'est le motif de `pricing-example`, `search-facets` et
   * `parcel-weight`.
   */
  it("la table du front couvre l'union FERMÉE des motifs de suppression", () => {
    const RACINE = resolve(__dirname, "../../../..");

    const contrat = sansCommentaires(readFileSync(resolve(RACINE, "packages/libs/email/src/webhook.ts"), "utf8"));
    const union = /export type SuppressionReason\s*=([^;]+);/.exec(contrat);
    expect(union).not.toBeNull();
    const motifs = [...(union as RegExpExecArray)[1].matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]);
    expect(motifs.length).toBeGreaterThanOrEqual(2);

    const front = sansCommentaires(
      readFileSync(resolve(RACINE, "apps/admin-ui/src/components/UserFileView.tsx"), "utf8")
    );
    const table = /SUPPRESSION_REASON_LABEL[^=]*=\s*\{([^}]*)\}/.exec(front);
    expect(table).not.toBeNull();
    const nommes = [...(table as RegExpExecArray)[1].matchAll(/([A-Z_]+)\s*:/g)].map((m) => m[1]);

    // Dans les DEUX sens : un motif du contrat que le front ne nomme pas
    // s'afficherait « motif non renseigné » ; un motif du front qui n'existe
    // plus au contrat est une ligne morte.
    expect(nommes.sort()).toEqual([...motifs].sort());
  });

  it("et un motif inconnu n'est jamais présenté comme un rebond dur", () => {
    // Le repli du front reste explicite : le serveur peut servir `"UNKNOWN"`
    // (`admin-users.service.ts`, `?? "UNKNOWN"`), et un identifiant technique
    // ne se montre pas à l'administrateur (D83).
    const front = readFileSync(
      resolve(__dirname, "../../../..", "apps/admin-ui/src/components/UserFileView.tsx"),
      "utf8"
    );
    expect(front).toContain('?? "motif non renseigné"');
  });
});
