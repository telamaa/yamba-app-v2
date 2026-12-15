/**
 * mentions-legales.ts — les mentions légales, et ce qui leur manque (R57.1).
 * ===========================================================================
 * **Pur, zéro import** : les DEUX fronts le lisent (le site rend la page, le
 * téléphone l'ouvrira dans ses réglages), et *un texte juridique recopié d'un
 * front à l'autre est un texte juridique qui divergera* (D179 lot 3b).
 *
 * ── POURQUOI UNE DONNÉE STRUCTURÉE, ET PAS DU MARKDOWN ──────────────────────
 * Les quatre autres documents juridiques sont de la **prose** : ils vivent en
 * markdown dans `content/`. Des mentions légales sont des **faits** — une raison
 * sociale, un capital, un numéro. Les écrire en prose obligerait à **inventer des
 * valeurs** pour tenir la phrase.
 *
 * > ⚠️ **Et inventer serait PIRE qu'un lien mort** : un lien mort se voit, une
 * > mention légale fausse est une **exposition juridique**. C'est la raison pour
 * > laquelle R55.1 a masqué ce lien plutôt que de fabriquer la page.
 *
 * Une structure, elle, permet de **rendre ce qui est connu et de nommer ce qui
 * manque** — ce que ce module fait, champ par champ.
 *
 * ── CE QUE LA LOI DEMANDE, ET D'OÙ VIENT LA LISTE ───────────────────────────
 * Le périmètre est celui de la **LCEN, article 6-III** (éditeur professionnel
 * d'un service de communication au public en ligne) : identité de l'éditeur,
 * coordonnées, directeur de la publication, et identité de l'hébergeur. Pour une
 * place de marché s'ajoute le **médiateur de la consommation** (code de la
 * consommation, art. L.616-1).
 *
 * ⚠️ **Ce module ne prétend pas être un avis juridique** : il structure ce qu'un
 * juriste validera. *Nommer ce qu'on ne sait pas est un travail de développeur ;
 * décider que la liste est complète ne l'est pas.*
 */

/** Un champ de mentions légales : sa valeur, ou `null` tant qu'elle est inconnue. */
export type ChampDeMentions = string | null;

export type MentionsLegales = {
  /* ── L'éditeur ─────────────────────────────────────────────────────────── */
  readonly raisonSociale: ChampDeMentions;
  readonly formeJuridique: ChampDeMentions;
  readonly capitalSocial: ChampDeMentions;
  readonly siegeSocial: ChampDeMentions;
  readonly immatriculation: ChampDeMentions;
  readonly tvaIntracommunautaire: ChampDeMentions;
  /* ── Les personnes et le contact ───────────────────────────────────────── */
  readonly directeurDeLaPublication: ChampDeMentions;
  readonly contactEmail: ChampDeMentions;
  readonly contactTelephone: ChampDeMentions;
  /* ── L'hébergeur ───────────────────────────────────────────────────────── */
  readonly hebergeurNom: ChampDeMentions;
  readonly hebergeurAdresse: ChampDeMentions;
  readonly hebergeurTelephone: ChampDeMentions;
  /* ── La médiation (place de marché) ────────────────────────────────────── */
  readonly mediateurNom: ChampDeMentions;
  readonly mediateurAdresse: ChampDeMentions;
};

/**
 * **La seule valeur connue aujourd'hui**, et elle ne vient pas de nulle part :
 * l'adresse du support est documentée « publique par nature » dans le module du
 * site, et R55.1 en a déjà fait la destination de « Nous contacter ».
 *
 * ⚠️ **Tout le reste est `null`, et c'est le livrable.** *Une donnée absente
 * déclarée vaut mieux qu'une donnée inventée : la première se remplit, la seconde
 * se découvre devant un juge.*
 */
export const MENTIONS_LEGALES: MentionsLegales = {
  raisonSociale: null,
  formeJuridique: null,
  capitalSocial: null,
  siegeSocial: null,
  immatriculation: null,
  tvaIntracommunautaire: null,
  directeurDeLaPublication: null,
  contactEmail: "support@yamba.app",
  contactTelephone: null,
  hebergeurNom: null,
  hebergeurAdresse: null,
  hebergeurTelephone: null,
  mediateurNom: null,
  mediateurAdresse: null,
};

/**
 * Les champs **sans lesquels la page ne peut pas être publiée**.
 *
 * La TVA intracommunautaire et le téléphone de contact n'y sont pas : la première
 * n'existe pas pour toutes les formes juridiques, le second n'est obligatoire que
 * si l'éditeur en publie un. *Exiger un champ qui peut légitimement ne pas
 * exister ferait une page éternellement incomplète.*
 */
export const CHAMPS_REQUIS = [
  "raisonSociale",
  "formeJuridique",
  "capitalSocial",
  "siegeSocial",
  "immatriculation",
  "directeurDeLaPublication",
  "contactEmail",
  "hebergeurNom",
  "hebergeurAdresse",
  "mediateurNom",
] as const satisfies readonly (keyof MentionsLegales)[];

/** Ce qu'il manque, nommément. */
export function donneesManquantes(
  mentions: MentionsLegales = MENTIONS_LEGALES,
): readonly string[] {
  return CHAMPS_REQUIS.filter((champ) => {
    const valeur = mentions[champ];
    return typeof valeur !== "string" || valeur.trim() === "";
  });
}

/**
 * La page peut-elle être publiée ?
 *
 * C'est **cette fonction qui rallume le lien du pied de page** : R55.1 masque
 * `/legal/notice` tant qu'elle rend `false`. *Remplir les données suffit ; aucun
 * développeur n'a à se souvenir de rallumer quoi que ce soit.*
 */
export function mentionsCompletes(mentions: MentionsLegales = MENTIONS_LEGALES): boolean {
  return donneesManquantes(mentions).length === 0;
}

/** Les champs renseignés, dans l'ordre de lecture d'une page de mentions. */
export function champsRenseignes(
  mentions: MentionsLegales = MENTIONS_LEGALES,
): readonly (readonly [keyof MentionsLegales, string])[] {
  return (Object.keys(mentions) as (keyof MentionsLegales)[])
    .map((champ) => [champ, mentions[champ]] as const)
    .filter((paire): paire is readonly [keyof MentionsLegales, string] =>
      typeof paire[1] === "string" && paire[1].trim() !== "",
    );
}
