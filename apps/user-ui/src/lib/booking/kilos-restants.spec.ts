/**
 * kilos-restants.spec.ts — où vit le compteur, et ce que dit le champ (R41.3)
 * ============================================================================
 * Le **calcul** est éprouvé par `capacite-restante.spec.ts`, qui teste la règle
 * pure. Ce fichier garde ce qu'une règle pure ne peut pas garder : **où le
 * nombre est affiché**, **ce que le champ dit à sa place**, et **la fraîcheur
 * demandée par le seul écran qui en a besoin**.
 *
 * ── CE QUE CE FICHIER NE PRÉTEND PAS ────────────────────────────────────────
 * Il lit du TEXTE. *Une fiche de source dit ce que le code DEMANDE, jamais ce
 * que la plateforme FAIT* — le rendu se joue au cahier (`WEB-RSV-R41-3`).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const RACINE = resolve(__dirname, "../../../../..");
const lire = (relatif: string): string => readFileSync(resolve(RACINE, relatif), "utf8");

const SITE = "apps/user-ui/src/components/booking/steps/StepParcel.tsx";
const TELEPHONE = "apps/mobile/src/app/booking/parcel.tsx";
const HOOK = "apps/user-ui/src/hooks/usePublicTrip.ts";
const CLIENT = "apps/user-ui/src/app/[locale]/trips/[tripId]/book/BookingClient.tsx";

function sansCommentaires(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/^\s*\/\/[^\n]*/gm, "");
}

/** Les ARGUMENTS d'un appel, parenthèses imbriquées comprises. */
function argumentsDe(source: string, appel: string): string {
  const debut = source.indexOf(appel);
  if (debut === -1) return "";
  let profondeur = 0;
  for (let i = debut + appel.length - 1; i < source.length; i += 1) {
    if (source[i] === "(") profondeur += 1;
    else if (source[i] === ")") {
      profondeur -= 1;
      if (profondeur === 0) return source.slice(debut + appel.length, i);
    }
  }
  return "";
}

