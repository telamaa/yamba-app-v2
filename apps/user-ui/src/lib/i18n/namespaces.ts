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
 * ── POURQUOI CE MODULE EXISTE ───────────────────────────────────────────────
 * `parametres-fournis.spec.ts` doit résoudre un `t("clé")` en chemin complet
 * pour savoir si le message appelé porte un paramètre ICU. Elle **devinait** le
 * namespace par le nom de fichier, et c'est un angle mort mesuré : les clés de
 * `tripDetail` et `userProfile` ne se résolvaient pas, donc elle les SAUTAIT en
 * silence — un faux **négatif**. Mesuré avant la correction : il ne cachait
 * **aucun** défaut réel (0 appel sans paramètre). *Un angle mort qui ne cache
 * rien aujourd'hui reste un angle mort.*
 *
 * ── ⚠️ ET CETTE CARTE EXISTE EN DEUX EXEMPLAIRES, INÉVITABLEMENT (R70) ───────
 * `scripts/check-i18n-messages.mjs` — le contrôle REQUIS `i18n messages` — porte
 * la même lecture, dans `espacesDeNoms()`, et depuis plus longtemps. **Elle ne
 * peut pas être partagée** : un script `.mjs` qui vit hors de tout projet Nx ne
 * peut pas importer un module `@/lib`, et l'inverse non plus (`scripts/` n'est
 * dans les `roots` d'aucun projet).
 *
 * *Une duplication inévitable se DÉCLARE ; elle ne se tait pas.* Les deux
 * lisent la même source (`i18n/request.ts`) et par le même appariement — ce qui
 * les fait diverger ferait rougir le contrôle requis, pas ce module.
 *
 * ⛔ **Et c'est R70 qui l'a trouvée, en supprimant `cles-servies.spec.ts`** : une
 * fiche que R68 avait écrite en croyant qu'aucun contrôle ne gardait l'existence
 * des clés, alors que la règle 5 de ce script le fait, mieux, depuis toujours.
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
