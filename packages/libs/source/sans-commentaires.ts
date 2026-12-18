/**
 * sans-commentaires.ts — dépouiller un fichier source de ses commentaires (R64).
 * ==============================================================================
 * **Un seul dépouilleur pour tout le dépôt.** Avant ce module il y en avait
 * **189**, un par fiche — et ce n'étaient pas 189 copies, c'étaient autant de
 * VARIANTES, sous **vingt-deux noms** différents (`nu`, `code`, `src`,
 * `CODE_SEUL`, `sansProse`, `corps`, `net`…). Mesuré le 18/12/2026.
 *
 * ## Pourquoi un dépouilleur, d'abord
 *
 * Une fiche qui balaie du source cherche un **usage** et jamais une
 * orthographe, et le piège n'est pas théorique : un fichier EXPLIQUE souvent en
 * commentaire le sens qu'il s'interdit. Sans dépouillage, la fiche rougit sur
 * sa propre explication — **six fois en un mois** dans ce dépôt, la dernière à
 * l'intérieur même du détecteur écrit pour l'éviter (A224 lot 5).
 *
 * ## ⚠️ CE N'EST PAS UNE SUITE DE `.replace`, ET C'EST LA LEÇON DU LOT
 *
 * Le premier jet de ce module enchaînait trois expressions régulières, et
 * documentait fièrement sa limite : *« ce n'est pas un analyseur lexical, une
 * source contenant `"/*"` ouvre un commentaire qui n'en est pas un — limite
 * assumée, aucune des fiches ne la rencontre »*.
 *
 * **C'était faux, et le dépôt portait déjà la réponse en SEPT exemplaires.**
 * `recensement-des-stockages`, `ne-pas-annoncer-avant-de-savoir`,
 * `les-fiches-sont-typecheckees` et quatre autres avaient écrit un vrai
 * parcours caractère par caractère, qui suit l'état « dans une chaîne ». Elles
 * l'avaient écrit parce qu'elles en avaient BESOIN — l'une d'elles porte même
 * la raison en une ligne : *« dépouille les commentaires sans toucher aux
 * chaînes (la leçon d'A226) »*. **La leçon était gravée, et mon premier jet
 * l'a réécrite à l'envers.** Le code ci-dessous est le leur, à un détail près
 * (les accolades JSX).
 *
 * *La leçon est celle de D110, à la lettre : le dépôt avait déjà la solution, et
 * la question n'était pas « comment la faire » mais « où est-elle déjà faite ».*
 * Et celle d'A224 lot 5 : **une limite qu'on documente sans la mesurer est une
 * limite qu'on invente.** Celle-ci avait un démenti dans sept fichiers.
 *
 * ## Les quatre règles
 *
 * ① **Les chaînes sont inviolables.** `"//"`, `'/*'` et les gabarits sont
 *    rendus intacts. Le cas est RÉEL et vient d'un fichier de sécurité :
 *    `apps/user-ui/src/lib/auth/safe-redirect.ts` écrit
 *    `value.startsWith("//")` pour refuser les redirections ouvertes — avec un
 *    dépouilleur à expressions régulières, toute fiche cherchant cette
 *    protection ne la trouvait plus.
 * ② **Le commentaire de bloc devient un ESPACE, jamais du vide.**
 *    `foo/* c *\/bar` donne `foo bar` et non `foobar` : recoller deux jetons
 *    peut CRÉER une fausse correspondance autant qu'en détruire une vraie.
 *    (36 des anciennes copies recollaient.)
 * ③ **Le saut de ligne survit.** Une fiche qui compte des lignes compte les
 *    mêmes. (16 des anciennes copies avalaient le saut de ligne précédent,
 *    parce que `\s` contient `\n`.)
 * ④ **Le commentaire JSX part avec ses accolades.** `{/* … *\/}` ne doit pas
 *    laisser `{ }` derrière lui, que le texte dépouillé donnerait à lire comme
 *    une expression JSX vide.
 *
 * ## ⛔ LES LITTÉRAUX D'EXPRESSION RÉGULIÈRE, ET POURQUOI IL A FALLU LES LIRE
 *
 * **Les sept lexeurs du dépôt portaient tous le même défaut, et le regrouper
 * l'a révélé.** `apps/mobile/src/lib/export-de-mes-donnees.ts:105` écrit :
 *
 * ```ts
 * const entre = /filename="([^"]*)"/.exec(disposition);
 * ```
 *
 * Un parcours qui ne connaît que les chaînes voit le premier `"` de ce
 * littéral comme une ouverture de chaîne — **jamais refermée**. Tout le reste
 * du fichier devient « contenu de chaîne », donc rien n'y est plus dépouillé,
 * et `export-de-mes-donnees.spec.ts` est parti au ROUGE en le disant : elle
 * cherchait un symbole qui ne vit que dans un commentaire, et le trouvait.
 *
 * *Un défaut latent dans sept copies est un défaut qu'aucune ne révèle : chaque
 * fiche ne lit que SES fichiers. Le regroupement est ce qui l'a rendu visible.*
 *
 * Le parcours reconnaît donc aussi les littéraux d'expression régulière, avec
 * la seule ambiguïté que le langage impose : `/` ouvre un littéral OU divise,
 * et seul le jeton précédent le dit. La règle appliquée est la règle usuelle —
 * après un identifiant, un nombre, `)` ou `]`, c'est une division ; partout
 * ailleurs, un littéral.
 *
 * ## ⛔ CE QUI RESTE HORS DE PORTÉE, NOMMÉ PLUTÔT QUE TU
 *
 * ① **`}` suivi d'un `/`** est tranché comme une division (fin d'objet) alors
 *    qu'il peut être une fin de bloc suivie d'un littéral.
 * ② **Un gabarit imbriqué** (`${…}` contenant lui-même un gabarit) est lu
 *    comme une chaîne unique jusqu'au premier backtick fermant.
 *
 * **Les deux sont ÉPINGLÉES PAR DES CAS, et non balayées — et le choix est
 * mesuré, pas commode.** Trois harnais de balayage ont été écrits et jetés sur
 * les 1 957 fichiers du dépôt : confrontation aux plages de commentaires,
 * comparaison des flux de jetons, et re-analyse du résultat. Les trois
 * rendaient des faux positifs — de 38 à 765 — et tous pour la même raison : un
 * analyseur BRUT ne sait lire ni le JSX ni un gabarit `${…}`, il faudrait
 * l'analyseur complet de TypeScript. *Un balayage à faux positifs finit
 * désactivé ; mieux vaut un cas qui dit vrai qu'un balayage qu'on ne croit
 * plus.*
 *
 * Ce qui est dit ici est donc ce qui est épinglé, ni plus ni moins. La première
 * version de ce module affirmait une limite que SEPT fichiers démentaient —
 * *une limite non mesurée est une supposition*, et l'aveu vaut mieux que la
 * mesure fausse qui l'a précédé.
 *
 * Module PUR : aucun `import`. Les harnais du mobile et du site tournent en
 * `testEnvironment: node` sans rendu (A223, A224) — un module qu'ils ne
 * peuvent pas charger est un module qu'ils ne peuvent pas partager.
 */