describe("R41.3 — le compteur a changé de place, pas de nature", () => {
  it.each([
    ["site", SITE],
    ["téléphone", TELEPHONE],
  ])("① %s calcule la place par la RÈGLE PARTAGÉE, et avec le poids FACTURÉ", (_nom, chemin) => {
    const source = sansCommentaires(lire(chemin));
    expect(source).toMatch(/from ['"]@\/lib\/capacite-restante['"]/);
    expect(source).toContain("placeAnnoncee(");

    // **LE POINT DE LA FICHE.** La demande proposait de soustraire le poids
    // SAISI ; la capacité se décompte sur le poids FACTURÉ (D81). Un colis
    // « demi-valise » d'1 kg réserve 6 kg — soustraire le saisi annoncerait plus
    // de place qu'il n'en reste.
    expect(argumentsDe(source, "placeAnnoncee(")).toMatch(/capacityUsedKg/);
  });

  it.each([
    ["site", SITE],
    ["téléphone", TELEPHONE],
  ])("② %s ne recalcule plus la place à la main", (_nom, chemin) => {
    // Le calcul vivait en DOUBLE, écrit à la main des deux côtés :
    // `Math.max(0, Math.round((remainingKg - capacityUsedKg) * 10) / 10)`.
    // *Deux copies d'un même arrondi sont deux arrondis.*
    const source = sansCommentaires(lire(chemin));
    expect(source).not.toMatch(/Math\.round\(\s*\(\s*(?:trip\.)?remainingKg\s*-/);
  });

  it.each([
    ["site", SITE],
    ["téléphone", TELEPHONE],
  ])("③ %s dit « Kg à envoyer » sous le libellé du poids, et non le compteur", (_nom, chemin) => {
    const source = sansCommentaires(lire(chemin));
    expect(source).toMatch(/\.toSend['"`]\)/);
  });

  it("④ et le compteur se lit à côté du TITRE de la carte, des deux côtés", () => {
    // On vise la PROXIMITÉ dans la source : le compteur doit apparaître dans la
    // même région que le titre de la carte, pas trois cents lignes plus bas.
    for (const [chemin, cleTitre] of [
      [SITE, 'step1.parcelCard.title'],
      [TELEPHONE, "parcel.cardTitle"],
    ] as const) {
      const source = sansCommentaires(lire(chemin));
      const iTitre = source.indexOf(cleTitre);
      expect(iTitre).toBeGreaterThan(-1);
      const region = source.slice(iTitre, iTitre + 700);
      expect(region).toContain("capacityLeft");
      expect(region).toContain("placeRestante");
    }
  });

  it("⑤ les deux fronts distinguent « ça a baissé » de « ça te concerne »", () => {
    // *Un message qui ne distingue pas les deux apprend à ne plus le lire.*
    for (const chemin of [SITE, TELEPHONE]) {
      const source = sansCommentaires(lire(chemin));
      expect(source).toContain("changementDeCapacite(");
      expect(source).toContain("capacityDropped");
      expect(source).toContain("capacityDroppedBlocking");
      expect(source).toMatch(/changement\.neTientPlus/);
    }
  });

  it("⑥ les quatre libellés existent dans les DEUX langues, des DEUX côtés", () => {
    // Une clé absente fait lire le CHEMIN de la clé à l'Expéditeur (D83) — et ni
    // `tsc`, ni le contrôle i18n de la CI (il compare FR et EN entre EUX) ne le
    // voient. On compare les deux LISTES, jamais leurs tailles (D164).
    const attendus = ["toSend", "capacityLeft", "capacityDropped", "capacityDroppedBlocking"] as const;
    for (const locale of ["fr", "en"] as const) {
      const site = JSON.parse(lire(`apps/user-ui/messages/${locale}/booking.json`)).step1.parcelCard;
      const natif = JSON.parse(lire(`apps/mobile/messages/${locale}/booking.json`)).parcel;
      for (const cle of attendus) {
        expect(typeof site[cle]).toBe("string");
        expect(typeof natif[cle]).toBe("string");
      }
    }
  });

  it("⑦ le compteur ne dit plus « sur ce trajet » : à côté du titre, c'est redondant", () => {
    for (const locale of ["fr", "en"] as const) {
      const site = JSON.parse(lire(`apps/user-ui/messages/${locale}/booking.json`)).step1.parcelCard;
      expect(site.capacityLeft).not.toMatch(/sur ce trajet|on this trip/);
    }
  });
});

describe("R41.3 — la fraîcheur est demandée par celui qui en a besoin", () => {
  it("① le hook expose un MOTIF, pas un nombre", () => {
    // *Les rôles se lisent dans les usages ; un nombre nu invite à inventer le
    // nombre voisin* (D185). L'appelant dit pourquoi, pas combien.
    const hook = sansCommentaires(lire(HOOK));
    expect(hook).toContain("surveillerLaCapacite");
    expect(hook).toContain("refetchOnWindowFocus");
  });

  it("② et SEUL le tunnel la demande — les autres écrans gardent leur cache", () => {
    // Abaisser la fraîcheur pour les trois appelants ferait re-demander le
    // trajet à chaque retour d'onglet sur une fiche publique, pour rien.
    expect(sansCommentaires(lire(CLIENT))).toContain("surveillerLaCapacite: true");

    const autres = ["apps/user-ui/src/app/[locale]/trips/[tripId]/TripDetailClient.tsx", "apps/user-ui/src/components/booking/useBookingExit.ts"];
    const demandeurs = autres.filter((f) => sansCommentaires(lire(f)).includes("surveillerLaCapacite"));
    expect(demandeurs).toEqual([]);
  });

  it("③ aucun MINUTEUR n'est posé : l'instant qui compte est l'envoi", () => {
    // La demande proposait « rafraîchie régulièrement ». Le serveur revérifie
    // atomiquement à l'envoi (CAP-01) : un sondage ajoute du trafic sans rien
    // garantir de plus. On vise l'USAGE, pas le mot.
    const hook = sansCommentaires(lire(HOOK));
    expect(hook).not.toContain("refetchInterval");
    expect(hook).not.toMatch(/setInterval/);
  });
});
