/**
 * selection-de-fil.spec.ts — la couture des deux sources (R56.3, D338 ⑤).
 * =======================================================================
 * Ce module porte **l'ordre d'une liste faite de deux listes**, et c'est le
 * genre de règle qui ne se voit pas à l'œil : elle est juste tant que les deux
 * sources arrivent dans un ordre favorable, et fausse le jour où elles ne le
 * font pas. *Un tri ne se relit pas, il se joue.*
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  clefDeSelection,
  fusionnerLesFils,
  memeSelection,
  selectionDepuisLUrl,
  selectionParDefaut,
  totalNonLus,
  type FilDeDealPourLaListe,
  type FilDirectPourLaListe,
  type FilSelectionne,
} from "@/lib/messagerie/selection-de-fil";

const deal = (bookingId: string, iso: string | null, nonLus = 0): FilDeDealPourLaListe => ({
  bookingId,
  lastMessage: iso ? { createdAt: iso } : null,
  unreadCount: nonLus,
});
const direct = (id: string, cree: string, dernier: string | null = null, nonLus = 0): FilDirectPourLaListe => ({
  id,
  createdAt: cree,
  lastMessage: dernier ? { createdAt: dernier } : null,
  unreadCount: nonLus,
});

/** Une URL factice : `lire` est exactement la signature de `searchParams.get`. */
const url = (params: Record<string, string>) => (clef: string) => params[clef] ?? null;

describe("selectionDepuisLUrl — DEUX paramètres, et le deal l'emporte", () => {
  it("lit le fil de deal sous son nom trompeur", () => {
    expect(selectionDepuisLUrl(url({ conversation: "b1" }))).toEqual({ genre: "deal", bookingId: "b1" });
  });

  it("lit le fil direct sous le sien", () => {
    expect(selectionDepuisLUrl(url({ direct: "t1" }))).toEqual({ genre: "direct", threadId: "t1" });
  });

  /**
   * ⚠️ **LE CAS QUI NE DEVRAIT JAMAIS ARRIVER, ET C'EST POUR ÇA QU'IL EST ICI.**
   * Un lien `?conversation=` vient d'une notification ou d'un écran de deal —
   * une intention précise et datée ; `?direct=` est posé par notre propre bouton
   * à l'instant d'après. *Entre deux intentions, on sert celle qu'on n'a pas
   * fabriquée soi-même.* Tranché dans le module plutôt qu'à l'écran, où il
   * dépendrait de l'ordre de deux `if`.
   */
  it("sert le deal quand les deux sont là", () => {
    expect(selectionDepuisLUrl(url({ conversation: "b1", direct: "t1" }))).toEqual({ genre: "deal", bookingId: "b1" });
  });

  it("ne confond pas une valeur vide avec une valeur", () => {
    expect(selectionDepuisLUrl(url({ conversation: "" }))).toBeNull();
    expect(selectionDepuisLUrl(url({ conversation: "   " }))).toBeNull();
    expect(selectionDepuisLUrl(url({ conversation: "  ", direct: "t1" }))).toEqual({ genre: "direct", threadId: "t1" });
  });

  it("survit à l'absence de paramètres de recherche (rendu serveur)", () => {
    expect(selectionDepuisLUrl(null)).toBeNull();
    expect(selectionDepuisLUrl(undefined)).toBeNull();
    expect(selectionDepuisLUrl(url({}))).toBeNull();
  });
});

describe("clefDeSelection / memeSelection — le GENRE fait partie de la clef", () => {
  /**
   * `DirectThread` et `Booking` sont **deux collections Mongo indépendantes** :
   * rien n'interdit qu'un identifiant se retrouve dans les deux. Sans le genre
   * dans la clef, ces deux fils-là partageraient une entrée de cache.
   */
  it("deux fils de genres différents au même identifiant ont deux clefs", () => {
    const a: FilSelectionne = { genre: "deal", bookingId: "x" };
    const b: FilSelectionne = { genre: "direct", threadId: "x" };
    expect(clefDeSelection(a)).not.toBe(clefDeSelection(b));
    expect(memeSelection(a, b)).toBe(false);
  });

  it("et la même sélection, écrite deux fois, est la même", () => {
    expect(memeSelection({ genre: "direct", threadId: "t1" }, { genre: "direct", threadId: "t1" })).toBe(true);
  });

  it("null n'est égal qu'à null", () => {
    expect(memeSelection(null, null)).toBe(true);
    expect(memeSelection(null, { genre: "deal", bookingId: "b" })).toBe(false);
  });
});

