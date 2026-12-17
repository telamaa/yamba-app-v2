"use client";

/**
 * useIsDarkMode.ts — « la page est-elle en sombre, MAINTENANT ? » (R62 lot 2)
 * ===========================================================================
 * ── POURQUOI IL EXISTE, ET POURQUOI MAINTENANT ──────────────────────────────
 * Ce crochet vivait **en privé dans `StepPayment.tsx`**, écrit pour un seul appelant : le Payment
 * Element, dont le thème se choisit au montage. R62 lot 2 en a besoin pour une **seconde** surface
 * tierce (le composant Virements de Connect).
 *
 * *Compter les copies plutôt que chercher « le jumeau »* (A224 lot 4) : mesuré avant d'écrire, il
 * n'y avait **qu'une** implémentation (`grep` sur `classList.contains("dark")` → une occurrence).
 * **On l'a donc DÉPLACÉE, pas recopiée.** *Une seconde copie naît toujours le jour où la première
 * suffisait encore.*
 *
 * ── POURQUOI UN OBSERVATEUR ET NON UNE LECTURE SIMPLE ───────────────────────
 * Le thème de ce site est une **classe sur `<html>`** (stratégie `class`, `ThemeProvider` maison),
 * basculée **sans rechargement** par l'interrupteur de l'en-tête. Une lecture unique au montage
 * laisserait un composant tiers en clair dans une page passée en sombre — *un composant tiers ne
 * sait pas qu'on a changé d'avis, il faut le lui dire.*
 *
 * ── POURQUOI IL REND `false` AU PREMIER RENDU ───────────────────────────────
 * `document` n'existe pas au rendu serveur. La lecture se fait donc dans `useEffect`, c'est-à-dire
 * après l'hydratation : le premier rendu annonce « clair », et le second corrige. C'est la forme
 * voulue — *une lecture du DOM pendant le rendu est un écart d'hydratation*, et R60 a montré ce que
 * coûte un écart d'hydratation (il recrée l'arbre entier côté client).
 */
import { useEffect, useState } from "react";

export function useIsDarkMode(): boolean {
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    const update = () => setIsDark(root.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return isDark;
}

export default useIsDarkMode;
