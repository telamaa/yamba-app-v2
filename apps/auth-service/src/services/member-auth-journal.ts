/**
 * member-auth-journal.ts — le journal d'authentification d'un membre (D158 1G)
 * ============================================================================
 * **Il n'en existait aucun.** Mesure faite avant d'écrire une ligne : `AdminAction` (D7,
 * D54 8A) ne journalise que les gestes ADMIN, et les événements d'authentification d'un
 * membre ne laissaient que des compteurs Redis à durée de vie courte — une fois le verrou
 * expiré, plus rien ne disait qu'il avait eu lieu.
 *
 * ── TROIS RÈGLES, ET AUCUNE N'EST NÉGOCIABLE ───────────────────────────────────────────
 *
 * ① **Le secret n'entre pas.** Ni le code, ni son empreinte, ni le poivre, ni le contenu
 *    d'un e-mail. *Un journal de sécurité qui range le secret qu'il protège est une
 *    aggravation, pas une trace.* Une fiche lit cette source et refuse les noms du moteur.
 *
 * ② **Une écriture de journal n'échoue jamais un parcours.** Elle est volontairement
 *    `best effort` : si Mongo refuse, la connexion aboutit quand même et l'erreur est
 *    journalisée côté serveur. C'est l'inverse du choix d'`admin-audit` — là, le journal
 *    est écrit DANS la transaction du geste admin, parce qu'un geste admin non tracé ne
 *    doit pas avoir lieu. **Ici le geste est une CONNEXION** : refuser l'entrée à un
 *    membre parce qu'on n'a pas su écrire sa ligne de journal serait une panne de
 *    sécurité déguisée en sécurité.
 *
 * ③ **Pas de ligne sans compte** (voir le modèle Prisma). Une adresse inconnue ne laisse
 *    rien : on ne constitue pas un fichier de personnes qui ne sont pas membres, et
 *    personne ne pourrait jamais lire ces lignes-là.
 */
import type { MemberAuthEventKind } from "@prisma/client";

/** Le strict minimum de Prisma dont ce journal a besoin. Un objet suffit en fiche. */
export type DepotDuJournal = {
  create(args: {
    data: { userId: string; kind: MemberAuthEventKind; ip: string | null; device: string | null; lockSeconds: number | null };
  }): Promise<unknown>;
};

export type EvenementDAuth = {
  userId: string;
  kind: MemberAuthEventKind;
  /** `null` explicite quand l'IP est inconnue — un champ ABSENT n'est filtrable par aucune requête Prisma+Mongo. */
  ip?: string | null;
  /** « Chrome · macOS » — jamais un user-agent brut. */
  device?: string | null;
  /** Durée du verrou posé par CET événement. Renseignée sur un blocage, `null` ailleurs. */
  lockSeconds?: number | null;
};

/**
 * Écrit une ligne. **Rend `true` si elle est écrite, `false` sinon — et ne jette jamais.**
 *
 * Le booléen n'est pas décoratif : c'est lui qui permet à une fiche de prouver qu'une
 * panne du journal ne casse pas la connexion, sans avoir à inspecter des `console.error`.
 */
export async function journaliserAuth(depot: DepotDuJournal, evenement: EvenementDAuth): Promise<boolean> {
  try {
    await depot.create({
      data: {
        userId: evenement.userId,
        kind: evenement.kind,
        ip: evenement.ip ?? null,
        device: evenement.device ?? null,
        lockSeconds: evenement.lockSeconds ?? null,
      },
    });
    return true;
  } catch (e) {
    console.error("[member-auth-journal] écriture refusée :", e instanceof Error ? e.message : e);
    return false;
  }
}
