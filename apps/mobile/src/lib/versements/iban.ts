/**
 * iban.ts — LE CONTRÔLE DE FORMAT, CHEZ NOUS, AVANT STRIPE (R77.9).
 * ===================================================================
 * **Pur, zéro import.** Éprouvé par le harnais (`testEnvironment: node`, A223).
 *
 * ── CE QU'IL EST, ET CE QU'IL N'EST PAS ────────────────────────────────────
 * C'est une **politesse**, pas une autorité. Stripe reste le seul à dire si un
 * compte existe et s'il appartient au Voyageur ; ce module évite seulement
 * l'aller-retour réseau sur une faute de frappe, et donne une erreur **sous le
 * champ** plutôt qu'un refus opaque trois secondes plus tard.
 *
 * > *Une validation côté client n'autorise rien : elle économise une attente.*
 *
 * ── ⛔ ET IL FAIT LE VRAI CONTRÔLE, PAS UNE RESSEMBLANCE ───────────────────
 * Vérifier « deux lettres, deux chiffres, et c'est long » laisserait passer
 * **une transposition de deux chiffres** — la faute de frappe la plus courante
 * sur un IBAN recopié. La clé de contrôle **mod 97** (ISO 13616) l'attrape :
 * c'est précisément ce pour quoi elle existe. *Un contrôle qui ressemble à un
 * contrôle rassure sans protéger.*
 *
 * Le calcul se fait **chiffre par chiffre**, jamais par `BigInt` ni par
 * `Number` : un IBAN de 34 caractères donne un entier de ~40 chiffres, très
 * au-delà de `Number.MAX_SAFE_INTEGER`. *Un dépassement silencieux rendrait un
 * reste faux, donc un IBAN valide refusé — ou l'inverse.*
 */

/** Les longueurs officielles, par pays. Un pays absent n'est pas refusé : il est inconnu. */
const LONGUEURS: Record<string, number> = {
  FR: 27, BE: 16, DE: 22, ES: 24, IT: 27, PT: 25, NL: 18, LU: 20, CH: 21,
  GB: 22, IE: 22, AT: 20, PL: 28, SE: 24, DK: 18, FI: 18, NO: 15, MC: 27,
  MA: 28, TN: 24, SN: 28, CI: 28, CM: 27, GA: 27, CG: 27, ML: 28, BF: 28,
};

/** Espaces, tirets et minuscules disparaissent : on compare des IBAN, pas des mises en forme. */
export function normaliserLIban(saisi: string): string {
  return saisi.replace(/[\s-]/g, '').toUpperCase();
}

export type RefusDIban = 'vide' | 'forme' | 'longueur' | 'cle';

/**
 * Le reste de la division par 97, calculé **chiffre par chiffre**.
 *
 * On déplace les quatre premiers caractères à la fin (règle ISO), on remplace
 * chaque lettre par sa position + 9 (`A` → 10 … `Z` → 35), puis on divise au
 * fil de la lecture.
 */
function resteMod97(iban: string): number {
  const reordonne = iban.slice(4) + iban.slice(0, 4);
  let reste = 0;
  for (const caractere of reordonne) {
    const code = caractere.charCodeAt(0);
    // 0-9 → le chiffre ; A-Z → deux chiffres (10 à 35).
    const morceau =
      code >= 48 && code <= 57 ? String(code - 48)
      : code >= 65 && code <= 90 ? String(code - 55)
      : null;
    if (morceau === null) return -1;
    for (const chiffre of morceau) reste = (reste * 10 + Number(chiffre)) % 97;
  }
  return reste;
}

/**
 * L'IBAN est-il **structurellement** valide ? Rend `null` si oui, le motif du
 * refus sinon — *une règle ne rend que des CODES* (D44), l'écran les traduit.
 */
export function refusDeLIban(saisi: string): RefusDIban | null {
  const iban = normaliserLIban(saisi);
  if (iban.length === 0) return 'vide';
  // Deux lettres de pays, deux chiffres de clé, puis du alphanumérique.
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(iban)) return 'forme';
  const attendue = LONGUEURS[iban.slice(0, 2)];
  // ⚠️ Un pays absent de la table n'est pas refusé : *on ne refuse pas ce
  // qu'on ne connaît pas*, Stripe tranchera. Mais un pays CONNU dont la
  // longueur ne colle pas est une faute de frappe certaine.
  if (attendue !== undefined && iban.length !== attendue) return 'longueur';
  if (resteMod97(iban) !== 1) return 'cle';
  return null;
}

/**
 * La longueur attendue pour un pays, ou `null` si on ne la connaît pas.
 *
 * ⛔ **Exportée pour que l'écran puisse DIRE le nombre.** Un refus
 * « longueur » sans chiffre oblige le membre à compter ses caractères :
 * *« cet IBAN ne semble pas valide » n'est pas un diagnostic, c'est un
 * haussement d'épaules.* `null` signifie « pays inconnu de la table », et
 * l'écran se rabat alors sur la phrase générale — *on ne reproche pas une
 * longueur qu'on ne connaît pas.*
 */
export function longueurAttendueDeLIban(pays: string): number | null {
  return LONGUEURS[pays.toUpperCase()] ?? null;
}

/**
 * L'IBAN **groupé par quatre**, comme il est imprimé sur un relevé.
 *
 * C'est une aide à la SAISIE et à la relecture : vingt-sept caractères d'un
 * seul tenant ne se vérifient pas à l'œil. *Un format qui aide à relire évite
 * la faute qu'aucune clé ne rattrape — celle qu'on ne voit pas.*
 *
 * ⚠️ **Il ne nettoie que les espaces** : tout le reste est rendu tel quel,
 * y compris ce qui n'a rien à faire là. *Une mise en forme qui corrige la
 * saisie cache la faute au lieu de la montrer* — c'est `refusDeLIban` qui
 * refuse, pas l'affichage.
 */
export function grouperLIban(saisi: string): string {
  const sansEspace = saisi.replace(/\s/g, '').toUpperCase();
  return (sansEspace.match(/.{1,4}/g) ?? []).join(' ');
}

/** Le pays d'un IBAN — les deux premières lettres. `null` si illisible. */
export function paysDeLIban(saisi: string): string | null {
  const iban = normaliserLIban(saisi);
  return /^[A-Z]{2}/.test(iban) ? iban.slice(0, 2) : null;
}

/** Les quatre derniers chiffres, pour l'écho après enregistrement. */
export function quatreDerniers(saisi: string): string | null {
  const iban = normaliserLIban(saisi);
  return iban.length >= 4 ? iban.slice(-4) : null;
}

/**
 * Un titulaire plausible : deux mots au moins, rien de vide.
 *
 * ⛔ **On ne valide PAS un nom au-delà de cela.** Les noms du monde réel
 * contiennent des apostrophes, des traits d'union, des particules, une seule
 * lettre parfois. *Un contrôle de nom trop strict refuse des gens qui existent*
 * — c'est la leçon des quatre `getInitials` du dépôt.
 */
export function titulaireEstPlausible(saisi: string): boolean {
  return saisi.trim().length >= 2;
}
