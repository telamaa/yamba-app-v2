/**
 * compte-a-rebours-ecran.spec.ts — R41.8 ② : l'écran d'attente, et ses omissions voulues.
 * ======================================================================================
 * La règle pure est livrée et testée (`compte-a-rebours.spec.ts`, 21 fiches).
 * Celle-ci garde **le câblage** : un hook qui RECALCULE au lieu de décrémenter,
 * un écran qui montre la barre seulement quand elle a un sens, et **une action
 * qui n'est délibérément PAS là**.
 *
 * Le harnais du site est en `testEnvironment: node` et ne rend aucun composant
 * (frontière A223/A224) : on lit la source. *Un câblage se lit* — même doctrine
 * que les fiches de position d'appel de R41.13.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../..");
const lire = (c: string) => readFileSync(resolve(RACINE, c), "utf8");

const HOOK = "src/hooks/useTempsRestant.ts";
const ECRAN = "src/components/booking/booking-tracker/views/status/BookingStatusNotice.tsx";

describe("le hook RECALCULE, il ne décrémente pas", () => {
  it("la fiche a bien lu les deux fichiers", () => {
    expect(lire(HOOK).length).toBeGreaterThan(800);
    expect(lire(ECRAN).length).toBeGreaterThan(2000);
  });

  /**
   * *Le minuteur n'est pas la source de vérité : il est la raison de relire
   * l'horloge.* Un minuteur qui décrémente dérive, s'arrête en arrière-plan et
   * repart faux ; un minuteur qui déclenche un recalcul depuis `expiresAt` est
   * juste à chaque battement — et juste aussi s'il en rate cent.
   */
  it("chaque battement appelle la RÈGLE, avec une horloge fraîche", () => {
    const src = sansCommentaires(lire(HOOK));
    expect(src).toContain("tempsRestant(echeance, new Date(), debut)");
    // aucune arithmétique sur l'état précédent : pas de décrément
    expect(src).not.toMatch(/-\s*1000|-=|prev\s*-/);
  });

  /**
   * **D320, repayé ailleurs** : sur mobile, revenir dans l'application émet
   * `visibilitychange` ; `focus` ne part pas toujours. *On écoute l'événement
   * que la plateforme ÉMET, pas celui dont le nom nous arrange.*
   */
  it("il écoute visibilitychange, et pas focus", () => {
    const src = sansCommentaires(lire(HOOK));
    expect(src).toContain('addEventListener("visibilitychange"');
    expect(src).not.toMatch(/addEventListener\(\s*["']focus["']/);
  });

  /** Un minuteur non nettoyé continue de battre après le démontage. */
  it("il nettoie le minuteur ET l'écouteur", () => {
    const src = sansCommentaires(lire(HOOK));
    expect(src).toContain("clearInterval");
    expect(src).toContain("removeEventListener");
  });

  /** La cadence est EXPORTÉE : une constante cachée ne se discute pas. */
  it("le pas de recalcul est nommé et exporté", () => {
    expect(sansCommentaires(lire(HOOK))).toMatch(/export const PAS_DE_RECALCUL_MS/);
  });
});

describe("l'écran montre ce qui a un sens, et rien d'autre", () => {
  it("le compte à rebours n'apparaît que pendant l'attente, et pas s'il est échu", () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toMatch(/status === "AWAITING_CARRIER" && !reste\.expire/);
  });

  /** *Une barre sans origine invente son échelle* : la règle rend `null`, et
   *  l'écran respecte ce `null` au lieu de le remplacer par zéro. */
  it("la barre n'apparaît que si l'avancement est connu", () => {
    expect(sansCommentaires(lire(ECRAN))).toMatch(/reste\.avancement !== null/);
  });

  it("la barre est annoncée aux lecteurs d'écran", () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toContain('role="progressbar"');
    expect(src).toContain("aria-valuenow");
    expect(src).toContain("aria-label");
  });

  /** Un compte à rebours qui change doit être annoncé, sans voler le focus. */
  it("le texte du compte à rebours est poli, pas assertif", () => {
    expect(sansCommentaires(lire(ECRAN))).toContain('aria-live="polite"');
  });

  /**
   * **L'OMISSION EST VOULUE, ET C'EST ELLE QUE CETTE FICHE GARDE.** R41.8
   * proposait « annuler » parmi les actions utiles. Annuler engage de l'argent,
   * et cet écran est une page d'information surmontée d'un chronomètre :
   * *une action irréversible ne se pose pas à côté d'un compte à rebours, où
   * l'on clique par impatience.* L'annulation reste là où elle était, avec sa
   * confirmation.
   */
  it("aucune action d'annulation n'est posée à côté du compte à rebours", () => {
    /**
     * **On vise la RÉGION et l'USAGE, pas le mot.** Le premier jet cherchait
     * `/Cancel/i` dans tout le fichier et rougissait sur le STATUT `CANCELLED`,
     * qui est un nom d'état parfaitement légitime — septième fois que ce dépôt
     * paie « viser une orthographe plutôt qu'un usage », et la première fois que
     * je me l'inflige deux fois dans la même nuit.
     *
     * Ce qui compte : le bloc d'actions de l'attente ne contient que des
     * NAVIGATIONS. Un `onClick` y serait une action à conséquence.
     */
    const src = sansCommentaires(lire(ECRAN));
    const debut = src.indexOf('status === "AWAITING_CARRIER" ? (');
    expect(debut).toBeGreaterThan(-1);
    const fin = src.indexOf("<button", debut);
    expect(fin).toBeGreaterThan(debut);
    const bloc = src.slice(debut, fin);
    expect(bloc).toContain("<Link");
    expect(bloc).not.toMatch(/onClick/);
    expect(bloc).not.toMatch(/<button/);
  });

  /** Les deux actions offertes sont des NAVIGATIONS, donc sans conséquence. */
  it("les deux actions proposées sont des liens", () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toMatch(/awaiting\.actionMessage/);
    expect(src).toMatch(/awaiting\.actionSearch/);
    expect(src).toMatch(/<Link/);
  });

  /**
   * D83 — un hook placé APRÈS une sortie anticipée casse l'ordre des hooks.
   * Ici le hook doit précéder tout `return` conditionnel.
   */
  it("le hook est appelé avant toute sortie anticipée", () => {
    const src = sansCommentaires(lire(ECRAN));
    const hook = src.indexOf("useTempsRestant(");
    expect(hook).toBeGreaterThan(-1);
    const avant = src.slice(0, hook);
    expect(avant).not.toMatch(/\breturn\s+\(/);
  });
});

