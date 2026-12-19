/**
 * plafond-de-l-export.spec.ts — le site dit QUAND, et ne l'invente pas (R30, D287)
 * =================================================================================
 * Trois natures de fiches, délibérément dans un seul fichier parce qu'elles
 * répondent à une seule question : *le site raconte-t-il ce que le serveur lui
 * dit ?*
 *
 *   ① la **règle** — `delaiAvant` / `texteDuDelai`, cas limites compris ;
 *   ② les **textes et les écrans** — « demain » est parti, `revokedSessions`
 *     arrive, et la copie locale du lecteur de refus n'existe plus ;
 *   ③ le **recensement** — combien de lecteurs de refus le site porte-t-il ?
 *     *Une copie ne se détecte pas en la lisant, elle est correcte ; elle se
 *     détecte en COMPTANT* (la méthode de D110).
 *
 * Les fiches qui lisent du code **dépouillent les commentaires d'abord** :
 * onze fois ce mois-ci une assertion a trouvé le mot qu'elle cherchait dans le
 * commentaire qui l'expliquait, et ce fichier est farci de « demain » et de
 * « 30 min » pour raconter les défauts qu'il interdit.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  ARRONDI_VERS_LE_HAUT,
  attenteEnCours,
  delaiAvant,
  gesteDuBouton,
  texteDuDelai,
} from "@/lib/plafond-de-l-export";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SRC = resolve(__dirname, "..");
const MOBILE = resolve(__dirname, "../../..", "mobile");

function nu(source: string): string {
  return sansCommentaires(source);
}

/** Tous les chemins de cette fiche partent de `src/` — *un seul point d'origine, sinon on se trompe de dossier.* */
function lire(relatif: string): string {
  return readFileSync(resolve(SRC, relatif), "utf8");
}

