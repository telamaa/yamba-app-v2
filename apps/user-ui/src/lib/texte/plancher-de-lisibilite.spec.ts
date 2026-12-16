/**
 * plancher-de-lisibilite.spec.ts — la plus petite taille du site (R33.8, D298)
 * ============================================================================
 * Frontière A224 : aucun rendu. On lit les sources, et le DOM a été mesuré à
 * part (Chrome, 390 et 1440 px) — *deux points de mesure pour deux questions*
 * (D296) : le DOM dit ce que le visiteur subit, le code dit ce qu'on peut
 * garder.
 *
 * ── LES TROIS CHOSES TENUES ICI ─────────────────────────────────────────────
 *   ① la **règle** : un plancher à 12 px, un plancher des pastilles à 10 ;
 *   ② le **chrome partagé** est AU plancher — il est sur toutes les pages ;
 *   ③ les **181 littéraux restants** sont comptés **fichier par fichier**, avec
 *      une règle ASYMÉTRIQUE : aucun fichier ne peut en gagner, aucun fichier
 *      nouveau ne peut apparaître. *Une carte qui ne peut que décroître
 *      rembourse ; une liste plate se contente de constater.*
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import { tailleEnPx } from "@/lib/texte/echelle-des-tailles";
import {
  CLASSE_DU_PLANCHER,
  estUnePastille,
  estUnLibelleQuOnPresse,
  libellesQuOnPresseSousLePlancher,
  litterauxSousLePlancher,
  PLANCHER_DES_PASTILLES_PX,
  PLANCHER_DE_TEXTE_PX,
  tailleInterdite,
  tailleInterditeMemePourUnePastille,
  taillesSousLePlancher,
} from "@/lib/texte/plancher-de-lisibilite";

const SRC = resolve(__dirname, "../..");
/**
 * **LE SOURCE DÉPOUILLÉ DE SES COMMENTAIRES.**
 *
 * Indispensable, et pas par prudence : la documentation de
 * `lib/layout/titre-de-section.ts` **cite le motif qu'elle interdit**, dans le
 * tableau qui explique pourquoi la paire permutée échoue AA. Sans ce dépouillage,
 * la fiche rougirait sur l'explication de sa propre règle — *le défaut qu'A224
 * lot 5 a trouvé dans son propre détecteur, et D110 dans le sien* (cinquième
 * fois).
 */
/**
 * ⚠️ **DÉFAUT LATENT CORRIGÉ LE 17/12 (R48.2 ②), ET IL AVAIT FAUSSÉ LA DETTE.**
 *
 * Il visait `/*` partout — or **`accept="image/*"` en contient un**, dans une chaîne. Tant
 * qu'aucun `*\/` ne suivait dans le même fichier, le motif non gourmand ne trouvait rien et le
 * défaut dormait. **Le premier commentaire JSX ajouté après cette ligne l'a réveillé** : le
 * dépouilleur a mangé la moitié de `PickupPhotosGrid.tsx`, la dette de ce fichier est tombée de
 * 1 à 0, et la fiche a annoncé une dette **payée qui ne l'était pas**.
 *
 * *Un balayage qui voit moins n'est pas un balayage qui a moins à voir* — et c'est le sens le
 * plus dangereux d'un faux positif : celui qui rassure.
 *
 * *On vise un USAGE, jamais une orthographe* : un commentaire suit un blanc, un début de ligne ou
 * une accolade ; un `/*` collé à `image` est une chaîne. Le préfixe est capturé et rendu, sinon on
 * recollerait deux lexèmes voisins.
 */
