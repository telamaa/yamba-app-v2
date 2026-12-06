/**
 * places-relay.ts — LE SITE PASSE ENFIN PAR LE RELAIS (D233, lot 3d).
 * =====================================================================
 * **Dette nommée, fermée ici.** A211 avait déplacé l'autocomplétion de lieux
 * derrière un relais serveur — `GET /api/places/*`, dont la clé Google vit
 * côté serveur et n'en sort jamais. **Mais A211 n'a déplacé que le
 * téléphone** : `CityAutocomplete` charge encore la bibliothèque Google **dans
 * le navigateur**, ce qui suppose une clé exposée au client.
 *
 * Ce module est le premier appelant du relais côté site. Il ne remplace pas
 * `CityAutocomplete` — *un lot qui ferme une dette en ouvre une autre s'il
 * remplace tout d'un coup* —, il sert le LIEU D'ÉCHANGE, qui est neuf.
 *
 * ── POURQUOI IL EST PUR DE TOUT REACT ───────────────────────────────────────
 * Le harnais du site est `testEnvironment: node` et ne rend aucun composant
 * (frontière A223/A224). Une règle qu'on veut éprouver SORT de l'écran.
 */
import { apiFetch } from "@/lib/api";

/** Une proposition du relais : ce qu'on affiche, et l'identifiant qu'on garde. */
export type SuggestionDeLieu = {
  /** Le nom principal (« Gare de Lyon »). */
  nom: string;
  /** Le contexte (« 75012 Paris, France »), ou vide. */
  contexte: string;
  /** L'identifiant Google, vide quand il n'en donne pas. */
  placeId: string;
};

/** Le détail d'un lieu CHOISI. Tout est nullable sauf la ville. */
export type DetailDeLieu = {
  city: string;
  country: string | null;
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
  formattedAddress: string | null;
};

/**
 * `indisponible` n'est PAS une liste vide, et la distinction est le sujet.
 *
 * Une liste vide dit « aucun lieu ne correspond » ; `indisponible` dit « on
 * n'a pas pu demander ». *Un écran qui confond les deux fait retaper une
 * saisie juste.*
 */
export type ResultatDeSuggestion =
  | { statut: "ok"; items: SuggestionDeLieu[] }
  | { statut: "indisponible" };

/** En dessous, Google rend du bruit et la requête est facturée pour rien. */
export const MIN_CARACTERES = 2;

/**
 * Un jeton de SESSION, qui regroupe les frappes et le détail final en UNE
 * session facturée par Google.
 *
 * Il doit survivre à toute la saisie et mourir au choix : c'est l'appelant qui
 * le tient, parce que c'est lui qui sait quand la saisie commence.
 */
export function nouveauJetonDeSession(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

type ReponseDuRelais = {
  items?: { mainText?: string; secondaryText?: string; placeId?: string }[];
};

/**
 * Les propositions pour une saisie.
 *
 * **Une erreur ne jette pas** : elle rend `indisponible`. Un champ de saisie
 * qui lève une exception à la troisième lettre casse l'écran entier, et le
 * relais est l'un des rares appels dont l'échec est ATTENDU (réseau coupé,
 * quota, Google muet).
 */
export async function suggererDesLieux(
  saisie: string,
  options: { langue: string; jetonDeSession: string; genre?: string }
): Promise<ResultatDeSuggestion> {
  const texte = saisie.trim();
  if (texte.length < MIN_CARACTERES) return { statut: "ok", items: [] };

  const query = new URLSearchParams({
    input: texte,
    language: options.langue,
    sessionToken: options.jetonDeSession,
  });
  if (options.genre) query.set("genre", options.genre);

  try {
    const reponse = await apiFetch<ReponseDuRelais>(`/places/autocomplete?${query.toString()}`);
    return {
      statut: "ok",
      items: (reponse.items ?? []).map((item) => ({
        nom: (item.mainText ?? "").trim(),
        contexte: (item.secondaryText ?? "").trim(),
        placeId: (item.placeId ?? "").trim(),
      })),
    };
  } catch {
    return { statut: "indisponible" };
  }
}

/**
 * Le détail d'un lieu choisi — appelé UNE fois, avec le MÊME jeton de session
 * que l'autocomplétion qui l'a précédé. Sans cela, Google facture deux
 * requêtes au lieu d'une session.
 *
 * `null` quand on n'a pas pu demander : l'appelant garde ce qu'il a déjà
 * plutôt que d'effacer ce que l'utilisateur vient de choisir.
 */
export async function detailDuLieu(
  placeId: string,
  options: { langue: string; jetonDeSession: string }
): Promise<DetailDeLieu | null> {
  if (placeId.trim().length === 0) return null;
  const query = new URLSearchParams({
    placeId,
    language: options.langue,
    sessionToken: options.jetonDeSession,
  });
  try {
    return await apiFetch<DetailDeLieu>(`/places/details?${query.toString()}`);
  } catch {
    return null;
  }
}
