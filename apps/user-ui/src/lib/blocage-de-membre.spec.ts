import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

import {
  BLOCAGE_DEMANDE_CONFIRMATION,
  CE_QUE_LE_BLOCAGE_FAIT,
  CE_QUE_LE_BLOCAGE_NE_FAIT_PAS,
  CLE_DE_LA_LISTE_VIDE,
  CLE_DU_MOTIF_DE_RESERVATION_RETIREE,
  DEBLOCAGE_DEMANDE_CONFIRMATION,
  cleDeLaConsequence,
  consequencesDuBlocage,
  gesteDeBlocage,
  ordonnerLesBlocages,
  pageDuMembreLisible,
  relationDeBlocage,
  discussionProposable,
  reservationProposable,
  signalementProposable,
} from "@/lib/blocage-de-membre";

/**
 * blocage-de-membre.spec.ts — « ne plus faire affaire », côté SITE (D245)
 * ========================================================================
 * Le module est dupliqué à l'octet avec le téléphone, et une fiche du
 * téléphone le vérifie. **Cette fiche-ci n'est donc pas une redite** : *une
 * comparaison d'octets garde l'ÉGALITÉ de deux fichiers, jamais le
 * comportement d'une règle* (A224) — une règle fausse des deux côtés reste
 * verte sous la seule comparaison.
 *
 * Elle garde en plus ce que le téléphone ne peut pas voir : les trois endroits
 * du SITE qui doivent consommer la règle, dont **la double interface**, où une
 * règle écrite dans un seul des deux arbres ne protège que la moitié des
 * lecteurs (défaut D93, payé 27 jours sur `HeaderSkeleton`).
 */
const WEB = resolve(__dirname, "../..");
const RACINE = resolve(WEB, "../..");
const lire = (p: string) => readFileSync(p, "utf8");

/**
 * Le code SEUL : sans commentaires, et **sans les lignes d'`import`**.
 *
 * Le premier jet de ce fichier demandait seulement que le code CONTIENNE
 * `reservationProposable`. Un contre-essai l'a pris en faute : remplacer
 * l'appel par `true ?` laisse la ligne d'import, donc la fiche restait verte
 * pendant que la barre téléphone-web cessait d'appliquer BLO-07.
 *
 * *On vise un USAGE, jamais une orthographe* — sixième fois ce mois-ci dans ce
 * dépôt, et la première où le piège était dans ma propre garde.
 */
function codeSeul(chemin: string): string {
  return lire(chemin)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/^\s*import[\s\S]*?;\s*$/gm, "");
}

/** Un APPEL de la fonction, pas une mention de son nom. */
function appelle(code: string, fonction: string): boolean {
  return new RegExp(`\\b${fonction}\\s*\\(`).test(code);
}

describe("ce que l'interface a le droit de savoir", () => {
  it("un visiteur n'a pas de relation : `blockedByMe` vaut null", () => {
    expect(relationDeBlocage({ estSonProfil: false, bloqueParMoi: null })).toBe("inconnue");
  });

  it("son propre profil l'emporte, même sur une donnée abîmée", () => {
    expect(relationDeBlocage({ estSonProfil: true, bloqueParMoi: true })).toBe("soi-meme");
  });

  it("`false` n'est PAS un état de blocage", () => {
    expect(relationDeBlocage({ estSonProfil: false, bloqueParMoi: false })).toBe("inconnue");
    expect(relationDeBlocage({ estSonProfil: false, bloqueParMoi: true })).toBe("bloque-par-moi");
  });
});

describe("le geste n'est proposé que là où le serveur l'accepte", () => {
  it("jamais à un visiteur, jamais sur son propre profil", () => {
    expect(gesteDeBlocage({ connecte: false, relation: "inconnue" })).toBeNull();
    expect(gesteDeBlocage({ connecte: true, relation: "soi-meme" })).toBeNull();
    expect(signalementProposable({ connecte: false, relation: "inconnue" })).toBe(false);
    expect(signalementProposable({ connecte: true, relation: "soi-meme" })).toBe(false);
  });

  it("« bloquer » puis « débloquer », selon l'état", () => {
    expect(gesteDeBlocage({ connecte: true, relation: "inconnue" })).toBe("bloquer");
    expect(gesteDeBlocage({ connecte: true, relation: "bloque-par-moi" })).toBe("debloquer");
  });

  it("et signaler reste possible sur quelqu'un qu'on a déjà bloqué (BLO-05)", () => {
    expect(signalementProposable({ connecte: true, relation: "bloque-par-moi" })).toBe(true);
  });
});

