/**
 * @packages/noms — un nom s'écrit comme son porteur l'écrit (D172)
 * ================================================================
 * **LE CONSTAT, COMPTÉ.** `.firstName` est lu **487 fois dans 196 fichiers**,
 * `.lastName` 156 fois dans 80. Corriger la capitale à l'affichage signifierait
 * toucher 487 sites, et en oublier — les e-mails, les reçus, les notifications
 * ne passent par aucun composant.
 *
 * **D'où la décision : on normalise à la FRONTIÈRE, pas à l'affichage.** Le nom
 * est mis en forme quand il est ÉCRIT (inscription, profil, destinataire d'un
 * colis) ; tout ce qui le lit ensuite — les 487 sites, les e-mails, les reçus,
 * les PDF que personne n'a encore écrits — reçoit une valeur déjà juste, sans
 * une ligne de changement. *Une donnée correcte rend corrects les
 * consommateurs qu'on n'a pas recensés.*
 *
 * ── L'ARBITRAGE CENTRAL : ON CAPITALISE, ON NE DÉCAPITALISE JAMAIS ──────────
 * Le réflexe est d'écrire ceci, et c'est ce que le dépôt faisait :
 *
 * ```ts
 * firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase()
 * ```
 *
 * Ce `toLowerCase()` **détruit des noms réels** : « McDonald » → « Mcdonald »,
 * « DiCaprio » → « Dicaprio », « van der Sar » → « Van der sar », « LeBlanc »
 * → « Leblanc ». Et il ne répare même pas le cas visé : « jean-pierre » devient
 * « Jean-pierre ».
 *
 * **La règle retenue ne met en capitale que la première lettre d'un composant
 * qui commence par une minuscule, et ne touche à RIEN d'autre.** Elle répare
 * « enrique » → « Enrique », « jean-pierre » → « Jean-Pierre », « o'neil » →
 * « O'Neil », et laisse « McDonald », « DiCaprio », « van der Sar » intacts.
 *
 * *Un nom est la façon dont son porteur l'écrit.* Une normalisation agressive
 * n'est pas une amélioration : c'est une correction imposée à quelqu'un sur son
 * propre nom, et elle se trompe sur des noms parfaitement courants.
 *
 * ── LES PARTICULES : LA RÈGLE LA PLUS JUSTE EST DE NE PAS Y TOUCHER ─────────
 * La demande était de « proposer la règle la plus juste » pour `de`, `du`,
 * `van`… L'usage français veut « Charles **de** Gaulle » en minuscule après le
 * prénom, et « **De** Gaulle » en tête de phrase. Mais :
 *
 * · « **De** Niro » garde sa capitale, toujours ;
 * · « **Van** Damme » aussi, alors que « **van** der Sar » non ;
 * · « **Du** Bois » américain contre « **du** Bois » français.
 *
 * **Distinguer ces cas demande de connaître la personne, pas la chaîne.** Toute
 * table de particules se trompera sur une partie des membres, et elle se
 * trompera en *décapitalisant* — c'est-à-dire de façon visible et vexante.
 *
 * **La règle retenue est donc : une particule saisie en minuscule le reste,
 * OÙ QU'ELLE SOIT — y compris en tête.** « jean de la fontaine » → « Jean de la
 * Fontaine » ; « van der sar » → « van der Sar » ; « de sá » → « de Sá ».
 *
 * *Le premier jet capitalisait la particule en TÊTE*, en se disant que « De
 * Gaulle » est l'usage des formulaires. Deux fiches l'ont immédiatement
 * contredit : **« van der Sar » et « de Sá » sont des noms de FAMILLE dont la
 * particule est en tête**, et un nom de famille s'affiche toujours après un
 * prénom — « Enrique van der Sar », jamais « Enrique Van der Sar ». La
 * condition « sauf en tête » abîmait donc précisément les noms qu'elle
 * prétendait servir.
 *
 * La règle finale est plus simple, et c'est le signe qu'elle est juste : **on
 * capitalise la première lettre de tout composant qui commence par une
 * minuscule, sauf les particules.** Rien, nulle part, n'est jamais mis en
 * minuscule — le module ne décapitalise pas, il s'abstient de capitaliser. Et
 * une particule que le membre a écrite en capitale (« De Niro », « Van
 * Damme ») reste telle quelle, ce qui rend la table inoffensive.
 *
 * ── CE MODULE EST PUR ET SANS AUCUN IMPORT ──────────────────────────────────
 * Il est partagé par les services ET le site ; le téléphone en garde une copie
 * octet pour octet (son bundle ne peut pas tirer `@packages/*`, A223), et une
 * fiche compare les deux.
 */

/**
 * Les séparateurs internes d'un nom. **Chacun ouvre un nouveau composant, donc
 * une nouvelle capitale** : c'est ce qui répare « jean-pierre » et « o'neil ».
 *
 * L'apostrophe courbe (U+2019) est là parce que les claviers iOS et Android la
 * produisent par défaut : *un séparateur absent de la liste est un nom mal mis
 * en forme sur la moitié des appareils.*
 */
const SEPARATEURS = [' ', '-', "'", '’'] as const;

/**
 * Les particules qui gardent leur minuscule, **où qu'elles soient**. Liste
 * volontairement COURTE : chaque entrée est un pari sur des noms qu'on ne
 * connaît pas, et le module ne décapitalise jamais — il s'abstient seulement de
 * capitaliser. C'est ce qui rend la table inoffensive : au pire, une particule
 * reste en minuscule alors qu'elle méritait sa capitale, et le membre peut la
 * corriger lui-même en la saisissant ainsi.
 */
