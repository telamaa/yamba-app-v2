/**
 * cible-tactile.ts — la zone qu'un doigt doit pouvoir atteindre (R40.5, D316)
 * ============================================================================
 * **Pur, zéro import** : frontière A224.
 *
 * ── LE CRITÈRE, LU DANS SA DOC ET NON DE MÉMOIRE ────────────────────────────
 * `WCAG 2.2`, **Success Criterion 2.5.8 Target Size (Minimum)**, niveau **AA**
 * (w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) :
 *
 * > « The size of the target for pointer inputs is at least **24 by 24 CSS
 * > pixels**, except when:
 * >
 * > **Spacing** — undersized targets are positioned so that if a 24 CSS pixel
 * > diameter circle is centered on the bounding box of each, the circles do not
 * > intersect another target;
 * >
 * > **Equivalent** — the function can be achieved through a different control on
 * > the same page that meets this criterion;
 * >
 * > **Inline** — the target is in a sentence or its size is otherwise
 * > constrained by the line-height of non-target text;
 * >
 * > **User agent control** — the size of the target is determined by the user
 * > agent and is not modified by the author;
 * >
 * > **Essential** — a particular presentation of the target is essential or is
 * > legally required for the information being conveyed. »
 *
 * **Les cinq sont citées en entier, et une fiche le vérifie phrase par phrase.**
 * Le premier jet n'en citait que trois et abrégeait les deux dernières ; la
 * fiche, elle, cherchait le NOM de chaque exception — or « Spacing » apparaît
 * aussi trois lignes plus bas. *Le contre-essai qui débaptisait l'exception
 * restait vert : on vise la phrase, jamais le mot.*
 *
 * **Les exceptions ne sont pas un détail : elles ont renversé ce lot.** Mesurés
 * dans Chrome sur **22 écrans à 390 px**, 452 cibles, **20 sous 24 px — et zéro
 * échec**, toutes absoutes par « Spacing ». *Un critère se vérifie dans sa doc
 * plutôt que de mémoire* : j'avais annoncé sept échecs, il n'y en avait aucun.
 *
 * ── CE QUI RESTE VRAI, ET C'EST LA RAISON DE CE FICHIER ─────────────────────
 * Ces vingt cibles ne sont conformes que **parce que rien ne se trouve à moins
 * de 24 px d'elles**. C'est une propriété de la mise en page **d'aujourd'hui**,
 * pas du contrôle : *une conformité qui tient à l'absence d'un voisin est une
 * conformité qu'un futur voisin casse sans un mot.*
 *
 * ── LE SEUIL DE LA MAISON NE SE CHOISIT PAS, IL SE RELÈVE ───────────────────
 * `min-h-[44px]` est écrit **36 fois** dans le site et `minHeight: 44` **42
 * fois** sur le téléphone : **78 occurrences sur deux fronts**, plus D105 (le
 * `BackButton` sans prop `size`) et A207. *On ne choisit pas un nombre, on
 * reprend celui qui était jugé acceptable là où quelqu'un l'avait regardé* —
 * la phrase est celle de D298 pour le plancher des pastilles.
 */

/** Le minimum opposable : WCAG 2.5.8, niveau AA. */
export const CIBLE_MINIMALE_PX = 24;

/** Le standard que le dépôt s'est déjà donné, 78 fois sur deux fronts. */
export const CIBLE_DE_LA_MAISON_PX = 44;

