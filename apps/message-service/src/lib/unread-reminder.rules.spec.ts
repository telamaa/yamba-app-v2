import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { unreadReminderDue } from "./unread-reminder.rules";

const now = new Date("2026-09-04T12:00:00.000Z");
const min = (n: number) => new Date(now.getTime() - n * 60_000);

const base = {
  lastMessageAt: min(20),
  // R61.2 — la règle ne connaît plus les rôles : elle reçoit la réponse à
  // « le dernier message vient-il de l'autre ? ». Le CALCUL de cette réponse
  // vit chez l'appelant, et la fiche du service le garde.
  dernierMessageDeLaContrepartie: true,
  recipientLastReadAt: min(60),
  recipientRemindedAt: null,
};

describe("unreadReminderDue (D61 6A)", () => {
  it("relance l'autre partie après 15 minutes sans lecture", () => {
    expect(unreadReminderDue(base, now)).toEqual({ due: true, reason: null });
  });

  it("ne relance jamais quand le dernier message n'est pas de l'autre partie", () => {
    expect(unreadReminderDue({ ...base, dernierMessageDeLaContrepartie: false }, now).reason).toBe("NOT_FROM_COUNTERPART");
    expect(unreadReminderDue({ ...base, lastMessageAt: null }, now).reason).toBe("NO_MESSAGE");
  });

  /**
   * ⚠️ **ET LES DEUX CAS QUE LA RÈGLE TENAIT SONT MAINTENANT TENUS PAR L'APPELANT** — l'auteur
   * qui ne se relance pas lui-même, et `SYSTEM` qui n'est le message de personne.
   *
   * *Une règle déplacée doit être tenue de l'autre côté, et une fiche doit le dire* : celle-ci
   * nomme le déplacement pour qu'on sache OÙ chercher, et `unread-reminder.service.spec.ts`
   * éprouve le calcul lui-même. Sans cette note, la disparition de `lastMessageAuthorRole`
   * d'ici se lirait comme une garde perdue.
   */
  it("…et le cas SYSTEM a déménagé chez l'appelant, il n'a pas disparu", () => {
    const service = readFileSync(resolve(__dirname, "../services/unread-reminder.service.ts"), "utf8");
    expect(service).toContain("dernierMessageDeLaContrepartie:");
    // L'égalité EST la garde : `SYSTEM` ne vaut ni "SHIPPER" ni "CARRIER".
    expect(service).toMatch(/conversation\.lastMessageAuthorRole === \(role === "SHIPPER" \? "CARRIER" : "SHIPPER"\)/);
  });

  it("attend 15 minutes : un message de 10 minutes n'est pas encore relancé", () => {
    expect(unreadReminderDue({ ...base, lastMessageAt: min(10) }, now).reason).toBe("TOO_RECENT");
    expect(unreadReminderDue({ ...base, lastMessageAt: min(15) }, now).due).toBe(true);
  });

  it("ne relance pas un message déjà lu (lecture postérieure ou égale au message)", () => {
    expect(unreadReminderDue({ ...base, recipientLastReadAt: min(20) }, now).reason).toBe("ALREADY_READ");
    expect(unreadReminderDue({ ...base, recipientLastReadAt: min(5) }, now).reason).toBe("ALREADY_READ");
    expect(unreadReminderDue({ ...base, recipientLastReadAt: null }, now).due).toBe(true);
  });

  it("une relance postérieure au dernier message a fait son travail : pas de seconde relance", () => {
    expect(unreadReminderDue({ ...base, recipientRemindedAt: min(18) }, now).reason).toBe("ALREADY_REMINDED");
  });

  it("au plus une relance par heure : un nouveau message 30 minutes après une relance attend", () => {
    // Relance à -50 min, nouveau message à -20 min (non lu) : due après -50 + 60 = +10 min seulement.
    expect(unreadReminderDue({ ...base, recipientRemindedAt: min(50) }, now).reason).toBe("RATE_LIMITED");
    expect(unreadReminderDue({ ...base, recipientRemindedAt: min(61) }, now).due).toBe(true);
  });
});

describe("unreadReminderDue — paramètres D62 (la constante n'est plus lue)", () => {
  it("un délai de 30 min rend « trop récent » un message vieux de 20 min ; 5 min le rend dû", () => {
    expect(unreadReminderDue(base, now, { delayMinutes: 30, minIntervalMinutes: 60 })).toEqual({ due: false, reason: "TOO_RECENT" });
    expect(unreadReminderDue(base, now, { delayMinutes: 5, minIntervalMinutes: 60 })).toEqual({ due: true, reason: null });
  });
  it("l'intervalle minimal vient des paramètres : rappel il y a 30 min, message il y a 20 min", () => {
    const input = { ...base, lastMessageAt: min(20), recipientRemindedAt: min(30) };
    expect(unreadReminderDue(input, now, { delayMinutes: 15, minIntervalMinutes: 60 })).toEqual({ due: false, reason: "RATE_LIMITED" });
    expect(unreadReminderDue(input, now, { delayMinutes: 15, minIntervalMinutes: 25 })).toEqual({ due: true, reason: null });
  });
});