describe("les deux moitiés des conséquences", () => {
  it("leur intersection est VIDE", () => {
    const faites = new Set<string>(CE_QUE_LE_BLOCAGE_FAIT);
    expect(CE_QUE_LE_BLOCAGE_NE_FAIT_PAS.filter((c) => faites.has(c))).toEqual([]);
  });

  it("aucune des deux n'est vide, et la livraison en cours y figure (BLO-01)", () => {
    const { faites, epargnees } = consequencesDuBlocage();
    expect(faites.length).toBeGreaterThan(0);
    expect(epargnees.length).toBeGreaterThan(0);
    expect(CE_QUE_LE_BLOCAGE_NE_FAIT_PAS).toContain("livraisonEnCoursPoursuivie");
  });

  it("bloquer confirme, débloquer non", () => {
    expect(BLOCAGE_DEMANDE_CONFIRMATION).toBe(true);
    expect(DEBLOCAGE_DEMANDE_CONFIRMATION).toBe(false);
  });
});

describe("BLO-07 — la page reste lisible, le geste disparaît", () => {
  it("la page est lisible dans les trois relations", () => {
    for (const r of ["inconnue", "soi-meme", "bloque-par-moi"] as const) {
      expect(pageDuMembreLisible(r)).toBe(true);
    }
  });

  /**
   * ⚠️ **« SOI-MÊME » EST PASSÉ DE `true` À `false` EN R56.4, SANS QU'AUCUN
   * COMPORTEMENT NE CHANGE.** Mesuré : les deux appelants de cette fonction lui
   * passent `estSonProfil: false` EN DUR — la page publique d'un trajet n'est
   * jamais servie à son propre Voyageur. La valeur était **inatteignable**, et
   * c'est pour cela qu'elle avait dérivé sans que rien ne le dise.
   *
   * Sa jumelle, elle, était ATTEIGNABLE sur ce cas : la page publique d'un
   * membre EST servie à ce membre, et `discussionProposable` y rendait `true` —
   * le téléphone, écrit en lisant le nom de la fonction, affichait « Discuter
   * avec <moi> » sur son propre profil. Le site n'en réchappait que par une
   * condition STRUCTURELLE écrite dans un autre fichier.
   *
   * *Un garde dont la correction dépend d'une condition écrite ailleurs n'est
   * pas un garde, c'est une coïncidence.*
   */
  it("la réservation disparaît quand J'AI bloqué — et sur son PROPRE profil", () => {
    expect(reservationProposable("bloque-par-moi")).toBe(false);
    expect(reservationProposable("soi-meme")).toBe(false);
    expect(reservationProposable("inconnue")).toBe(true);
  });

  /**
   * **R56.3 — LE MÊME RAISONNEMENT POUR LA DISCUSSION, PARCE QUE C'EST LE MÊME
   * GESTE.** Avant D338 il n'y avait rien à retirer : ouvrir un fil demandait un
   * deal, et le blocage refusait déjà le deal. **Le fil direct crée un second
   * geste vers quelqu'un**, donc un second endroit où le retrait doit se faire.
   */
  it("la discussion disparaît quand J'AI bloqué — et sur son PROPRE profil", () => {
    expect(discussionProposable("bloque-par-moi")).toBe(false);
    expect(discussionProposable("soi-meme")).toBe(false);
    expect(discussionProposable("inconnue")).toBe(true);
  });

  /**
   * ⚠️ **ET LES DEUX GESTES DISPARAISSENT ENSEMBLE, DANS LES TROIS RELATIONS.**
   * Cette fiche-ci est la seule qui empêche la divergence : deux fonctions au
   * même corps aujourd'hui se corrigent séparément demain, et *un produit où
   * l'on ne peut plus réserver mais où l'on peut encore écrire a une porte
   * dérobée*, pas une incohérence de style.
   */
  /**
   * ⚠️ **CETTE FICHE A ARBITRÉ R56.4, ET C'EST SON MEILLEUR MOMENT.** La
   * correction de `discussionProposable` sur « soi-même » la faisait rougir —
   * et la tentation était de desserrer le verrou pour la faire passer. *Un
   * verrou qu'on desserre pour faire passer une correction est un verrou qu'on
   * supprime.* On a donc aligné la DOCTRINE des deux gestes plutôt que de
   * relâcher la garde qui les tient ensemble.
   */
  it("et jamais l'un sans l'autre", () => {
    for (const r of ["inconnue", "soi-meme", "bloque-par-moi"] as const) {
      expect(discussionProposable(r)).toBe(reservationProposable(r));
    }
  });
});

describe("l'ordre de la liste", () => {
  it("le plus récent d'abord, sans muter l'entrée", () => {
    const items = [
      { userSlug: "a", createdAt: "2026-12-01T10:00:00.000Z" },
      { userSlug: "b", createdAt: "2026-12-06T10:00:00.000Z" },
      { userSlug: "c", createdAt: "2026-11-15T10:00:00.000Z" },
    ];
    expect(ordonnerLesBlocages(items, (m) => m.createdAt).map((m) => m.userSlug)).toEqual(["b", "a", "c"]);
    expect(items.map((m) => m.userSlug)).toEqual(["a", "b", "c"]);
  });
});