/**
 * **LES DEUX HAUTEURS D'UN BOUTON — R40.6, D317.**
 *
 * ── CE QUE LE RELEVÉ A TROUVÉ ───────────────────────────────────────────────
 * D316 avait nommé la dette « 82 boutons rendus sous 44 px qui **déclarent** une
 * hauteur, donc un choix ». Mesuré : `min-h-[Npx]` est porté par **69 `<button>`
 * sur NEUF valeurs** (32 · 36 · 38 · **40 ×9 · 42 ×12 · 44 ×26 · 46 ×9 · 48 ×8**
 * · 50), et **69 boutons CARRÉS sur neuf tailles** (20 ×6 · 24 · 28 · 32 ×13 ·
 * 36 ×18 · 40 ×9 · 44 ×17 · 48 · 64).
 *
 * *Un choix ne se répète pas en neuf valeurs : neuf valeurs, c'est l'absence de
 * règle.* C'est **D105 à l'échelle de tous les boutons** — le bouton retour
 * portait quatre costumes, et *une incohérence de charte ne se lit pas, elle se
 * COMPTE.*
 *
 * ── ET LES DEUX VALEURS NE SE CHOISISSENT PAS, ELLES SE RELÈVENT ────────────
 * | | la valeur | ce qui l'atteste |
 * |---|---|---|
 * | une **action** | **44 px** | 26 `min-h` dans le site, 45 `minHeight` sur le téléphone, D105, A207 |
 * | une **commande compacte** | **36 px** | `h-9 w-9`, **72 emplois** — la taille dominante du carré d'icône |
 *
 * Une commande compacte est un **onglet**, une **pastille de filtre**, un
 * **bouton à icône** : quelque chose qu'on désigne dans une rangée dense, pas
 * une action qu'on vient accomplir.
 */
export const HAUTEUR_DUNE_ACTION_PX = 44;
export const HAUTEUR_DUNE_COMMANDE_COMPACTE_PX = 36;

/** Les deux seules hauteurs qu'un bouton a le droit de déclarer. */
export const HAUTEURS_DE_BOUTON: readonly number[] = [
  HAUTEUR_DUNE_COMMANDE_COMPACTE_PX,
  HAUTEUR_DUNE_ACTION_PX,
];

/**
 * **La cible d'un bouton de texte, en ligne.** Un seul domicile, et une fiche
 * interdit d'écrire la hauteur ailleurs — *une source de vérité qu'on n'importe
 * pas est un commentaire* (D110).
 */
export const CIBLE_TACTILE = "inline-flex items-center min-h-[44px]";

/**
 * **Et la même, centrée** — pour un bouton `block` ou `w-full`, dont le libellé
 * doit rester au milieu. Deux variantes, chacune avec sa raison : *une charte ne
 * se défait pas par malice, elle se défait par une prop de trop* (D105).
 */
export const CIBLE_TACTILE_CENTREE = "flex items-center justify-center min-h-[44px]";

/**
 * **Et la hauteur SEULE** — pour un bouton qui se met déjà en page lui-même
 * (`inline-flex items-center` pour aligner un pictogramme et son libellé). Lui
 * ajouter `inline-flex` une seconde fois ne dirait rien ; lui ajouter `flex` le
 * contredirait. *Une valeur, trois écritures, chacune avec sa raison.*
 */
export const HAUTEUR_DE_CIBLE = "min-h-[44px]";

/**
 * **Une commande compacte** — 36 px, la hauteur d'un onglet, d'une pastille de
 * filtre ou d'un bouton à icône. *Pas une action qu'on vient accomplir : quelque
 * chose qu'on désigne dans une rangée dense.*
 */
export const COMMANDE_COMPACTE = "inline-flex items-center min-h-[36px]";

/** Et le carré d'un bouton à icône compact : 36 × 36 px, déjà 72 fois employé. */
export const CARRE_COMPACT = "h-9 w-9";

/**
 * **CE QUI DONNE UNE ÉTENDUE VERTICALE À UN BOUTON.** `inset-0` est dans la
 * liste parce qu'un voile de fermeture couvre tout l'écran : c'est la plus
 * grande cible de la page, pas la plus petite.
 */