/** `Date.UTC` plutôt qu'une chaîne locale : une fiche ne dépend pas du fuseau de la machine. */
function instant(h: number, min = 0): number {
  return Date.UTC(2026, 11, 11, h, min, 0);
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

/* ══ ① LA RÈGLE ═══════════════════════════════════════════════════════════ */

describe("delaiAvant — ce que le serveur a servi, en quantité et en unité", () => {
  it("rend des JOURS au-delà de vingt-quatre heures", () => {
    const maintenant = instant(8);
    expect(delaiAvant(iso(maintenant + 50 * 3_600_000), maintenant)).toEqual({
      unite: "jour",
      valeur: 3,
    });
  });

  it("rend des HEURES entre une heure et un jour", () => {
    const maintenant = instant(8);
    expect(delaiAvant(iso(maintenant + 5 * 3_600_000), maintenant)).toEqual({
      unite: "heure",
      valeur: 5,
    });
  });

  it("rend des MINUTES en dessous d'une heure", () => {
    const maintenant = instant(8);
    expect(delaiAvant(iso(maintenant + 20 * 60_000), maintenant)).toEqual({
      unite: "minute",
      valeur: 20,
    });
  });

  /**
   * **LE DÉFAUT DE R30.1, REJOUÉ EN CHIFFRES.**
   *
   * Export à 23 h le 11, nouvelle tentative à 8 h le 12. Le serveur sert
   * `nextAt` = 23 h **le 12**, c'est-à-dire **aujourd'hui** pour qui lit à 8 h.
   * L'écran disait « demain » : il se trompait d'un jour, et du mauvais côté.
   */
  it("l'écran qui disait « demain » devait dire « dans 15 heures »", () => {
    const export23h = Date.UTC(2026, 11, 11, 23, 0, 0);
    const lectureLeLendemain8h = Date.UTC(2026, 11, 12, 8, 0, 0);
    const nextAt = iso(export23h + 24 * 3_600_000);

    const delai = delaiAvant(nextAt, lectureLeLendemain8h);

    expect(delai).toEqual({ unite: "heure", valeur: 15 });
    // Et la porte se rouvre bien le JOUR de la lecture, pas le lendemain.
    expect(new Date(nextAt).getUTCDate()).toBe(new Date(lectureLeLendemain8h).getUTCDate());
  });

  it("arrondit vers le HAUT : une heure et demie fait deux heures, jamais une", () => {
    const maintenant = instant(8);
    expect(delaiAvant(iso(maintenant + 90 * 60_000), maintenant)).toEqual({
      unite: "heure",
      valeur: 2,
    });
    expect(ARRONDI_VERS_LE_HAUT).toBe(true);
  });

  it("n'annonce jamais « 0 minute » : une seconde fait une minute", () => {
    const maintenant = instant(8);
    expect(delaiAvant(iso(maintenant + 1_000), maintenant)).toEqual({
      unite: "minute",
      valeur: 1,
    });
  });

  it("bascule en jours À vingt-quatre heures exactement", () => {
    const maintenant = instant(8);
    expect(delaiAvant(iso(maintenant + 24 * 3_600_000), maintenant)).toEqual({
      unite: "jour",
      valeur: 1,
    });
  });

  it("bascule en heures À une heure exactement", () => {
    const maintenant = instant(8);
    expect(delaiAvant(iso(maintenant + 3_600_000), maintenant)).toEqual({
      unite: "heure",
      valeur: 1,
    });
  });

  /**
   * **TROIS SITUATIONS, UNE SEULE RÉPONSE, ET C'EST VOULU.** Rien servi, servi
   * illisible, instant déjà passé : dans les trois cas la seule phrase honnête
   * est celle qui ne promet pas d'heure. *Remplacer un délai inventé par un
   * autre délai inventé n'aurait rien corrigé.*
   */
  it.each([
    ["rien", undefined],
    ["null", null],
    ["un nombre", 1_765_000_000_000],
    ["un objet", { nextAt: "2026-12-12T23:00:00.000Z" }],
    ["une chaîne vide", ""],
    ["une chaîne qui n'est pas une date", "bientôt"],
  ])("ne promet rien quand le serveur sert %s", (_quoi, valeur) => {
    expect(delaiAvant(valeur, instant(8))).toBeNull();
  });

  it("ne promet rien quand l'instant est passé, ni quand il est MAINTENANT", () => {
    const maintenant = instant(8);
    expect(delaiAvant(iso(maintenant - 60_000), maintenant)).toBeNull();
    expect(delaiAvant(iso(maintenant), maintenant)).toBeNull();
  });
});

describe("texteDuDelai — le pluriel dans la langue du lecteur", () => {
  it.each([
    [{ unite: "jour" as const, valeur: 1 }, "1 jour", "1 day"],
    [{ unite: "jour" as const, valeur: 3 }, "3 jours", "3 days"],
    [{ unite: "heure" as const, valeur: 1 }, "1 heure", "1 hour"],
    [{ unite: "heure" as const, valeur: 15 }, "15 heures", "15 hours"],
    [{ unite: "minute" as const, valeur: 1 }, "1 minute", "1 minute"],
    [{ unite: "minute" as const, valeur: 45 }, "45 minutes", "45 minutes"],
  ])("%j se dit « %s » et « %s »", (delai, fr, en) => {
    expect(texteDuDelai(delai, true)).toBe(fr);
    expect(texteDuDelai(delai, false)).toBe(en);
  });

  it("colle le nombre au mot avec UNE espace — le gabarit n'en ajoute pas une seconde", () => {
    const phrase = "tu pourras en redemander un dans {delai}.".replace(
      "{delai}",
      texteDuDelai({ unite: "heure", valeur: 15 }, true)
    );
    expect(phrase).toBe("tu pourras en redemander un dans 15 heures.");
    expect(phrase).not.toContain("  ");
  });
});

/* ══ ② LE MODULE, LES TEXTES, LES ÉCRANS ══════════════════════════════════ */

describe("le module ne connaît ni le plafond ni un framework", () => {
  it("n'a AUCUN import — frontière A224", () => {
    const source = nu(lire("lib/plafond-de-l-export.ts"));
    expect(source).not.toMatch(/^\s*import\s/m);
  });

  /**
   * **AUCUNE LIMITE RECOPIÉE.** Le plafond d'un export par 24 h est tenu par le
   * serveur, qui compare `lastExportAt` avant même d'exiger la fenêtre sudo.
   * *Une limite recopiée côté client devient une seconde vérité, et la mauvaise,
   * puisqu'elle dépend de l'horloge du lecteur* (D279, D100).
   *
   * La fiche vise un USAGE, pas une orthographe : elle interdit qu'une constante
   * du site porte le plafond dans son NOM. Interdire le nombre 24 aurait rougi
   * sur `JOUR = 24 * HEURE`, qui est une conversion d'unité — le faux positif
   * payé par D278 et par le détecteur d'A224 lot 5.
   */
  it("ne déclare aucune constante de plafond ni d'intervalle", () => {
    const source = nu(lire("lib/plafond-de-l-export.ts"));
    expect(source).not.toMatch(/\b(PLAFOND|INTERVAL|INTERVALLE|MIN_INTERVAL|MAX_PAR)\w*\s*=/);
    expect(source).not.toContain("DATA_EXPORT");
  });
});

describe("les textes : « demain » est parti, et rien ne le remplace par une invention", () => {
  /**
   * ⛔ **R72 ④ — LA SOURCE A CHANGÉ, ET C'EST UN GAIN.**
   *
   * Ces quatre fiches découpaient `dashboard.copy.ts` à la tranche et comptaient
   * **deux** occurrences de chaque gabarit — une par branche du ternaire. Les 141
   * ternaires sont devenus 141 messages : il y a désormais **un** gabarit par
   * LANGUE, dans deux fichiers que le contexte requis `i18n messages` confronte.
   *
   * *Compter les branches d'un ternaire était un détour ; lire les deux
   * dictionnaires dit la même chose et survit au prochain déplacement.*
   */
  const dico = (langue: "fr" | "en") =>
    JSON.parse(readFileSync(resolve(SRC, "..", `messages/${langue}/dashboard.json`), "utf8")) as
      Record<string, Record<string, string>>;

  it("les deux phrases du plafond existent, dans les deux langues", () => {
    // Une fiche qui lit doit prouver qu'elle a lu : une clé renommée rendrait
    // `undefined`, et tous les `not.toMatch` ci-dessous passeraient.
    for (const langue of ["fr", "en"] as const) {
      const p = dico(langue).privacy;
      expect(typeof p.exportRateLimited).toBe("string");
      expect(typeof p.exportRateLimitedIn).toBe("string");
    }
  });

  it("aucune des deux langues ne dit plus « demain »", () => {
    for (const langue of ["fr", "en"] as const) {
      const p = dico(langue).privacy;
      expect(`${p.exportRateLimited} ${p.exportRateLimitedIn}`).not.toMatch(/demain|tomorrow/i);
    }
  });

  it("la phrase avec délai porte le gabarit {delai}, dans les deux langues", () => {
    const sans: string[] = [];
    for (const langue of ["fr", "en"] as const) {
      if (!dico(langue).privacy.exportRateLimitedIn.includes("{delai}")) sans.push(langue);
    }
    expect(sans).toEqual([]);
  });

  it("la phrase SANS délai ne porte AUCUN gabarit — c'est sa raison d'être", () => {
    // Elle sert quand le serveur n'a rien servi : un gabarit non résolu y
    // afficherait sa propre syntaxe au membre.
    for (const langue of ["fr", "en"] as const) {
      expect(dico(langue).privacy.exportRateLimited).not.toMatch(/\{\w+/);
    }
  });

  it("la confirmation du changement d'adresse porte {email} ET le nombre, dans les deux langues", () => {
    const fautes: string[] = [];
    for (const langue of ["fr", "en"] as const) {
      const m = dico(langue).securityPage.emailDoneRevoked;
      if (!m.includes("{email}")) fautes.push(`${langue} : {email} absent`);
      // ⛔ D108/D367 6A — le nombre de sessions est un nombre BRUT : il
      // s'ANNONCE, sinon ICU ne le met pas en forme et « 1 234 » s'écrit
      // « 1234 » dans les deux langues.
      if (!m.includes("{n, number}")) fautes.push(`${langue} : {n, number} absent`);
    }
    expect(fautes).toEqual([]);
  });
});
describe("les écrans lisent le serveur au lieu de deviner", () => {
  it("« Mes données » n'a plus de lecteur de refus local, et importe le partagé", () => {
    const source = nu(lire("components/dashboard/sections/PrivacySection.tsx"));
    expect(source).not.toMatch(/function\s+codeDe\s*\(/);
    expect(source).toContain("lireLeCodeDErreur");
  });

  it("« Mes données » lit `details.nextAt` et choisit la phrase avec délai", () => {
    const source = nu(lire("components/dashboard/sections/PrivacySection.tsx"));
    expect(source).toContain('detailDuRefus(e, "nextAt")');
    expect(source).toContain("exportRateLimitedIn");
  });

  it("la confirmation d'adresse déclare ET affiche `revokedSessions`", () => {
    const api = nu(lire("services/account.api.ts"));
    const debut = api.indexOf("confirmEmailChange");
    expect(debut).toBeGreaterThanOrEqual(0);
    const ligne = api.slice(debut, api.indexOf("\n", debut));
    /**
     * **DEUX FOIS, ET MON PREMIER JET N'EN EXIGEAIT QU'UNE.** Un contre-essai
     * qui retirait le champ du type de RETOUR n'a rien fait rougir : il restait
     * dans le générique d'axios, et `toContain` était content. Or c'est le type
     * de retour qui décide ce que l'appelant PEUT lire — l'autre ne décrit que
     * ce qu'axios reçoit. *Une assertion qui accepte deux endroits ne garde
     * aucun des deux.*
     */
    expect(ligne.split("revokedSessions").length - 1).toBe(2);
    expect(ligne).toContain("Promise<{ email: string; revokedSessions: number }>");

    const ecran = nu(lire("components/dashboard/sections/Security.tsx"));
    const appel = ecran.indexOf("confirmEmailChange(emailCode)");
    expect(appel).toBeGreaterThanOrEqual(0);
    const bloc = ecran.slice(appel, appel + 600);
    expect(bloc).toContain("revokedSessions");
    expect(bloc).toContain("emailDoneRevoked");
  });

  /**
   * **ZÉRO, ON NE L'ANNONCE PAS.** Le mot de passe fait déjà ce choix vingt
   * lignes plus haut : *annoncer « 0 autre session fermée » apprendrait au
   * membre un détail d'implémentation à la place d'une information.* La fiche
   * épingle la COMPARAISON, pas la tournure.
   */
  it("n'annonce le compte que s'il est non nul, comme le mot de passe", () => {
    const ecran = nu(lire("components/dashboard/sections/Security.tsx"));
    const seuils = [...ecran.matchAll(/revokedSessions\s*>\s*0/g)];
    expect(seuils).toHaveLength(2);
  });
});

/* ══ ③ LE RECENSEMENT ═════════════════════════════════════════════════════ */

describe("combien de lecteurs de refus le site porte-t-il ?", () => {
  function fichiers(): string[] {
    const trouves: string[] = [];
    (function descendre(dossier: string) {
      for (const entree of readdirSync(dossier)) {
        const chemin = join(dossier, entree);
        if (statSync(chemin).isDirectory()) descendre(chemin);
        else if (/\.tsx?$/.test(entree) && !/\.spec\.tsx?$/.test(entree)) trouves.push(chemin);
      }
    })(SRC);
    return trouves;
  }

  /**
   * **UN BALAYAGE QUI NE BALAIE RIEN EST VERT POUR LA PIRE RAISON** (A224
   * lot 5) : il prouve d'abord qu'il a compté.
   */
  it("le balayage voit bien tout le site", () => {
    expect(fichiers().length).toBeGreaterThan(200);
  });

  /**
   * **MON PREMIER JET DE CETTE FICHE AFFIRMAIT « EXACTEMENT UN », ET LA MESURE
   * A DIT DIX-HUIT.**
   *
   * Je visais la copie de `PrivacySection` — retirée par ce lot, la quatrième de
   * ce fichier après `errorText`, `getApiErrorMessage` et `apiMessage`. En
   * comptant, le site en porte **dix-huit autres**, pour **vingt-six accès** :
   * *un total écrit avant d'être compté est faux une fois sur deux ; on compte
   * la liste, on ne lit pas le total* (D164).
   *
   * **Donc cette fiche RECENSE au lieu d'interdire.** La forme vient de D282 1H
   * (neuf littéraux d'une route, une fiche qui rougit au dixième) et d'A224
   * lot 5 : *une conversion partielle installerait deux conventions au lieu
   * d'une*, et dix-huit écrans ne se convertissent pas dans un lot de vérité.
   * Ce qui compte, c'est qu'un **dix-neuvième** ne passe pas en silence.
   *
   * Elle cherche l'ACCÈS, pas un nom de fonction : la prochaine copie ne
   * s'appellera pas `codeDe`.
   */
  /**
   * **R30.6 / D297 — DIX-HUIT SONT DEVENUS NEUF, ET CHACUN PORTE SA RAISON.**
   *
   * Les **neuf** qui déballaient `response.data.details.code` eux-mêmes sont
   * **convertis** (fiches de comportement dans
   * `lib/api/un-seul-lecteur-de-refus.spec.ts`). Ceux qui restent ne sont pas
   * un report : *une exception sans raison est une omission déguisée* (A224
   * lot 5), et la raison se vérifie — elle dépasse vingt caractères, et le
   * fichier qu'elle nomme doit exister ET lire encore `details.code`.
   */
  const LECTEURS_A_LA_MAIN: ReadonlyArray<{ fichier: string; raison: string }> = [
    {
      fichier: "components/auth/forms/RegisterForm.tsx",
      raison:
        "lit `.code` sur un objet DÉJÀ TYPÉ rendu par `readAuthErrorDetails`, et branche sur " +
        "`details.type` (\"password\" / \"register\") : c'est le TYPE qui choisit la phrase, et le " +
        "lecteur partagé ne le rend pas. Remède : faire sortir la règle du composant (D93, D110).",
    },
    {
      fichier: "components/auth/forms/ResetPasswordForm.tsx",
      raison:
        "même geste que RegisterForm : `details.type === \"password\"` choisit la phrase. Le second " +
        "accès (`RESET_SESSION_EXPIRED`) est un déballage à la main qui partira avec le premier.",
    },
    {
      fichier: "components/auth/shared/GoogleSignInButton.tsx",
      raison:
        "trois branches sur `details.type === \"oauth\"` ET le code : séparer les deux ferait deux " +
        "lectures là où il y en a une. La règle doit sortir du composant, pas se dédoubler.",
    },
    {
      fichier: "components/auth/shared/OtpVerifyView.tsx",
      raison:
        "lit `details.code` ET `details.locked` / `details.lockUntilSeconds` sur le détail typé de " +
        "l'OTP, pour armer un compte à rebours. Le code n'est qu'une des trois informations.",
    },
    {
      fichier: "components/dashboard/messages/MeetupPanel.tsx",
      raison:
        "passe `details?.code` ET `details?.reason` à `cleDuRefusDuRendezVous` : deux clés d'un même " +
        "détail, donc un seul déballage. La règle vit déjà dehors ; c'est l'ACCÈS qui reste ici.",
    },
    {
      fichier: "components/favorites/FavoriteButton.tsx",
      raison:
        "branche sur `details.type === \"favorite\"` et le code, par `getApiErrorData` — déjà un " +
        "lecteur partagé, pas un déballage à la main. Le `type` est ce qui distingue ses deux refus.",
    },
    {
      fichier: "components/saved-routes/CreateSavedRouteModal.tsx",
      raison:
        "lit le code par `getApiErrorData(err).details` — un lecteur partagé lui aussi. La " +
        "conversion est facile et son gain est nul tant que la règle reste dans le composant.",
    },
    {
      fichier: "lib/api-client.ts",
      raison:
        "c'est la couche AXIOS elle-même, et elle lit DÉJÀ les deux places (`donnees?.code` et " +
        "`donnees?.details?.code`) pour signaler la maintenance. Elle vit SOUS le lecteur partagé : " +
        "l'y faire passer serait un cercle.",
    },
    {
      fichier: "lib/auth/auth-error-codes.ts",
      raison:
        "FAUX POSITIF du balayage, nommé par D297 : `otpCodeMessage(fr, details)` lit `details.code` " +
        "sur SON PROPRE PARAMÈTRE TYPÉ. Ce n'est pas un lecteur de refus d'API. Le balayage cherchait " +
        "la FORME — on vise un usage, jamais une orthographe.",
    },
  ];

  function lecteursALaMain(): string[] {
    return fichiers()
      .filter((chemin) => /details\s*\?\.\s*code|details\s*\.\s*code/.test(nu(readFileSync(chemin, "utf8"))))
      .map((chemin) => chemin.replace(`${SRC}/`, ""))
      .sort();
  }

  it("la dette est RECENSÉE, et un DIXIÈME lecteur rougit", () => {
    expect(lecteursALaMain()).toEqual(LECTEURS_A_LA_MAIN.map((e) => e.fichier).sort());
  });

  /**
   * **CHAQUE EXCEPTION PORTE UNE RAISON, ET LA RAISON EST VRAIE.** Trois
   * propriétés, et la troisième est celle qu'on oublie : une exception qui
   * nomme un fichier **déjà converti** survit à son objet et devient un
   * mensonge silencieux (R35, A224 lot 5).
   */
  it("aucune raison n’est vide, et aucune ne nomme un fichier converti", () => {
    for (const { fichier, raison } of LECTEURS_A_LA_MAIN) {
      expect(raison.length).toBeGreaterThan(20);
      expect(lecteursALaMain()).toContain(fichier);
    }
  });

  /**
   * **ET LES NEUF CONVERTIES ONT QUITTÉ LA LISTE.** *Une liste qui ne dit pas ce
   * qui vient d'en sortir ne prouve pas qu'on en est sorti* — la même assertion
   * que pour « Mes données », appliquée au lot de D297.
   */
  it("les neuf converties ont quitté la liste", () => {
    const converties = [
      "components/booking/booking-tracker/booking-tracker.api.ts",
      "components/carrier/deal/deal.api.ts",
      "components/dashboard/messages/ConversationThread.tsx",
      "components/dashboard/sections/FinancesSection.tsx",
      "components/rating/rating.api.ts",
      "components/trips/list/MyTripsList.tsx",
      "services/account.api.ts",
      "services/booking.api.ts",
      "services/passkeys.api.ts",
    ];
    expect(converties).toHaveLength(9);
    for (const fichier of converties) expect(lecteursALaMain()).not.toContain(fichier);
  });

  /**
   * **ET « MES DONNÉES » N'EN FAIT PLUS PARTIE.** C'est l'assertion du lot : le
   * recensement dit la dette, celle-ci dit la correction. *Une liste qui ne dit
   * pas ce qui vient d'en sortir ne prouve pas qu'on en est sorti.*
   */
  it("« Mes données » a quitté la liste", () => {
    expect(lecteursALaMain()).not.toContain("components/dashboard/sections/PrivacySection.tsx");
  });

  /**
   * Et le module partagé ne déballe l'erreur qu'UNE fois : `detailDuRefus` est
   * né de l'extraction de `corpsDuRefus`. *Deux copies du même déballage dans le
   * fichier qui dénonce « quatre chemins pour un seul tort » auraient été une
   * leçon à l'envers.*
   */
  it("le module partagé n'a qu'un seul déballage d'erreur axios", () => {
    const source = nu(lire("lib/api/refus-de-l-api.ts"));
    expect(source).toContain("function corpsDuRefus");
    expect([...source.matchAll(/function corpsDuRefus/g)]).toHaveLength(1);
    // Les deux lecteurs publics passent par elle, et ne redéballent rien.
    for (const nom of ["lireLeCodeDErreur", "detailDuRefus"]) {
      const debut = source.indexOf(`export function ${nom}`);
      expect(debut).toBeGreaterThanOrEqual(0);
      const corps = source.slice(debut, source.indexOf("\n}", debut));
      expect(corps).toContain("corpsDuRefus(entree)");
      expect(corps).not.toContain(".response");
    }
  });
});

/* ══ ④ LA PARITÉ AVEC LE TÉLÉPHONE ════════════════════════════════════════ */

describe("le téléphone et le site comptent le même délai (D279 / D287)", () => {
  /**
   * Lu au `readFileSync`, jamais importé : *un `import` à travers une frontière
   * de projet est une dépendance de construction* (D93 — mesuré à 53,6 s de
   * build de user-ui ajoutées au harnais mobile, et deux contrôles de CI
   * couplés).
   */
  function reglePhone(): string {
    const source = readFileSync(
      join(MOBILE, "src/lib/export-de-mes-donnees.ts"),
      "utf8"
    );
    const debut = source.indexOf("export function delaiAvant");
    expect(debut).toBeGreaterThanOrEqual(0);
    const fin = source.indexOf("\n}", debut);
    expect(fin).toBeGreaterThan(debut);
    return source.slice(debut, fin);
  }

  it("mêmes seuils, dans le même ordre : jour, puis heure, puis minute", () => {
    const phone = reglePhone();
    expect(phone.indexOf("JOUR")).toBeLessThan(phone.indexOf("HEURE"));
    expect(phone.indexOf("HEURE")).toBeLessThan(phone.indexOf("MINUTE"));

    const site = nu(lire("lib/plafond-de-l-export.ts"));
    const debut = site.indexOf("export function delaiAvant");
    const regleDuSite = site.slice(debut, site.indexOf("\n}", debut));
    expect(regleDuSite.indexOf("JOUR")).toBeLessThan(regleDuSite.indexOf("HEURE"));
    expect(regleDuSite.indexOf("HEURE")).toBeLessThan(regleDuSite.indexOf("MINUTE"));
  });

  it("le téléphone arrondit lui aussi vers le HAUT", () => {
    const phone = reglePhone();
    expect([...phone.matchAll(/Math\.ceil/g)]).toHaveLength(3);
    expect(phone).not.toContain("Math.floor");
  });

  it("le téléphone refuse lui aussi tout ce qui n'est pas une chaîne lisible", () => {
    const phone = reglePhone();
    expect(phone).toContain("typeof nextAt !== 'string'");
    expect(phone).toContain("Number.isNaN");
    expect(phone).toMatch(/ecart\s*<=\s*0/);
  });
});

/* ══ ⑤ LE COMMENTAIRE DU SERVEUR ══════════════════════════════════════════ */

describe("le serveur n'argumente plus une durée qui n'existe pas (R30.3)", () => {
  const CONTROLEUR = resolve(
    __dirname,
    "../../../..",
    "apps/auth-service/src/controller/account.controller.ts"
  );

  function bloc(): string {
    const source = readFileSync(CONTROLEUR, "utf8");
    const debut = source.indexOf("DEUX CHAMPS PARCE QU'IL Y A DEUX HORLOGES");
    expect(debut).toBeGreaterThanOrEqual(0);
    const fin = source.indexOf("return res.status(200)", debut);
    expect(fin).toBeGreaterThan(debut);
    return source.slice(debut, fin);
  }

  /**
   * On vise **le chiffre à côté du champ**, pas le mot « 30 » : le fichier en
   * contient ailleurs pour de bonnes raisons.
   */
  it("ne promet plus « 30 min » là où la constante vaut 10", () => {
    expect(bloc()).not.toMatch(/30\s*min/);
  });

  it("nomme la constante au lieu de recopier sa valeur", () => {
    /**
     * **ON VISE LA PHRASE QUI DÉCRIT LE CHAMP, PAS LE BLOC.** Mon premier jet
     * cherchait la constante dans tout le commentaire : elle y figure aussi dans
     * le paragraphe d'avertissement, donc la retirer de l'endroit qui compte ne
     * faisait rien rougir. *Une assertion qui cherche dans un bloc trouve le
     * voisin* — onzième fois ce mois-ci.
     */
    const b = bloc();
    const debut = b.indexOf("`expiresInMinutes` décrit la fenêtre");
    expect(debut).toBeGreaterThanOrEqual(0);
    const fin = b.indexOf("`expiresAt`", debut);
    expect(fin).toBeGreaterThan(debut);
    expect(b.slice(debut, fin)).toContain("EMAIL_CHANGE_TTL_MINUTES");
  });

  it("et la constante vaut bien autre chose que 30, sinon la fiche ne prouve rien", () => {
    const contrat = readFileSync(
      resolve(
        __dirname,
        "../../../..",
        "packages/libs/api-contracts/src/admin/member-sessions.schema.ts"
      ),
      "utf8"
    );
    const trouve = /EMAIL_CHANGE_TTL_MINUTES\s*=\s*(\d+)/.exec(contrat);
    expect(trouve).not.toBeNull();
    expect(Number(trouve?.[1])).not.toBe(30);
  });
});

/* ══ ⑤ L'ÉTAT DE L'ÉCRAN (R30.5, D300) ════════════════════════════════════ */

/** Le module du téléphone, lu ENTIER (le bloc ④ n'en lit qu'une tranche). */
function sourcePhone(): string {
  return readFileSync(join(MOBILE, "src/lib/export-de-mes-donnees.ts"), "utf8");
}

describe("l’état « plafonné » du site, miroir de celui du téléphone", () => {
  /**
   * **IL N'Y A PAS DE BRANCHE « RÉESSAYER » DEPUIS `plafonne`** — c'est tout
   * l'intérêt de l'état, et c'est la phrase que porte le module du téléphone.
   */
  it.each([
    ["pret", "demander"],
    ["en-cours", "rien"],
    ["code", "rien"],
    ["plafonne", "attendre"],
    ["remis", "demander"],
  ] as const)("depuis %s, le bouton fait %s", (etat, attendu) => {
    expect(gesteDuBouton(etat)).toBe(attendu);
  });

  /**
   * **ON COMPARE LES DEUX UNIONS, PAS LA PRÉSENCE D'UN MOT DANS UN FICHIER.**
   *
   * Premier jet : `expect(phone).toContain("'plafonne'")`. Un contre-essai l'a
   * trouvé MUET — retirer `plafonne` de l'union du téléphone ne rougissait pas,
   * parce que le mot survit dans le corps de `gesteDuBouton`. *Chercher un mot
   * dans un fichier n'est pas lire une déclaration.*
   */
  function etatsDeclares(source: string): string[] {
    const debut = source.indexOf("export type EtatDeLExport");
    expect(debut).toBeGreaterThanOrEqual(0);
    const union = source.slice(debut, source.indexOf(";", debut));
    return [...union.matchAll(/['"]([a-z-]+)['"]/g)].map((m) => m[1]).sort();
  }

  it("les cinq états sont les MÊMES des deux côtés", () => {
    const attendus = ["code", "en-cours", "plafonne", "pret", "remis"];
    expect(etatsDeclares(sourcePhone())).toEqual(attendus);
    expect(etatsDeclares(lire("lib/plafond-de-l-export.ts"))).toEqual(attendus);
  });

  it("le téléphone n’a pas non plus de branche « réessayer »", () => {
    const phone = sourcePhone();
    const debut = phone.indexOf("export function gesteDuBouton");
    expect(debut).toBeGreaterThanOrEqual(0);
    const corps = phone.slice(debut, phone.indexOf("\n}", debut));
    expect(corps).toContain("if (etat === 'plafonne') return 'attendre';");
    expect(corps).not.toContain("reessayer");
  });

  /**
   * **L'ÉTAT EXPIRE, et c'est la moitié de la règle.** *Un écran qui garde un
   * refus périmé est le même défaut dans l'autre sens.*
   */
  it("l’attente se dérive de la date servie, et s’éteint quand elle passe", () => {
    const maintenant = Date.parse("2026-12-12T10:00:00.000Z");
    // Une date à venir : on attend.
    expect(attenteEnCours("2026-12-12T23:00:00.000Z", maintenant)).toEqual({
      unite: "heure",
      valeur: 13,
    });
    // La même date, PASSÉE : plus rien à attendre.
    expect(attenteEnCours("2026-12-12T09:00:00.000Z", maintenant)).toBeNull();
    // Et rien du tout, c'est rien.
    expect(attenteEnCours(null, maintenant)).toBeNull();
    expect(attenteEnCours(undefined, maintenant)).toBeNull();
  });

  /**
   * **AUCUNE DURÉE N'ENTRE CÔTÉ SITE** : le plafond reste au serveur. *Une
   * limite recopiée côté client devient une seconde vérité, et la mauvaise.*
   */
  it("ni le module ni l’écran ne connaissent le plafond de 24 heures", () => {
    const regleDuSite = lire("lib/plafond-de-l-export.ts");
    const ecran = nu(lire("components/dashboard/sections/PrivacySection.tsx"));
    // `JOUR` est l'unité d'affichage, pas le plafond : on interdit la DURÉE.
    expect(ecran).not.toMatch(/\b24\s*\*\s*60/);
    expect(ecran).not.toMatch(/86400|24h|24 heures/);
    expect(regleDuSite).not.toMatch(/86400000/);
  });

  /**
   * **ET L'ÉCRAN NE REPROPOSE PLUS LE GESTE.** C'est le défaut de R30.5, lu
   * dans la source : le bouton ne doit plus dépendre du SEUL `busy`.
   */
  it("le bouton de l’export suit l’état, pas le seul « busy »", () => {
    const ecran = lire("components/dashboard/sections/PrivacySection.tsx");
    expect(ecran).toContain('disabled={gesteDuBouton(etatDeLExport) !== "demander"}');
    expect(ecran).not.toContain('{flow === "export" && <button type="button" disabled={busy}');
    // Le refus MÉMORISE la date servie…
    expect(ecran).toContain('setPlafondJusquA(detailDuRefus(e, "nextAt"))');
    // …et un succès la lève (D293 1E : le succès de ce qu'un état empêchait).
    expect(ecran).toContain("setPlafondJusquA(null)");
  });
});
