/**
 * presentation-de-notification.ts — le TYPE se voit avant d'être lu (D151)
 * =======================================================================
 * PUR : zéro import hors des deux vocabulaires maison. Le harnais d'A223 le
 * charge, et c'est lui qui compte la couverture à notre place.
 *
 * ── LE CONSTAT, ET CE QU'IL N'ÉTAIT PAS ─────────────────────────────────────
 * Vu à l'écran : dix-huit lignes rigoureusement identiques. **Ce n'était pas le
 * défaut** — ce sont dix-huit demandes réellement reçues sur un corridor
 * populaire et jamais ouvertes pendant quatre-vingts jours ; *un historique
 * fidèle n'est pas une liste mal faite.*
 *
 * Le défaut réel est de parité : **le site donne à chaque type une icône et un
 * ton, le téléphone n'avait ni l'un ni l'autre.** Vingt-cinq types se lisaient à
 * l'identique sur un écran qu'on parcourt du pouce — mot pour mot le constat de
 * D133 sur les listes d'Activité.
 *
 * ── TROIS CHOSES QUI NE SE LISENT PAS DANS LA TABLE ─────────────────────────
 *
 * **① LE TON EST NOMMÉ PAR SON SENS, PAS PAR SA TEINTE.** `ton-du-statut.ts`
 * porte déjà les cinq tons, et ce sont exactement les cinq que le site emploie
 * ici — « ambre » y devient `attention`, « émeraude » `fait`. Rien n'est inventé :
 * cette table est un **miroir**, et une fiche compare les deux, le site lu avec
 * `readFileSync` et jamais importé (D93).
 *
 * **② L'ICÔNE DIT CE QU'ELLE SIGNIFIE**, jamais un nom Apple, Google ou Ionicons
 * (D143 1B). Les quatre noms neufs de ce lot (`colis`, `felicitations`,
 * `arbitrage`, `etoile`) ont leurs douze valeurs vérifiées dans les paquets
 * installés avant d'être écrites.
 *
 * **③ LE REPLI EST UNE LIGNE NEUTRE, PAS UNE ABSENCE.** Un vingt-sixième
 * événement que le serveur déploiera avant l'app doit rester lisible — pas
 * disparaître, et surtout pas montrer le CHEMIN de sa clé (D83). *La table de
 * présentation est la porte du texte* : le site l'a appris trois fois (D119 bis,
 * ANO-WEB-06, ANO-WEB-75 — un type sans entrée s'affichait « Notification »,
 * sans titre). D'où une fiche qui **COMPTE** la couverture au lieu de la supposer.
 */
import type { NomDIcone } from './icones';
import type { TonDeStatut } from './ton-du-statut';

export type PresentationDeNotification = {
  icone: NomDIcone;
  ton: TonDeStatut;
};

/**
 * Le repli, et il est DÉLIBÉRÉMENT discret : une cloche neutre. Un événement
 * inconnu n'est pas une alerte — en faire une ferait crier le produit sur ce
 * qu'il ne comprend pas.
 */
export const PRESENTATION_PAR_DEFAUT: PresentationDeNotification = {
  icone: 'cloche',
  ton: 'neutre',
};

/**
 * Les vingt-cinq types, miroir de `getNotificationPresentation` du site.
 * L'ordre suit celui du site, pour que les deux tables se relisent côte à côte.
 */
export const PRESENTATIONS: Readonly<Record<string, PresentationDeNotification>> = {
  'booking.dispute_carrier_responded': { icone: 'arbitrage', ton: 'attention' },
  'conversation.meetup_proposed': { icone: 'calendrier', ton: 'attention' },
  'conversation.meetup_accepted': { icone: 'calendrier', ton: 'fait' },
  'conversation.phone_revealed': { icone: 'telephone', ton: 'encours' },
  'booking.requested': { icone: 'courriel', ton: 'attention' },
  'booking.accepted': { icone: 'coche-cercle', ton: 'fait' },
  'booking.declined': { icone: 'courriel', ton: 'neutre' },
  'booking.expired': { icone: 'courriel', ton: 'neutre' },
  'booking.cancelled': { icone: 'courriel', ton: 'neutre' },
  'booking.picked_up': { icone: 'cle', ton: 'attention' },
  'booking.pickup_refused': { icone: 'courriel', ton: 'alerte' },
  'booking.tracking_event': { icone: 'avion', ton: 'encours' },
  'booking.delivered': { icone: 'colis', ton: 'fait' },
  'booking.completed': { icone: 'felicitations', ton: 'fait' },
  'booking.payout_sent': { icone: 'portefeuille', ton: 'fait' },
  'booking.disputed': { icone: 'coche-cercle', ton: 'alerte' },
  'booking.verification_reminder': { icone: 'etoile', ton: 'attention' },
  'carrier.payout_failed': { icone: 'portefeuille', ton: 'alerte' },
  'booking.rating_reminder': { icone: 'etoile', ton: 'attention' },
  'booking.rating_revealed': { icone: 'felicitations', ton: 'fait' },
  'conversation.message_posted': { icone: 'message', ton: 'encours' },
  'booking.dispute_resolved': { icone: 'arbitrage', ton: 'encours' },
  'booking.code_regenerated': { icone: 'cle', ton: 'attention' },
  'booking.refund_issued': { icone: 'portefeuille', ton: 'fait' },
  'booking.payment_authorized': { icone: 'coche-cercle', ton: 'encours' },
  // D340 — le message d'un fil DIRECT. **Même icône et même ton que le message
  // d'un deal**, et ce n'est pas un oubli de différenciation : du point de vue
  // du lecteur c'est la même chose — on lui a écrit. *Une pastille de plus est
  // une chose de plus à apprendre* (R56.4), et ce qui distingue les deux est
  // dans le TEXTE, pas dans une décoration.
  'direct_thread.message_posted': { icone: 'message', ton: 'encours' },
};

/**
 * La présentation d'un type — **jamais `undefined`**.
 *
 * Une absence rend le repli, pas rien : *un écran qui ne sait pas quoi dire doit
 * dire quelque chose de neutre, jamais se taire.* Et le type est **nettoyé** :
 * un espace parasite dans la charge utile du serveur ne doit pas faire tomber
 * une ligne parfaitement connue dans le repli (même garde que `cleDuLibelle`).
 */
export function presentationDe(type: string): PresentationDeNotification {
  return PRESENTATIONS[type.trim()] ?? PRESENTATION_PAR_DEFAUT;
}

/** Combien de types la table couvre — une fiche le COMPTE plutôt que le supposer. */
export function typesCouverts(): readonly string[] {
  return Object.keys(PRESENTATIONS);
}
