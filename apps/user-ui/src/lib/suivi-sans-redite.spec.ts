import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

/**
 * D135 — le suivi montre, il ne se ré-explique pas.
 *
 * Cette fiche ne mesure ni une longueur ni une couverture : elle **compte les
 * chaînes du parcours qui énoncent la même règle**. C'est le motif du
 * recensement (A224 lot 5, D131) appliqué à la COPIE — la seule forme qui
 * empêche la dix-huitième répétition d'apparaître, parce qu'une relecture ne
 * voit jamais qu'un écran à la fois.
 *
 * Mesure du 29/11, AVANT ce lot : la règle des trois jours de vérification
 * était écrite dans **17 chaînes** du suivi web, contre 2 côté téléphone.
 */
const RACINE = join(__dirname, "../../../..");
const lire = (chemin: string) => readFileSync(join(RACINE, chemin), "utf-8");
const dictionnaire = (chemin: string) => JSON.parse(lire(chemin)) as Record<string, unknown>;

/** Toutes les chaînes d'un dictionnaire, avec leur chemin. */
function chaines(objet: unknown, prefixe = ""): { cle: string; texte: string }[] {
  if (typeof objet === "string") return [{ cle: prefixe, texte: objet }];
  if (objet === null || typeof objet !== "object") return [];
  return Object.entries(objet as Record<string, unknown>).flatMap(([k, v]) =>
    chaines(v, prefixe ? `${prefixe}.${k}` : k)
  );
}

/**
 * Les règles qui ont le droit d'être dites, et COMBIEN de fois.
 *
 * Un plafond se justifie : au-delà, ce ne sont plus des rappels mais des
 * occasions de se contredire le jour où la règle change.
 */
/**
 * Les ÉCRANS qui ne sont pas le suivi, et qui vivent dans le même dictionnaire.
 *
 * Premier jet de cette fiche : elle comptait tout le namespace et accusait
 * quatre chaînes parfaitement justes — le formulaire de signalement et la page
 * publique de suivi, lue par le DESTINATAIRE, qui n'a aucun des écrans du
 * suivi sous les yeux. **On compte par ÉCRAN, jamais par fichier de
 * traduction** : dixième fois ce mois-ci qu'un critère vise trop large.
 */
const AUTRES_ECRANS: ReadonlyArray<{ prefixe: string; raison: string }> = [
  {
    prefixe: "report.",
    raison: "Le formulaire de signalement est un écran à part : il n'a rien du suivi à l'écran, il doit donc se suffire.",
  },
  {
    prefixe: "senderTracking.",
    raison: "La page publique de suivi est lue par le DESTINATAIRE, qui n'a ni compte ni accès au suivi de l'Expéditeur : elle redit ce qu'il faut.",
  },
];

const PLAFONDS: ReadonlyArray<{
  regle: string;
  motif: RegExp;
  plafond: number;
  raison: string;
}> = [
  {
    regle: "le délai de vérification",
    motif: /3\s*jours|J\+4|trois jours/i,
    plafond: 1,
    raison:
      "Une seule fois, dans le bloc paiement — c'est là que le délai se décide. La barre de versement, elle, l'AFFICHE en compte à rebours : un nombre qui tourne n'est pas une phrase qui se répète.",
  },
  {
    regle: "« transmets le code »",
    motif: /transmets|transmettre/i,
    plafond: 3,
    raison:
      "Le titre de l'état, l'étiquette de la carte du code et le message pré-rempli du partage — trois surfaces différentes, pas trois redites : la dernière est le texte ENVOYÉ, pas une consigne.",
  },
];

