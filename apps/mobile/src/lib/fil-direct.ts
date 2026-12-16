/**
 * fil-direct.ts — les règles du fil DIRECT, hors de l'écran (R56.4, D338).
 * =========================================================================
 * Pendant de `lib/fil.ts` pour l'autre espèce de fil. L'écran lit, sonde et
 * envoie ; **il ne décide rien** — frontière A223, parce que ce qui est ici est
 * jouable par le harnais et que ce qui est dans un composant ne l'est pas.
 *
 * ── CE QUE CE MODULE NE PORTE PAS, ET C'EST TOUT D338 1A ────────────────────
 * Ni rendez-vous, ni `numero`, ni `acces.motif`, ni rôle (`SHIPPER`/`CARRIER`) :
 * ce sont des faits du DEAL. *Servir des champs toujours nuls « pour
 * l'uniformité » apprendrait au client à les ignorer*, et ferait du fil de deal
 * le gabarit du fil direct — l'inverse exact de la décision.
 *
 * ── ET IL NE RECOPIE PAS LE GROUPEMENT PAR JOUR ─────────────────────────────
 * `groupesParJour` **existe déjà** dans `lib/fil.ts`, avec une clé stable
 * `AAAA-MM-JJ` que l'écran met en forme dans la langue du lecteur (D108). Le
 * site, lui, a extrait sa propre version en R56.3 (`groupes-par-jour.ts`), qui
 * prend un accesseur de mise en forme. **Les deux disent la même règle ; le
 * téléphone avait déjà la sienne, et la meilleure des deux.**
 *
 * Dupliquer le module du site à l'octet, comme pour les trois autres, aurait
 * donné au téléphone une SECONDE règle de groupement — *c'est-à-dire le défaut
 * « compte les copies » commis en appliquant la règle qui l'interdit.* La vue du
 * fil direct traverse donc `groupesParJour`, rendue générique pour l'occasion
 * (elle ne lit que `creeA`), et une fiche compare les deux RÈGLES plutôt que
 * leurs octets.
 */
import { nomMisEnForme } from '@/lib/nom-affiche';

/* ══ Ce que le serveur sert ════════════════════════════════════════════ */

export type MessageDirect = {
  id: string;
  /**
   * ⚠️ **Un identifiant d'AUTEUR, pas un rôle.** Un fil de deal distingue les
   * bulles par `monRole` (`SHIPPER` / `CARRIER`) parce qu'un deal a deux côtés
   * nommés. Un fil direct n'a que deux personnes : c'est l'identifiant de
   * l'interlocuteur qui dit laquelle des deux a parlé (voir `estDeMoi`).
   */
  auteurId: string;
  corps: string;
  /** D61 5A, réemployé — le serveur a vu des coordonnées. Averti, jamais bloqué. */
  coordonneesDetectees: boolean;
  creeA: string;
};

export type FilDirectDeLaListe = {
  /**
   * ⚠️ **NON nullable, à la différence de `ConversationDeLaListe.id`** (D124) :
   * un fil direct n'existe que s'il a été OUVERT, donc sa ligne existe toujours.
   * *Là où une conversation est impliquée par un deal, un fil direct est un acte.*
   */
  id: string;
  interlocuteur: { id: string; prenom: string; avatarUrl: string | null };
  dernierMessage: { corps: string; auteurId: string; creeA: string } | null;
  nonLus: number;
  /** Jusqu'où l'AUTRE a lu — `null` tant qu'il n'a rien lu. */
  luParLAutreJusquA: string | null;
  /**
   * BLO-01 — **le blocage vaut pour la SUITE** : le fil reste LISIBLE, seule
   * l'écriture est refusée. Faux aussi quand le compte d'en face est effacé.
   * La phrase affichée ne nomme ni l'un ni l'autre : c'est la même neutralité
   * que le refus du serveur (SIG-04).
   */
  peutEcrire: boolean;
  creeA: string;
};

export type FilDirectComplet = {
  fil: FilDirectDeLaListe;
  /** Du plus ancien au plus récent, comme le serveur les sert. */
  messages: MessageDirect[];
  /** Messages plus ANCIENS à charger, ou `null`. */
  curseur: string | null;
};

/* ══ Lecture défensive ════════════════════════════════════════════════ */

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur : '';
}

function objet(valeur: unknown): Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null ? (valeur as Record<string, unknown>) : {};
}

function entier(valeur: unknown): number {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? Math.max(0, Math.trunc(valeur)) : 0;
}

function texteOuNull(valeur: unknown): string | null {
  const t = texte(valeur).trim();
  return t.length > 0 ? t : null;
}

