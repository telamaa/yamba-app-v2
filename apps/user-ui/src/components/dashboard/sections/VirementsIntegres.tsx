"use client";

/**
 * VirementsIntegres.tsx — le composant Virements de Stripe, DANS Yamba (R62 lot 2, D341).
 * ========================================================================================
 * Il remplace, pour la consultation et le CHANGEMENT du RIB, l'aller-retour vers le tableau de
 * bord Stripe hébergé. Le Voyageur ne quitte plus le produit.
 *
 * ── CE QUI SE PASSE, DANS L'ORDRE ───────────────────────────────────────────
 *   ① le serveur délivre un `client_secret` d'`AccountSession` pour l'usage **`rib`** (lot 1) —
 *      cet usage exige la **fenêtre sudo** (D65), parce qu'il autorise le CHANGEMENT du compte
 *      bancaire ; le refus 403 `SUDO_REQUIRED` remonte à l'appelant, qui ouvre la porte ;
 *   ② `loadConnectAndInitialize` charge le script de Stripe avec la clé PUBLIABLE et l'apparence
 *      de la maison (`apparenceDeConnect`) ;
 *   ③ `<ConnectPayouts />` rend l'écran, avec `external_account_collection` — le drapeau que le
 *      serveur a décidé, pas celui que ce composant demande.
 *
 * ── ⚠️ `fetchClientSecret` N'EST PAS APPELÉE UNE SEULE FOIS ──────────────────
 * Stripe la rappelle quand la session expire. L'appel repasse donc par la route, **qui redemandera
 * sudo si la fenêtre s'est refermée** : *un secret qui se renouvelle renouvelle aussi sa
 * condition.* C'est voulu, et c'est écrit dans `virements-integres.ts` — un deuxième code e-mail
 * surprend si personne ne l'a annoncé.
 *
 * ── POURQUOI L'INSTANCE EST MÉMORISÉE, ET CE QUE ÇA COÛTE ───────────────────
 * `loadConnectAndInitialize` charge un script et ouvre une session : la rappeler à chaque rendu
 * **remonterait le composant** et ferait clignoter l'écran. Elle est donc créée **une fois**
 * (`useState` d'initialisation paresseuse, pas `useMemo` — *`useMemo` n'est pas une garantie, c'est
 * une optimisation que React peut abandonner*).
 *
 * ⚠️ **Conséquence assumée : l'apparence est figée au montage.** Basculer le thème pendant qu'on
 * regarde son RIB ne repeint pas le cadre de Stripe ; `appearance` est relu via `update()`, et
 * c'est ce que fait l'effet ci-dessous. *Un composant tiers ne sait pas qu'on a changé d'avis, il
 * faut le lui dire.*
 */
import { useEffect, useState } from "react";
import { loadConnectAndInitialize } from "@stripe/connect-js";
import type { StripeConnectInstance } from "@stripe/connect-js";
import { ConnectComponentsProvider, ConnectPayouts } from "@stripe/react-connect-js";

import { useIsDarkMode } from "@/hooks/useIsDarkMode";
import { apparenceDeConnect, peutMonterUnComposantConnect } from "@/lib/stripe/connect-integre";

type Props = {
  /** Rend le secret du serveur. L'appelant gère le refus sudo — ce composant ne connaît pas la porte. */
  fetchClientSecretAction: () => Promise<string>;
  /** Dit à l'appelant que le chargement a échoué, pour qu'il propose le repli hébergé. */
  onLoadErrorAction: (message: string) => void;
};

export default function VirementsIntegres({ fetchClientSecretAction, onLoadErrorAction }: Props) {
  const sombre = useIsDarkMode();
  const clePubliable = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

  /**
   * **L'instance, créée une seule fois.** L'initialiseur paresseux de `useState` garantit un seul
   * appel ; `useMemo` ne le garantit pas.
   *
   * ⚠️ `peutMonterUnComposantConnect` est consulté ICI et non dans un `if` au-dessus des crochets : *un
   * crochet placé après une sortie anticipée est le défaut balayé par `hooks-avant-sortie.spec.ts`*
   * (D83) — React compte les crochets, pas les intentions.
   */
  const [instance] = useState<StripeConnectInstance | null>(() => {
    if (!peutMonterUnComposantConnect(clePubliable)) return null;
    try {
      return loadConnectAndInitialize({
        publishableKey: clePubliable as string,
        fetchClientSecret: fetchClientSecretAction,
        appearance: { variables: apparenceDeConnect(sombre) },
      });
    } catch (e) {
      // Une clé mal formée lève ici, pas au réseau : l'appelant doit pouvoir proposer le repli.
      onLoadErrorAction(e instanceof Error ? e.message : "connect-init");
      return null;
    }
  });

  /** Le thème bascule sans rechargement : on le DIT au composant tiers (voir l'en-tête). */
  useEffect(() => {
    if (!instance) return;
    instance.update({ appearance: { variables: apparenceDeConnect(sombre) } });
  }, [instance, sombre]);

  if (!instance) return null;

  return (
    <ConnectComponentsProvider connectInstance={instance}>
      <ConnectPayouts />
    </ConnectComponentsProvider>
  );
}