describe("le SITE consomme la règle partout où il la doit", () => {
  it("**la DOUBLE interface l'applique des deux côtés** — bureau ET téléphone-web", () => {
    /**
     * La fiche la plus utile de ce fichier, parce qu'elle garde un défaut que
     * rien d'autre ne voit.
     *
     * `BookingSummaryCard` (grand écran) et `BookingMobileBar` (sous `lg:`)
     * sont deux arbres séparés, commutés par la largeur. Une règle écrite dans
     * un seul protège la moitié des lecteurs — `HeaderSkeleton` a montré le
     * CTA mangue dans le tunnel de paiement pendant 27 jours pour cette
     * raison exacte (D93).
     */
    for (const f of [
      "src/components/trips/detail/BookingSummaryCard.tsx",
      "src/components/trips/detail/BookingMobileBar.tsx",
    ]) {
      const code = codeSeul(join(WEB, f));
      expect(appelle(code, "reservationProposable")).toBe(true);
      expect(appelle(code, "relationDeBlocage")).toBe(true);
    }
  });

  it("la page d'un membre offre les DEUX recours, en lisant le module", () => {
    const code = codeSeul(join(WEB, "src/components/users/profile/FollowSidebar.tsx"));
    expect(appelle(code, "gesteDeBlocage")).toBe(true);
    expect(appelle(code, "signalementProposable")).toBe(true);
    expect(code).toContain("<BlockDialog");
    expect(code).toContain("<ReportDialog");
  });

  it("la fenêtre de blocage RÉCITE les conséquences, elle n'en écrit aucune", () => {
    // Un écran qui énumère ses propres conséquences diverge de l'autre front
    // au premier ajout. Il doit donc lire les deux listes, pas les recopier.
    const code = codeSeul(join(WEB, "src/components/shared/BlockDialog.tsx"));
    expect(appelle(code, "consequencesDuBlocage")).toBe(true);
    expect(appelle(code, "cleDeLaConsequence")).toBe(true);
    // Et aucune conséquence écrite en dur : le mot-clé ne doit pas apparaître
    // ailleurs que dans l'appel au module.
    expect(code).not.toContain("livraisonEnCoursPoursuivie");
  });

  it("et le type du trajet déclare le champ ORIENTÉ, jamais le sens inverse", () => {
    const types = lire(join(WEB, "src/lib/public-trip.types.ts"));
    const typesNus = sansCommentaires(types);
    expect(typesNus).toContain("blockedByMe");
    // On vise l'USAGE (un champ déclaré), jamais un mot dans une phrase : ces
    // fichiers EXPLIQUENT la règle en citant le sens interdit.
    expect(/\b(blockedMe|hasBlockedMe|blockedByThem)\b/.test(typesNus)).toBe(false);
  });
});

describe("les clés CALCULÉES existent dans les deux dictionnaires du site", () => {
  const dictionnaires = [
    ["fr", join(WEB, "messages/fr/blocage.json")],
    ["en", join(WEB, "messages/en/blocage.json")],
  ] as const;

  function valeur(arbre: unknown, chemin: string): unknown {
    return chemin.split(".").reduce<unknown>((noeud, clef) => {
      if (noeud === null || typeof noeud !== "object") return undefined;
      return (noeud as Record<string, unknown>)[clef];
    }, arbre);
  }

  it.each(dictionnaires)("%s porte chaque conséquence et les deux clés nommées", (_nom, chemin) => {
    // Angle mort que ni `tsc` ni le contrôle i18n de la CI (il compare FR et EN
    // ENTRE EUX) ne voit : une clé absente des deux ferait lire le CHEMIN de la
    // clé à l'Expéditeur — défaut D83.
    const arbre: unknown = JSON.parse(lire(chemin));
    for (const c of [...CE_QUE_LE_BLOCAGE_FAIT, ...CE_QUE_LE_BLOCAGE_NE_FAIT_PAS]) {
      expect(typeof valeur(arbre, cleDeLaConsequence(c))).toBe("string");
    }
    expect(typeof valeur(arbre, CLE_DU_MOTIF_DE_RESERVATION_RETIREE)).toBe("string");
    expect(typeof valeur(arbre, CLE_DE_LA_LISTE_VIDE)).toBe("string");
  });

  it("et l'espace de noms est DÉCLARÉ — un dictionnaire non branché ne s'affiche jamais", () => {
    /**
     * Le fichier JSON peut être parfait et invisible : next-intl n'assemble que
     * ce que `i18n/request.ts` importe ET relie. *Un dictionnaire ajouté sans
     * sa ligne de liaison est un fichier mort que personne ne voit mourir.*
     */
    const request = lire(join(WEB, "src/i18n/request.ts"));
    expect(request).toContain("blocage.json");
    expect(request).toContain("blocage: blocage.default");
  });

  it("le TÉLÉPHONE déclare le même espace de noms, sans quoi le module ne peut pas être partagé", () => {
    // Les clés du module sont RELATIVES à l'espace `blocage` : il doit porter
    // le même nom des deux côtés, et c'est une contrainte qu'on vérifie plutôt
    // que de l'espérer.
    const registre = lire(join(RACINE, "apps/mobile/src/i18n/messages.ts"));
    expect(registre).toContain("blocage: blocageFr");
    expect(registre).toContain("blocage: blocageEn");
  });
});
