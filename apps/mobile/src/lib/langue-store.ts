/**
 * langue-store.ts — la langue mémorisée sur CET appareil (D44 · D147)
 * ===================================================================
 * Jumeau de `theme-store.ts`, en plus court : la langue n'a **rien à appliquer
 * au système**. Elle se dit à React (`IntlProvider`) et au client API
 * (`x-locale`), et c'est tout — il n'existe pas d'équivalent d'`Appearance`
 * pour la langue d'une app, raison pour laquelle le changement de langue ne
 * touche aucun contrôle natif et ne demande aucun redémarrage.
 */
import { isSupportedLocale, CLE_DE_LA_LANGUE, type SupportedLocale } from './preference-de-langue';
import { ecrireLeReglage, lireLeReglage, oublierLeReglage } from './stockage-local';

/** La langue mémorisée sur cet appareil, ou `null` — le visiteur n'a rien choisi. */
export function lireLaLangueLocale(): Promise<SupportedLocale | null> {
  return lireLeReglage(CLE_DE_LA_LANGUE, isSupportedLocale);
}

export function ecrireLaLangueLocale(locale: SupportedLocale): Promise<boolean> {
  return ecrireLeReglage(CLE_DE_LA_LANGUE, locale);
}

export function oublierLaLangueLocale(): Promise<void> {
  return oublierLeReglage(CLE_DE_LA_LANGUE);
}