describe("D135 — le suivi web ne redit pas la même règle", () => {
  const suivi = () =>
    chaines(dictionnaire("apps/user-ui/messages/fr/bookingTracker.json")).filter(
      (c) => !AUTRES_ECRANS.some((e) => c.cle.startsWith(e.prefixe))
    );

  it("la sonde lit bien tout le parcours, et chaque écran écarté a sa raison", () => {
    expect(suivi().length).toBeGreaterThan(150);
    for (const ecran of AUTRES_ECRANS) {
      expect(ecran.raison.length).toBeGreaterThan(20);
    }
  });

  it.each(PLAFONDS.map((p) => [p.regle, p] as const))(
    "%s ne dépasse pas son plafond",
    (_regle, regle) => {
      const dites = suivi().filter((c) => regle.motif.test(c.texte));
      expect(regle.raison.length).toBeGreaterThan(20);
      // Le message d'échec NOMME les chaînes fautives : on sait quoi couper.
      expect(dites.length <= regle.plafond ? [] : dites.map((d) => d.cle)).toEqual([]);
    }
  );
});

describe("D135 — les trois encadrés d'explication ont disparu", () => {
  it("aucune vue ne monte de liste d'explication en bas de page", () => {
    // Un encadré qui ré-explique est le symptôme d'un écran qui ne se fait pas
    // confiance : s'il faut réexpliquer ce qu'on vient de montrer, c'est le
    // HAUT qu'il faut clarifier.
    for (const mort of [
      "apps/user-ui/src/components/booking/booking-tracker/shared/BookingTipList.tsx",
      "apps/user-ui/src/components/booking/booking-tracker/views/accepted/BookingNextStepsTip.tsx",
    ]) {
      expect(existsSync(join(RACINE, mort))).toBe(false);
    }
  });

  it("et leurs clés ne traînent pas dans les dictionnaires", () => {
    // Une clé sans usage est du texte mort (D125 2A) : ici elle serait pire,
    // elle rappellerait un écran qu'on vient de retirer.
    for (const langue of ["fr", "en"]) {
      const cles = suiviCles(langue);
      for (const morte of ["nextSteps", "pickedUp.nextSteps", "delivered.howItWorks"]) {
        expect(cles.filter((c) => c.startsWith(`${morte}.`))).toEqual([]);
      }
    }
  });

  function suiviCles(langue: string): string[] {
    return chaines(dictionnaire(`apps/user-ui/messages/${langue}/bookingTracker.json`)).map((c) => c.cle);
  }
});

describe("D135 — un seul bloc de partage, et une carte du code qui ne se contredit pas", () => {
  const partage = () =>
    lire("apps/user-ui/src/components/booking/booking-tracker/views/picked-up/BookingShareCode.tsx");

  it("le lien de suivi vit DANS le bloc de partage", () => {
    expect(partage()).toContain("<BookingTrackingLinkCard");
    expect(partage()).toContain("sansCadre");
  });

  it("et il n'est plus monté à part sur les états qui ont un code", () => {
    for (const vue of ["picked-up/BookingPickedUpDesktop", "picked-up/BookingPickedUpMobile"]) {
      const code = lire(`apps/user-ui/src/components/booking/booking-tracker/views/${vue}.tsx`);
      expect(code).not.toContain("<BookingTrackingLinkCard");
    }
  });

  it("la carte du code dit à QUI donner le code, pas « garde-le »", () => {
    const fr = dictionnaire("apps/user-ui/messages/fr/bookingTracker.json") as {
      pickedUp: { code: { confidentialHint: string } };
    };
    const texte = fr.pickedUp.code.confidentialHint;
    expect(texte).toContain("{recipientFirstName}");
    expect(texte).toContain("{carrierFirstName}");
    // « Garde ce code confidentiel » juste au-dessus d'un bloc qui demande de
    // l'envoyer par WhatsApp : la phrase disait l'inverse de l'écran.
    expect(texte).not.toMatch(/confidentiel/i);
  });
});

describe("D135 — « Signaler » a une place, et elle ne bouge pas", () => {
  it("le lien vit dans la colonne de droite, à tous les états du transit", () => {
    for (const vue of ["picked-up/BookingPickedUpDesktop", "in-transit/BookingInTransitDesktop"]) {
      const code = lire(`apps/user-ui/src/components/booking/booking-tracker/views/${vue}.tsx`);
      const aside = code.indexOf("<aside");
      const lien = code.indexOf("<DisputeInTransitLink");
      expect(aside).toBeGreaterThan(0);
      expect(lien).toBeGreaterThan(aside); // il est DANS la colonne, pas avant
    }
  });
});