export const PARTICULES = [
  'de',
  'du',
  'des',
  'la',
  'le',
  'les',
  'van',
  'von',
  'der',
  'den',
  'da',
  'dos',
  'del',
  'di',
  'bin',
  'ibn',
  'al',
] as const;

const particules = new Set<string>(PARTICULES);

/** Une lettre déjà en capitale, ou un caractère sans casse (chiffre, signe). */
function dejaEnCapitale(lettre: string): boolean {
  return lettre === lettre.toLocaleUpperCase() && lettre !== lettre.toLocaleLowerCase();
}

/**
 * Met en forme un nom ou un prénom.
 *
 * **Ce qu'elle fait** : réduit les espaces multiples et les blancs de bord, puis
 * met une capitale à la première lettre de chaque composant qui commence par
 * une minuscule.
 *
 * **Ce qu'elle ne fait JAMAIS** : mettre quoi que ce soit en minuscule, retirer
 * un caractère, réordonner, tronquer. Elle est donc **non destructrice par
 * construction** — ce qui règle du même coup la contrainte « ne pas écraser un
 * nom vérifié » : il n'y a rien à écraser.
 *
 * `null`, `undefined` et une chaîne de blancs rendent `''`. *Rendre `null`
 * obligerait chaque appelant à se protéger, et c'est ainsi qu'on obtient
 * « undefined NaN » à l'écran* (A224 lot 4).
 */
export function nomMisEnForme(valeur: string | null | undefined): string {
  const propre = (valeur ?? '').replace(/\s+/g, ' ').trim();
  if (propre.length === 0) return '';

  /**
   * **On découpe en GARDANT les séparateurs**, et on recompose à l'identique.
   * Un `split`/`join` normaliserait l'apostrophe courbe en droite — donc
   * modifierait le nom, ce que ce module ne fait jamais.
   *
   * Le premier jet parcourait les caractères un à un en indexant la chaîne par
   * `resultat.length` : cela mélange les unités UTF-16 (`.length`) et les points
   * de code (`for…of`), et se décale dès qu'un nom contient un caractère hors
   * du plan de base. *Un index pris sur une autre unité que celle qu'on
   * parcourt est juste jusqu'au premier caractère inhabituel.*
   */
  const morceaux = propre.split(/([ \-'\u2019])/u).filter((m) => m.length > 0);

  return morceaux
    .map((morceau) => {
      if ((SEPARATEURS as readonly string[]).includes(morceau)) return morceau;
      // Pas de condition de RANG : voir l'en-tête. « van der Sar » et « de Sá »
      // sont des noms de famille dont la particule est en tête.
      const estParticule = particules.has(morceau.toLocaleLowerCase());
      const premiere = [...morceau][0] ?? '';
      if (estParticule || dejaEnCapitale(premiere)) return morceau;
      return premiere.toLocaleUpperCase() + morceau.slice(premiere.length);
    })
    .join('');
}

/**
 * Le nom complet pour l'affichage. **Prénom puis nom, tous deux mis en forme de
 * la même façon** — et le nom n'est PAS mis en capitales.
 *
 * Le dépôt rendait « Enrique GOIO » (`lastName.toUpperCase()`). Ce n'est pas la
 * demande, et c'est un choix lourd : le tout-capitales est la convention des
 * formulaires administratifs, pas celle d'un produit qui tutoie ses membres.
 *
 * Rend `''` quand les deux sont vides, et non un tiret cadratin : *un repli
 * décoratif placé dans un formateur se retrouve dans un e-mail, un reçu et une
 * notification, là où l'appelant aurait voulu ne rien écrire du tout.*
 */
export function nomCompletMisEnForme(
  prenom: string | null | undefined,
  nom: string | null | undefined
): string {
  return [nomMisEnForme(prenom), nomMisEnForme(nom)].filter((p) => p.length > 0).join(' ');
}

/**
 * Le nom public abrégé : prénom entier, initiale du nom. C'est la forme que le
 * produit sert partout où le nom de famille complet n'a pas à être public
 * (cartes de trajet, listes, avis).
 *
 * **L'initiale vient du nom MIS EN FORME**, donc « goio » rend « G. » et non
 * « g. ». C'était le défaut de D88, attrapé quatre fois par A224 lot 4 : chaque
 * copie prenait `charAt(0)` sur la valeur BRUTE.
 */
export function nomPublicMisEnForme(
  prenom: string | null | undefined,
  nom: string | null | undefined
): string {
  const p = nomMisEnForme(prenom);
  const initiale = initialeDuNom(nomMisEnForme(nom));
  if (initiale.length === 0) return p;
  if (p.length === 0) return `${initiale}.`;
  return `${p} ${initiale}.`;
}

/**
 * L'initiale d'un nom de famille : **la première lettre du premier composant
 * qui n'est PAS une particule.**
 *
 * *Le premier jet prenait `charAt(0)` tout court*, ce qui rendait « Marie d. »
 * pour « de la Fontaine » et « Enrique v. » pour « van der Sar ». Une fiche l'a
 * attrapé, et le défaut est de fond : **une abréviation dont le but est de
 * rester reconnaissable ne peut pas se réduire à une particule**, qui est
 * précisément la partie du nom qui n'identifie personne.
 */
function initialeDuNom(nom: string): string {
  for (const morceau of nom.split(/[ \-'\u2019]/u)) {
    if (morceau.length === 0) continue;
    if (particules.has(morceau.toLocaleLowerCase())) continue;
    return [...morceau][0] ?? '';
  }
  // Un nom qui n'est QUE des particules : on rend sa première lettre plutôt que
  // rien. *Un cas absurde doit rendre quelque chose, pas disparaître.*
  return [...nom][0] ?? '';
}
