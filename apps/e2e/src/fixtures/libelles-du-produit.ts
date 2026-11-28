/**
 * libelles-du-produit.ts — les libellés que les fiches attendent, et D'OÙ ils viennent
 * ====================================================================================
 * Une fiche de recette cite des libellés : « Enregistrer », « Versements en échec », le titre
 * d'un écran. Recopiés dans chaque fiche, ils dérivent — mesuré le 28/11/2026 sur un passage du
 * cahier 02-ADMIN : **un seul renommage** (`alerts.payoutFailedHours`, A198 c) a rougi
 * **douze lignes dans cinq fichiers**, dont deux que le passage n'a même pas atteints. Mieux :
 * la passe qui avait suivi ce renommage avait corrigé le texte de la CARTE d'alerte
 * (`adm-alr-alertes.spec.ts`, commentaire « A198 (c) ») et oublié le libellé du CHAMP, trois
 * lignes plus bas. Ne cherche pas le jumeau : compte les copies.
 *
 * Ce module tient ces libellés en UN endroit. Il distingue deux régimes, et la distinction
 * compte plus que le module :
 *
 *  ① **LU DANS LE PRODUIT** — quand le produit a déjà une source unique et que la règle de
 *    recette est « l'écran affiche CE QUE DIT cette source ». C'est le cas du catalogue des
 *    paramètres (D62 : source unique de la page admin, de ses infobulles, de l'OpenAPI et de
 *    `YAMBA-PARAMETRES.md`). La fiche assère alors la vraie règle, et un renommage de libellé
 *    ne la fait plus rougir — il ne doit pas : renommer un libellé n'est pas un défaut.
 *
 *  ② **RECOPIÉ DU CAHIER** — quand la règle de recette est « l'écran affiche CETTE chaîne,
 *    revue par un humain ». Un titre d'écran est de ce régime : le relire dans le composant
 *    serait une tautologie — la fiche validerait n'importe quel titre, y compris un titre
 *    changé par accident. La chaîne est donc écrite ici, avec sa DATE et son MOTIF, et le
 *    cahier porte la même. Si le produit change, la fiche rougit : c'est le travail.
 *
 * Le choix du régime se pose libellé par libellé. La mauvaise réponse ne se voit pas : en ①
 * on ne garde rien, en ② on rougit pour un renommage légitime.
 */
import { SETTINGS_CATALOG, type SettingKey } from "../../../../packages/libs/api-contracts/src/admin/platform-settings.schema";

/* ═══ ① LU DANS LE PRODUIT ════════════════════════════════════════════════════════════════ */

/**
 * Le libellé d'un paramètre de plateforme, LU DANS LE CATALOGUE par sa clé (régime ①).
 *
 * Un import relatif, comme le harnais le fait déjà pour `admin-users.schema` et `@packages/libs/totp`
 * (jamais par l'alias `@packages/*`, qui n'est pas résolu ici) : le contrat est typé, donc une clé
 * mal écrite se voit à la frappe. La doctrine « jamais un import, toujours `readFileSync` » (D93)
 * vise les fiches de PARITÉ entre fronts, où un import crée une dépendance de build entre deux
 * projets Nx ; le harnais de recette n'est pas un contrôle de CI et n'a pas cette contrainte.
 *
 * Le paramètre est typé `SettingKey`, et c'est là que tient le vrai garde-fou : **le harnais de
 * recette n'est pas un contrôle de CI**, donc une dérive de libellé reste invisible jusqu'au
 * prochain passage à la main — dix-sept jours, ici. Mais `TypeScript (fiches de test)` typecheck
 * déjà `apps/e2e` (`run-many --target=typecheck --all`). En typant la CLÉ, une clé retirée ou
 * renommée du catalogue devient une **erreur de compilation** attrapée par un contrôle REQUIS,
 * le jour même. Le libellé, lui, peut changer librement : ce n'est pas un défaut.
 *
 * Échoue FORT si la clé est absente malgré le typage (catalogue chargé autrement, cas de la
 * recette jouée sur une base divergente) : une lecture qui se tairait en rendant `undefined`
 * donnerait une fiche verte pour la pire des raisons.
 */
export function libelleDuParametre(cle: SettingKey): string {
  const entree = SETTINGS_CATALOG.find((p) => p.key === cle);
  if (!entree) {
    throw new Error(
      `libelleDuParametre : aucune entrée « ${cle} » dans le catalogue des paramètres (${SETTINGS_CATALOG.length} clés).\n` +
        "La clé a été retirée du catalogue, ou renommée — c'est la fiche qu'il faut relire, pas ce module."
    );
  }
  return entree.label;
}

/* ═══ ② RECOPIÉ DU CAHIER ═════════════════════════════════════════════════════════════════ */

/**
 * Le titre de l'écran d'inscription (`/fr/register`), cahier 01-WEB § 5.2.
 *
 * Il a dit « Deviens Voyageur » jusqu'à la revue du 10/11/2026, qui l'a remplacé par celui-ci
 * pour une raison écrite dans `RegisterForm.tsx` (« Yamba » sortait du titre : 25 caractères
 * passaient sur deux lignes sur un iPhone). Ce faisant, la revue a TRANCHÉ un écart que le
 * cahier portait ouvert depuis le 09/09 (« un Expéditeur qui s'inscrit n'a pas vocation à
 * devenir Voyageur ») — sans le savoir, et sans que personne ferme le paragraphe.
 */
export const TITRE_DE_L_INSCRIPTION = "Crée ton compte";

/** Le sous-titre du même écran — inchangé depuis le cahier. */
export const SOUS_TITRE_DE_L_INSCRIPTION = "Envoie ou transporte des colis, en toute simplicité.";

/* ═══ Outil ═══════════════════════════════════════════════════════════════════════════════ */

/**
 * Échappe un libellé destiné à une expression régulière. Une fiche qui compose un motif
 * (« … par <admin> : <libellé> — voir les paramètres ») doit pouvoir y glisser un libellé LU
 * sans qu'un point ou une parenthèse du catalogue n'en change le sens.
 */
export const pourRegExp = (texte: string): string => texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
