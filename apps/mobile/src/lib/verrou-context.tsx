/**
 * verrou-context.tsx — qui détient l'état du verrou d'application (D154)
 * ======================================================================
 * Calqué sur `PreferenceDeThemeProvider` (D147) : un réglage lu au trousseau au
 * montage, un `definir` exposé par contexte, un `prete` qui dit « le trousseau
 * n'a pas encore répondu ». *Deux réglages qui se ressemblent doivent se câbler
 * pareil, sinon le prochain lecteur cherche une raison là où il n'y en a pas.*
 *
 * Ce qu'il ajoute, et que le thème n'a pas : **un état VERROUILLÉ**, qui dépend
 * du cycle de vie de l'application.
 *
 * ── POURQUOI `AppState` ET PAS LE ROUTEUR ───────────────────────────────────
 * `expo-router` voit les changements d'écran ; il ne voit pas l'app passer en
 * arrière-plan. C'est la distinction que `conversation/[id].tsx` a déjà payée
 * (*« le routeur couvre la navigation, `AppState` couvre le passage en
 * arrière-plan »*), et c'est exactement l'événement qui nous intéresse.
 *
 * ── UN PIÈGE PROPRE À iOS, ET LA RAISON DE `inactive` ───────────────────────
 * iOS passe par `inactive` avant `background` — et y passe AUSSI pour un appel
 * entrant, le centre de contrôle, ou **l'invite Face ID elle-même**. On
 * horodate donc le départ sur `inactive` comme sur `background` (pour ne jamais
 * manquer un vrai départ), mais **on ne décide de verrouiller qu'au RETOUR en
 * `active`** : décider à l'aller ferait verrouiller l'écran pendant que l'invite
 * système est affichée, c'est-à-dire pendant le déverrouillage.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import {
  DELAI_PAR_DEFAUT,
  doitVerrouillerAuLancement,
  doitVerrouillerAuRetour,
  type Delai,
  type GenreDeBiometrie,
  type IssueDuGeste,
} from './verrou-biometrique';
import {
  armerLeVerrou,
  desarmerLeVerrou,
  deverrouiller,
  ecrireLeDelai,
  interrogerLAppareil,
  lireLeReglageDuVerrou,
  type EtatDeLAppareil,
} from './verrou-biometrique-store';

export type IssueDArmement = IssueDuGeste | 'sansSentinelle';
export type IssueDeDeverrouillage = IssueDuGeste | 'invalide';

type ContexteDuVerrou = {
  /** `false` tant que le trousseau et le capteur n'ont pas répondu. */
  prete: boolean;
  actif: boolean;
  delai: Delai;
  /** Ce que l'appareil sait faire — décide si la rangée s'affiche. */
  appareil: EtatDeLAppareil;
  genre: GenreDeBiometrie;
  /** L'écran est-il masqué en attendant le geste ? */
  verrouille: boolean;
  /** Arme le verrou. Rend `null` en cas de succès, l'issue sinon. */
  armer: (message: string) => Promise<IssueDArmement | null>;
  desarmer: () => Promise<void>;
  changerLeDelai: (delai: Delai) => Promise<void>;
  /** Tente le geste. Rend `null` en cas de succès, l'issue sinon. */
  ouvrir: (message: string) => Promise<IssueDeDeverrouillage | null>;
  /** Le repli : on abandonne le verrou ET la session (l'appelant déconnecte). */
  abandonner: () => Promise<void>;
};

const APPAREIL_INCONNU: EtatDeLAppareil = { aptitude: 'incompatible', genre: 'aucun', sentinellePossible: false };

const INERTE: ContexteDuVerrou = {
  prete: false,
  actif: false,
  delai: DELAI_PAR_DEFAUT,
  appareil: APPAREIL_INCONNU,
  genre: 'aucun',
  verrouille: false,
  armer: async () => 'indisponible',
  desarmer: async () => undefined,
  changerLeDelai: async () => undefined,
  ouvrir: async () => 'indisponible',
  abandonner: async () => undefined,
};

const Contexte = createContext<ContexteDuVerrou | null>(null);

/**
 * **LE DÉSARMEMENT À LA DÉCONNEXION, et pourquoi il passe par un second
 * contexte.** Le cahier l'exige : *le verrou se désactive à la déconnexion.* Or
 * `SessionProvider` est le PARENT de celui-ci, donc il ne peut pas lire notre
 * contexte. C'est exactement le problème que D147 a déjà résolu pour le thème,
 * et la solution est reprise telle quelle : un second contexte qui ne porte
 * qu'un geste, que `signOut` appelle.
 *
 * **Et c'est `signOut` qui le déclenche, PAS « la session est devenue
 * anonyme ».** La nuance décide du comportement : une session EXPIRÉE pendant
 * que l'app était fermée rend aussi « anonyme », et désarmer dans ce cas-là
 * ferait disparaître tout seul un réglage que le membre a posé. *Se déconnecter
 * est un geste ; expirer est un accident.*
 */
const ContexteDeDesarmement = createContext<() => Promise<void>>(async () => undefined);

export function useDesarmementDuVerrou(): () => Promise<void> {
  return useContext(ContexteDeDesarmement);
}