/**
 * Un `/` ouvre-t-il un littéral d'expression régulière, ou divise-t-il ?
 *
 * Seul le jeton qui PRÉCÈDE le dit, et c'est l'ambiguïté que le langage impose.
 * La règle usuelle : après une valeur — identifiant, nombre, `)` ou `]` — c'est
 * une division ; partout ailleurs (`=`, `(`, `,`, `:`, `return`, un début de
 * ligne…), c'est un littéral.
 *
 * `}` est rangé du côté des valeurs (fin d'objet) : voir la limite ① de
 * l'en-tête, et la fiche qui la remesure.
 */
function ouvreUnLitteral(dejaEcrit: string): boolean {
  const precedent = /([^\s])\s*$/.exec(dejaEcrit)?.[1];
  if (precedent === undefined) return true; // début de fichier
  return !/[\w$)\]}]/.test(precedent);
}

/**
 * La fin d'un littéral commencé en `debut`, ou `debut` si on n'en trouve pas.
 *
 * Deux règles portent tout : un `\` emporte le caractère suivant, et une
 * classe `[…]` met le `/` en sommeil — `/[/]/` est un littéral valide d'un seul
 * caractère. Un saut de ligne, lui, ferme la question : aucun littéral ne
 * franchit une ligne, donc un `/` isolé en fin de ligne était une division.
 */
function finDuLitteral(source: string, debut: number): number {
  let i = debut + 1;
  let dansUneClasse = false;
  while (i < source.length) {
    const c = source[i];
    if (c === '\n') return debut;
    if (c === '\\') { i += 2; continue; }
    if (c === '[') dansUneClasse = true;
    else if (c === ']') dansUneClasse = false;
    else if (c === '/' && !dansUneClasse) {
      i += 1;
      while (i < source.length && /[a-z]/.test(source[i])) i += 1; // les drapeaux
      return i;
    }
    i += 1;
  }
  return debut;
}

/**
 * Rend `source` privée de ses commentaires.
 *
 * @param source le contenu d'un fichier, tel que `readFileSync(…, 'utf-8')` le rend
 */
export function sansCommentaires(source: string): string {
  let sortie = '';
  let i = 0;
  /** Le guillemet ouvrant courant, ou `null` hors chaîne. */
  let chaine: string | null = null;

  while (i < source.length) {
    const c = source[i];
    const suivant = source[i + 1];

    // ── ① dans une chaîne, rien n'est un commentaire ─────────────────────
    if (chaine !== null) {
      sortie += c;
      if (c === '\\') {
        // Un échappement emporte le caractère suivant : sans cela, `"\\""`
        // fermerait la chaîne sur son propre guillemet échappé.
        sortie += suivant ?? '';
        i += 2;
        continue;
      }
      if (c === chaine) chaine = null;
      i += 1;
      continue;
    }

    if (c === '"' || c === "'" || c === '`') {
      chaine = c;
      sortie += c;
      i += 1;
      continue;
    }

    // ── ①b un littéral d'expression régulière n'est ni du code ni un commentaire
    if (c === '/' && suivant !== '/' && suivant !== '*' && ouvreUnLitteral(sortie)) {
      const fin = finDuLitteral(source, i);
      if (fin > i) {
        sortie += source.slice(i, fin);
        i = fin;
        continue;
      }
    }

    // ── ② le commentaire de ligne : jusqu'au saut, qui survit ────────────
    if (c === '/' && suivant === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }

    // ── ③ le commentaire de bloc, accolades JSX comprises ────────────────
    if (c === '/' && suivant === '*') {
      let j = i + 2;
      while (j < source.length && !(source[j] === '*' && source[j + 1] === '/')) j += 1;
      j += 2;

      // ④ `{/* … *\/}` : l'accolade ouvrante vient d'être écrite, la fermante
      // suit — on retire les deux avec le commentaire, sinon le texte
      // dépouillé porte une expression JSX vide.
      const avant = /\{[ \t]*$/.exec(sortie);
      const apres = /^[ \t]*\}/.exec(source.slice(j));
      if (avant && apres) {
        sortie = sortie.slice(0, sortie.length - avant[0].length);
        i = j + apres[0].length;
        sortie += ' ';
        continue;
      }

      sortie += ' ';
      i = j;
      continue;
    }

    sortie += c;
    i += 1;
  }

  return sortie;
}