describe("fusionnerLesFils — l'ordre, et ce que le front ne peut PAS savoir", () => {
  it("entrelace les deux sources par activité, le plus récent d'abord", () => {
    const rangees = fusionnerLesFils(
      [deal("b1", "2026-12-15T08:00:00.000Z"), deal("b2", "2026-12-13T08:00:00.000Z")],
      [direct("t1", "2026-12-10T00:00:00.000Z", "2026-12-14T08:00:00.000Z")],
    );
    expect(rangees.map((r) => r.clef)).toEqual(["deal:b1", "direct:t1", "deal:b2"]);
  });

  /**
   * ⚠️ **LA FICHE QUI PORTE LE RAISONNEMENT DU MODULE.** Le serveur classe un
   * fil de deal jamais ouvert sur `acceptedAt` — **que le contrat ne projette
   * pas** (D124). Les deux listes n'ont qu'un instant en commun : celui du
   * dernier message. On ne devine donc pas ce qui manque : le fil sans activité
   * passe DERRIÈRE, en gardant l'ordre du serveur. *Un tri qui invente la clef
   * qui lui manque ment sur les deux listes à la fois.*
   */
  it("met les fils sans activité derrière, dans l'ordre du serveur", () => {
    const rangees = fusionnerLesFils(
      [deal("sans-1", null), deal("avec", "2026-12-01T08:00:00.000Z"), deal("sans-2", null)],
      [],
    );
    expect(rangees.map((r) => r.clef)).toEqual(["deal:avec", "deal:sans-1", "deal:sans-2"]);
  });

  /**
   * **Un fil direct a TOUJOURS une activité** : à défaut de message, sa propre
   * date de création — il n'existe que parce que quelqu'un l'a ouvert. Il ne
   * peut donc jamais tomber dans la zone « sans activité ».
   */
  it("classe un fil direct sans message sur sa date de création", () => {
    const rangees = fusionnerLesFils(
      [deal("b1", "2026-12-01T08:00:00.000Z")],
      [direct("t1", "2026-12-14T08:00:00.000Z")],
    );
    expect(rangees.map((r) => r.clef)).toEqual(["direct:t1", "deal:b1"]);
    expect(rangees[0].activite).not.toBeNull();
  });

  /**
   * ⚠️ **LE TRI EST STABLE, ET C'EST UNE EXIGENCE.** Le sondage tourne toutes
   * les 20 s : un tri instable réordonnerait la liste **sous le doigt** sans
   * qu'aucune donnée n'ait bougé. On joue l'égalité parfaite, qui est le seul
   * cas où l'instabilité se voit.
   */
  it("garde l'ordre d'entrée à activité égale", () => {
    const meme = "2026-12-15T08:00:00.000Z";
    const rangees = fusionnerLesFils([deal("b1", meme), deal("b2", meme)], [direct("t1", meme, meme)]);
    expect(rangees.map((r) => r.clef)).toEqual(["deal:b1", "deal:b2", "direct:t1"]);
  });

  it("ignore les entrées malformées plutôt que de vider la liste", () => {
    const rangees = fusionnerLesFils(
      [deal("", "2026-12-15T08:00:00.000Z"), deal("b1", "2026-12-14T08:00:00.000Z")],
      [direct("", "2026-12-15T08:00:00.000Z")],
    );
    expect(rangees.map((r) => r.clef)).toEqual(["deal:b1"]);
  });

  it("rend une liste vide pour deux sources absentes — le cas du premier rendu", () => {
    expect(fusionnerLesFils(undefined, undefined)).toEqual([]);
    expect(fusionnerLesFils(null, null)).toEqual([]);
  });

  /** Une date invalide n'est pas une date : elle ne doit pas devenir `NaN` dans le tri. */
  it("traite une date illisible comme une absence d'activité", () => {
    const rangees = fusionnerLesFils([deal("abime", "pas-une-date"), deal("bon", "2026-12-01T08:00:00.000Z")], []);
    expect(rangees.map((r) => r.clef)).toEqual(["deal:bon", "deal:abime"]);
    expect(rangees[1].activite).toBeNull();
  });
});

