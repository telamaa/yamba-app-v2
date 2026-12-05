/**
 * vibrations.ts — LE CATALOGUE DES MOTIFS ET LA DÉCISION (D217)
 * ==============================================================
 * **PUR, et c'est la frontière A223** : zéro import, pour que le harnais
 * (`testEnvironment: node`) puisse le charger. Tout ce qui TOUCHE au système —
 * `expo-haptics`, le trousseau — vit dans `haptique.ts`, que le harnais ne
 * charge pas. C'est le découpage que `preference-de-theme.ts` / `theme-store.ts`
 * applique depuis D147 : *on ne l'invente pas, on le reprend.*
 *
 * ── CE QUE LE RECENSEMENT A TROUVÉ ──────────────────────────────────────────
 * `expo-haptics` avait **deux** appelants dans tout le dépôt — la marque de
 * réussite et le bandeau d'annulation. Ni l'OTP, ni les favoris, ni aucune
 * erreur de saisie ne vibraient. La discipline était déjà là, et une fiche la
 * gardait (« *une application qui vibre à chaque toucher apprend au membre à
 * ignorer ses vibrations* »). **Ce qui manquait n'était pas la centralisation,
 * c'était l'interrupteur.**
 *
 * ── DEUX MOTIFS, ET PAS CINQ ────────────────────────────────────────────────
 * La demande citait `success`, `error`, `warning`, `selection`, `celebration`.
 * Seuls les deux premiers ont un appelant aujourd'hui, et le dépôt a sa règle
 * pour cela : **une entrée de catalogue sans consommateur est une promesse**
 * (D62). `warning`, `error` et `celebration` sont donc NOMMÉS ci-dessous avec
 * l'écran qui les amènera — ils entreront avec lui, pas avant.
 *
 * ── UNE VIBRATION N'EST PAS UN MOUVEMENT, ET CE N'EST PAS ICI QUE C'EST ÉCRIT ─
 * `devraitVibrer` vit dans `@packages/reussite/mesures` avec sa raison : «
 * Réduire les animations » parle de ce qui bouge à l'écran, et le retour
 * haptique devient le SEUL accusé de réception quand le mouvement est réduit
 * (D152 1C). Le réglage de ce module **s'ajoute** à cette règle, il ne la
 * remplace pas : deux questions distinctes, deux réponses.
 */

/**
 * Ce qu'une vibration VEUT DIRE — jamais la force qu'elle doit avoir. Même
 * discipline que `icones.ts` (D143) : l'écran nomme l'intention, `haptique.ts`
 * est le seul endroit où elle devient un appel de plateforme.
 *
 * **D220 — `error` ENTRE, ET LUI SEUL.** D217 annonçait trois motifs à venir ;
 * la mesure en a retenu un.
 *   · `celebration` n'entre pas : la célébration de MAISON
 *     (`MarqueDeReussite` + `VoleeDePastilles`, D152/D162) vibre déjà
 *     `success`, et inventer un second motif pour une seconde célébration
 *     ferait deux produits ;
 *   · `warning` n'entre pas : le compteur d'essais qui baisse accompagne
 *     TOUJOURS un code refusé, et deux vibrations pour un seul événement sont
 *     du bruit.
 *
 * *Une entrée de catalogue sans consommateur est une promesse* (D62) — y
 * compris quand c'est une promesse qu'on s'est faite à soi-même.
 */
export const MOTIFS_DE_VIBRATION = ['selection', 'success', 'error'] as const;

export type MotifDeVibration = (typeof MOTIFS_DE_VIBRATION)[number];

/** La clé de stockage. Préfixée par le produit : un trousseau est partagé. */
export const CLE_DES_VIBRATIONS = 'yamba.vibrations';

/**
 * **Activées par défaut.** Un retour haptique est ce que les deux systèmes font
 * d'emblée ; le réglage existe pour le retirer, pas pour l'accorder.
 */
export const VIBRATIONS_PAR_DEFAUT = true;

/**
 * Le trousseau ne garde que des chaînes (`stockage-local.ts`), et il faut un
 * garde pour qu'une valeur écrite par une version précédente ne traverse pas.
 */
export type ReglageDeVibration = 'on' | 'off';

export function estUnReglageDeVibration(v: unknown): v is ReglageDeVibration {
  return v === 'on' || v === 'off';
}

export function versLeReglage(actives: boolean): ReglageDeVibration {
  return actives ? 'on' : 'off';
}

/**
 * **`null` VAUT LE DÉFAUT, JAMAIS LE SILENCE.** La lecture du trousseau est
 * asynchrone : tant qu'elle n'a pas répondu — ou si elle échoue — le réglage
 * est inconnu, et inconnu ne veut pas dire « non ».
 *
 * C'est D162 0B mot pour mot : *une valeur « on ne sait pas » qui
 * court-circuite l'affichage ne protège pas l'utilisateur, elle lui retire
 * l'information*. Ce défaut-là s'était vu sur un iPhone réel, où une lecture
 * ratée avait supprimé POUR TOUJOURS la vibration ET l'animation, sans que rien
 * ne le signale.
 */
export function depuisLeReglage(reglage: ReglageDeVibration | null): boolean {
  return reglage === null ? VIBRATIONS_PAR_DEFAUT : reglage === 'on';
}

/**
 * La décision, en un seul endroit : l'app vibre-t-elle ?
 *
 * `actives` vaut `null` tant que le trousseau n'a pas répondu — même règle de
 * repli que `depuisLeReglage`, écrite une fois et appelée des deux côtés.
 */
export function doitVibrer(actives: boolean | null): boolean {
  return actives ?? VIBRATIONS_PAR_DEFAUT;
}
