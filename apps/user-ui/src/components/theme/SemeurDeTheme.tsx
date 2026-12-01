"use client";

/**
 * SemeurDeTheme.tsx — porter la préférence du COMPTE jusqu'au serveur (D147)
 * ==========================================================================
 * Ne peint RIEN. Il écrit un cookie, et c'est tout son objet.
 *
 * ── POURQUOI UN COOKIE, ET PAS UN APPEL SERVEUR ─────────────────────────────
 * Le layout racine doit connaître la préférence du compte **avant d'émettre le
 * premier octet**, sans quoi un appareil neuf reçoit le thème par défaut alors
 * que le membre en a choisi un autre ailleurs. Un `fetch` vers `/auth/me` dans
 * le layout racine serait payé à chaque rendu de chaque page et rendrait tout
 * l'arbre dynamique pour un seul mot ; un cookie est lu à coût nul. C'est le
 * motif que next-intl emploie déjà ici pour la langue (`NEXT_LOCALE`).
 *
 * ── CE QUI SE JOUE À LA DÉCONNEXION ─────────────────────────────────────────
 * Le cookie est EFFACÉ : le compte n'a plus rien à dire. Mais `localStorage`
 * reste — *se déconnecter ne change pas l'apparence du navigateur qu'on tient*,
 * exactement la règle du mobile. Le visiteur suivant sur ce poste garde donc le
 * thème affiché, et c'est voulu : un thème ne dit rien de qui l'a choisi.
 *
 * ── CE QU'IL N'EST PAS ──────────────────────────────────────────────────────
 * Ce n'est **pas** une source de vérité. L'amorce ne sert que si `localStorage`
 * est vide (D147 1A : l'appareil gagne, le compte amorce). Un cookie absent,
 * illisible ou périmé ne dégrade donc rien — le pire cas est le défaut, qui est
 * déjà le bon comportement pour un visiteur sans compte.
 */
import { useEffect } from "react";

import useUser from "@/hooks/useUser";

import { THEME_COOKIE, estUnTheme } from "./theme";

/**
 * Un an. Le cookie ne porte aucune donnée personnelle — un mot parmi trois —
 * donc il n'entre pas dans le périmètre du bandeau de consentement (il est
 * strictement nécessaire au rendu correct de la page demandée). `SameSite=Lax`
 * suffit : il n'est jamais lu depuis un contexte tiers.
 */
const UN_AN = 60 * 60 * 24 * 365;

function poser(valeur: string) {
  document.cookie = `${THEME_COOKIE}=${valeur}; path=/; max-age=${UN_AN}; samesite=lax`;
}

function effacer() {
  document.cookie = `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

export default function SemeurDeTheme() {
  const { user } = useUser();
  const duCompte = (user as { themePreference?: string } | null | undefined)?.themePreference;

  useEffect(() => {
    // `user === undefined` = la requête n'a pas répondu : on ne conclut RIEN.
    // Effacer ici ferait disparaître l'amorce à chaque chargement, le temps que
    // `/auth/me` revienne — *une absence de réponse n'est pas une réponse
    // négative*, le défaut que ce dépôt poursuit depuis D117.
    if (user === undefined) return;
    if (user === null) {
      effacer();
      return;
    }
    if (estUnTheme(duCompte)) poser(duCompte);
  }, [user, duCompte]);

  return null;
}
