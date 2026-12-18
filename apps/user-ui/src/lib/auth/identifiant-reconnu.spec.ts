/**
 * identifiant-reconnu.spec.ts — le navigateur reconnaît l'identifiant (D167 lot 2)
 * ==================================================================================
 * **Le jumeau web de `apps/mobile/src/lib/gestionnaire-de-mots-de-passe.spec.ts`**, et il
 * existe pour une raison précise : la contre-épreuve du téléphone a rougi, celle du site
 * **non**. J'avais remplacé `autocomplete="email"` par `"username"` dans
 * `usePasskeySignIn.ts`, puis remis `"email"` pour voir — **63 fiches vertes**. *Un
 * changement qu'aucune fiche ne garde est un changement qui se défera.*
 *
 * ── LES DEUX MOTS, ET POURQUOI ILS NE SONT PAS INTERCHANGEABLES ───────────────────────────
 * `autocomplete="email"` annonce « une adresse à saisir » — bon pour un formulaire de
 * contact. `autocomplete="username"` annonce « l'IDENTIFIANT d'un compte », et c'est **ce
 * mot seul** qui fait apparier l'adresse au mot de passe par le navigateur : sans lui, ni
 * remplissage automatique du couple, ni proposition d'enregistrement.
 *
 * ── CE QUE CETTE FICHE NE PEUT PAS FAIRE ─────────────────────────────────────────────────
 * Elle ne vérifie pas qu'un navigateur remplit vraiment le champ : cela demande un
 * navigateur (c'est le rôle du harnais `apps/e2e`, qui n'est pas un contrôle de CI). Elle
 * vérifie que **les indices sont posés et cohérents** — la seule partie qui dépend de nous,
 * et la seule qui a manqué.
 *
 * Lu avec `readFileSync` : `usePasskeySignIn` et `LoginForm` importent React, donc le
 * harnais (`testEnvironment: node`, frontière A224) ne peut pas les charger. *Quand un test
 * ne peut pas charger ton code, il te dit où est la frontière.*
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { AUTOCOMPLETE_DU_CHAMP } from "@/lib/auth/passkeys";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SRC = join(__dirname, "..", "..");
const lire = (chemin: string) => readFileSync(join(SRC, chemin), "utf8");
/** La source SANS ses commentaires : ils citent tous « username » et « email ». */

describe("le champ d'identifiant annonce un COMPTE, pas une adresse", () => {
  it("la constante de la clé d'accès contient déjà `username`", () => {
    // `username webauthn` : le premier mot fait l'appariement, le second fait apparaître
    // la clé d'accès dans la liste de saisie automatique (D155).
    expect(AUTOCOMPLETE_DU_CHAMP.split(" ")).toContain("username");
  });

  it("et le REPLI, quand la clé d'accès n'est pas offerte, porte `username` lui aussi", () => {
    /**
     * **C'est la ligne que rien ne gardait.** `offre === "autofill" ? AUTOCOMPLETE_DU_CHAMP
     * : "email"` — la branche de secours annonçait une adresse, donc aucun appariement pour
     * la majorité des visiteurs (ceux sans clé d'accès). Vérifié en remettant `"email"` :
     * 63 fiches restaient vertes.
     */
    const s = sansCommentaires(lire("components/auth/usePasskeySignIn.ts"));
    expect(s).toMatch(/autocomplete:\s*offre === "autofill" \? AUTOCOMPLETE_DU_CHAMP : "username"/);
    expect(s).not.toMatch(/AUTOCOMPLETE_DU_CHAMP : "email"/);
  });

  it("l'inscription aussi : c'est l'identifiant du compte qu'on crée", () => {
    const s = sansCommentaires(lire("components/auth/forms/RegisterForm.tsx"));
    expect(s).toContain('autoComplete="username"');
    expect(s).toContain('autoComplete="new-password"');
    // `email` sur le champ d'identifiant est le défaut que ce lot corrige.
    expect(s).not.toContain('autoComplete="email"');
  });
});

describe("l'adresse de l'étape mot de passe est un CHAMP, et non un texte", () => {
  const s = sansCommentaires(lire("components/auth/forms/LoginForm.tsx"));

  it("plus de puce, plus de « Modifier » : le champ est modifiable sur place", () => {
    /**
     * L'adresse venant de l'étape 1 était rendue dans un `<span>` avec un bouton
     * « Modifier ». Lisible — et **inutilisable** : le navigateur a besoin d'un CHAMP
     * `autocomplete="username"` dans le même formulaire pour apparier le couple, le
     * proposer, et proposer de l'enregistrer. *Une adresse affichée n'est pas une adresse
     * saisie.*
     */
    expect(s).not.toContain('t("changeEmail")');
    expect(s).not.toContain("backToIdentifier");
    // Le MÊME champ sert les deux étapes : un seul `#email`, donc un seul contrat.
    expect(s.match(/id="email"/g) ?? []).toHaveLength(1);
  });

  it("le mot de passe demande celui qu'on a, jamais un neuf", () => {
    expect(s).toContain('autoComplete="current-password"');
    expect(s).not.toContain('autoComplete="new-password"');
  });

  it("et une sortie existe : on ne retire pas une porte sans vérifier qu'il en reste une", () => {
    // `backToIdentifier` a disparu ; l'alternative « Recevoir un code par e-mail » est
    // offerte sur l'étape mot de passe depuis D158 PR 4. *On vérifie qu'une sortie existe
    // AVANT de retirer une porte, pas après.*
    expect(s).toContain('t("codeEntry")');
  });
});

describe("« mot de passe oublié » garde `email`, et c'est un choix", () => {
  it("il n'y a aucun mot de passe à apparier sur cet écran", () => {
    /**
     * *Un indice se choisit pour ce que l'écran FAIT, pas pour l'uniformité.* Ce formulaire
     * n'a qu'un champ et aucun mot de passe : il n'y a rien à apparier, et `email` dit
     * exactement ce qu'on demande. Poser `username` partout « pour être cohérent » serait
     * remplacer une règle par une habitude.
     */
    const s = sansCommentaires(lire("components/auth/forms/ForgotPasswordForm.tsx"));
    expect(s).toContain('autoComplete="email"');
    expect(s).not.toContain("current-password");
  });
});
