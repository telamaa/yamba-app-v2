"use client";

/**
 * RangeurDesEspaces.tsx — **R00.5 : l'arrivée d'un membre range son espace**
 * ===========================================================================
 * Ne peint RIEN. Il déménage et il purge, et c'est tout son objet — même forme
 * que `SemeurDeTheme`, pour la même raison : il a besoin de `useUser()`, donc il
 * vit sous `Providers`.
 *
 * ── CE QU'IL FAIT, ET POURQUOI CE N'EST PAS LE NETTOYAGE ────────────────────
 * `nettoyerLaSession` est le **départ** : il efface tout espace de membre, sans
 * savoir qui partait ni qui arrive. Deux gestes lui échappent par construction,
 * parce qu'ils supposent de savoir QUI arrive :
 *
 *   ① **le déménagement du visiteur** — on peut commencer une réservation sans
 *      compte et se connecter au milieu du tunnel. Sans ce geste, le
 *      cloisonnement **jetterait** le brouillon au moment précis où la personne
 *      s'engage ;
 *   ② **la purge des espaces des autres membres**, filet pour le cas où un
 *      départ a été interrompu (onglet fermé, stockage refusé un instant).
 *
 * ── POURQUOI UN EFFET, ET PAS UNE LECTURE ───────────────────────────────────
 * `accueillirLeMembre` **écrit**. L'appeler pendant un rendu reproduirait le
 * défaut de D83 — « Cannot update a component while rendering a different
 * component » — qui a coûté une passe entière. *Une fonction qui répond à une
 * question n'écrit jamais ; une fonction qui écrit s'appelle depuis un effet.*
 *
 * ── UNE SEULE FOIS PAR IDENTIFIANT ──────────────────────────────────────────
 * L'effet dépend de l'identifiant seul : il rejoue quand le membre **change**,
 * jamais parce que `/auth/me` a été réinvalidé. Le geste est de toute façon
 * idempotent — après lui, il n'y a plus rien à déménager ni à purger — mais
 * *un geste idempotent qu'on rejoue sans raison est un geste qu'on finira par
 * voir dans un profil.*
 */
import { useEffect } from "react";

import useUser from "@/hooks/useUser";

import { accueillirLeMembre } from "@/lib/nettoyage-de-session";

export default function RangeurDesEspaces() {
  const { user } = useUser();
  const idMembre = user?.id ?? null;

  useEffect(() => {
    if (idMembre === null) return;
    accueillirLeMembre(idMembre);
  }, [idMembre]);

  return null;
}
