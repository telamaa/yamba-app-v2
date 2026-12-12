/**
 * billets-du-trajet.ts — retirer une pièce qu'on a déposée (R32.3, D292)
 * ========================================================================
 * **Zéro import** : frontière A223.
 *
 * ── LE BESOIN EST UN DROIT, PAS UN CONFORT ──────────────────────────────────
 * Un billet de transport porte un nom, un numéro, un trajet : **c'est une pièce
 * personnelle**. Le téléphone savait la DÉPOSER (`attacherLeBillet`) et jamais
 * la RETIRER — donc un billet envoyé par erreur y restait, dans une app qui a
 * par ailleurs tout un chapitre RGPD (export, effacement).
 *
 * L'objection fraude ne tient pas : si retirer un billet rejeté était un risque,
 * **le site ne devrait pas l'offrir non plus**, et le serveur l'autorise pour
 * les deux.
 *
 * ── CE QUE LE SERVEUR FAIT DÉJÀ, ET QU'ON NE REFAIT PAS ─────────────────────
 * `DELETE /trips/:id/documents/:documentId` :
 *   · supprime la ligne **puis** le fichier ImageKit — *la base d'abord, elle
 *     est la source de vérité* (commentaire du contrôleur). Le client n'a donc
 *     **qu'un** appel, et surtout pas à toucher `/uploads/imagekit/:fileId`,
 *     qui sert un autre cas (une image téléversée **pas encore attachée**) ;
 *   · est **IDEMPOTENTE** (dette D-3) : rejouée, elle répond 200 « déjà
 *     supprimé » et non 400 — *le second clic d'un Voyageur, ou un rejeu
 *     réseau, ne doit pas ressembler à une erreur de saisie.* Aucune garde
 *     client contre le double appel : *un garde qui réplique une garantie
 *     serveur est une seconde vérité qui finira par diverger* ;
 *   · re-synchronise la synthèse du billet quand c'est un `TICKET_PROOF`, donc
 *     **le badge tombe**. C'est ce que la confirmation doit dire.
 */

/* ══ ① CE QUE LE SERVEUR SERT, ET QUE PERSONNE NE LISAIT ══════════════════ */

/**
 * **Les documents ARRIVAIENT DÉJÀ sur le téléphone, et nul ne les lisait.**
 *
 * `TrajetDuProprietaire` est volontairement `Record<string, unknown>` et
 * `apiFetch` fait `response.json() as T` **sans projection** : l'objet contenait
 * les documents avec leurs identifiants depuis D282. *Un geste absent n'est pas
 * une donnée perdue* — et c'est pourquoi ce lot n'a touché aucun contrat.
 *
 * On lit donc **défensivement**, comme le mapper inverse du tunnel : le serveur
 * sert une vue partielle dans la liste (`{id, type, status, url}`) et complète
 * dans le détail, et *un lecteur qui exige la forme complète casse sur la vue
 * qui ne la donne pas.*
 */
export const TYPE_DU_BILLET = 'TICKET_PROOF';

/** Les états qu'un document peut porter, dans l'ordre du contrat. */
export const ETATS_DU_DOCUMENT = ['PENDING', 'VERIFIED', 'REJECTED'] as const;
export type EtatDuDocument = (typeof ETATS_DU_DOCUMENT)[number];

export type BilletDuTrajet = {
  id: string;
  etat: EtatDuDocument | null;
  url: string | null;
};

function texteOuNull(valeur: unknown): string | null {
  return typeof valeur === 'string' && valeur.trim().length > 0 ? valeur.trim() : null;
}

/**
 * **Les billets d'un trajet, lus dans la réponse du propriétaire.**
 *
 * Seuls les `TICKET_PROOF` : un trajet peut porter d'autres types de pièces, et
 * *retirer « un document » sans savoir lequel serait un geste qu'on ne peut pas
 * annoncer.*
 *
 * Un document sans `id` est **ignoré** : sans identifiant, aucun retrait n'est
 * possible, et une rangée qui ne mène à rien est pire qu'une rangée absente
 * (D156, « un bouton qui mène à un refus connu d'avance est un piège »).
 */
export function billetsDuTrajet(trajet: unknown): BilletDuTrajet[] {
  if (trajet === null || typeof trajet !== 'object') return [];
  const brut = (trajet as { documents?: unknown }).documents;
  if (!Array.isArray(brut)) return [];

  const billets: BilletDuTrajet[] = [];
  for (const document of brut) {
    if (document === null || typeof document !== 'object') continue;
    const o = document as Record<string, unknown>;
    if (texteOuNull(o.type) !== TYPE_DU_BILLET) continue;
    const id = texteOuNull(o.id);
    if (id === null) continue;
    const etat = texteOuNull(o.status);
    billets.push({
      id,
      etat: (ETATS_DU_DOCUMENT as readonly string[]).includes(etat ?? '')
        ? (etat as EtatDuDocument)
        : null,
      url: texteOuNull(o.url),
    });
  }
  return billets;
}

/* ══ ② CE QUE LE RETRAIT COÛTE, ET QUI LE SAIT ════════════════════════════ */

/**
 * **Retirer CE billet fait-il tomber le badge ?**
 *
 * Le serveur re-synchronise la synthèse après chaque retrait d'un
 * `TICKET_PROOF` : le badge « Voyage vérifié » suit **la synthèse**, pas le
 * document retiré. Donc la question n'est pas « ce billet est-il vérifié ? »
 * mais **« en restera-t-il un vérifié après ? »**.
 *
 * *Annoncer une conséquence que le serveur n'appliquera pas est pire que de ne
 * rien annoncer : la fois suivante, plus personne ne lit l'avertissement.*
 */
export function leBadgeTombe(billets: readonly BilletDuTrajet[], idRetire: string): boolean {
  const avait = billets.some((b) => b.etat === 'VERIFIED');
  if (!avait) return false;
  return !billets.some((b) => b.id !== idRetire && b.etat === 'VERIFIED');
}

/**
 * **Le retrait est-il offert ?**
 *
 * Il l'est dès qu'il y a un billet avec un identifiant — le serveur juge le
 * reste (propriété du trajet, trajet supprimé). *Le front reflète ce que l'API
 * autorise, il ne décide jamais* : recopier ici une condition d'état en ferait
 * une seconde vérité, et la machine à états du serveur n'en impose aucune pour
 * cette route.
 */
export function offreDeRetrait(billets: readonly BilletDuTrajet[]): boolean {
  return billets.length > 0;
}

/* ══ ③ CE QU'ON FAIT D'UN REFUS ═══════════════════════════════════════════ */

/** Les refus que cette route peut servir, relevés dans le contrôleur. */
export const CODES_DU_SERVEUR = ['TRIP_NOT_FOUND', 'NOT_TRIP_OWNER', 'UNAUTHENTICATED'] as const;
export type CodeDuServeur = (typeof CODES_DU_SERVEUR)[number];

/**
 * La clé i18n d'un refus. `null` ⇒ la phrase générique de l'écran.
 *
 * **Aucune entrée pour un « déjà supprimé »**, et c'est le point : le serveur
 * répond **200** dans ce cas (dette D-3). *Prévoir une phrase pour un cas que le
 * serveur traite comme un succès apprendrait au lecteur à s'en méfier.*
 */
export function cleDuRefus(code: unknown): string | null {
  return typeof code === 'string' && (CODES_DU_SERVEUR as readonly string[]).includes(code)
    ? `erreurs.${code}`
    : null;
}
