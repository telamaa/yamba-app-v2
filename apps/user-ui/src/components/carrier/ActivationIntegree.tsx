"use client";

/**
 * ActivationIntegree.tsx — l'activation Stripe, DANS Yamba (R62 lot 5, D341).
 * ============================================================================
 * Il remplace la redirection vers le parcours HÉBERGÉ de Stripe : le Voyageur s'active sans quitter
 * le produit, aux couleurs du produit, et **sans perdre le fil de sa page**.
 *
 * ── CE QUI SE PASSE, DANS L'ORDRE ───────────────────────────────────────────
 *   ① le serveur délivre un `client_secret` d'`AccountSession` pour l'usage **`activation`** (lot 1)
 *      — cet usage **n'exige PAS** la fenêtre sudo : c'est l'inscription, et le compte ne porte
 *      encore aucun argent (*un garde placé avant qu'il y ait quelque chose à garder ne protège
 *      rien et coûte un abandon*) ;
 *   ② `loadConnectAndInitialize` charge le script avec la clé PUBLIABLE et l'apparence de la maison ;
 *   ③ `<ConnectAccountOnboarding />` rend l'inscription, en collecte **PROGRESSIVE**.
 *
 * ── ⛔ CE QUE CE COMPOSANT NE PEUT PAS FAIRE, ET CE N'EST PAS UN DÉFAUT ──────
 * Le **Contrat d'utilisation du service** et la **Politique de confidentialité** de Stripe sont
 * présentés tout au long de l'inscription intégrée et s'acceptent **au dernier écran** : seules les
 * plateformes responsables de la collecte (donc Custom) peuvent les recueillir elles-mêmes. Le
 * brief demandait « tout dans Yamba » ; **ce point-là ne peut pas l'être** — obligation
 * contractuelle, pas défaut d'intégration (D341 § 1E).
 *
 * Et sur un compte **Express**, `disable_stripe_user_authentication` est hors de portée : le
 * Voyageur passera par une authentification Stripe (D341 § 1H ②).
 */
import { useEffect, useState } from "react";
import { loadConnectAndInitialize } from "@stripe/connect-js";
import type { StripeConnectInstance } from "@stripe/connect-js";
import { ConnectAccountOnboarding, ConnectComponentsProvider } from "@stripe/react-connect-js";

import { useIsDarkMode } from "@/hooks/useIsDarkMode";
import { apparenceDeConnect, peutMonterUnComposantConnect } from "@/lib/stripe/connect-integre";
import { COLLECTE_PROGRESSIVE } from "@/lib/stripe/activation-integree";

type Props = {
  /** Rend le secret du serveur. L'appelant gère les refus — ce composant ne connaît aucune porte. */
  fetchClientSecretAction: () => Promise<string>;
  /** Stripe dit que l'inscription est terminée (ou abandonnée au dernier écran). */
  onExitAction: () => void;
  /** Le chargement a échoué : l'appelant propose le parcours hébergé. */
  onLoadErrorAction: (message: string) => void;
};

export default function ActivationIntegree({ fetchClientSecretAction, onExitAction, onLoadErrorAction }: Props) {
  const sombre = useIsDarkMode();
  const clePubliable = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

  /**
   * **L'instance, créée une seule fois.** L'initialiseur paresseux de `useState` garantit un seul
   * appel ; *`useMemo` n'est pas une garantie, c'est une optimisation que React peut abandonner* —
   * et un second appel rechargerait le script, c'est-à-dire **perdrait l'inscription en cours**.
   *
   * ⚠️ La condition de montage est consultée ICI et non dans un `if` au-dessus des crochets : *un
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
      onLoadErrorAction(e instanceof Error ? e.message : "connect-init");
      return null;
    }
  });

  /** Le thème bascule sans rechargement : on le DIT au composant tiers. */
  useEffect(() => {
    if (!instance) return;
    instance.update({ appearance: { variables: apparenceDeConnect(sombre) } });
  }, [instance, sombre]);

  if (!instance) return null;

  return (
    <ConnectComponentsProvider connectInstance={instance}>
      <ConnectAccountOnboarding
        onExit={onExitAction}
        collectionOptions={{ ...COLLECTE_PROGRESSIVE }}
      />
    </ConnectComponentsProvider>
  );
}