export const MOTIF_DE_HAUTEUR =
  /\bpy-|\bh-\d|min-h-\[|\bp-\d|\bp-inline\b|\baspect-|\binset-0\b/;

/**
 * **CE QUI EMPILE DES ENFANTS — et ce n'est PAS ce qui grandit un bouton.**
 *
 * **Douzième et dernière correction de l'instrument, celle qui cachait le
 * défaut le plus visible.** `MOTIF_ETIRABLE` servait d'abord à exempter un
 * bouton portant `inline-flex`, au motif qu'« un parent flex l'étire ». Les deux
 * choses n'ont rien à voir : un parent `flex` étire son enfant, mais un bouton
 * QUI EST une boîte flex ne gagne pas un pixel. Mesuré : « ⚑ Signaler cette
 * annonce » porte `inline-flex items-center gap-1.5` et est rendu à **16 px**.
 *
 * *Une classe ne dit pas ce qu'un parent fait au nœud qui la porte* — et le
 * balayage, qui ne voit qu'une balise à la fois, ne doit pas prétendre le
 * contraire. Ce motif ne sert donc plus qu'à lire le CONTENU d'un bouton, où
 * `flex` empile bel et bien des enfants.
 */
export const MOTIF_ETIRABLE = /\b(inline-)?flex\b|\bgrid\b/;

/**
 * **ET LE CONTENU D'UN BOUTON PEUT PORTER SA HAUTEUR — dixième correction.**
 *
 * Un bouton `block` qui enveloppe une carte (`<div className="… px-4 py-4">`)
 * n'est pas une cible minuscule : c'est la plus grande de l'écran. Le balayage
 * regarde donc aussi **ce qu'il contient**, pas seulement ce qu'il déclare.
 */
export function contenuDonneUneHauteur(contenu: string): boolean {
  for (const m of contenu.matchAll(/className="([^"]*)"/g)) {
    // une hauteur déclarée, ou une mise en page qui empile des enfants :
    // dans les deux cas le bouton est dimensionné par ce qu'il contient
    if (MOTIF_DE_HAUTEUR.test(m[1]) || MOTIF_ETIRABLE.test(m[1])) return true;
  }
  return false;
}

/**
 * **LA CLASSE D'UN BOUTON, VARIABLES LOCALES RÉSOLUES.**
 *
 * **Cinquième correction de l'instrument de ce lot, et la plus coûteuse** :
 * `className={ctaBtn}` ne dit rien tant qu'on n'a pas lu `const ctaBtn = …`
 * dans le même fichier. Sans cette résolution, le balayage annonçait **46**
 * boutons nus là où il y en a **30** : **quatorze faux positifs**, dont la
 * hauteur vivait dans une variable à vingt lignes de là.
 *
 * *Un faux positif dans un balayage coûte autant qu'un trou, parce qu'on finit
 * par le désactiver* (D110).
 */
export function classeResolue(source: string, balise: string): string {
  // **Sixième correction : un `style` en ligne porte aussi une hauteur** —
  // `app/global-error.tsx` n'a pas Tailwind, son bouton se dimensionne en
  // `padding: "11px 22px"`, invisible à tout balayage de classes.
  //
  // **Et elle a failli être inerte** : la lecture du `style`
  // vivait APRÈS la sortie anticipée, donc un bouton sans `className` n'y
  // arrivait jamais — c'est-à-dire précisément le cas qu'elle visait. *Un
  // garde-fou placé après la sortie ne garde rien* (D83, les hooks après un
  // retour anticipé).
  const enStyle = /style=\{\{[^}]*padding/.test(balise) ? " p-inline" : "";
  const cl = /className=(?:"([^"]*)"|\{`([^`]*)`\}|\{([^}]*)\})/s.exec(balise);
  if (!cl) return enStyle;
  let texte = (cl[1] ?? cl[2] ?? cl[3] ?? "") + enStyle;
  // **ET LA GARDE DOIT VOIR À TRAVERS SA PROPRE CONSTANTE.** Un bouton corrigé
  // par ce lot porte `` className={`${CIBLE_TACTILE} …`} `` : sans cette ligne,
  // le balayage ne trouvait pas `min-h-[44px]` et redéclarait nus les
  // vingt-quatre boutons qu'il venait de réparer. *Une garde qui ignore le
  // remède qu'elle prescrit condamne sa propre ordonnance.*
  texte = texte
    .replace(/\$\{CIBLE_TACTILE_CENTREE\}/g, CIBLE_TACTILE_CENTREE)
    .replace(/\$\{CIBLE_TACTILE\}/g, CIBLE_TACTILE)
    .replace(/\$\{HAUTEUR_DE_CIBLE\}/g, HAUTEUR_DE_CIBLE);
  // **Neuvième correction : une constante en cite une autre.** `styles[variant]`
  // renvoie à un objet dont chaque entrée vaut `` `${base} …` `` — et c'est
  // `base` qui porte le `py-2`. Une résolution à un seul niveau déclarait nu un
  // bouton dont la hauteur était à deux renvois de là. *On suit la chaîne
  // jusqu'au bout, ou on ne la suit pas.*
  const vus = new Set<string>();
  for (let tour = 0; tour < 4; tour += 1) {
    const avant = texte;
    for (const ident of new Set(texte.match(/\b[a-z][A-Za-z0-9_]{2,}\b/g) ?? [])) {
      if (vus.has(ident)) continue;
      vus.add(ident);
      const m = new RegExp(`\\bconst ${ident}\\s*=\\s*([^;]{0,900});`, "s").exec(source);
      if (m) texte += ` ${m[1]}`;
    }
    if (texte === avant) break;
  }
  return texte;
}

