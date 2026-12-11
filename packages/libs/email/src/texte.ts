/**
 * texte.ts — la version `text/plain` de chaque e-mail (R19.8, D267)
 * ================================================================================
 * **AUCUN E-MAIL DE YAMBA N'AVAIT DE VERSION TEXTE.** `OutgoingEmail` déclarait
 * `subject` et `html`, et rien d'autre : les trois fournisseurs envoyaient des
 * messages **HTML seuls**.
 *
 * Un message sans partie `text/plain` oblige **chaque client** à s'en fabriquer
 * une — pour la liste de messages, pour la recherche, et surtout **pour l'aperçu
 * de notification**. Ces dérivations sont crues et varient d'un client à
 * l'autre : d'où « des balises en clair dans **certains** e-mails ».
 *
 * ── LA RÈGLE DE CONCEPTION, ET ELLE EST LE POINT DU FICHIER ─────────────────
 * **Le texte se dérive du CONTENU STRUCTURÉ, jamais du HTML.**
 *
 * `EmailContent` porte déjà le titre, les paragraphes, le code, l'encadré, le
 * bouton et le pied. La version texte en découle **sans qu'aucune balise
 * n'existe jamais** — il n'y a donc rien à nettoyer, et rien qui puisse passer
 * au travers d'un nettoyage.
 *
 * *Dériver le texte du HTML, c'est se donner un problème de nettoyage qu'on
 * n'avait pas.* C'est exactement le défaut que le cadrage de R19.3 nomme en
 * troisième position.
 *
 * ── LE CHEMIN HÉRITÉ N'A PAS CE LUXE ────────────────────────────────────────
 * Les quinze gabarits EJS (notification ×12, trip ×3) n'ont pas de contenu
 * structuré : leur texte **doit** être dérivé du HTML rendu, par
 * `texteDepuisHtml`. Une fiche l'éprouve sur **les quinze**, pas sur un
 * échantillon. **Dette nommée** : ils n'auront une vraie version texte qu'en
 * migrant vers le gabarit commun (R19.5).
 *
 * Module **pur** : aucun import, donc éprouvable partout.
 */

import type { EmailContent } from "./layout";

/** Séparateur de bloc : une ligne vide, la seule mise en forme du texte brut. */
const SAUT = "\n\n";

/**
 * La version texte d'un e-mail, **construite depuis son contenu**.
 *
 * L'ordre suit celui du HTML, parce qu'un lecteur qui bascule de l'un à l'autre
 * ne doit pas avoir à se réorienter. Le préheader n'y figure PAS : c'est un
 * texte d'aperçu, fait pour la liste de messages — le répéter en tête du corps
 * le ferait lire deux fois.
 */
export function texteDepuisContenu(content: EmailContent): string {
  const blocs: string[] = [];

  blocs.push(content.title);
  blocs.push(content.greeting);
  for (const p of content.paragraphs) blocs.push(p);

  if (content.code) {
    // Le code sur sa propre ligne, précédé de son libellé : c'est ce qu'on
    // vient chercher, et un lecteur d'écran l'annonce alors séparément.
    blocs.push(`${content.code.label} : ${content.code.value}`);
  }
  if (content.afterCode) blocs.push(content.afterCode);
  // **D269 — le montant mis en valeur.** En HTML c'est un encadré ; en texte,
  // c'est une ligne « libellé : valeur ». Le chiffre pour lequel l'e-mail est
  // ouvert ne doit pas être celui qui disparaît en texte brut.
  if (content.highlight) blocs.push(`${content.highlight.label} : ${content.highlight.value}`);
  if (content.notice) blocs.push(content.notice.text);

  if (content.cta) {
    // **L'URL EN TOUTES LETTRES, ET C'EST LA DIFFÉRENCE AVEC LE HTML.** En texte
    // brut, un libellé de bouton sans son adresse est un cul-de-sac : il n'y a
    // rien à cliquer. On écrit donc les deux.
    blocs.push(`${content.cta.label} : ${content.cta.url}`);
  }

  for (const f of content.footnotes ?? []) blocs.push(f);
  blocs.push(content.reason);
  if (content.help) blocs.push(`${content.help.label} : ${content.help.url}`);

  return blocs
    .map((b) => b.trim())
    .filter((b) => b.length > 0)
    .join(SAUT);
}

/** Les entités que `<%= %>` produit sur les textes français et anglais. */
const ENTITES: ReadonlyArray<readonly [RegExp, string]> = [
  [/&nbsp;/g, " "],
  [/&amp;/g, "&"],
  [/&lt;/g, "<"],
  [/&gt;/g, ">"],
  [/&quot;/g, '"'],
  [/&#39;/g, "'"],
  [/&#x27;/g, "'"],
  [/&rsquo;/g, "’"],
  [/&eacute;/g, "é"],
  [/&egrave;/g, "è"],
  [/&agrave;/g, "à"],
  [/&ccedil;/g, "ç"],
];

/**
 * Le texte d'un HTML déjà rendu — **uniquement pour le chemin hérité**.
 *
 * L'ordre des opérations compte, et c'est tout l'art de la fonction :
 *
 *  ① on **supprime d'abord** `<style>`, `<script>` et `<head>` AVEC leur
 *    contenu — sans quoi des règles CSS se retrouvent dans le corps du texte ;
 *  ② on transforme en sauts de ligne ce qui en est un visuellement
 *    (`</p>`, `<br>`, `</tr>`, `</div>`, `</h1>`…) ;
 *  ③ on **retire les balises** restantes ;
 *  ④ on **décode les entités** — et jamais avant ③, sinon un `&lt;span&gt;`
 *    redeviendrait un `<span>` qui serait ensuite retiré comme une vraie
 *    balise, faisant disparaître un texte que le membre avait écrit.
 *
 * Ce quatrième point est le piège du fichier : *décoder avant de retirer
 * transforme une donnée en balisage.*
 */
export function texteDepuisHtml(html: string): string {
  if (typeof html !== "string" || html.length === 0) return "";

  let s = html;
  // ① ce qui n'est pas du contenu disparaît AVEC son contenu
  s = s.replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, " ");
  // ② ce qui saute une ligne à l'œil en saute une en texte
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<\/(p|div|tr|h1|h2|h3|li|table)>/gi, "\n");
  // ③ puis seulement, les balises
  s = s.replace(/<[^>]*>/g, "");
  // ④ et enfin les entités
  for (const [motif, remplacement] of ENTITES) s = s.replace(motif, remplacement);

  return s
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").trim())
    .filter((l) => l.length > 0)
    .join("\n")
    .replace(/\n{3,}/g, SAUT);
}
