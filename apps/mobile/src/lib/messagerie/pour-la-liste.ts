/**
 * pour-la-liste.ts — brancher les projections du téléphone sur la règle PARTAGÉE
 * ==============================================================================
 * **Pur, un seul import de types** : frontière A223.
 *
 * ── POURQUOI CE FICHIER EXISTE, ALORS QUE LE SITE N'EN A PAS BESOIN ─────────
 * `fusionnerLesFils` est dupliqué à l'octet depuis le site (`selection-de-fil.ts`),
 * et il lit les noms du CONTRAT : `bookingId`, `lastMessage.createdAt`,
 * `unreadCount`. Le site les a tels quels — ses types recopient l'API. Le
 * téléphone, lui, PROJETTE en français et met le prénom en forme à la lecture
 * (D176) : ses listes portent `dernierMessage.creeA` et `nonLus`.
 *
 * Deux remèdes étaient possibles, et le mauvais est tentant : réécrire
 * `fusionnerLesFils` aux noms du téléphone — c'est-à-dire **une seconde règle de
 * tri**, divergente dès la première correction. *On adapte une FORME, on ne
 * duplique pas une RÈGLE.* Ce fichier est cette adaptation, et il ne décide rien.
 *
 * ── ET IL A UN SECOND APPELANT, QUI EST LA VRAIE RAISON ─────────────────────
 * Le contexte d'activité s'en sert pour COMPTER la pastille de l'onglet, et
 * l'écran pour ORDONNER la liste. *Une pastille ne peut pas annoncer autre chose
 * que l'écran vers lequel elle mène* (D114) : les deux doivent donc partir des
 * mêmes rangées, et c'est ici que les deux projections les rejoignent.
 */
import type { ConversationDeLaListe } from '@/lib/fil';
import type { FilDirectDeLaListe } from '@/lib/fil-direct';
import type {
  FilDeDealPourLaListe,
  FilDirectPourLaListe,
} from '@/lib/messagerie/selection-de-fil';

/**
 * Un fil de DEAL, aux noms du contrat.
 *
 * ⚠️ `lastMessage` reste `null` quand il n'y a aucun message, et c'est ce que
 * `fusionnerLesFils` attend pour le classer DERRIÈRE ceux qui ont une activité,
 * dans l'ordre du serveur : *un tri qui invente la clef qui lui manque ment sur
 * les deux listes à la fois.* Lui donner `createdAt` à la place — que le fil de
 * deal n'a d'ailleurs pas — ferait remonter un fil jamais ouvert au-dessus d'une
 * vraie conversation.
 */
export function dealPourLaListe(fil: ConversationDeLaListe): FilDeDealPourLaListe {
  return {
    bookingId: fil.bookingId,
    lastMessage: fil.dernierMessage === null ? null : { createdAt: fil.dernierMessage.creeA },
    unreadCount: fil.nonLus,
  };
}

/**
 * Un fil DIRECT, aux noms du contrat.
 *
 * `createdAt` est TOUJOURS fourni : un fil direct n'existe que parce que
 * quelqu'un l'a ouvert, donc il a toujours une activité — à défaut de message,
 * sa propre naissance.
 */
export function directPourLaListe(fil: FilDirectDeLaListe): FilDirectPourLaListe {
  return {
    id: fil.id,
    createdAt: fil.creeA,
    lastMessage: fil.dernierMessage === null ? null : { createdAt: fil.dernierMessage.creeA },
    unreadCount: fil.nonLus,
  };
}