/**
 * **L'EXCEPTION « INLINE » DU CRITÈRE, APPLIQUÉE À LA LETTRE.**
 *
 * *« The target is in a sentence or its size is otherwise constrained by the
 * line-height of non-target text. »* Deux boutons du tunnel sont exactement
 * cela : un lien posé **dans une phrase**, précédé d'un `{" "}`, au milieu d'un
 * `<li>` que `RenderBoldText` a commencé. Les grandir à 44 px romprait la
 * phrase — *l'exception n'est pas une tolérance, c'est la bonne réponse.*
 */
export function estDansUnePhrase(avant: string): boolean {
  return /\{"\s"\}\s*$/.test(avant.trimEnd()) || /<\/RenderBoldText>\s*\{?"?\s*"?\}?\s*$/.test(avant);
}

/** Un bouton porte-t-il un libellé de texte, ou seulement une icône ? */
export function porteUnLibelle(contenu: string): boolean {
  if (/\{[^}]*\bt\s*\(/.test(contenu)) return true;
  if (/\{[^}]*(?:label|Label|title|Title|text|Text|cta|copy|c\.|s\.)\w*\s*\}/.test(contenu)) return true;
  // **Onzième correction : un identifiant de JSX n'est pas du texte.** Le bouton
  // œil d'un champ mot de passe contient
  // `{showPassword ? <EyeOff /> : <Eye />}` : en ôtant les seules BALISES, il
  // restait « showPassword », pris pour un libellé. *On ôte aussi les
  // expressions* — ce qui reste alors est du texte écrit en clair.
  // Les accolades s'imbriquent (`{showPassword ? <Eye size={16} /> : …}`) : on
  // retire les plus intérieures jusqu'à ce qu'il n'en reste aucune.
  let nu = contenu;
  for (let tour = 0; tour < 6 && /\{[^{}]*\}/.test(nu); tour += 1) {
    nu = nu.replace(/\{[^{}]*\}/g, "");
  }
  return /[A-Za-zÀ-ÿ]{3,}/.test(nu.replace(/<[^>]*>/g, ""));
}

/**
 * **UNE ICÔNE N'EXEMPTE QUE SI ELLE FAIT LA TAILLE D'UNE CIBLE.**
 *
 * **Huitième correction de l'instrument, et la seule qui CACHAIT des défauts.**
 * Le premier jet exemptait tout bouton portant une icône, « puisqu'elle lui
 * donne sa hauteur ». Mesuré dans Chrome : « ← Retour aux résultats » et
 * « ⚑ Signaler cette annonce » sont rendus à **16 px de haut** — leur icône
 * fait `size={14}`. *Une exemption fondée sur une supposition de taille doit
 * lire la taille.*
 *
 * Les sept autres corrections produisaient des faux POSITIFS, qu'un contre-essai
 * rend visibles. Celle-ci produisait des faux NÉGATIFS : *un détecteur qui
 * rassure à tort est pire qu'un détecteur absent* (A224 lot 5, son propre
 * recensement).
 */
export function contientUneIcone(contenu: string): boolean {
  for (const m of contenu.matchAll(/<[A-Z]\w+\s[^>]*\bsize=\{(\d+)\}/g)) {
    if (Number(m[1]) >= CIBLE_MINIMALE_PX) return true;
  }
  // une icône dimensionnée par une classe : `h-6` vaut 24 px, `h-5` n'en vaut que 20
  return /<[A-Z]\w+\b[^>]*className="[^"]*\bh-(?:6|7|8|9|1\d)\b/.test(contenu);
}