function sansCommentaires(source: string): string {
  return source
    .replace(/(^|[\s{(])\/\*[\s\S]*?\*\//g, "$1")
    .replace(/^\s*\/\/.*$/gm, "");
}

const lire = (relatif: string) => readFileSync(join(SRC, relatif), "utf-8");

/** Tous les fichiers de produit de `src/`, fiches exclues. */
function sources(): string[] {
  const trouves: string[] = [];
  (function descendre(dossier: string) {
    for (const entree of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, entree.name);
      if (entree.isDirectory()) {
        descendre(chemin);
        continue;
      }
      if (!/\.tsx?$/.test(entree.name) || /\.spec\./.test(entree.name)) continue;
      trouves.push(chemin.slice(SRC.length + 1));
    }
  })(SRC);
  return trouves.sort();
}

/* ══ ① LA RÈGLE ═══════════════════════════════════════════════════════════ */

describe("le plancher, et le plancher des pastilles", () => {
  it("12 px pour un texte à lire, et c’est `text-xs`", () => {
    expect(PLANCHER_DE_TEXTE_PX).toBe(12);
    expect(CLASSE_DU_PLANCHER).toBe("text-xs");
    expect(tailleInterdite(12)).toBe(false);
    expect(tailleInterdite(11.5)).toBe(true);
    expect(tailleInterdite(8)).toBe(true);
  });

  /**
   * *Une exception au plancher n'est pas une dispense de lisibilité* : une
   * pastille peut descendre sous 12 px, jamais sous 10.
   */
  it("10 px pour ce qui ne porte pas de phrase, et jamais moins", () => {
    expect(PLANCHER_DES_PASTILLES_PX).toBe(10);
    expect(tailleInterditeMemePourUnePastille(10)).toBe(false);
    expect(tailleInterditeMemePourUnePastille(9)).toBe(true);
    expect(tailleInterditeMemePourUnePastille(8)).toBe(true);
    // Et le plancher des pastilles reste SOUS celui des textes, sinon il ne
    // serait pas une exception mais une seconde règle.
    expect(PLANCHER_DES_PASTILLES_PX).toBeLessThan(PLANCHER_DE_TEXTE_PX);
  });

  it("la lecture des tailles est PARTAGÉE, pas recopiée", () => {
    // *Deux balayages d'une même règle finissent par compter deux choses
    // différentes* — d'où `taillesSousLePlancher`, employée par cette fiche ET
    // par les lots à venir.
    expect(taillesSousLePlancher('class="text-[9px] text-[12px] text-[11.5px]"')).toEqual([9, 11.5]);
    expect(taillesSousLePlancher("rien du tout")).toEqual([]);
  });

  /**
   * **LE DOMICILE EST NEUTRE, et l'ancien le RÉ-EXPORTE.** La règle vivait dans
   * le module de l'accueil et ne gardait que son dossier — *une source de vérité
   * que l'on n'importe pas est un commentaire* (D110).
   */
  it("le module de l’accueil ré-exporte le plancher au lieu de le redéfinir", () => {
    const accueil = lire("lib/accueil/regles-de-l-accueil.ts");
    expect(accueil).toContain('export { PLANCHER_DE_TEXTE_PX, tailleInterdite } from "@/lib/texte/plancher-de-lisibilite"');
    expect(accueil).not.toMatch(/export const PLANCHER_DE_TEXTE_PX\s*=/);
  });
});

/* ══ ② LE CHROME PARTAGÉ EST AU PLANCHER ══════════════════════════════════ */

describe("le chrome partagé est AU plancher — il est sur toutes les pages", () => {
  const CHROME = [
    "components/layout/Footer.tsx",
    "components/layout/header/HeaderLocaleSwitcher.tsx",
    "components/layout/header/HeaderMessageBubble.tsx",
    "components/layout/header/HeaderMobileBottomSheet.tsx",
    "components/layout/header/HeaderNotificationBell.tsx",
    "components/layout/header/HeaderUserAvatar.tsx",
    "components/layout/header/HeaderUserMenuContent.tsx",
    "components/search/MobileSearchExperience.tsx",
    "components/search/MobileSmartDatePicker.tsx",
    "components/ui/SmartDatePicker.tsx",
  ];

  it.each(CHROME)("%s ne descend plus sous le plancher", (fichier) => {
    expect(taillesSousLePlancher(lire(fichier))).toEqual([]);
  });

  it("le balayage a VU les dix", () => {
    // *Toute fiche qui compte doit prouver qu'elle a compté* (A224 lot 5).
    expect(CHROME).toHaveLength(10);
    for (const f of CHROME) expect(sources()).toContain(f);
  });

  /**
   * **LA SEULE EXCEPTION DU CHROME, ET ELLE EST NOMMÉE** : la pastille « BETA »
   * du logo. Elle ne porte pas de phrase, donc le plancher ne la régit pas —
   * mais elle était à **8 px** sur téléphone, et elle est passée à 10.
   */
  it("« BETA » est la seule exception, et elle est au plancher des pastilles", () => {
    const logo = lire("components/layout/header/HeaderLogo.tsx");
    // **R40.2 / D313 — ON ÉPINGLE LA VALEUR, PAS SON ÉCRITURE.** Cette ligne
    // disait `text-[10px]` ; le littéral est devenu le rôle `text-puce`, qui vaut
    // le même pixel. *Une garde qui ne comprend qu'une écriture punit celui qui
    // adopte l'autre* — la fiche lit donc l'échelle, comme le module.
    expect(tailleEnPx(/const betaSize = "([^"]+)"/.exec(logo)?.[1] ?? "")).toBe(
      PLANCHER_DES_PASTILLES_PX
    );
    expect(logo).not.toContain("text-[8px]");
    // Une seule taille sous le plancher dans tout le chrome, et c'est celle-là.
    expect(taillesSousLePlancher(logo)).toEqual([10]);
    // Et plus de taille qui DÉPENDE du format : elle était à 8 sur téléphone.
    expect(logo).not.toMatch(/betaSize = mobile \?/);
  });
});

/* ══ ③ LA DETTE, COMPTÉE FICHIER PAR FICHIER ══════════════════════════════ */

/**
 * **CE QUE LE SITE PORTE ENCORE, AU 12/12/2026 — et la règle est ASYMÉTRIQUE.**
 *
 * Mesuré : **181 littéraux `text-[Npx]` sous 12 px dans 69 fichiers** (513 dans
 * 170 avant R33.8, 490 après le chrome, 461 après la recherche, 381 après
 * la fiche de trajet et les petites surfaces, 181 après les deux tunnels — *elle ne fait que décroître*). On ne les convertit pas ici : 160 fichiers,
 * aucun rendu possible dans ce harnais, une recette manuelle — *une conversion
 * de 490 littéraux qu'aucun contrôle ne peut voir à l'écran serait un pari, pas
 * un lot.*
 *
 * La carte autorise donc la **décroissance** et rien d'autre :
 *   · un fichier qui en gagne un → ROUGE ;
 *   · un fichier NOUVEAU → ROUGE ;
 *   · un fichier qui en perd → la carte est à mettre à jour, et la fiche le dit.
 *
 * **Trois surfaces sont faites** : le chrome partagé (R33.8), la page de recherche
 * (R37) et la **fiche publique d'un trajet** plus onze petites surfaces (R38).
 * Mesuré dans Chrome : la fiche de trajet passe de **21 à 1** texte sous 12 px à
 * 390 px, et ce qui reste est la pastille « BETA » nommée.
 *
 * **CE QUI RESTE EST CONCENTRÉ** : les deux tunnels d'un deal — `carrier/deal`
 * (101 littéraux, 42 fichiers) et `booking/booking-tracker` (95, 36) — font
 * **42 %** de la dette d'origine. Ils demandent une session connectée et un deal
 * vivant dans chaque état pour être mesurés à l'écran : dette **R38.3**.
 */
const DETTE_PAR_FICHIER: Readonly<Record<string, number>> = {
  "components/auth/shared/PasswordStrengthIndicator.tsx": 1,
  "components/booking/BookingBottomSheet.tsx": 1,
  "components/booking/BookingFormUi.tsx": 2,
  "components/booking/BookingSummarySidebar.tsx": 2,
  "components/booking/booking-tracker/views/disputed/DisputedCards.tsx": 1,
  "components/booking/booking-tracker/views/report/ReportInfoBlocks.tsx": 1,
  "components/booking/booking-tracker/views/report/ReportPhotosBlock.tsx": 1,
  "components/carrier/deal/shared/DealShipperCard.tsx": 1,
  "components/carrier/deal/shared/DealStepper.tsx": 1,
  "components/carrier/deal/views/deliver/DeliverPhotosBlock.tsx": 1,
  "components/carrier/deal/views/pickup/PickupPhotosGrid.tsx": 1,
  "components/carrier/deal/views/settled/DealSettledView.tsx": 1,
  "components/carrier/deal/views/settled/DisputeStatementCard.tsx": 1,
  "components/carrier/deal/views/tracking/TrackingTimeline.tsx": 1,
  "components/dashboard/DashboardUI.tsx": 1,
  "components/dashboard/desktop/DashboardSidebar.tsx": 1,
  "components/dashboard/home/HomeClient.tsx": 1,
  "components/dashboard/messages/ConversationsList.tsx": 2,
  "components/dashboard/messages/MessagesPreview.tsx": 1,
  "components/dashboard/mobile/DashboardMobileNav.tsx": 1,
  "components/dashboard/sections/MyDeals.tsx": 2,
  "components/dashboard/trips/TripDealRow.tsx": 1,
  "components/favorites/FavoriteTripsList.tsx": 1,
  "components/following/FollowedTripperCard.tsx": 1,
  "components/layout/header/HeaderLogo.tsx": 1,
  "components/rating/RatingBlocks.tsx": 1,
  "components/saved-routes/CreateSavedRouteModal.tsx": 1,
  "components/saved-routes/SavedRouteCard.tsx": 2,
  "components/search/TransportModeTabs.tsx": 1,
  "components/search/TripResultCard.tsx": 9,
  "components/search/TripResultCardMobile.tsx": 4,
  "components/shared/StatusStepper.tsx": 1,
  "components/trips/create/DocumentUpload.tsx": 2,
  "components/trips/create/TripDocumentsManager.tsx": 2,
  "components/trips/create/TripPricingUi.tsx": 1,
  "components/trips/create/TripPublicPreview.tsx": 4,
  "components/trips/create/steps/StepReview.tsx": 1,
  // R56.1 (15/12/2026) — 4 → 3 : le badge « Bientôt disponible » du bouton de
  // discussion est supprimé, le bouton ne mentant plus. *Une baisse se CONSIGNE,
  // elle ne se tolère pas* — c'est ce recensement qui dit OÙ est la dette.
  "components/trips/detail/ItineraryCard.tsx": 3,
  "components/trips/detail/TripDetailView.tsx": 3,
  "components/users/profile/ShipperBlock.tsx": 2,
  "components/users/profile/TripperBlock.tsx": 2,
  "components/users/profile/UserHero.tsx": 3,
} as const;

/**
 * Les deux totaux, **avec leur date** — *un chiffre porte sa date, ou il ment* (D225).
 *
 * **73 au 12/12/2026, 72 au 15/12** : R56.1 a retiré le badge « Bientôt disponible »
 * du bouton de discussion de la fiche d'un trajet. **71 au 15/12 au soir** : R56.3 a
 * retiré le badge « Bientôt » du **JUMEAU** de ce bouton, sur la colonne du profil
 * public — celui que R56.1 n'avait pas compté. *La dette ne peut que décroître, et
 * chaque baisse est datée* — sinon on ne sait plus si elle a baissé ou si quelqu'un a
 * relâché la garde.
 *
 * ⚠️ **Et `FollowSidebar.tsx` est SORTI de la carte dans le même geste** : le fichier
 * n'a plus un seul petit texte, et *une carte qui survit à son objet promet une dette
 * qui n'existe plus* — la fiche « aucun fichier de la carte n'est déjà réglé » l'a
 * exigé avant que j'y pense.
 */
const TOTAL_AU_12_12 = 71;
/** 43 au 12/12 ; **42 au 15/12 au soir**, `FollowSidebar.tsx` étant sorti de la carte (R56.3). */
const NOMBRE_DE_FICHIERS_AU_12_12 = 42;

describe("la dette des petits textes ne peut que décroître", () => {
  /**
   * **ET LE BALAYAGE DÉPOUILLE LES COMMENTAIRES** (R38.6) : *un littéral écrit
   * dans un commentaire n'est pas un texte à 11 px.* `lib/layout/titre-de-section.ts`
   * CITE le motif qu'il remplace, dans le tableau qui explique pourquoi la paire
   * permutée échoue AA — sans ce dépouillage, la documentation d'une correction
   * compterait comme la dette qu'elle corrige. **Mesuré avant de changer : sur les
   * 92 littéraux du code suivi, brut et net sont ÉGAUX** — aucun chiffre des lots
   * précédents ne bouge.
   */
  function mesuree(): Record<string, number> {
    const carte: Record<string, number> = {};
    for (const fichier of sources()) {
      const n = taillesSousLePlancher(sansCommentaires(lire(fichier))).length;
      if (n > 0) carte[fichier] = n;
    }
    return carte;
  }

  it("aucun fichier NOUVEAU ne porte de texte sous le plancher", () => {
    const nouveaux = Object.keys(mesuree()).filter((f) => !(f in DETTE_PAR_FICHIER));
    expect(nouveaux).toEqual([]);
  });

  it("aucun fichier n’en GAGNE", () => {
    const aggraves = Object.entries(mesuree())
      .filter(([f, n]) => f in DETTE_PAR_FICHIER && n > DETTE_PAR_FICHIER[f])
      .map(([f, n]) => `${f} : ${DETTE_PAR_FICHIER[f]} → ${n}`);
    expect(aggraves).toEqual([]);
  });

  /**
   * **ET LA CARTE NE SURVIT PAS À SON OBJET** : un fichier qui a tout corrigé
   * doit SORTIR de la carte, sinon elle promet une dette qui n'existe plus.
   * *Une exception qui survit à son objet devient un mensonge silencieux*
   * (A224 lot 5, R35, D297).
   */
  it("aucun fichier de la carte n’est déjà réglé", () => {
    const carte = mesuree();
    const regles = Object.keys(DETTE_PAR_FICHIER).filter((f) => !(f in carte));
    expect(regles).toEqual([]);
  });

  /**
   * **R37 / D299 — LA RECHERCHE EST AU PLANCHER, ET SES PASTILLES SONT NOMMÉES.**
   *
   * Les cinq fichiers de la recherche portaient **44** littéraux sous 12 px ;
   * il en reste **14**, et ce sont des pastilles (fond, géométrie fixe ou classe
   * conditionnelle) ou l'indice de débordement. *La nature d'un texte se lit
   * dans sa forme CSS* — le critère est mécanique, donc rejouable par un
   * relecteur.
   */
  it("la recherche ne garde que des pastilles", () => {
    const RESTANT: Readonly<Record<string, number>> = {
      "components/search/TripResultCard.tsx": 9,
      "components/search/TripResultCardMobile.tsx": 4,
      "components/search/TransportModeTabs.tsx": 1,
    };
    const mesure = mesuree();
    const recherche = Object.fromEntries(
      Object.entries(mesure).filter(([f]) => f.startsWith("components/search/"))
    );
    expect(recherche).toEqual(RESTANT);
    // **ET CHACUN DE CES RESTANTS EST UNE PUCE — L'EXCUSE DE L'INDICE A DISPARU**
    // (R38.8, D311). D299 1C excusait l'indice « +2 » ; D301 avait écrit son sort
    // (« un indice à 12 px ne coûte rien ; une exception de plus coûte une ligne à
    // maintenir, pour toujours »), et R38.8 l'a remonté. *On applique la doctrine
    // qu'on a écrite, plutôt que de la citer.*
    // R38 / D301 — le critère est IMPORTÉ, plus recopié ici : *deux copies d'un
    // critère finissent par classer deux choses différentes.*
    for (const fichier of Object.keys(RESTANT)) {
      for (const { px, classes, condition } of litterauxSousLePlancher(lire(fichier))) {
        const puce = estUnePastille({ classes, condition });
        expect({ fichier, classes: classes.slice(0, 70), puce }).toEqual({
          fichier,
          classes: classes.slice(0, 70),
          puce: true,
        });
        expect(px).toBeGreaterThanOrEqual(PLANCHER_DES_PASTILLES_PX);
      }
    }
  });

  /**
   * **R38 / D301 — LES SURFACES FAITES SONT NOMMÉES, et elles ne reviennent pas.**
   *
   * Une carte qui ne dit pas ce qui en est SORTI ne prouve pas qu'on en est
   * sorti (D297). Ces onze surfaces sont à zéro ; si l'une en regagne un, c'est
   * la fiche « aucun fichier nouveau » qui le dira — et celle-ci dit lesquelles
   * étaient censées être propres.
   */
  it("les surfaces faites ne gardent que des PUCES, jamais un texte à lire", () => {
    const FAITES = [
      "components/trips/detail",
      "components/trips/list",
      "components/home",
      "components/users/profile",
      "components/auth/forms",
      "components/auth/shared",
      "components/saved-routes",
      "components/following",
      "components/shared",
      "components/favorites",
      "components/layout",
    ];
    // Ce qui RESTE dans ces surfaces doit être une puce, et au-dessus de SON
    // plancher. Le critère est importé, pas recopié (D301).
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      if (!FAITES.some((surface) => fichier.startsWith(`${surface}/`))) continue;
      for (const { px, classes, condition } of litterauxSousLePlancher(lire(fichier))) {
        const puce = estUnePastille({ classes, condition }) || fichier.endsWith("HeaderLogo.tsx");
        if (!puce || px < PLANCHER_DES_PASTILLES_PX) {
          fautifs.push(`${fichier} · ${px}px · ${classes.slice(0, 60)}`);
        }
      }
    }
    expect(fautifs).toEqual([]);
    expect(FAITES).toHaveLength(11);
    // *Toute fiche qui compte doit prouver qu'elle a compté* : ces surfaces
    // portent bien des puces, sinon la boucle ci-dessus ne verrait rien.
    const vues = sources()
      .filter((f) => FAITES.some((s2) => f.startsWith(`${s2}/`)))
      .flatMap((f) => litterauxSousLePlancher(lire(f)));
    expect(vues.length).toBeGreaterThan(20);
  });

  /**
   * **ET CE QUI RESTE EST CONCENTRÉ DANS LES DEUX TUNNELS** — la dette R38.3.
   * *Une dette dont on connaît la forme se planifie ; une dette en vrac se
   * reporte.*
   */
  /**
   * **R38.3 / D302 — LES DEUX TUNNELS SONT FAITS**, et ce qui reste chez eux est
   * une puce ou l'exception nommée du `DealStepper`. *Une liste qui ne dit pas ce
   * qui vient d'en sortir ne prouve pas qu'on en est sorti* (D297).
   */
  it("les deux tunnels ne gardent que des puces et une exception nommée", () => {
    const mesure = mesuree();
    const part = (surface: string) =>
      Object.entries(mesure)
        .filter(([f]) => f.startsWith(`${surface}/`))
        .reduce((total, [, n]) => total + n, 0);
    // Ils portaient 101 et 95 avant le lot ; il ne reste que des puces.
    expect(part("components/carrier/deal")).toBeLessThan(15);
    expect(part("components/booking/booking-tracker")).toBeLessThan(10);

    const fautifs: string[] = [];
    for (const fichier of sources()) {
      if (!/^components\/(carrier\/deal|booking)\//.test(fichier)) continue;
      for (const { px, classes, condition } of litterauxSousLePlancher(lire(fichier))) {
        const excuse =
          estUnePastille({ classes, condition }) ||
          // L'exception de D302 : cinq libellés d'étape sur 328 px.
          (fichier.endsWith("DealStepper.tsx") && classes.includes("max-w-[56px]"));
        if (!excuse || px < PLANCHER_DES_PASTILLES_PX) {
          fautifs.push(`${fichier} · ${px}px · ${classes.slice(0, 60)}`);
        }
      }
    }
    expect(fautifs).toEqual([]);
  });

  /**
   * **ET L'EXCEPTION DU `DealStepper` NE VAUT QUE LÀ OÙ LA PLACE MANQUE.** La
   * variante large a 72 px, où « Versement » tient à 12 px — mesuré. *Une
   * exception qui s'étend au-delà de sa cause devient une règle par paresse.*
   */
  it("le libellé d’étape n’est petit QUE dans la variante compacte", () => {
    const stepper = lire("components/carrier/deal/shared/DealStepper.tsx");
    // Même raison : la valeur, jamais l'orthographe (R40.2, D313).
    expect(stepper).toContain('max-w-[56px]');
    expect(stepper).toContain('max-w-[72px]');
    const compacte = /\? "max-w-\[56px\] ([^"]+)"/.exec(stepper)?.[1] ?? "";
    const large = /: "max-w-\[72px\] ([^"]+)"/.exec(stepper)?.[1] ?? "";
    expect(tailleEnPx(compacte)).toBe(PLANCHER_DES_PASTILLES_PX);
    expect(tailleEnPx(large)).toBe(PLANCHER_DE_TEXTE_PX);
  });

  /**
   * **R38.4 / D303 — LE TUNNEL DE PUBLICATION, et ses fonds sont des CLASSES.**
   *
   * 49 littéraux dans 11 fichiers ; il en reste **10**, et ce sont des pastilles.
   * **Six d'entre elles étaient INVISIBLES au critère** : elles peignaient leur
   * fond dans le `style` (`backgroundColor: TEAL`, `MANGO_10`), et le critère lit
   * la `className`. *Plus une surface respecte la charte de couleurs, moins le
   * critère la voit.*
   *
   * **Le remède n'est pas un détecteur plus malin** (essayé : 20 désaccords sur
   * 181, des faux positifs sur des textes à lire, et l'exception nommée du
   * stepper dissoute en classement automatique) : c'est **le code qui se nomme**,
   * et c'est la règle par défaut que la charte édicte depuis D185 — `bg-mango/10`
   * plutôt que `style={{ backgroundColor }}`.
   */
  it("le tunnel de publication ne garde que des pastilles", () => {
    const RESTANT: Readonly<Record<string, number>> = {
      "components/trips/create/DocumentUpload.tsx": 2,
      "components/trips/create/TripDocumentsManager.tsx": 2,
      "components/trips/create/TripPricingUi.tsx": 1,
      "components/trips/create/TripPublicPreview.tsx": 4,
      "components/trips/create/steps/StepReview.tsx": 1,
    };
    const mesure = Object.fromEntries(
      Object.entries(mesuree()).filter(([f]) => f.startsWith("components/trips/create/"))
    );
    expect(mesure).toEqual(RESTANT);

    for (const fichier of sources()) {
      if (!fichier.startsWith("components/trips/create/")) continue;
      for (const { px, classes, condition } of litterauxSousLePlancher(lire(fichier))) {
        expect({ fichier, px, puce: estUnePastille({ classes, condition }) }).toEqual({
          fichier,
          px,
          puce: true,
        });
        expect(px).toBeGreaterThanOrEqual(PLANCHER_DES_PASTILLES_PX);
      }
    }
  });

  /**
   * **ET LES FONDS DÉMÉNAGÉS NE REVIENNENT PAS EN LIGNE.** Un fond écrit dans le
   * `style` ne suit ni le mode sombre, ni les variantes, ni les modificateurs
   * d'opacité — et il rend la pastille invisible au plancher. *Une correction qui
   * n'est pas gardée est une correction qu'on refera.*
   */
  it("les pastilles du tunnel déclarent leur fond en CLASSE", () => {
    const apercu = lire("components/trips/create/TripPublicPreview.tsx");
    expect(apercu).toContain("bg-mango/[0.12]");
    expect(apercu).toContain("bg-teal-700/10");
    // `#0F766E` EST `teal-700` : la constante locale n'a plus de raison d'être.
    expect(apercu).not.toContain('const TEAL = "#0F766E"');
    expect(lire("components/trips/create/LocationsSection.tsx")).not.toContain(
      'const TEAL = "#0F766E"'
    );
    expect(lire("components/trips/create/steps/StepReview.tsx")).toContain("bg-mango/10");
    expect(lire("components/trips/create/TripPricingUi.tsx")).toContain("bg-mango/10");
  });

  /**
   * **R38.4 / D303 — L'INTERACTIVITÉ L'EMPORTE SUR LA FORME, et c'est un
   * balayage de TOUT le site.**
   *
   * Six libellés de `<button>` étaient gardés sous le plancher par leur `bg-`,
   * dont **quatre dans les deux tunnels déclarés faits la veille**. *Une garde
   * qui ne demande qu'une chose ne protège que celle-là.*
   */
  it("aucun libellé qu’on PRESSE n’est sous le plancher", () => {
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      if (!fichier.endsWith(".tsx")) continue;
      for (const _ of libellesQuOnPresseSousLePlancher(lire(fichier))) {
        fautifs.push(fichier);
      }
    }
    expect(fautifs).toEqual([]);
  });

  /**
   * **ET LE DÉTECTEUR PROUVE QU'IL SAIT VOIR** — sans quoi la fiche ci-dessus est
   * verte pour la pire des raisons. Le dernier cas est celui que mon premier jet a
   * raté : *un `<` ne commence pas toujours une balise.*
   */
  it("la lecture du geste voit un bouton, et pas un générique TypeScript", () => {
    const bouton = '<button type="button" onClick={f} className="text-[10px]">Choisir</button>';
    expect(estUnLibelleQuOnPresse(bouton, bouton.indexOf("text-["))).toBe(true);

    const pastille = '<span className="bg-mango px-2 text-[10px]">payé</span>';
    expect(estUnLibelleQuOnPresse(pastille, pastille.indexOf("text-["))).toBe(false);

    const tuile = '<div onClick={f} className="text-[11px] text-slate-500">ajouter</div>';
    expect(estUnLibelleQuOnPresse(tuile, tuile.indexOf("text-["))).toBe(true);

    const generique =
      'const T: Record<Cle, string> = {};\nconst c = "px-2 text-[11px] " + labels.badge;';
    expect(estUnLibelleQuOnPresse(generique, generique.indexOf("text-["))).toBe(false);
  });

  /**
   * **R38.5 / D304 — LE FIL DE MESSAGES, et ses deux garde-fous.**
   *
   * 14 littéraux dans 4 fichiers ; il en reste **3**, et ce sont des pastilles (la
   * puce du prochain rendez-vous, les deux compteurs de non-lus).
   *
   * Ce que le lot a remonté n'est pas décoratif : **l'avertissement sur le code
   * de livraison** (D43 — le code ne doit jamais circuler dans le fil) et
   * **l'alerte « des coordonnées ont été détectées »** (D61) étaient à 11 px, les
   * **messages système** à 11,5 px, l'**horodatage** de chaque message à 10,5 px.
   * *Un avertissement de sécurité écrit plus petit que ce qu'il protège n'avertit
   * personne.*
   */
  it("le fil de messages ne garde que des pastilles", () => {
    const RESTANT: Readonly<Record<string, number>> = {
      "components/dashboard/messages/ConversationsList.tsx": 2,
      "components/dashboard/messages/MessagesPreview.tsx": 1,
    };
    const mesure = Object.fromEntries(
      Object.entries(mesuree()).filter(([f]) => f.startsWith("components/dashboard/messages/"))
    );
    expect(mesure).toEqual(RESTANT);

    for (const fichier of sources()) {
      if (!fichier.startsWith("components/dashboard/messages/")) continue;
      for (const { px, classes, condition } of litterauxSousLePlancher(lire(fichier))) {
        expect({ fichier, px, puce: estUnePastille({ classes, condition }) }).toEqual({
          fichier,
          px,
          puce: true,
        });
        expect(px).toBeGreaterThanOrEqual(PLANCHER_DES_PASTILLES_PX);
      }
    }
  });

  /**
   * **ET LES DEUX GARDE-FOUS DU FIL SONT AU PLANCHER, NOMMÉMENT.** Ce sont les
   * deux seuls textes de cet écran qui parlent de sécurité : *une fiche qui
   * compte des littéraux ne dit pas lesquels comptaient.*
   */
  it("l’avertissement du code et l’alerte des coordonnées sont au plancher", () => {
    const fil = lire("components/dashboard/messages/ConversationThread.tsx");
    // L'avertissement « ne donne jamais le code ici » (D43). **On épingle la
    // TAILLE, pas la couleur** : le premier jet de cette fiche recopiait
    // `text-slate-400` dans son motif, et elle a rougi au lot suivant quand R39 a
    // remis les gris d'aplomb — pour une correction, pas pour un défaut. *Une
    // fiche doit épingler ce qui survit à un changement d'avis* (D98).
    const avertissement = fil.slice(fil.indexOf('t("codeWarning")') - 220, fil.indexOf('t("codeWarning")'));
    expect(avertissement).toContain("text-xs");
    expect(avertissement).not.toMatch(/text-\[\d/);
    // L'alerte « des coordonnées ont été détectées » (D61), annoncée aux lecteurs
    // d'écran par `role="status"` — elle garde son rôle ET gagne sa taille.
    const alerte = fil.slice(fil.indexOf("avertirDesCoordonnees(m, conversation.role)"));
    expect(alerte.slice(0, 400)).toContain("text-xs");
    expect(alerte.slice(0, 400)).toContain('role="status"');
    // Et plus aucun texte du fil n'est sous le plancher.
    expect(taillesSousLePlancher(fil)).toEqual([]);
  });

  /**
   * **R38.5 / D304 — LA TROISIÈME FORME DU CRITÈRE DIT « FOND ».**
   *
   * Elle acceptait n'importe quelle classe conditionnelle, et c'est ainsi qu'un
   * **horodatage** était classé « pastille ». *Un resserrement ne peut qu'exiger
   * plus de lisibilité — c'est le seul sens dans lequel un critère se corrige
   * sans risque de faux positif.*
   */
  it("une condition qui ne change qu’une couleur de texte n’est PAS une pastille", () => {
    // Le cas réel : l'horodatage d'un message, dont la condition ne porte que
    // des `text-…`.
    expect(
      estUnePastille({
        classes: "mt-0.5 text-right text-[10.5px] ${mine ?",
        condition: '${mine ? "text-slate-800/70" : "text-slate-500 dark:text-slate-400"}',
      })
    ).toBe(false);
    // Et le cas qui RESTE une pastille : la condition porte un fond.
    expect(
      estUnePastille({
        classes: "rounded-full px-2 py-0.5 text-[10px] ${",
        condition: '${refused ? "bg-slate-100 text-slate-500" : "bg-mango/[0.12] text-slate-900"}',
      })
    ).toBe(true);
    // Sans condition, la forme conditionnelle ne décide plus rien : la signature
    // prend le LITTÉRAL pour qu'on ne puisse pas l'oublier en silence.
    expect(estUnePastille({ classes: "text-[10px] ${" })).toBe(false);
    expect(estUnePastille({ classes: "bg-mango text-[10px]" })).toBe(true);
  });

  /**
   * **R38.6 / D305 — LA CHROME DU TABLEAU DE BORD.**
   *
   * 40 littéraux dans 14 fichiers ; il en reste **10**, et ce sont des pastilles
   * (compteurs de non-lus, puces d'état d'un deal, badge de la barre basse).
   *
   * Ce que le lot a remonté : **les cinq noms de destinations** de la barre basse
   * (10 px, sous une icône de 22 px — la barre que TOUT écran connecté porte),
   * les en-têtes de toutes les sections, les cinq lignes d'aide de la fiche de
   * profil, et les **deux explications d'une annulation** (`CancelShipmentModal`,
   * 11,5 px — l'écran où l'on renonce à un envoi payé).
   */
  it("la chrome du tableau de bord ne garde que des pastilles", () => {
    const RESTANT: Readonly<Record<string, number>> = {
      "components/dashboard/DashboardUI.tsx": 1,
      "components/dashboard/desktop/DashboardSidebar.tsx": 1,
      "components/dashboard/home/HomeClient.tsx": 1,
      "components/dashboard/messages/ConversationsList.tsx": 2,
      "components/dashboard/messages/MessagesPreview.tsx": 1,
      "components/dashboard/mobile/DashboardMobileNav.tsx": 1,
      "components/dashboard/sections/MyDeals.tsx": 2,
      "components/dashboard/trips/TripDealRow.tsx": 1,
    };
    const mesure = Object.fromEntries(
      Object.entries(mesuree()).filter(([f]) => f.startsWith("components/dashboard/"))
    );
    expect(mesure).toEqual(RESTANT);

    for (const fichier of sources()) {
      if (!fichier.startsWith("components/dashboard/")) continue;
      for (const { px, classes, condition } of litterauxSousLePlancher(lire(fichier))) {
        expect({ fichier, px, puce: estUnePastille({ classes, condition }) }).toEqual({
          fichier,
          px,
          puce: true,
        });
        expect(px).toBeGreaterThanOrEqual(PLANCHER_DES_PASTILLES_PX);
      }
    }
  });

  /**
   * **ET LES CINQ NOMS DE DESTINATIONS SONT AU PLANCHER.** C'est la barre que
   * tout écran connecté porte sur téléphone ; D109 lui avait donné ses noms sur
   * le téléphone parce qu'une icône seule ne nomme rien. *Le nom d'une
   * destination n'est pas une légende d'icône.*
   */
  it("la barre basse nomme ses destinations au plancher", () => {
    const barre = lire("components/dashboard/mobile/DashboardMobileNav.tsx");
    expect(barre).toContain("flex flex-col items-center gap-0.5 px-2 py-1 text-xs");
    // Le badge du compteur reste une pastille, à SON plancher.
    const puces = litterauxSousLePlancher(barre);
    expect(puces).toHaveLength(1);
    expect(puces[0].px).toBe(PLANCHER_DES_PASTILLES_PX);
    expect(estUnePastille(puces[0])).toBe(true);
  });

  /**
   * **R38.6 / D305 — L'EN-TÊTE DE SECTION A UN DOMICILE, ET LA PAIRE PERMUTÉE EST
   * INTERDITE.**
   *
   * Le motif vivait dans **cinq** fichiers, dont **deux** avec les gris permutés :
   * **2,56:1** en clair et **4,24:1** en sombre, soit AA raté des deux côtés —
   * tandis que la paire juste donne 4,76:1 et 7,87:1. *Un défaut corrigé dans un
   * composant ne protège pas ses jumeaux : on COMPTE les copies.*
   */
  it("l’en-tête de section n’existe qu’à un seul endroit", () => {
    /**
     * **ET LA LISTE EST VIDE (R38.7, D310).** Elle portait les deux en-têtes de la
     * notation, en `font-semibold`, avec leur raison ET LEUR DATE : *« elle se
     * prend quand la surface de la notation passe au plancher (R38.7) »*. C'est
     * fait : les deux ont rejoint le domicile, et leur graisse a changé — le
     * changement visible, nommé à l'avance.
     *
     * *Une exception datée qu'on ne reprend pas à sa date devient une exception
     * permanente* — et c'est cette fiche, en exigeant que toute exception porte
     * encore son objet, qui a obligé à la reprendre.
     */
    const EXCEPTIONS: Record<string, string> = {};
    const fautifs = sources().filter((f) => {
      if (f in EXCEPTIONS) return false;
      const src = sansCommentaires(lire(f));
      return (
        /text-\[11px\][^"`]*uppercase tracking-wider/.test(src) ||
        /uppercase tracking-wider[^"`]*text-\[11px\]/.test(src)
      );
    });
    expect(fautifs).toEqual([]);
    // *Une exception qui survit à son objet devient un mensonge* (A224 lot 5) :
    // chaque exception doit encore PORTER le motif, et dire pourquoi.
    for (const [fichier, raison] of Object.entries(EXCEPTIONS)) {
      expect(sansCommentaires(lire(fichier))).toContain("uppercase tracking-wider");
      expect(raison.length).toBeGreaterThan(40);
    }
    // Et la chrome du tableau de bord n'emploie plus la paire qui échoue AA.
    const permutes = sources().filter(
      (f) =>
        f.startsWith("components/dashboard/") &&
        sansCommentaires(lire(f)).includes("text-slate-400 dark:text-slate-500")
    );
    expect(permutes).toEqual([]);
    // Le domicile existe, et il porte la paire JUSTE.
    const domicile = lire("lib/layout/titre-de-section.ts");
    expect(domicile).toContain('GRIS_DU_TITRE = "text-slate-500 dark:text-slate-400"');
    expect(domicile).toContain("text-xs font-medium uppercase tracking-wider");
    // *Toute fiche qui compte doit prouver qu'elle a compté* : les cinq appelants
    // IMPORTENT le domicile — on compte les consommateurs, jamais les porteurs du
    // nom, sinon le domicile se compte lui-même (il déclare la constante).
    const appelants = sources().filter((f) =>
      lire(f).includes('from "@/lib/layout/titre-de-section"')
    );
    // **HUIT depuis R38.7** : les trois en-têtes de la notation ont rejoint le
    // domicile, ce qui était l'échéance écrite dans l'exception de D305.
    expect(appelants).toHaveLength(8);
  });

  /**
   * **R38.7 / D310 — LA NOTATION, et une forme de défaut nouvelle.**
   *
   * 18 littéraux dans 5 fichiers ; il en reste **1**, et c'est une pastille. Mais
   * **sept** d'entre eux étaient des conditionnelles `compact ? 10 : 11` (ou
   * `11 : 12`) — **deux tailles, toutes deux sous le plancher**, ou une seule qui
   * descend. *Une variante compacte qui ne fait que rapetisser un texte déjà trop
   * petit n'est pas une variante, c'est une dette dupliquée.*
   *
   * **La taille a donc QUITTÉ la conditionnelle** : elle n'y décidait rien. C'est
   * ce que la fiche garde — pas la valeur, mais l'absence de choix.
   */
  it("la notation ne garde qu’une pastille, et aucune taille conditionnelle", () => {
    const RESTANT: Readonly<Record<string, number>> = {
      "components/rating/RatingBlocks.tsx": 1,
    };
    const mesure = Object.fromEntries(
      Object.entries(mesuree()).filter(([f]) => f.startsWith("components/rating/"))
    );
    expect(mesure).toEqual(RESTANT);

    for (const fichier of sources()) {
      if (!fichier.startsWith("components/rating/")) continue;
      const net = sansCommentaires(lire(fichier));
      // **Plus aucune taille CONDITIONNELLE ne tombe sous le plancher.** La fiche
      // ne vise pas toute taille conditionnelle : une escalade qui reste au-dessus
      // du plancher (13 → 15 px) est un choix légitime. *Mon premier jet
      // interdisait les deux, et il a rougi sur un code juste.*
      const fautives = [...net.matchAll(/compact\s*\?\s*"text-\[(\d+(?:\.\d+)?)px\]"\s*:\s*"text-\[(\d+(?:\.\d+)?)px\]"/g)]
        .filter((m) => Number(m[1]) < PLANCHER_DE_TEXTE_PX || Number(m[2]) < PLANCHER_DE_TEXTE_PX)
        .map((m) => m[0]);
      expect({ fichier, fautives }).toEqual({ fichier, fautives: [] });
      for (const { px, classes, condition } of litterauxSousLePlancher(lire(fichier))) {
        expect({ fichier, px, puce: estUnePastille({ classes, condition }) }).toEqual({
          fichier,
          px,
          puce: true,
        });
        expect(px).toBeGreaterThanOrEqual(PLANCHER_DES_PASTILLES_PX);
      }
    }
  });

  /**
   * **ET LES DEUX EN-TÊTES DE LA NOTATION ONT REJOINT LE DOMICILE.** C'était
   * l'échéance écrite dans l'exception de D305. *Une exception datée qu'on ne
   * reprend pas à sa date devient une exception permanente.*
   */
  it("les en-têtes de la notation importent le domicile, graisse comprise", () => {
    const appelants = sources().filter((f) =>
      lire(f).includes('from "@/lib/layout/titre-de-section"')
    );
    expect(appelants).toHaveLength(8);
    for (const fichier of ["components/rating/RatingBlocks.tsx", "components/rating/RatingStatusCard.tsx"]) {
      const net = sansCommentaires(lire(fichier));
      expect(net).toContain("CLASSE_DU_TITRE_DE_SECTION");
      // et le motif n'est plus écrit à la main, en `font-semibold` ou autrement
      expect(net).not.toMatch(/text-\[11px\][^"`]*uppercase tracking-wider/);
    }
  });

  /**
   * **R38.8 / D311 — LA DETTE EST ÉTEINTE, ET VOICI LA PHRASE QUI LA GARDE.**
   *
   * *Tout littéral sous 12 px du site est une PASTILLE au-dessus de son propre
   * plancher, ou l'une des DEUX exceptions nommées.*
   *
   * 513 littéraux au départ (D298), **74** à l'arrivée : **72 pastilles**, le
   * libellé d'étape du `DealStepper` (exception **mesurée** par D302 — cinq étapes
   * sur 328 px) et « BETA » (nommée par D298). Plus une seule liste par surface à
   * tenir, plus une seule excuse par motif : *une carte gelée par fichier était
   * l'outil d'une dette QUI DÉCROÎT ; une dette éteinte se garde par une
   * propriété.*
   *
   * Les cartes et les listes de surfaces restent au-dessus — elles racontent
   * comment on y est arrivé, et elles rougiraient d'abord. Mais c'est cette fiche
   * qui tient le site : *une garde qui tient en une phrase survit à ses auteurs.*
   */
  it("tout petit texte du site est une pastille, ou l’une des DEUX exceptions nommées", () => {
    const EXCEPTIONS_NOMMEES: Record<string, string> = {
      "components/carrier/deal/shared/DealStepper.tsx":
        "le libellé d'étape en variante compacte : cinq étapes sur les 328 px d'une carte, « Versement » débordait 56 px — mesuré (D302)",
      "components/layout/header/HeaderLogo.tsx":
        "« BETA » : une pastille de marque sur le logotype, au plancher des pastilles depuis D298",
    };
    const fautifs: string[] = [];
    let vus = 0;
    for (const fichier of sources()) {
      // **DÉPOUILLÉ DES COMMENTAIRES**, comme la carte : *un littéral écrit dans un
      // commentaire n'est pas un texte à 11 px* (R38.6). Trois documentations de
      // cette série CITENT les tailles qu'elles corrigent.
      for (const { px, classes, condition } of litterauxSousLePlancher(sansCommentaires(lire(fichier)))) {
        vus += 1;
        if (estUnePastille({ classes, condition })) {
          if (px < PLANCHER_DES_PASTILLES_PX) {
            fautifs.push(`${fichier} · puce à ${px}px, sous le plancher des pastilles`);
          }
          continue;
        }
        if (fichier in EXCEPTIONS_NOMMEES) continue;
        fautifs.push(`${fichier} · ${px}px · ${classes.slice(0, 60)}`);
      }
    }
    expect(fautifs).toEqual([]);
    // *Toute fiche qui compte doit prouver qu'elle a compté.*
    expect(vus).toBe(TOTAL_AU_12_12);
    // *Une exception qui survit à son objet devient un mensonge* (A224 lot 5) :
    // chacune doit encore porter un texte à lire, et dire pourquoi.
    for (const [fichier, raison] of Object.entries(EXCEPTIONS_NOMMEES)) {
      const aLire = litterauxSousLePlancher(sansCommentaires(lire(fichier))).filter(
        (l) => !estUnePastille(l)
      );
      expect({ fichier, aLire: aLire.length }).toEqual({ fichier, aLire: 1 });
      expect(raison.length).toBeGreaterThan(40);
    }
  });

  it("le balayage a VU la dette, et elle ne grossit pas", () => {
    const total = Object.values(mesuree()).reduce((a, b) => a + b, 0);
    const attendu = Object.values(DETTE_PAR_FICHIER).reduce((a, b) => a + b, 0);
    expect(attendu).toBe(TOTAL_AU_12_12);
    expect(total).toBeLessThanOrEqual(attendu);
    expect(Object.keys(DETTE_PAR_FICHIER).length).toBe(NOMBRE_DE_FICHIERS_AU_12_12);
  });
});
