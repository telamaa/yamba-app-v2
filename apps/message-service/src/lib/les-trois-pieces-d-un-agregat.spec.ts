import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { MESSAGING_AGGREGATE_TYPES, MESSAGING_EVENT_TYPES } from "@packages/api-contracts";

/**
 * les-trois-pieces-d-un-agregat.spec.ts — un agrégat ne vient jamais seul (D340).
 * ===============================================================================
 * **Il n'y a pas de module ici** : la règle à garder n'est pas une fonction, c'est une
 * **contrainte de CÂBLAGE** — même nature que `directive-client.spec.ts` sur le site.
 *
 * ── CE QU'ELLE GARDE, ET POURQUOI ELLE EXISTE ───────────────────────────────
 * D339 a refusé d'écrire un événement pour le fil direct, et ses trois mesures étaient justes :
 *
 *   ① **le relais ne drainait que `conversation`** — *un événement que personne ne draine n'est
 *      pas une trace, c'est une fuite* ;
 *   ② **le cron de purge ne purge que par `aggregateType`** — un agrégat oublié s'accumule pour
 *      toujours ;
 *   ③ **le consommateur marque `FAILED` tout type inconnu** — soit une ligne d'échec par message
 *      envoyé.
 *
 * D340 a ouvert l'agrégat `direct_thread` **avec ses trois pièces dans le même lot**, comme
 * D339 § 1G l'exigeait. Cette fiche rend l'exigence **structurelle** : un sixième type
 * d'événement, ou un troisième agrégat, ne peut plus arriver en oubliant l'une des trois.
 *
 * *Un lot qui ajoute un événement sans son relais, sa purge et son consommateur recrée la fuite
 * à l'identique* — et la seule façon de l'empêcher est de le faire dire par une fiche, parce
 * qu'un commentaire ne rougit pas.
 */
const SERVICE = resolve(__dirname, "..", "..");
const RACINE = resolve(SERVICE, "../..");
const lire = (chemin: string) => readFileSync(chemin, "utf8");
const sansCommentaires = (source: string) =>
  source
    .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^[ \t]*\/\/.*$/gm, "");

describe("① le contrat nomme ses agrégats, et la liste n'est pas vide", () => {
  it("les deux agrégats de la messagerie sont déclarés", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect([...MESSAGING_AGGREGATE_TYPES].sort()).toEqual(["conversation", "direct_thread"]);
  });

  /**
   * ⚠️ **TOUT TYPE D'ÉVÉNEMENT APPARTIENT À UN AGRÉGAT DÉCLARÉ.** Le préfixe d'un `eventType`
   * EST son agrégat (`conversation.message_posted` → `conversation`). Un type dont le préfixe
   * n'est pas dans la liste serait écrit par personne et drainé par personne.
   */
  it("chaque type d'événement porte le préfixe d'un agrégat déclaré", () => {
    for (const type of MESSAGING_EVENT_TYPES) {
      const prefixe = type.split(".")[0];
      expect(MESSAGING_AGGREGATE_TYPES).toContain(prefixe as (typeof MESSAGING_AGGREGATE_TYPES)[number]);
    }
  });
});

