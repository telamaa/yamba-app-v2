/**
 * fraicheur-du-client.ts — LE CLIENT PRISMA SUIT-IL ENCORE LE SCHÉMA ? (D234)
 * ==============================================================================
 * **Ce qui a été mesuré le 06/12, en recette sur un iPhone physique.**
 * `POST /api/trips` rendait **500** — dix-huit fois, toutes identiques :
 * `PrismaClientValidationError: Unknown argument « label »`. Le champ existait
 * au schéma depuis D232 ; le client GÉNÉRÉ ne le connaissait pas.
 *
 * ── LA CAUSE N'EST PAS UNE FAUTE DE CODE ────────────────────────────────────
 * Le client Prisma est généré **dans `node_modules`, hors de git**. Un
 * changement de branche réécrit `prisma/schema.prisma` et **ne touche pas le
 * client** : celui-ci se périme en silence.
 *
 * *Ce qui n'est pas versionné ne suit pas les branches ; ce qui ne suit pas les
 * branches se périme sans le dire.*
 *
 * Et aucun des 21 contrôles ne pouvait le voir, pour une raison qui mérite
 * d'être retenue : **la CI lance elle-même `npx prisma generate`**. *Un
 * contrôle qui accomplit lui-même le geste manquant ne peut pas constater
 * qu'il manque ailleurs.*
 *
 * ── CE MODULE EST PUR, ET C'EST LA SEULE FAÇON DE L'ÉPROUVER ────────────────
 * Comparer deux inventaires de champs est une fonction ; lire un fichier et
 * interroger le DMMF n'en est pas une. Le branchement vit à côté, en quelques
 * lignes (`verifier-la-fraicheur.ts`) — forme de D110.
 *
 * C'est indispensable ici : **une garde qui ne se déclenche jamais quand tout
 * va bien ne se vérifie que par une fiche.**
 */

/** Un inventaire : le nom d'un bloc (`model` ou `type`) → ses champs. */
export type InventaireDeChamps = Record<string, string[]>;

/**
 * Les blocs `model` et `type` d'un schéma Prisma, et leurs champs.
 *
 * **Lecture délibérément GROSSIÈRE, et c'est un choix.** Écrire un analyseur de
 * schéma Prisma serait écrire un second Prisma ; on ne cherche pas à comprendre
 * le schéma, seulement à répondre à *« ce nom de champ existe-t-il des deux
 * côtés ? »*. Une garde qui doit être exacte pour servir n'aurait pas sa place
 * au démarrage d'un service.
 *
 * Ce qui est volontairement ignoré :
 *   • les `enum`, qui n'ont pas de champs ;
 *   • les attributs de bloc (`@@index`, `@@map`…), qui commencent par `@` ;
 *   • les commentaires `//` et `///` ;
 *   • tout ce qui suit le nom du champ (son type, ses attributs).
 */
