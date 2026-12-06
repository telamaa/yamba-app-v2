import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  CLE_DES_RESERVATIONS,
  DEPARTAGE_DES_RESERVATIONS,
  ORDRE_DES_RESERVATIONS,
} from "./ordre-des-listes";

/**
 * ordre-des-listes.spec.ts — L'ORDRE DES LISTES DE RÉSERVATIONS (D236).
 * ========================================================================
 * Le défaut mesuré le 06/12 : un Expéditeur à six réservations lisait
 * `20/11, 21/11, 16/11, 20/11, 26/11, 29/11` de haut en bas, pendant que le
 * Voyageur voyait les mêmes réservations dans le bon ordre. Deux listes du même
 * objet, deux clés de tri.
 *
 * Trois choses sont tenues ici, et la ③ est celle qui empêche la rechute :
 *   ① la clé est bien celle que l'écran AFFICHE (`requestedAt`), confrontée au
 *     mappeur de vues lu sur le disque ;
 *   ② le départage existe, et il va dans le MÊME sens que la clé ;
 *   ③ **le balayage** : aucune liste de réservations du contrôleur ne réécrit
 *     son propre `orderBy`. C'est ainsi que les trois ont divergé.
 */
const CONTROLEUR = readFileSync(
  resolve(__dirname, "../controllers/deal.controller.ts"),
  "utf8"
);

describe("① la clé est celle que l'écran affiche", () => {
  it("c'est `requestedAt`, l'instant où la demande a été faite", () => {
    expect(CLE_DES_RESERVATIONS).toBe("requestedAt");
  });

  it("ET C'EST BIEN CE QUE LE MAPPEUR SERT AUX FRONTS", () => {
    // D93 — on LIT le fichier plutôt que de l'importer : c'est la règle qu'on
    // compare, et `toMilestones` est ce que les deux fronts affichent
    // (« il y a 3 heures » dans `ShipmentRow`).
    const mappeur = readFileSync(
      resolve(__dirname, "../services/booking-view.mapper.ts"),
      "utf8"
    );
    expect(mappeur).toMatch(
      new RegExp(`${CLE_DES_RESERVATIONS}: toIsoRequired\\(b\\.${CLE_DES_RESERVATIONS}\\)`)
    );
  });

  it("et ce n'est PAS `createdAt` — la date d'écriture de la ligne, que rien n'affiche", () => {
    // Mesuré : sur 27 réservations, 23 ont plus d'une minute d'écart entre les
    // deux dates ; et sur un jeu d'essai créé d'un bloc, `createdAt` est
    // identique à la seconde sur toute la liste — l'ordre rendu est alors
    // l'ordre d'insertion Mongo, c'est-à-dire aucun.
    expect(CLE_DES_RESERVATIONS).not.toBe("createdAt");
  });
});

describe("② le départage, sans quoi deux lectures peuvent différer", () => {
  it("il existe", () => {
    expect(DEPARTAGE_DES_RESERVATIONS).toBe("id");
  });

  it("l'ordre a DEUX niveaux, la clé d'abord", () => {
    expect(ORDRE_DES_RESERVATIONS).toHaveLength(2);
    expect(Object.keys(ORDRE_DES_RESERVATIONS[0])).toEqual([CLE_DES_RESERVATIONS]);
    expect(Object.keys(ORDRE_DES_RESERVATIONS[1])).toEqual([DEPARTAGE_DES_RESERVATIONS]);
  });

  it("LE DÉPARTAGE VA DANS LE MÊME SENS QUE LA CLÉ", () => {
    // Deux sens opposés inverseraient deux réservations du même instant entre
    // deux pages d'une future pagination — un défaut qui n'apparaît qu'à
    // l'égalité, donc jamais en développement.
    const sens = ORDRE_DES_RESERVATIONS.map((o) => Object.values(o)[0]);
    expect(new Set(sens).size).toBe(1);
    expect(sens[0]).toBe("desc");
  });

  it("le plus récent d'abord : on suit le dernier colis parti, on ne planifie rien", () => {
    expect(ORDRE_DES_RESERVATIONS[0][CLE_DES_RESERVATIONS]).toBe("desc");
  });
});

describe("③ LE BALAYAGE — aucune liste ne réécrit son propre ordre", () => {
  /** Les `orderBy` écrits à la main dans le contrôleur. */
  const ordresEnDur = (): string[] =>
    CONTROLEUR.split("\n")
      .map((l) => l.trim())
      .filter((l) => /^orderBy:\s*\{/.test(l));

  /** Les `orderBy` qui passent par la constante partagée. */
  const ordresPartages = (): string[] =>
    CONTROLEUR.split("\n").filter((l) => l.includes("orderBy: ORDRE_DES_RESERVATIONS"));

  it("le balayage balaie bien les trois listes", () => {
    // *Toute fiche qui compte doit prouver qu'elle a compté* : sans ceci, un
    // contrôleur renommé rendrait zéro ligne et la fiche suivante serait verte
    // sans rien vérifier.
    expect(ordresPartages()).toHaveLength(3);
  });

  it("et plus AUCUN ordre n'est écrit à la main", () => {
    // Les trois listes avaient chacune le leur, et c'est exactement ainsi
    // qu'elles ont divergé : deux sur `createdAt`, une sur `requestedAt`.
    // *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
    expect(ordresEnDur()).toEqual([]);
  });

  it("la constante est bien IMPORTÉE — l'écrire sans s'en servir ne protège rien", () => {
    expect(CONTROLEUR).toMatch(
      /import \{ ORDRE_DES_RESERVATIONS \} from "\.\.\/lib\/ordre-des-listes"/
    );
  });

  it("les trois listes servies à un membre sont bien celles-là", () => {
    // Si une quatrième apparaît, elle passera par la constante (fiche
    // précédente) — mais on NOMME les trois pour que l'intention se lise.
    for (const nom of ["getMyBookings", "getTripDeals", "getMyDeals"]) {
      expect(CONTROLEUR).toContain(`export const ${nom} = async (`);
    }
  });
});

describe("④ ce que ce lot NE touche pas, et pourquoi", () => {
  it("le portefeuille trie DÉJÀ la valeur qu'il affiche — on n'y touche pas", () => {
    // `wallet.service.ts` reclasse en mémoire sur la date de chaque ligne,
    // c'est-à-dire exactement celle qui est écrite à l'écran : il respectait
    // RG-TRI-01 avant qu'elle soit nommée. *Un lot ne corrige pas ce qui est
    // juste pour l'uniformiser.*
    const portefeuille = readFileSync(
      resolve(__dirname, "../services/wallet.service.ts"),
      "utf8"
    );
    expect(portefeuille).toMatch(/\.sort\(\(a, b\) => \(b\.date \?\? ""\)\.localeCompare\(a\.date \?\? ""\)\)/);
  });

  it("les files de travail internes gardent LEURS clés", () => {
    // Les crons de règlement trient sur `payoutDueAt` / `updatedAt` : ce sont
    // des files d'attente, pas des listes lues par un membre. La règle « un tri
    // classe la valeur qu'il affiche » ne s'applique qu'à ce qui s'affiche.
    const reglement = readFileSync(
      resolve(__dirname, "../services/deal-settlement.service.ts"),
      "utf8"
    );
    expect(reglement).toMatch(/orderBy: \{ payoutDueAt: "asc" \}/);
  });
});