describe("totalNonLus — on recompte sur ce qu'on AFFICHE", () => {
  it("additionne les deux sources", () => {
    const rangees = fusionnerLesFils(
      [deal("b1", "2026-12-15T08:00:00.000Z", 2)],
      [direct("t1", "2026-12-14T08:00:00.000Z", null, 3)],
    );
    expect(totalNonLus(rangees)).toBe(5);
  });

  /**
   * Un compteur abîmé ne doit pas devenir `NaN` dans une pastille — c'est le
   * défaut `formatExpiresIn` d'A224 lot 3, qui rendait « Expire dans NaN mois » :
   * *toute comparaison avec NaN est fausse, donc la valeur traverse la cascade
   * sans qu'aucune condition ne l'ait choisie.*
   */
  it("ne laisse pas passer un compteur abîmé", () => {
    const rangees = fusionnerLesFils(
      [{ bookingId: "b1", lastMessage: null, unreadCount: Number.NaN }, { bookingId: "b2", lastMessage: null, unreadCount: -3 }],
      [],
    );
    expect(totalNonLus(rangees)).toBe(0);
    expect(totalNonLus(null as never)).toBe(0);
  });
});

describe("selectionParDefaut — l'URL d'abord, le premier fil ensuite", () => {
  const rangees = fusionnerLesFils([deal("b1", "2026-12-15T08:00:00.000Z")], []);

  /**
   * ⚠️ **ANO-WEB-03** (recette WEB-E2E-1 étape 11) : deux effets posaient la
   * sélection dans le même rendu et le dernier gagnait, ouvrant le premier fil à
   * la place de celui demandé. La priorité est désormais **une fonction**, qu'une
   * fiche joue — plutôt qu'un ordre d'effets qu'il faut relire pour comprendre.
   */
  it("n'écrase JAMAIS ce que l'URL demande", () => {
    const voulu: FilSelectionne = { genre: "direct", threadId: "t9" };
    expect(selectionParDefaut(voulu, rangees, true)).toEqual(voulu);
    expect(selectionParDefaut(voulu, rangees, false)).toEqual(voulu);
  });

  it("ouvre le premier fil sur grand écran, pour ne pas laisser une colonne vide", () => {
    expect(selectionParDefaut(null, rangees, true)).toEqual({ genre: "deal", bookingId: "b1" });
  });

  it("n'ouvre rien sur petit écran : la liste occupe la place", () => {
    expect(selectionParDefaut(null, rangees, false)).toBeNull();
  });

  it("n'ouvre rien quand il n'y a rien", () => {
    expect(selectionParDefaut(null, [], true)).toBeNull();
    expect(selectionParDefaut(null, undefined, true)).toBeNull();
  });
});

describe("la frontière A224 tient", () => {
  /**
   * Le module doit rester **pur et sans import** : le harnais du site tourne en
   * `testEnvironment: node` et ne charge ni React, ni `next/navigation`. *Quand
   * une fiche ne peut pas charger ton code, elle te dit où est la frontière —
   * on déplace le code, pas la frontière* (D102).
   */
  it("aucun import dans le module", () => {
    const source = readFileSync(resolve(__dirname, "selection-de-fil.ts"), "utf8");
    expect(/^\s*import\s/m.test(source)).toBe(false);
  });
});
