/**
 * namespaces.ts — le namespace d'un dictionnaire n'est pas le nom de son fichier (R68).
 * =====================================================================================
 * **Module PUR, zéro import** : frontière A224.
 *
 * `i18n/request.ts` charge chaque `messages/<langue>/<fichier>.json` et le sert
 * sous une clé de l'objet `messages`. **Les deux noms coïncident presque
 * toujours — presque.** Mesuré au 18/12/2026 : `trip-detail.json` est servi sous
 * `tripDetail`, et `user-profile.json` sous `userProfile`.
 *
 * ── POURQUOI CE MODULE EXISTE PLUTÔT QU'UNE DEUXIÈME COPIE ──────────────────
 * Deux fiches ont besoin de cette correspondance pour résoudre un `t("clé")` en
 * chemin complet : `cles-servies.spec.ts` (la clé existe-t-elle ?) et
 * `parametres-fournis.spec.ts` (son paramètre est-il fourni ?).
 *
 * **La seconde la DEVINAIT par le nom de fichier**, et c'est un angle mort
 * mesuré : les clés de `tripDetail` et `userProfile` ne se résolvaient pas, donc
 * elle les SAUTAIT en silence. L'effet y est un faux **négatif** — elle
 * sous-rapporte — là où la même approximation rendait **54 faux positifs** dans
 * `cles-servies`. *La même approximation est tolérable d'un côté et
 * inutilisable de l'autre, parce que ses erreurs tombent du côté opposé.*
 *
 * Mesuré avant la correction : l'angle mort ne cachait **aucun** défaut réel
 * (0 appel sans paramètre). *Un angle mort qui ne cache rien aujourd'hui reste
 * un angle mort* — on le ferme, et on ne le ferme qu'UNE fois.
 */

/**
 * La correspondance **nom de fichier → namespace**, extraite de `request.ts`.
 *
 * Les `import()` y nomment les fichiers, l'objet `messages` y nomme les espaces,
 * et les deux listes sont dans le MÊME ordre — on les apparie plutôt que de
 * deviner. Un désaccord de longueur JETTE, parce qu'un appariement faux est pire
 * qu'une absence : il résout tout de travers sans rien dire.
 *
 * @param source le contenu de `apps/user-ui/src/i18n/request.ts`
 */
export function namespaceParFichier(source: string): Map<string, string> {
  const fichiers = [...source.matchAll(/messages\/\$\{locale\}\/([\w-]+)\.json/g)].map(
    (m) => m[1] as string
  );
  const espaces = [...source.matchAll(/^ {6}(\w+): \w+\.default/gm)].map((m) => m[1] as string);
  if (fichiers.length === 0 || fichiers.length !== espaces.length) {
    throw new Error(
      `request.ts : ${fichiers.length} fichier(s) pour ${espaces.length} espace(s) — appariement impossible`
    );
  }
  return new Map(fichiers.map((f, i) => [f, espaces[i] as string]));
}

/** Le namespace d'un fichier de messages, son nom de base à défaut. */
export function namespaceDuFichier(nomDeFichier: string, table: Map<string, string>): string {
  const base = nomDeFichier.replace(/\.json$/, "");
  return table.get(base) ?? base;
}
