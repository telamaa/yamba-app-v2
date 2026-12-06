/**
 * exchange-places.ts — COMBIEN DE LIEUX, ET LESQUELS (D231, lot 3b).
 * =====================================================================
 * Ce fichier est **dupliqué à l'octet près** dans `apps/user-ui/src/lib/` et
 * une fiche compare les deux copies. Septième du dépôt sous ce régime. Il
 * n'importe RIEN.
 *
 * `exchange-radius.ts` (D230) dit **avec quelle souplesse** un lieu est proposé.
 * Celui-ci dit **combien il y en a, et quand deux n'en font qu'un**.
 *
 * ── LE PRINCIPAL ET L'ALTERNATIF ────────────────────────────────────────────
 * Le premier lieu d'un bloc est le **principal**, et il est obligatoire ; le
 * second est un **alternatif**, facultatif. **L'ORDRE EST LE RÔLE** : pas de
 * champ `role` dans la base, parce qu'une liste est déjà ordonnée et que *deux
 * sources de vérité pour la même information finissent par se contredire.*
 *
 * ── CE QUI SE COMPTE, C'EST CE QUI PART ────────────────────────────────────
 * Le brouillon garde des cartes RETIRÉES avec leurs précisions, pour ne pas
 * faire retaper ce qu'on avait écrit si l'on rajoute le lieu. La borne de deux
 * porte donc sur ce qui est **envoyé au serveur**, jamais sur ce qui est
 * mémorisé — *une limite qui compte des brouillons punit la mémoire.*
 *
 * ── DEUX LIEUX IDENTIQUES NE SONT PAS DEUX CHOIX ───────────────────────────
 * Un alternatif qui répète le principal donne à l'Expéditeur une liste de deux
 * entrées entre lesquelles rien ne le départage. Le doublon est donc refusé —
 * et il est défini sur ce que l'Expéditeur VOIT (la nature, la souplesse, le
 * rayon, la précision écrite), pas sur l'égalité d'objets.
 */

/** Deux lieux par type, pas trois : un principal, un alternatif. */
export const MAX_LIEUX_PAR_TYPE = 2;

/** La forme minimale qu'un lieu doit avoir pour que ces règles s'appliquent. */
export type LieuComparable = {
  kind: string;
  flexibility: string;
  /**
   * OPTIONNEL **et** nullable, et ce n'est pas du laxisme : le contrat du
   * serveur l'écrit `.optional().nullable()`, donc un lieu peut arriver sans
   * la clé comme avec la clé à `null`. *Les deux formes du vide doivent se
   * confondre, sinon un doublon passe en portant l'autre.*
   */
  radiusKm?: number | null;
  /**
   * D232 (3c) — le NOM du lieu, PUBLIC. Il entre dans l'empreinte du doublon :
   * *deux lieux qui ne diffèrent que par leur nom sont deux lieux différents
   * POUR CELUI QUI LES LIT.*
   */
  label?: string | null;
  details?: string | null;
  /** D233 (3d) — la ville du lieu, rendue par le relais Places. */
  city?: string | null;
};

/** Un lieu tel que le brouillon le porte : il peut être retiré sans être perdu. */
export type LieuDuBrouillon = LieuComparable & { actif: boolean };

/**
 * Ce qui part au serveur : les lieux **actifs**, dans l'ordre, bornés à deux.
 *
 * La borne est appliquée ICI et non à l'affichage : un écran qui montrerait
 * trois cartes et n'en enverrait que deux mentirait sur ce qui est publié.
 */
export function lieuxAEnvoyer<T extends { actif: boolean }>(lieux: readonly T[]): T[] {
  return lieux.filter((lieu) => lieu.actif).slice(0, MAX_LIEUX_PAR_TYPE);
}

/** Un texte saisi, réduit à ce qui le distingue d'un autre. */
function precisionNormalisee(texte: string | null | undefined): string {
  return (texte ?? '').trim().toLocaleLowerCase();
}

/**
 * Deux lieux n'en font qu'un pour l'Expéditeur.
 *
 * On compare ce qu'il VOIT — la nature, la souplesse, le rayon, la précision
 * écrite — le NOM, la nature, la souplesse, le rayon, la précision — et non
 * l'identité des objets : deux cartes construites séparément ne sont jamais le
 * même objet, et c'est pourtant le doublon qu'on veut refuser.
 */
export function estLeMemeLieu(a: LieuComparable, b: LieuComparable): boolean {
  return (
    a.kind === b.kind &&
    a.flexibility === b.flexibility &&
    (a.radiusKm ?? null) === (b.radiusKm ?? null) &&
    precisionNormalisee(a.label) === precisionNormalisee(b.label) &&
    precisionNormalisee(a.details) === precisionNormalisee(b.details)
  );
}