export function useVerrou(): ContexteDuVerrou {
  return useContext(Contexte) ?? INERTE;
}

export function VerrouProvider({ children }: { children: ReactNode }) {
  const [prete, setPrete] = useState(false);
  const [actif, setActif] = useState(false);
  const [delai, setDelai] = useState<Delai>(DELAI_PAR_DEFAUT);
  const [appareil, setAppareil] = useState<EtatDeLAppareil>(APPAREIL_INCONNU);
  const [verrouille, setVerrouille] = useState(false);

  /**
   * **Des `ref` et pas des états pour ces trois-là.** L'abonnement `AppState`
   * est posé UNE fois : s'il lisait `actif` et `delai` depuis la portée du
   * `useEffect`, il garderait leurs valeurs du premier rendu — le défaut de
   * fermeture périmée, qui ferait répondre « verrou éteint » à un verrou qu'on
   * vient d'armer. Et `partiA` n'a pas à provoquer de rendu : personne ne
   * l'affiche.
   */
  const actifRef = useRef(actif);
  const delaiRef = useRef(delai);
  const partiA = useRef<number | null>(null);
  actifRef.current = actif;
  delaiRef.current = delai;

  /* ── Au montage : le trousseau, le capteur, puis l'état de départ ───── */
  useEffect(() => {
    let vivant = true;
    void (async () => {
      const [reglage, sonde] = await Promise.all([lireLeReglageDuVerrou(), interrogerLAppareil()]);
      if (!vivant) return;
      setActif(reglage.actif);
      setDelai(reglage.delai);
      setAppareil(sonde);
      // **Au lancement, on verrouille AVANT de se déclarer prêt** : dans l'autre
      // ordre, l'écran s'afficherait une fraction de seconde en clair.
      setVerrouille(doitVerrouillerAuLancement(reglage.actif));
      setPrete(true);
    })();
    return () => {
      vivant = false;
    };
  }, []);

  /* ── Le cycle de vie de l'application ───────────────────────────────── */
  useEffect(() => {
    const reagir = (etat: AppStateStatus) => {
      if (etat === 'active') {
        const doit = doitVerrouillerAuRetour({
          actif: actifRef.current,
          delai: delaiRef.current,
          partiA: partiA.current,
          maintenant: Date.now(),
        });
        // **On ne DÉVERROUILLE jamais ici.** Seul le geste ouvre : un retour en
        // avant-plan qui lèverait le verrou serait le contournement le plus
        // simple du monde.
        if (doit) setVerrouille(true);
        partiA.current = null;
        return;
      }
      // `inactive` ou `background` : on horodate, sans décider (voir l'en-tête).
      if (partiA.current === null) partiA.current = Date.now();
    };
    const abonnement = AppState.addEventListener('change', reagir);
    return () => abonnement.remove();
  }, []);

  /* ── Les gestes ─────────────────────────────────────────────────────── */

  const armer = useCallback(async (message: string): Promise<IssueDArmement | null> => {
    const resultat = await armerLeVerrou(message);
    if (resultat.arme) {
      setActif(true);
      return null;
    }
    return resultat.issue;
  }, []);

  const desarmer = useCallback(async () => {
    await desarmerLeVerrou();
    setActif(false);
    // **Et on lève le verrou** : il n'y a plus rien pour l'ouvrir, donc le
    // laisser posé enfermerait le membre derrière un geste qui ne sert plus.
    setVerrouille(false);
  }, []);

  const changerLeDelai = useCallback(async (choix: Delai) => {
    setDelai(choix);
    const ecrit = await ecrireLeDelai(choix);
    // *Une bascule n'affiche que ce qui est ENREGISTRÉ* : si le trousseau
    // refuse, on revient à ce que l'appareil sait vraiment.
    if (!ecrit) {
      const reglage = await lireLeReglageDuVerrou();
      setDelai(reglage.delai);
    }
  }, []);

  const ouvrir = useCallback(async (message: string): Promise<IssueDeDeverrouillage | null> => {
    const resultat = await deverrouiller(message);
    if (resultat.ouvert) {
      setVerrouille(false);
      partiA.current = null;
      return null;
    }
    return resultat.issue;
  }, []);

  /**
   * Le repli. On désarme **avant** que l'appelant ne déconnecte : sinon la
   * sentinelle survivrait à la session, et le visiteur suivant sur ce téléphone
   * trouverait un verrou armé pour un compte qui n'est plus là.
   */
  const abandonner = useCallback(async () => {
    await desarmerLeVerrou();
    setActif(false);
    setVerrouille(false);
  }, []);

  const valeur = useMemo<ContexteDuVerrou>(
    () => ({
      prete,
      actif,
      delai,
      appareil,
      genre: appareil.genre,
      verrouille,
      armer,
      desarmer,
      changerLeDelai,
      ouvrir,
      abandonner,
    }),
    [prete, actif, delai, appareil, verrouille, armer, desarmer, changerLeDelai, ouvrir, abandonner]
  );

  return (
    <ContexteDeDesarmement.Provider value={abandonner}>
      <Contexte.Provider value={valeur}>{children}</Contexte.Provider>
    </ContexteDeDesarmement.Provider>
  );
}
