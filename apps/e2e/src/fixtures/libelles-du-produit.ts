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
 * Le titre de l'écran des alertes de trajet (`/fr/dashboard/saved-routes`), cahier 01-WEB § 5.10.
 *
 * Il a dit « Mes alertes route » jusqu'au 04/12/2026. Deux raisons de le changer, et la seconde
 * est la vraie : *« route »* n'est pas le mot du produit (on publie et on cherche un **trajet**,
 * jamais une « route ») ; et le concept portait **trois noms** selon l'endroit — « Souhaits » sur
 * le téléphone en français, « Alerts » sur le même téléphone en anglais, « Alertes route » sur le
 * site. **Mesuré le 04/12 : le mot « alerte » était déjà celui du produit** (quatorze chaînes du
 * site, plus l'e-mail de suppression de compte qui énumère « alertes, favoris »). Le français du
 * mobile était l'unique exception — donc le nom unique a été TROUVÉ, pas choisi.
 *
 * Ce libellé est de régime ② : un titre d'écran se relit dans le cahier, pas dans le composant.
 */
export const TITRE_DES_ALERTES = "Mes alertes trajet";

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

/**
 * Les indices (placeholders) du formulaire d'inscription, cahier 01-WEB § 5.2.
 *
 * Ils disaient « Aminata » / « Diallo » / « prenom@email.com » — les prénoms du jeu d'essai. Le
 * produit sert « Marie » / « Love » / « marielove@email.com ». Mesuré sur le HTML servi le 28/11.
 */
export const INDICES_DE_L_INSCRIPTION = {
  prenom: "Marie",
  nom: "Love",
  email: "marielove@email.com",
} as const;

/**
 * Les champs du formulaire d'inscription, dans l'ordre de l'écran.
 *
 * **Le champ de confirmation du mot de passe N'EXISTE PLUS** — vérifié sur le HTML servi *et* par
 * recherche dans tout `apps/user-ui` : aucun `id="passwordConfirm"` nulle part. Six endroits du
 * harnais le remplissaient encore, dont l'objet de page de l'inscription. Son absence est assérée
 * explicitement (comme la pilule de D91) : une suppression d'interface se garde, sinon elle
 * revient par recopie.
 */
export const CHAMPS_DE_L_INSCRIPTION = ["#firstName", "#lastName", "#email", "#password"] as const;

/**
 * Le séparateur au-dessus des boutons sociaux de l'inscription.
 *
 * Il disait « ou par e-mail » quand le bloc social était AU-DESSUS du formulaire ; il a été
 * déplacé sous le formulaire (un commentaire de `RegisterForm.tsx` le dit : « le bloc social
 * créait cette respiration quand il était au dessus »), et la phrase a suivi le déplacement.
 */
export const SEPARATEUR_SOCIAL_DE_L_INSCRIPTION = "ou continue avec";

/**
 * L'écran du code à six chiffres (`/fr/register/verify`), cahier 01-WEB § 5.2.
 *
 * Refait par D92 puis FUSIONNÉ avec son jumeau par D97 (`OtpVerifyView`, 1 518 → 857 lignes).
 * Trois chaînes du cahier ont disparu dans ce mouvement : la pilule « Vérification sécurisée »
 * (même famille que celle retirée par D91 de l'inscription), l'accroche « Trompé d'adresse
 * e-mail ? », et le bouton « Recommencer » devenu « Modifier ». Mesuré le 28/11 : aucune des trois
 * n'existe plus dans `apps/user-ui`.
 */
export const ECRAN_DU_CODE = {
  titre: "Plus qu'une étape !",
  adresseEnvoyee: "Nous avons envoyé un code à 6 chiffres à :",
  /** Le geste qui permet de corriger l'adresse — il ANNULE l'inscription en cours. */
  modifierLAdresse: "Modifier",
  /** La question posée AVANT de détruire l'inscription en attente. */
  confirmation: "Tu devras recommencer ton inscription depuis le début. Continuer ?",
  /**
   * La validité du code. **Il n'y a PLUS de compte à rebours vivant** : le cahier décrivait
   * « Code valable » suivi d'un chronomètre qui décroissait seconde par seconde. L'écran refait
   * annonce une durée STATIQUE et consacre la place gagnée à trois repères qui répondent à la
   * seule question du moment (« où est mon code ? »). Mesuré sur l'instantané Playwright du 28/11.
   */
  enRoute: "Ton code est en route.",
  validite: "Il reste valable 10 minutes.",
  reperes: ["Sous une minute, en général", "Regarde tes spams", "L'adresse reste modifiable"],
} as const;

/**
 * Le décompte des essais restants sur un code erroné.
 *
 * Le cahier disait « N essais restants avant invalidation du code » ; le produit dit
 * « **Encore** N essais avant invalidation du code. » (`auth.json`, `otp.attemptsLeft`, un pluriel
 * ICU). La phrase a été réécrite, pas seulement renommée.
 *
 * À quoi ce gabarit sert vraiment : un balayage qui compare des FRAGMENTS (« essais », « avant
 * invalidation du code ») déclare cette dérive conforme — mesuré le 28/11, mon propre détecteur
 * l'a fait. Une phrase se compare ENTIÈRE, placeholders résolus, ou pas du tout.
 */
export const essaisRestants = (n: number): string =>
  `Encore ${n} ${n === 1 ? "essai" : "essais"} avant invalidation du code.`;

/**
 * La carte d'alerte « versement en échec » du back-office, titre et phrase de détail.
 *
 * Générées par `apps/deal-service/src/services/ops-alerts.rules.ts` (D59 3A), avec le SEUIL
 * interpolé — d'où la fonction plutôt que deux constantes.
 *
 * **A198 c a changé le SUJET de la mesure**, et donc quatre chaînes : le libellé du paramètre, le
 * titre de la carte, sa phrase de détail, et le texte par lequel une fiche la retrouve. La passe
 * qui a suivi A198 c en a corrigé UNE (le titre, son commentaire le dit), D126 en a corrigé une
 * autre (le libellé, douze lignes), et le REJEU du 28/11 a trouvé les deux dernières. Quatre
 * chaînes, trois passes, un seul renommage : **compter les copies ne suffit pas si l'on ne compte
 * que la forme qu'on a en tête** — le balayage de D126 visait les libellés du catalogue
 * (`getByLabel`), pas la copie d'une carte.
 *
 * Régime ② et non ① : relire ces phrases dans `ops-alerts.rules.ts` validerait n'importe quelle
 * formulation, y compris une phrase fausse. Elles sont donc écrites ici, une fois, et toute fiche
 * qui parle de cette carte les prend d'ici.
 */
export const alertePaiementEnEchec = (seuilHeures: number) => ({
  regle: "PAYOUT_FAILED_48H", // identifiant figé : il garde « 48H » quel que soit le seuil (attendu)
  titre: `Versements non partis ${seuilHeures} h après la fin du deal`,
  detail: (deals: number) =>
    `${deals} deal(s) terminé(s) depuis plus de ${seuilHeures} h dont le versement est toujours en échec.`,
});

/* ═══ Outil ═══════════════════════════════════════════════════════════════════════════════ */

/**
 * Échappe un libellé destiné à une expression régulière. Une fiche qui compose un motif
 * (« … par <admin> : <libellé> — voir les paramètres ») doit pouvoir y glisser un libellé LU
 * sans qu'un point ou une parenthèse du catalogue n'en change le sens.
 */
export const pourRegExp = (texte: string): string => texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
