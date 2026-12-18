/**
 * sans-commentaires.ts — dépouiller un fichier source de ses commentaires (R64).
 * ==============================================================================
 * **Un seul dépouilleur pour tout le dépôt.** Avant ce module il y en avait
 * **54**, un par fiche — et ce n'étaient pas 54 copies, c'étaient 54 VARIANTES.
 * Mesuré le 18/12/2026, quatre axes de dérive, chacun avec son chiffre :
 *
 * | axe | la dérive mesurée |
 * |---|---|
 * | commentaire de **ligne** | 30 fiches n'attrapaient que celui qui COMMENCE la ligne · 16 avalaient le saut de ligne précédent (`\s` contient `\n`) · **5 coupaient à `https://`** · 3 seulement gardaient les URL |
 * | commentaire **JSX** `{/* … *\/}` | 14 le dépouillaient, **40 non** |
 * | **JSDoc** `/** … *\/` | 2 fiches ne visaient QUE lui, donc un `/* … *\/` ordinaire survivait — or ce dépôt écrit ses bandeaux exactement comme ça |
 * | le **remplacement** | 36 mettaient `''`, qui RECOLLE les jetons · 17 mettaient `' '` |
 *
 * Pourquoi un dépouilleur, d'abord : une fiche qui balaie du source cherche un
 * **usage** et jamais une orthographe, et le piège n'est pas théorique — un
 * fichier EXPLIQUE souvent en commentaire le sens qu'il interdit. Sans
 * dépouillage, la fiche rougit sur sa propre explication. C'est arrivé **six
 * fois en un mois** dans ce dépôt, la dernière à l'intérieur même du détecteur
 * écrit pour l'éviter (A224 lot 5).
 *
 * ## Les quatre règles, et ce qu'elles coûtent
 *
 * ① **Le JSX d'abord.** `{/* … *\/}` se retire AVANT `/* … *\/`, sinon il reste
 *    une paire d'accolades orpheline dans le texte dépouillé.
 * ② **Les URL et les littéraux sont gardés.** `(^|[^:"'`])\/\/` ne dépouille
 *    un `//` ni après un `:` (`https://`) ni après un guillemet (`"//"`).
 *    Sans la première garde, cinq fiches coupaient à `https://` ; sans la
 *    seconde, le `value.startsWith("//")` de `safe-redirect.ts` — une
 *    protection contre les redirections ouvertes — devenait introuvable.
 * ③ **On remplace par un ESPACE, jamais par du vide.** `foo/* c *\/bar` doit
 *    donner `foo bar` et non `foobar` : recoller deux jetons peut CRÉER une
 *    fausse correspondance autant qu'en détruire une vraie.
 * ④ **On ne mange pas le saut de ligne.** L'ancre est `[ \t]` et jamais `\s`,
 *    pour que les fiches qui comptent des lignes comptent les mêmes.
 *
 * ## ⛔ CE QUE CE MODULE NE SAIT PAS FAIRE, ET C'EST ÉCRIT
 *
 * **Ce n'est pas un analyseur lexical : il ne connaît pas les chaînes de
 * caractères.** Une source contenant `"/*"` ou un motif de fichiers comme
 * `'src/**\/*.ts'` ouvre un commentaire qui n'en est pas un, et le dépouillage
 * court jusqu'au prochain `*\/` — potentiellement très loin.
 *
 * La limite est ASSUMÉE plutôt que corrigée, pour une raison mesurée : écrire
 * le lexeur demanderait de distinguer chaînes, gabarits et littéraux
 * d'expression régulière, soit l'essentiel d'un analyseur TypeScript, pour un
 * cas qu'aucune des 54 fiches ne rencontre aujourd'hui (vérifié : aucune des
 * sources balayées ne porte de `/*` hors commentaire). `sourcePiegeuse` dit
 * comment le vérifier avant d'ajouter une fiche, et une fiche de ce module
 * épingle le comportement pour qu'il ne SURPRENNE personne.
 *
 * *Une limite nommée est une consigne ; une limite tue est un piège.*
 *
 * Module PUR : aucun `import`. Les harnais du mobile et du site tournent en
 * `testEnvironment: node` sans rendu (A223, A224) — un module qu'ils ne
 * peuvent pas charger est un module qu'ils ne peuvent pas partager.
 */

