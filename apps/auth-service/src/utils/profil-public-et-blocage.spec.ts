/**
 * profil-public-et-blocage.spec.ts — le profil public ne révèle qu'un sens (D245)
 * ================================================================================
 * `blockedByMe` est servi par la page publique d'un membre, et il est le JUMEAU
 * de `isFollowedByMe` : même condition d'entrée, même `null` pour un visiteur.
 * La ressemblance est voulue — *quand une donnée a déjà un jumeau dans le
 * fichier, on le suit au lieu d'inventer un second mécanisme* — mais elle crée
 * un risque propre : le suivi est SYMÉTRIQUE dans ses conséquences, le blocage
 * non. Servir le sens inverse apprendrait à la cible qu'elle est bloquée, ce
 * que BLO-02 interdit (doctrine SIG-04).
 *
 * La fiche LIT le contrôleur plutôt que de l'importer : il tire Prisma et six
 * jointures, et *ce qui est gardé ici est un ENDROIT, pas une fonction* — la
 * fonction, elle, est gardée par `lecture-orientee-du-blocage.spec.ts` dans
 * trip-service, qui éprouve `blocagePose` sur une base en mémoire.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SOURCE = readFileSync(join(__dirname, "../controller/user-public.controller.ts"), "utf8");
/** Le code SEUL : les commentaires de ce lot CITENT le sens interdit pour l'expliquer. */
const CODE_SEUL = sansCommentaires(SOURCE);

describe("le profil public sert `blockedByMe`, et seulement lui", () => {
  it("le champ est au DTO", () => {
    expect(CODE_SEUL).toContain("blockedByMe");
  });

  it("il passe par la lecture ORIENTÉE du paquet partagé", () => {
    /**
     * *Une source de vérité que l'on n'importe pas est un commentaire* (D110) :
     * la première version de ce lot refaisait la requête à la main, avec le
     * bon sens mais hors du seul endroit qui porte la règle. Deux lectures du
     * même état finissent par diverger, et c'est celle qui n'a pas de fiche
     * qui dérive.
     */
    expect(CODE_SEUL).toContain("blocagePose(");
    expect(CODE_SEUL).toContain("@packages/libs/blocage/load");
  });

  it("et JAMAIS par une lecture bidirectionnelle — elle en sait trop pour un affichage", () => {
    expect(CODE_SEUL).not.toContain("affaireBloquee(");
    expect(CODE_SEUL).not.toContain("membresEcartesPour(");
  });

  it("aucun champ ne nomme le sens inverse", () => {
    expect(/\b(blockedMe|hasBlockedMe|blockedByThem)\b/.test(CODE_SEUL)).toBe(false);
  });

  it("un visiteur reçoit `null`, pas `false` — « on ne sait pas » n'est pas « non »", () => {
    /**
     * La distinction compte à l'écran : `false` affirmerait l'absence de
     * blocage et ferait proposer le geste à quelqu'un que le serveur refusera
     * (`isAuthenticated`). C'est la même règle que `isFollowedByMe`, et le
     * front la lit comme son signal de « non connecté ».
     */
    expect(CODE_SEUL).toMatch(/blockedByMe:\s*currentUserId\s*&&\s*!isOwnProfile\s*\?\s*myBlock\s*:\s*null/);
  });

  it("et la garde se garde : le contrôleur a bien été lu", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(CODE_SEUL.length).toBeGreaterThan(5_000);
    expect(CODE_SEUL).toContain("isFollowedByMe");
  });
});
