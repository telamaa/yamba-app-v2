"use client";

/**
 * usePasskeySignIn.ts — la connexion par clé d'accès, côté navigateur (D155)
 * ==========================================================================
 * Les DÉCISIONS sont dans `lib/auth/passkeys.ts` (pur, 30 fiches) ; ici, les
 * trois capacités du navigateur, la cérémonie, et le même succès que le mot de
 * passe.
 *
 * ── L'INTERFACE CONDITIONNELLE, ET POURQUOI ELLE EST PRÉFÉRÉE ───────────────
 * On ne peut PAS savoir si le membre possède une clé sans la lui demander : la
 * spécification l'interdit, et c'est une bonne chose — ce serait un oracle sur
 * l'existence des comptes (le défaut ANO-API-18). Un bouton « Se connecter avec
 * une clé » peut donc toujours mener à « annulé ».
 *
 * La réponse des navigateurs à ce problème est l'**interface conditionnelle** :
 * la clé apparaît dans la liste de saisie automatique du champ d'adresse, **et
 * seulement si le membre en a une**. Aucun bouton mort, aucune promesse vide.
 * Le bouton explicite ne reste que là où l'interface conditionnelle n'existe
 * pas.
 *
 * ── LA CÉRÉMONIE D'ARRIÈRE-PLAN NE DOIT GÊNER PERSONNE ──────────────────────
 * En mode `autofill`, la promesse reste en attente tant que le membre n'a rien
 * choisi — il peut donc taper son mot de passe à côté sans que rien ne se
 * passe. **Et c'est exactement ce qu'il faut** : *rien ne doit interrompre celui
 * qui a choisi l'autre chemin.* On annule explicitement la cérémonie au
 * démontage, sans quoi elle survivrait à la navigation (`WebAuthnAbortService`).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  WebAuthnAbortService,
  browserSupportsWebAuthn,
  browserSupportsWebAuthnAutofill,
} from "@simplewebauthn/browser";

import {
  AUTOCOMPLETE_DU_CHAMP,
  cleDeMessage,
  offreDeConnexion,
  type OffreDeConnexion,
} from "@/lib/auth/passkeys";
import { codeDuNavigateur, codeDuServeur, connexionParClef } from "@/services/passkeys.api";

export type EtatDeLaConnexionParClef = {
  /** `rien` tant que les capacités ne sont pas connues — donc aucun clignotement. */
  offre: OffreDeConnexion;
  /** À poser sur le champ d'adresse quand `offre === 'autofill'`. */
  autocomplete: string;
  /** La clé i18n du refus, ou `null`. Jamais un code brut (D83). */
  cleDErreur: string | null;
  enCours: boolean;
  /** Le bouton explicite. En mode autofill, la cérémonie part toute seule. */
  lancer: () => void;
};

export function usePasskeySignIn(options: {
  /** `null` quand aucune destination n'est demandée — `sanitizeRedirect` en rend. */
  redirectTo: string | null;
  rememberMe?: boolean;
  onSuccessAction?: () => void;
}): EtatDeLaConnexionParClef {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [offre, setOffre] = useState<OffreDeConnexion>("rien");
  const [cleDErreur, setCleDErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  /** `onSuccessAction` et `redirectTo` changent à chaque rendu du parent ; les
   *  lire par `ref` évite de relancer la cérémonie d'arrière-plan à chaque fois. */
  const sortie = useRef(options);
  sortie.current = options;

  const reussir = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ["user"] });
    if (sortie.current.onSuccessAction) {
      // A63 — connexion DANS la page : l'appelant reprend son action.
      sortie.current.onSuccessAction();
      return;
    }
    router.push(sortie.current.redirectTo || "/");
    router.refresh();
  }, [queryClient, router]);

  const jouer = useCallback(
    async (autofill: boolean) => {
      setCleDErreur(null);
      if (!autofill) setEnCours(true);
      try {
        await connexionParClef({ autofill, rememberMe: sortie.current.rememberMe });
        await reussir();
      } catch (e) {
        const code = codeDuNavigateur(e);
        const duServeur = codeDuServeur(e);
        if (autofill) {
          /**
           * **EN ARRIÈRE-PLAN, ON NE PARLE PAS — SAUF POUR CESSER D'OFFRIR.**
           *
           * Une cérémonie d'arrière-plan est annulée chaque fois que le membre
           * part par un autre chemin : afficher « annulé » ferait apparaître une
           * erreur que personne n'a provoquée.
           *
           * **Mais le silence seul était un défaut** : un refus du SERVEUR
           * (`PASSKEYS_UNAVAILABLE`, quand l'environnement n'est pas configuré —
           * D153 bis 1A) ne porte aucun code de navigateur, et tombait donc dans
           * le même silence. Le champ continuait d'annoncer `webauthn` dans sa
           * saisie automatique pour une fonction éteinte : *un contrôle qui
           * affirme ce que le produit ne fait pas* (D100). On cesse donc de
           * l'offrir, sans rien dire — il n'y a rien à dire à quelqu'un qui n'a
           * rien demandé.
           */
          if (duServeur === "PASSKEYS_UNAVAILABLE") setOffre("rien");
          return;
        }
        setCleDErreur(cleDeMessage({ codeServeur: duServeur, codeNavigateur: code }));
      } finally {
        if (!autofill) setEnCours(false);
      }
    },
    [reussir]
  );

  /* ── Les capacités, puis la cérémonie d'arrière-plan ─────────────────── */
  useEffect(() => {
    let vivant = true;
    void (async () => {
      // Synchrone dans le paquet installé ; l'autre ne l'est pas.
      const supporteWebAuthn = browserSupportsWebAuthn();
      const supporteAutofill = supporteWebAuthn ? await browserSupportsWebAuthnAutofill() : false;
      if (!vivant) return;
      const choix = offreDeConnexion({ supporteWebAuthn, supporteAutofill });
      setOffre(choix);
      if (choix === "autofill") void jouer(true);
    })();
    return () => {
      vivant = false;
      // Sans cela, la cérémonie survit à la navigation et le navigateur refuse
      // la suivante (« operation already in progress »).
      WebAuthnAbortService.cancelCeremony();
    };
  }, [jouer]);

  return {
    offre,
    // **`username` et non `email` quand la clé d'accès n'est pas en jeu.** « email »
    // annonce une adresse à saisir ; « username » annonce l'IDENTIFIANT d'un compte, et
    // c'est ce mot qui fait **apparier** l'adresse au mot de passe par le gestionnaire —
    // donc qui fait marcher le remplissage automatique ET la proposition
    // d'enregistrement. `AUTOCOMPLETE_DU_CHAMP` vaut déjà « username webauthn » : les
    // deux branches portent désormais `username`.
    autocomplete: offre === "autofill" ? AUTOCOMPLETE_DU_CHAMP : "username",
    cleDErreur,
    enCours,
    lancer: () => void jouer(false),
  };
}
