"use client";

/**
 * useSignalerLaRemise.ts — « mon navigateur a vu ces messages » (D189)
 * =====================================================================
 * **LE JUMEAU DU TÉLÉPHONE** (`accuses-en-attente.ts`), et il lit la même règle :
 * `lotsASignaler` de `@packages/accuses-de-lecture/etats`. *Une projection peut
 * différer d'un front à l'autre, un classement non* (D180).
 *
 * ── AUCUNE REQUÊTE AJOUTÉE ──────────────────────────────────────────────────
 * `useConversations` sonde déjà toutes les vingt secondes, et sa réponse porte
 * par fil le dernier message et son auteur. *Ajouter un sondage pour savoir ce
 * qu'un sondage existant dit déjà serait une facture de réseau pour rien.*
 *
 * ── POURQUOI UN `useRef` ET NON UNE MÉMOIRE DE MODULE ───────────────────────
 * C'est la seule différence de forme avec le téléphone, et elle est raisonnée.
 *
 * Le téléphone a un **registre d'oubli** (D170) : une mémoire de module s'y
 * inscrit et la sortie de session balaie le registre. Le site, lui, fait
 * `queryClient.clear()` — inénumérable et exhaustif pour le cache, mais **sans
 * registre pour les mémoires de module**. Une mémoire de module y survivrait
 * donc à une déconnexion sans que rien ne le sache, et ajouter un appel dans
 * `nettoyerLaSession` reproduirait la liste de gestes que D170 a refusée.
 *
 * Un `useRef` monté dans la section authentifiée est détruit par le démontage,
 * c'est-à-dire **par le même geste que le cache**. *La forme d'une mémoire
 * dépend de ce qui l'efface.*
 *
 * ── LE DÉFAUT QUE CELA ÉVITE, NOMMÉ PRÉCISÉMENT ─────────────────────────────
 * Les clés sont des identifiants de conversation : deux comptes sans deal commun
 * ne partagent aucune clé, et une mémoire périmée y serait inerte. Le vrai cas
 * est **l'Expéditeur et le Voyageur d'un même deal sur un même navigateur, l'un
 * après l'autre** — ils voient la même conversation, donc la même clé, et la
 * mémoire du premier supprimerait le signalement du second.
 *
 * ── CE QUE « DISTRIBUÉ » SIGNIFIE ICI, ET C'EST PLUS ÉTROIT QUE LE BADGE ────
 * Ce crochet est monté dans la section Messages, **pas dans l'en-tête** — qui
 * sonde pourtant la même liste sur toutes les pages. Deux montages
 * signaleraient deux fois (sans dommage, l'écriture étant monotone, mais pour
 * rien), et surtout : *« distribué » veut dire quelque chose de plus honnête
 * quand c'est l'écran des messages qui l'affirme qu'une pastille d'arrière-plan.*
 */
import { useEffect, useRef } from "react";

import {
  apresUnLotAccepte,
  lotsASignaler,
  type FilASignaler,
} from "@packages/accuses-de-lecture/etats";

import { submitReceipts } from "@/components/dashboard/messages/messaging.api";
import type { ConversationSummary } from "@/components/dashboard/messages/messaging.types";

/** La forme classable, depuis le résumé servi. */
function aSignaler(c: ConversationSummary): FilASignaler {
  return {
    id: c.id,
    dernierMessage:
      c.lastMessage === null
        ? null
        : {
            creeA: c.lastMessage.createdAt,
            // `SYSTEM` n'est pas moi : une annonce du système est bien une chose
            // que mon navigateur a vue.
            deMoi: c.lastMessage.authorRole === c.role,
          },
    // Le DROIT servi par le serveur, jamais un statut recopié (motif D112, D180).
    vivant: c.access.canWrite,
  };
}

export function useSignalerLaRemise(items: ConversationSummary[] | undefined): void {
  const dejaSignale = useRef(new Map<string, string>());
  /**
   * Deux battements peuvent se chevaucher (sondage + retour au premier plan) :
   * sans ce verrou, les deux calculeraient le même lot depuis la même mémoire.
   */
  const envoiEnCours = useRef(false);

  useEffect(() => {
    if (!items || items.length === 0) return;
    if (envoiEnCours.current) return;

    const fils = items.map(aSignaler);
    const lot = lotsASignaler(fils, dejaSignale.current);
    if (lot.delivered.length === 0) return;

    envoiEnCours.current = true;
    void submitReceipts({ delivered: [...lot.delivered] })
      .then(() => {
        // On n'adopte la mémoire QU'APRÈS l'acceptation du serveur : un lot
        // échoué repart au battement suivant.
        dejaSignale.current = apresUnLotAccepte(fils, lot.delivered, dejaSignale.current);
      })
      .catch(() => {
        // Volontairement muet : le pire qu'il arrive est que l'autre voie
        // « envoyé » vingt secondes de trop.
      })
      .finally(() => {
        envoiEnCours.current = false;
      });
  }, [items]);
}