describe("l'explication de l'expiration est complète", () => {
  /**
   * R41.8 demandait de dire **ce qui se passe à l'expiration**. L'écran le
   * disait à moitié : « expire et tu es remboursé·e ». Les **kilos libérés**
   * manquaient — et c'est la partie qui explique pourquoi le trajet redevient
   * disponible pour quelqu'un d'autre.
   */
  it.each(["fr", "en"])("%s — la phrase nomme le remboursement ET les kilos", (locale) => {
    const d = JSON.parse(lire(`messages/${locale}/bookingTracker.json`)) as {
      statusNotice: { awaiting: Record<string, string> };
    };
    const ligne = d.statusNotice.awaiting.dateLine.toLowerCase();
    expect(ligne).toMatch(/rembours|refund/);
    expect(ligne).toMatch(/kilo/);
  });

  it.each(["fr", "en"])("%s — les trois tons du compte à rebours existent", (locale) => {
    const d = JSON.parse(lire(`messages/${locale}/bookingTracker.json`)) as {
      statusNotice: { awaiting: Record<string, string> };
    };
    for (const cle of ["countdown", "countdownSoon", "countdownLastHour"]) {
      expect(typeof d.statusNotice.awaiting[cle]).toBe("string");
    }
    // la dernière heure ne parle plus d'heures : « Plus que 12 min »
    expect(d.statusNotice.awaiting.countdownLastHour).not.toMatch(/\{heures\}/);
  });
});