export function champsDuSchema(source: string): InventaireDeChamps {
  const inventaire: InventaireDeChamps = {};
  let bloc: string | null = null;

  for (const ligneBrute of source.split('\n')) {
    const ligne = ligneBrute.trim();
    // Les commentaires d'abord : un `///` au-dessus d'un champ ne doit pas
    // devenir un champ, et un `//` peut contenir n'importe quoi.
    if (ligne.startsWith('//')) continue;

    const ouverture = /^(model|type)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{/.exec(ligne);
    if (ouverture) {
      bloc = ouverture[2];
      inventaire[bloc] = [];
      continue;
    }
    if (bloc === null) continue;
    if (ligne === '}') {
      bloc = null;
      continue;
    }
    // Un attribut de bloc n'est pas un champ.
    if (ligne.startsWith('@@')) continue;

    const champ = /^([A-Za-z_][A-Za-z0-9_]*)\s+\S/.exec(ligne);
    if (champ) inventaire[bloc].push(champ[1]);
  }
  return inventaire;
}

/** Ce que le client GÉNÉRÉ connaît, dans la même forme. */
export function champsDuClient(dmmf: {
  datamodel: {
    models?: { name: string; fields: { name: string }[] }[];
    types?: { name: string; fields: { name: string }[] }[];
  };
}): InventaireDeChamps {
  const inventaire: InventaireDeChamps = {};
  for (const bloc of [...(dmmf.datamodel.models ?? []), ...(dmmf.datamodel.types ?? [])]) {
    inventaire[bloc.name] = bloc.fields.map((f) => f.name);
  }
  return inventaire;
}

/**
 * Un écart : ce que le schéma déclare et que le client ignore.
 *
 * `champ: null` signifie **le bloc entier** — un `model` ou un `type` que le
 * client ne connaît pas du tout. C'est le cas D248 : `db.userBlock` valait
 * `undefined`, et tout appel dessus jetait `Cannot read properties of
 * undefined (reading 'findMany')`.
 */
export type EcartDeFraicheur = { bloc: string; champ: string | null };

/**
 * CE QUE LE CLIENT NE SAIT PAS ENCORE.
 *
 * **Le sens de la comparaison est le sujet.** On ne signale QUE les champs
 * présents au schéma et absents du client — c'est-à-dire ce qui fera échouer
 * une écriture. L'inverse (un champ que le client connaît et que le schéma n'a
 * plus) est **inoffensif** : personne ne l'écrit, et le signaler ferait rougir
 * la garde sur un simple retour en arrière de branche.
 *
 * *Une garde qui crie dans les deux sens finit par être éteinte.*
 *
 * ── D248 — UN BLOC ABSENT EST UN ÉCART, ET IL NE L'ÉTAIT PAS ────────────────
 * **Jusqu'au 08/12, un bloc absent du client était IGNORÉ**, au motif qu'il
 * pouvait signaler un client jamais généré ou un schéma d'un autre monde. La
 * raison était réelle ; la conclusion, trop large. Le prix, mesuré : D244
 * ajoute le modèle `UserBlock`, le client ne le connaît pas, et la recherche
 * rend **500 à tout membre connecté** — sur le même iPhone et avec le même
 * symptôme que l'incident qui avait fait naître cette garde deux jours plus
 * tôt.
 *
 * Les deux cas se distinguent pourtant très bien : un client qui ne connaît
 * **aucun** bloc du schéma n'est pas mesurable ; un client qui en connaît 43
 * sur 44 est simplement **périmé**.
 *
 * > **Une garde qui ne peut pas distinguer deux cas doit se taire ; si elle
 * > PEUT les distinguer, se taire n'est plus de la prudence, c'est un angle
 * > mort.**
 *
 * D'où la seule exception conservée : **l'intersection vide**, qui rend `[]`
 * et laisse démarrer (doctrine D234 ① inchangée).
 */
export function ecartsDeFraicheur(
  schema: InventaireDeChamps,
  client: InventaireDeChamps
): EcartDeFraicheur[] {
  // L'intersection : combien de blocs du schéma le client connaît-il ? Zéro
  // veut dire « je ne peux pas mesurer » (client vide, ou schéma d'un autre
  // monde) — et dans ce cas on se tait, comme avant D248.
  const enCommun = Object.keys(schema).filter((bloc) => client[bloc] !== undefined).length;
  if (enCommun === 0) return [];

  const ecarts: EcartDeFraicheur[] = [];
  for (const [bloc, champs] of Object.entries(schema)) {
    const connus = client[bloc];
    // D248 — le bloc entier manque : inutile d'énumérer ses champs, c'est UN
    // écart, et le plus grave (toute lecture dessus jette).
    if (connus === undefined) {
      ecarts.push({ bloc, champ: null });
      continue;
    }
    const vus = new Set(connus);
    for (const champ of champs) {
      if (!vus.has(champ)) ecarts.push({ bloc, champ });
    }
  }
  return ecarts;
}

/**
 * Le message d'arrêt. Il nomme les champs ET la commande.
 *
 * *Un message qui dit qu'il y a un problème sans dire lequel oblige à refaire
 * le diagnostic qu'il vient de faire.* Les écarts sont donc énumérés — bornés à
 * dix, parce qu'au-delà c'est le client entier qui est périmé et que la
 * cinquantième ligne n'apprend plus rien.
 */
export const COMMANDE_DE_GENERATION = 'npx prisma generate';

export function messageDeFraicheur(ecarts: readonly EcartDeFraicheur[]): string {
  // D248 — un bloc entier manquant se NOMME comme tel : « UserBlock.undefined »
  // ferait chercher un champ qui n'existe pas.
  const montres = ecarts
    .slice(0, 10)
    .map((e) => (e.champ === null ? `${e.bloc} (modèle entier)` : `${e.bloc}.${e.champ}`));
  const reste = ecarts.length - montres.length;
  const liste = montres.join(', ') + (reste > 0 ? ` (et ${reste} autre(s))` : '');
  return (
    `Le client Prisma est PÉRIMÉ : le schéma déclare ${ecarts.length} élément(s) ` +
    `qu'il ignore — ${liste}. ` +
    `Le client est généré dans node_modules, hors de git : un changement de ` +
    `branche ne le met PAS à jour. Lance \`${COMMANDE_DE_GENERATION}\` puis ` +
    `redémarre le service.`
  );
}
