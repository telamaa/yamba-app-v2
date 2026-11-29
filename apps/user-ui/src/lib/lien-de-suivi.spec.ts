/**
 * lien-de-suivi.spec.ts — le site cesse de fabriquer l'hôte du lien public (D137).
 * =================================================================================
 * `window.location.origin` était juste par ACCIDENT : la page qui partage est
 * servie par l'hôte qui rend `/track/:token`. Juste, donc, sauf quand
 * l'Expéditeur travaille en local — le lien partagé vaut alors
 * `http://localhost:3000/track/…`, c'est-à-dire **rien** pour le destinataire.
 *
 * Ces fiches tiennent aussi le drapeau servi (D137 2A) et la phrase du code qui
 * ne présume plus le genre du destinataire (D137 4A).
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const SITE = resolve(__dirname, "../..");
const lire = (chemin: string) => readFileSync(join(SITE, chemin), "utf8");

const CARTE = "src/components/booking/booking-tracker/shared/BookingTrackingLinkCard.tsx";
const API = "src/components/booking/booking-tracker/booking-tracker.api.ts";

describe("D137 ① — l'hôte vient du serveur, jamais de l'onglet", () => {
  it("la carte lit `url`", () => {
    expect(lire(CARTE)).toContain("url: r.url");
  });

  it("`window.location.origin` a disparu de la carte", () => {
    expect(lire(CARTE)).not.toContain("window.location.origin");
  });

  it("et le DTO déclare `url` à côté de `path`", () => {
    // `path` reste servi (D69 l'a toujours rendu) : on ne casse pas un contrat
    // pour corriger un usage.
    const api = lire(API);
    expect(api).toContain("url: string");
    expect(api).toContain("path: string");
  });

  it("aucun hôte en dur n'a remplacé l'origine", () => {
    expect(lire(CARTE)).not.toMatch(/https?:\/\/[^\s'"`]*yamba\.(com|app)/);
  });
});

describe("D137 ② — le droit de partager est lu, pas déduit", () => {
  it("la carte ne se monte que si le serveur l'autorise", () => {
    const code = lire(CARTE);
    expect(code).toContain("booking.canShareTracking");
    expect(code).toContain("if (!partageAutorise) return null");
  });

  it("un DTO sans le champ ne retire pas la fonction", () => {
    // Un champ neuf ne doit pas faire disparaître un geste le temps d'un
    // déploiement : l'absence vaut « autorisé », et la carte n'était montée
    // que dans des états où le serveur dit oui.
    expect(lire(CARTE)).toContain("booking.canShareTracking ?? true");
  });

  it("le garde est posé APRÈS les hooks", () => {
    const code = lire(CARTE);
    expect(code.indexOf("useState")).toBeLessThan(code.indexOf("if (!partageAutorise)"));
  });
});

describe("D137 ④ — la consigne du code ne présume plus le genre du destinataire", () => {
  const dico = (langue: "fr" | "en") =>
    JSON.parse(lire(`messages/${langue}/bookingTracker.json`)) as Record<string, any>;

  it.each(["fr", "en"] as const)("%s : la phrase nomme la personne, pas son genre", (langue) => {
    const phrase = dico(langue).pickedUp.code.confidentialHint as string;
    expect(phrase).not.toMatch(/\bc'est elle\b|\bshe is\b|\bhe is\b|\bc'est lui\b/i);
    expect(phrase).toMatch(/\{recipientFirstName\}/);
  });

  it("et elle dit toujours le risque réel : jamais au Voyageur", () => {
    expect(dico("fr").pickedUp.code.confidentialHint).toMatch(/jamais à \{carrierFirstName\}/);
    expect(dico("en").pickedUp.code.confidentialHint).toMatch(/never to \{carrierFirstName\}/);
  });
});

describe("D138 — couper le lien, côté site", () => {
  const dico = (langue: "fr" | "en") =>
    (JSON.parse(lire(`messages/${langue}/bookingTracker.json`)) as Record<string, any>).trackingLink;

  it("le geste n'apparaît que s'il y a un lien actif", () => {
    const code = lire(CARTE);
    expect(code).toContain("booking.trackingLinkIssuedAt");
    expect(code).toContain("{lienActifDepuis && (");
  });

  it("la confirmation est en DEUX TEMPS, dans le bloc", () => {
    // D138 3A — le téléphone ouvre l'alerte native (D131 4A : le dépliement
    // poussait les cartes pendant que le pouce visait) ; ici la raison ne
    // s'applique pas. Une règle se rejoue avec son motif, pas sa conclusion.
    const code = lire(CARTE);
    expect(code).toContain("confirmeLaCoupure");
    expect(code).toContain('t("cutCancel")');
  });

  it("couper passe par DELETE, et le lien en mémoire meurt avec", () => {
    const code = lire(CARTE);
    expect(code).toContain("revokeTrackingLink(booking.id)");
    expect(code).toContain("setLink(null)");
    expect(lire(API)).toContain("apiClient.delete");
  });

  it("l'écran RELIT au lieu de deviner le nouvel état", () => {
    expect(lire(CARTE)).toContain("router.refresh()");
  });

  it.each(["fr", "en"] as const)("%s : la phrase d'état n'affirme que le vrai", (langue) => {
    const phrase = dico(langue).active as string;
    expect(phrase).toMatch(/\{date\}/);
    expect(phrase).not.toMatch(/envoyé|partagé|sent|shared/i);
  });

  it("la date est écrite dans la langue du lecteur (D108)", () => {
    const code = lire(CARTE);
    expect(code).toContain("Intl.DateTimeFormat");
    expect(code).not.toContain('toLocaleDateString("fr-FR")');
  });
});