/** Vrai quand la liste ENVOYÉE contiendrait deux fois le même lieu. */
export function contientUnDoublon(lieux: readonly LieuDuBrouillon[]): boolean {
  const envoyes = lieuxAEnvoyer(lieux);
  for (let i = 0; i < envoyes.length; i += 1) {
    for (let j = i + 1; j < envoyes.length; j += 1) {
      if (estLeMemeLieu(envoyes[i], envoyes[j])) return true;
    }
  }
  return false;
}

/** Peut-on encore ajouter un lieu alternatif à ce bloc ? */
export function peutAjouterUnLieu(lieux: readonly LieuDuBrouillon[]): boolean {
  return lieuxAEnvoyer(lieux).length < MAX_LIEUX_PAR_TYPE;
}

/**
 * Le lieu PRINCIPAL d'un bloc : le premier qui part, donc le premier actif.
 *
 * `null` quand le bloc est vide — et c'est précisément ce que la publication
 * refuse.
 */
export function lieuPrincipal<T extends { actif: boolean }>(lieux: readonly T[]): T | null {
  return lieuxAEnvoyer(lieux)[0] ?? null;
}

/** Ce qui empêche de publier, bloc par bloc. */
export type ManqueDeLieu = 'lieuRemise' | 'lieuLivraison' | 'doublonRemise' | 'doublonLivraison';

/**
 * Ce qui manque, ou ce qui se répète.
 *
 * Rendu dans un ORDRE stable : un message qui change de place d'un rendu à
 * l'autre se lit comme un second message.
 */
export function manquesDeLieux(blocs: {
  remise: readonly LieuDuBrouillon[];
  livraison: readonly LieuDuBrouillon[];
}): ManqueDeLieu[] {
  const manques: ManqueDeLieu[] = [];
  if (lieuPrincipal(blocs.remise) === null) manques.push('lieuRemise');
  else if (contientUnDoublon(blocs.remise)) manques.push('doublonRemise');
  if (lieuPrincipal(blocs.livraison) === null) manques.push('lieuLivraison');
  else if (contientUnDoublon(blocs.livraison)) manques.push('doublonLivraison');
  return manques;
}

/* ── D233 (3d) — LA COHÉRENCE DES VILLES ───────────────────────────────── */

/**
 * **CETTE RÈGLE ÉTAIT NOMMÉE ET REPORTÉE PAR D231**, et le report avait une
 * condition de levée : *« elle attend que le lieu porte sa ville »*. Il la
 * porte depuis D233 — le relais Places la rend —, donc elle s'écrit.
 *
 * Tant que le lieu était un TEXTE LIBRE, comparer « T2E, hall des départs » à
 * « Paris » aurait averti sur presque tous les lieux justes. *Un balayage à
 * faux positifs coûte autant qu'un trou, parce qu'on finit par le désactiver.*
 */

/**
 * Deux noms de ville réduits à ce qui les compare : sans accents, sans casse,
 * sans ponctuation ni espaces multiples.
 *
 * « Saint-Étienne », « SAINT ETIENNE » et « saint-etienne » sont la même ville
 * pour celui qui lit, et Google ne garantit aucune de ces formes.
 */
function villeNormalisee(nom: string | null | undefined): string {
  return (nom ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Vrai quand le lieu est DANS une autre ville que celle du trajet.
 *
 * **`false` dès qu'un des deux est inconnu**, et c'est la décision centrale :
 * un lieu tapé à la main, une ville sans détail, un service muet — *on
 * n'avertit pas sur une absence, on avertit sur une DIFFÉRENCE.* Avertir dans
 * le doute, c'est ce qui fait désactiver un avertissement.
 */
export function villeIncoherente(
  villeDuTrajet: string | null | undefined,
  villeDuLieu: string | null | undefined
): boolean {
  const trajet = villeNormalisee(villeDuTrajet);
  const lieu = villeNormalisee(villeDuLieu);
  if (trajet === '' || lieu === '') return false;
  return trajet !== lieu;
}

/**
 * Les lieux d'un bloc qui sont dans une autre ville — par leur INDEX, pour que
 * l'écran sache lequel signaler.
 *
 * **Ceci AVERTIT, cela ne bloque PAS** (cadrage, et c'est juste) : un aéroport
 * est souvent dans une autre commune que la ville qu'il dessert — Roissy n'est
 * pas Paris, et c'est pourtant le bon lieu. *Un avertissement qui bloque n'est
 * plus un avertissement, c'est un refus mal nommé.*
 */
export function lieuxDansUneAutreVille(
  lieux: readonly (LieuDuBrouillon & { city?: string | null })[],
  villeDuTrajet: string | null | undefined
): number[] {
  const indices: number[] = [];
  lieux.forEach((lieu, index) => {
    if (lieu.actif && villeIncoherente(villeDuTrajet, lieu.city)) indices.push(index);
  });
  return indices;
}