/**
 * Un résumé de fil, ou `null` quand il est inexploitable.
 *
 * ⚠️ **Sans `id`, un fil n'est pas une adresse** : on le laisse tomber plutôt
 * que de peindre une rangée qui ne mène nulle part. Et `peutEcrire` se lit en
 * `=== true` : un champ ABSENT doit fermer la saisie, jamais l'ouvrir — *un
 * droit se prouve, il ne se présume pas.*
 */
export function filDirectDuResume(brut: unknown): FilDirectDeLaListe | null {
  const f = objet(brut);
  const id = texteOuNull(f.id);
  if (id === null) return null;
  const interlocuteur = objet(f.counterpart);
  const dernier = f.lastMessage === null || f.lastMessage === undefined ? null : objet(f.lastMessage);
  return {
    id,
    interlocuteur: {
      // L'identifiant de l'interlocuteur n'est PAS décoratif : c'est lui qui
      // dit quelle bulle est la mienne, et lui que le bouton de discussion
      // apparie (`filAvecUnMembre`).
      id: texte(interlocuteur.id),
      prenom: nomMisEnForme(texte(interlocuteur.firstName)),
      avatarUrl: texteOuNull(interlocuteur.avatarUrl),
    },
    dernierMessage:
      dernier === null || texteOuNull(dernier.createdAt) === null
        ? null
        : {
            corps: texte(dernier.body),
            auteurId: texte(dernier.authorId),
            creeA: texte(dernier.createdAt),
          },
    nonLus: entier(f.unreadCount),
    luParLAutreJusquA: texteOuNull(f.counterpartLastReadAt),
    peutEcrire: f.canWrite === true,
    creeA: texte(f.createdAt),
  };
}

/** La liste de mes fils directs — les entrées illisibles sont écartées, jamais inventées. */
export function filsDirectsDeLApi(brut: unknown): FilDirectDeLaListe[] {
  const corps = objet(brut);
  if (!Array.isArray(corps.items)) return [];
  return corps.items
    .map((ligne) => filDirectDuResume(ligne))
    .filter((fil): fil is FilDirectDeLaListe => fil !== null);
}

/** Un message, ou `null` — un message sans identifiant ne peut pas être une clé de liste. */
function messageDeLApi(brut: unknown): MessageDirect | null {
  const m = objet(brut);
  const id = texteOuNull(m.id);
  if (id === null) return null;
  return {
    id,
    auteurId: texte(m.authorId),
    corps: texte(m.body),
    coordonneesDetectees: m.flaggedContact === true,
    creeA: texte(m.createdAt),
  };
}

/** Le fil complet servi par `GET /messages/direct/:id` et par l'ouverture. */
export function filDirectDeLApi(brut: unknown): FilDirectComplet | null {
  const corps = objet(brut);
  const fil = filDirectDuResume(corps.thread);
  if (fil === null) return null;
  const messages = Array.isArray(corps.messages)
    ? corps.messages.map((m) => messageDeLApi(m)).filter((m): m is MessageDirect => m !== null)
    : [];
  return { fil, messages, curseur: texteOuNull(corps.nextCursor) };
}

/* ══ Ce que l'écran demande au module ═════════════════════════════════ */

/**
 * Cette bulle est-elle la MIENNE ?
 *
 * ⚠️ **Déduit de l'interlocuteur, et non de mon propre identifiant**, et c'est
 * la forme que le site emploie déjà (`m.authorId !== thread.counterpart.id`).
 * Deux raisons : un fil direct n'a que deux personnes, donc « pas lui » suffit ;
 * et surtout **l'écran n'a pas toujours mon identifiant sous la main** — le lui
 * faire chercher ajouterait une dépendance à la session pour une question que la
 * réponse du serveur tranche déjà.
 *
 * Un interlocuteur sans identifiant rend `false` : en cas de doute, une bulle
 * se range du côté de l'autre plutôt que de s'attribuer à moi. *Attribuer à tort
 * un message à son lecteur est le pire des deux sens.*
 */
export function estDeMoi(message: MessageDirect, interlocuteurId: string): boolean {
  if (interlocuteurId.length === 0) return false;
  return message.auteurId !== interlocuteurId;
}

/**
 * Faut-il avertir des coordonnées détectées ? (D117 4A, réemployé)
 *
 * On avertit **l'AUTEUR, et lui seul** : une mention sur la bulle de l'autre le
 * désignerait du doigt sur la foi d'une expression régulière qui ne distingue
 * pas un numéro de vol d'un téléphone.
 */
export function avertirDesCoordonnees(message: MessageDirect, interlocuteurId: string): boolean {
  return message.coordonneesDetectees && estDeMoi(message, interlocuteurId);
}
