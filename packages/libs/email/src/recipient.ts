/**
 * recipient.ts — « peut-on écrire à ce compte ? » (D35 4A), UNE règle pour tous les résolveurs
 * ===========================================================================================
 * Chaque service réécrivait son propre test (`isDeleted || emailSuppressedAt`) — et deux l'avaient
 * oublié (recette 02-ADMIN § 5.5 : ANO-ADM-10 emails d'administration des trajets, ANO-ADM-11 emails
 * aux super administrateurs). La règle vit ici, pure, avec le fragment Prisma qui la traduit.
 *
 * Piège Mongo : `emailSuppressedAt: null` ne voit pas un champ ABSENT → `OR [null, isSet: false]`.
 * Le fragment est rendu sous `AND` pour ne jamais écraser un `OR` de l'appelant.
 */

export type EmailRecipientCandidate = {
  email?: string | null;
  isDeleted?: boolean | null;
  emailSuppressedAt?: Date | string | null;
};

/** Pur : vrai si un email transactionnel peut partir vers ce compte. */
export function canReceiveEmail(u: EmailRecipientCandidate | null | undefined): boolean {
  if (!u || !u.email || !u.email.trim()) return false;
  if (u.isDeleted) return false;
  return !u.emailSuppressedAt;
}

/** Fragment Prisma à combiner : `where: { ...autres, AND: [reachableRecipientWhere()] }`. */
export function reachableRecipientWhere(): { isDeleted: false; OR: Array<Record<string, unknown>> } {
  return { isDeleted: false, OR: [{ emailSuppressedAt: null }, { emailSuppressedAt: { isSet: false } }] };
}

/**
 * **D224 — `suppressionReasonLabel` A ÉTÉ RETIRÉE D'ICI.** Son commentaire la
 * destinait à « la fiche admin » ; `UserFileView.tsx` recopiait ses deux
 * libellés sans jamais l'importer — et il ne le POUVAIT pas : mesuré,
 * `admin-ui` n'importe aucun `@packages`, et ce paquet tire `ejs` et
 * `nodemailer`. Les faire entrer dans un bundle Next pour deux libellés est un
 * mauvais marché.
 *
 * Les libellés restent donc où ils sont lus, en vocabulaire d'administration.
 * Ce qui reste à garder, c'est que la table du front couvre bien l'union
 * FERMÉE `SuppressionReason` : une fiche de parité la lit avec `readFileSync`,
 * jamais par un import (D93). *Quand on ne peut pas partager le code, on
 * partage la vérification.*
 */