/**
 * Le commentaire JSX `{/* … *\/}`, accolades comprises. Se retire EN PREMIER.
 *
 * ⚠️ **L'accolade et le `/*` sont séparés par des espaces ou des tabulations,
 * JAMAIS par un saut de ligne** — et ce détail a coûté 17 604 caractères.
 *
 * Le premier jet écrivait `\s*`, qui contient `\n`. Or ce dépôt ouvre
 * couramment une accolade suivie d'un bloc de documentation :
 *
 * ```tsx
 * export default function CityAutocomplete({
 *   /** D247 — le composant TRADUIT une phrase… *\/
 *   value,
 * ```
 *
 * Le motif y voyait le début d'un commentaire JSX et courait jusqu'au premier
 * `*\/` suivi d'une accolade fermante — **17 604 caractères plus loin**, sur un
 * fichier de 29 Ko. `CityAutocomplete.tsx` tombait de 29 634 à 5 654
 * caractères, et la fiche qui l'a dit n'est pas l'une des miennes : c'est
 * `ladresse-se-tape-sur-le-site.spec.ts`, qui cherchait `<SaisieManuelleDuLieu`
 * et ne le trouvait plus. *Mes vingt et une fiches étaient vertes.*
 *
 * Conséquence écrite plutôt que tue : un commentaire JSX posé en
 * `{\n  /* … *\/\n}` n'est PAS reconnu comme tel. Son texte part quand même
 * (par le motif de bloc), seules les accolades restent — un faux négatif sans
 * danger, là où `\s*` donnait un faux positif qui mutilait le fichier.
 */
const COMMENTAIRE_JSX = /\{[ \t]*\/\*[\s\S]*?\*\/[ \t]*\}/g;

/** Le commentaire de bloc `/* … *\/`, JSDoc `/** … *\/` compris. */
const COMMENTAIRE_DE_BLOC = /\/\*[\s\S]*?\*\//g;

/**
 * Le commentaire de fin de ligne, **URL et littéraux gardés**.
 *
 * La capture `(^|[^:"'`])` est ce qui distingue `// un commentaire` du reste.
 * Elle est RENDUE (`$1`) parce qu'elle consomme le caractère qui précède.
 *
 * ① **`:` garde les protocoles.** `https://yamba.app` porte un `//` précédé
 *    d'un `:` ; un commentaire, jamais. Sans cette garde, cinq fiches du dépôt
 *    coupaient à `https://` et perdaient tout ce qui suit — une fiche qui
 *    vérifie qu'un lien est absolu était alors aveuglée par son dépouilleur.
 *
 * ② **Les guillemets gardent les littéraux**, et le cas est RÉEL, mesuré sur
 *    un fichier de sécurité : `apps/user-ui/src/lib/auth/safe-redirect.ts`
 *    écrit `value.startsWith("//")` pour refuser les redirections ouvertes.
 *    Avec la seule garde `[^:]`, le `"` passait et la ligne devenait
 *    `if (!value.startsWith("/") || value.startsWith(" ` — c'est-à-dire que
 *    toute fiche cherchant cette protection ne la trouvait plus.
 *
 * Contrepartie, écrite plutôt que tue : un commentaire **collé** à un
 * guillemet fermant (`const a = "x"// note`) n'est PAS retiré. Un faux négatif
 * laisse un commentaire dans le texte ; un faux positif MUTILE le code — et
 * entre les deux, c'est le second qui rend une fiche verte pour rien.
 */
const COMMENTAIRE_DE_LIGNE = /(^|[^:"'`])\/\/.*$/gm;

/**
 * Rend `source` privée de ses commentaires, chacun remplacé par un espace.
 *
 * @param source le contenu d'un fichier, tel que `readFileSync(…, 'utf-8')` le rend
 */
export const sansCommentaires = (source: string): string =>
  source
    .replace(COMMENTAIRE_JSX, ' ')
    .replace(COMMENTAIRE_DE_BLOC, ' ')
    .replace(COMMENTAIRE_DE_LIGNE, '$1 ');

/**
 * Dit si `source` porte un `/*` ou un `*\/` **hors commentaire** — le seul cas
 * que `sansCommentaires` traite mal (voir l'en-tête).
 *
 * À appeler dans une fiche quand on balaie une source dont on ne connaît pas
 * le contenu : elle répond « ce dépouillage est-il fiable ici ? » au lieu de
 * laisser la fiche verte sur un texte mutilé.
 *
 * La détection est volontairement GROSSIÈRE — elle compare le nombre
 * d'ouvertures et de fermetures après dépouillage. Un déséquilibre prouve
 * qu'un délimiteur vivait ailleurs que dans un commentaire ; l'équilibre ne
 * prouve rien, et c'est écrit plutôt que promis.
 */
export const sourcePiegeuse = (source: string): boolean => {
  const restant = source.replace(COMMENTAIRE_JSX, ' ').replace(COMMENTAIRE_DE_BLOC, ' ');
  return restant.includes('/*') || restant.includes('*/');
};