describe("② le relais draine TOUS les agrégats, et il lit la liste au lieu de la recopier", () => {
  const RELAIS = join(SERVICE, "src/relay/messaging-relay.ts");

  it("il importe la liste du contrat", () => {
    /**
     * *Une source de vérité que l'on n'importe pas est un commentaire* (D110). Recopier
     * `["conversation", "direct_thread"]` ici marcherait aujourd'hui et se tairait au troisième
     * agrégat — exactement la façon dont le filtre s'était figé sur un seul.
     */
    expect(sansCommentaires(lire(RELAIS))).toContain("MESSAGING_AGGREGATE_TYPES");
  });

  it("…et aucun agrégat n'est écrit en dur dans son filtre", () => {
    const net = sansCommentaires(lire(RELAIS));
    // On vise le FILTRE, pas le fichier : le mot « conversation » peut légitimement apparaître
    // ailleurs. Ce qui est interdit, c'est une égalité sur un littéral d'agrégat.
    expect(net).not.toMatch(/aggregateType:\s*["']conversation["']/);
    expect(net).not.toMatch(/aggregateType:\s*["']direct_thread["']/);
  });
});

describe("③ la purge couvre TOUS les agrégats", () => {
  const MAIN = join(SERVICE, "src/main.ts");

  it("le cron de purge reçoit la liste, pas un agrégat", () => {
    /**
     * Un `direct_thread` oublié ici s'accumulerait **pour toujours** : le cron ne supprime que
     * ce qu'on lui nomme. C'est la moitié de l'argument qui avait justifié la dérogation D339
     * (§ 1B ①), donc la pièce qu'il serait le plus coûteux d'oublier.
     */
    const net = sansCommentaires(lire(MAIN));
    expect(net).toMatch(/startOutboxRetentionCron\(\s*MESSAGING_AGGREGATE_TYPES/);
  });

  it("…et il n'y a qu'UN seul cron de purge dans ce service", () => {
    /**
     * Deux instances partageraient le nom `outbox-retention`, donc **la même clé de battement**
     * (`yamba:cron:<service>:<name>`) : l'une écraserait le battement de l'autre et la page
     * d'état admin mentirait. *Un cron qui partage son nom avec un autre n'est pas deux crons,
     * c'est un cron qui clignote.*
     */
    const net = sansCommentaires(lire(MAIN));
    expect(net.match(/startOutboxRetentionCron\(/g)).toHaveLength(1);
  });
});

describe("④ le consommateur sait lire chaque agrégat", () => {
  const CONSUMER = join(RACINE, "apps/notification-service/src/consumer/messaging-events.consumer.ts");

  /**
   * ⚠️ **SANS BRANCHE, LE CONSOMMATEUR MARQUE `FAILED` — UNE LIGNE D'ÉCHEC PAR MESSAGE ENVOYÉ.**
   * C'était la troisième mesure de D339 (§ 1B ③), et c'est la pièce qu'on remarque le moins
   * parce qu'elle n'empêche rien : elle remplit une table.
   */
  it("il distingue l'agrégat pour rattacher (ou non) un deal", () => {
    const net = sansCommentaires(lire(CONSUMER));
    expect(net).toContain('event.aggregateType === "direct_thread"');
    // Et jamais la lecture aveugle qui a été refusée par `tsc` le jour de D340 : le payload
    // d'un fil direct n'a pas de `bookingId`, et un `as never` aurait rattaché la
    // notification à un deal inexistant.
    expect(net).not.toContain("event.payload.bookingId as");
  });

  /**
   * ⚠️ **CETTE FICHE A EU TORT UNE FOIS, ET LE CONTRE-ESSAI L'A DIT.**
   *
   * Elle vérifiait que le texte `p.authorId` **figurait** dans le contrôleur. Neutraliser la
   * branche (`if (false && typeof p.authorId === "string")`) laissait la chaîne en place, donc
   * **la fiche verte sur du code cassé** — *vérifier qu'un appel est écrit ne dit pas qu'il
   * commande quoi que ce soit* (D283 ⑤).
   *
   * Le remède n'est pas une meilleure expression régulière : c'est que la règle **sorte** du
   * contrôleur, pour qu'une fiche puisse la JOUER. Elle vit dans
   * `notification-service/src/lib/interlocuteur-de-la-notification.rules.ts`, éprouvée par ses
   * 17 fiches ; celle-ci ne garde plus que le CÂBLAGE — que le contrôleur la traverse au lieu
   * d'en reposer une copie.
   */
  it("…et il DÉLÈGUE la résolution de l'interlocuteur à la règle partagée", () => {
    const controleur = sansCommentaires(
      lire(join(RACINE, "apps/notification-service/src/controllers/notification.controller.ts"))
    );
    expect(controleur).toContain("autrePartie(");
    expect(controleur).toContain("interlocuteur-de-la-notification.rules");
    // Et il n'en repose PAS une copie locale : *deux définitions de « l'autre partie »
    // divergeraient, et la seconde servirait `null`.*
    expect(controleur).not.toMatch(/const autrePartie\s*=/);
  });

  it("…et la règle, elle, existe et est PURE — sans quoi le harnais ne pourrait pas la jouer", () => {
    const regle = lire(join(RACINE, "apps/notification-service/src/lib/interlocuteur-de-la-notification.rules.ts"));
    expect(regle).toContain("export function autrePartie");
    expect(/^\s*import\s/m.test(regle)).toBe(false);
  });
});

describe("⑤ les DEUX fronts savent présenter chaque type", () => {
  /**
   * **La table de présentation est la PORTE du texte** — ANO-WEB-75 l'a mesuré : quatre
   * événements avaient leur texte et pas leur entrée, et s'affichaient « Notification » sans
   * titre. Un type servi qu'aucun front ne sait peindre est une notification invisible.
   */
  const WEB = join(RACINE, "apps/user-ui/src/components/dashboard/notifications/notifications.types.ts");
  const MOBILE = join(RACINE, "apps/mobile/src/lib/presentation-de-notification.ts");

  it.each([...MESSAGING_EVENT_TYPES])("%s est présenté par le SITE", (type) => {
    expect(lire(WEB)).toContain(`"${type}"`);
  });

  it.each([...MESSAGING_EVENT_TYPES])("%s est présenté par le TÉLÉPHONE", (type) => {
    expect(lire(MOBILE)).toContain(`'${type}'`);
  });

  /**
   * ⚠️ **ET LA CLÉ i18n EST CALCULÉE** (`items.<type avec des souligné>`) : ni `tsc`, ni le
   * contrôle i18n de la CI (il compare FR et EN entre EUX), ni aucun rendu ne verrait son
   * absence — une clé manquante ferait lire le CHEMIN de la clé au membre (défaut D83).
   */
  it.each([...MESSAGING_EVENT_TYPES])("%s a son titre dans les QUATRE dictionnaires", (type) => {
    const clef = type.replace(/\./g, "_");
    for (const chemin of [
      "apps/user-ui/messages/fr/notifications.json",
      "apps/user-ui/messages/en/notifications.json",
      "apps/mobile/messages/fr/notifications.json",
      "apps/mobile/messages/en/notifications.json",
    ]) {
      const dico = JSON.parse(lire(join(RACINE, chemin))) as { items: Record<string, string> };
      expect(typeof dico.items[clef]).toBe("string");
      expect(dico.items[clef]).not.toBe("");
    }
  });
});
