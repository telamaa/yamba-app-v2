"use client";

/**
 * AdresseDuLieu.tsx — choisir un lieu d'échange, par le RELAIS (D233, lot 3d).
 * ==============================================================================
 * **Premier appelant du relais serveur côté site.** `CityAutocomplete` charge
 * encore la bibliothèque Google **dans le navigateur** — dette nommée par A211,
 * qui n'avait déplacé que le téléphone. Ce composant ne la remplace pas : *un
 * lot qui ferme une dette en ouvre une autre s'il remplace tout d'un coup.* Il
 * sert le lieu d'échange, qui est NEUF.
 *
 * ── CE QU'IL NE DÉCIDE PAS ──────────────────────────────────────────────────
 * Ni l'appel, ni le jeton de session, ni la distinction entre « aucun résultat »
 * et « indisponible » : tout cela vit dans `lib/places-relay.ts`, **pur**, que
 * le harnais peut jouer (frontière A223/A224).
 *
 * ── TROIS DÉCISIONS QUI NE SE LISENT PAS ────────────────────────────────────
 *
 * **① LE JETON DE SESSION NAÎT À LA PREMIÈRE FRAPPE ET MEURT AU CHOIX.** Google
 * facture une SESSION quand les frappes et le détail final le partagent ; un
 * jeton par requête ferait payer chaque lettre.
 *
 * **② LA RÉPONSE EN RETARD EST JETÉE.** Deux frappes rapprochées, deux
 * réponses, et celle d'avant écraserait celle d'après. Un compteur de requête
 * suffit — et il est plus sûr qu'un `AbortController`, qui ne protège pas de
 * l'ordre d'arrivée.
 *
 * **③ « AUCUN RÉSULTAT » ET « INDISPONIBLE » NE SE DISENT PAS PAREIL.** La
 * première phrase invite à reformuler, la seconde promet une sortie : *un écran
 * qui confond les deux fait retaper une saisie juste.*
 *
 * ── D261 — LA SECONDE PORTE, et c'est une DETTE INSCRITE qui se referme ─────
 * Le recensement de D252 (R16.1) classait ce fichier en exception, avec sa
 * raison écrite : *« seconde autocomplétion du site, née avant D247 ; elle
 * appelle le relais directement et n'offre PAS la saisie manuelle »*. Et
 * `LocationCard.tsx` l'accompagnait : *« monte AdresseDuLieu, donc hérite de la
 * même dette ; se refermera avec elle »*.
 *
 * Conséquence mesurée : **le lieu d'échange de la création de trajet était le
 * seul champ d'adresse du site sans porte de sortie.** Un Voyageur dont le
 * point de rendez-vous n'est pas dans Google — un commerce, un carrefour, une
 * gare routière informelle — ne pouvait pas le décrire.
 *
 * *Une dette comptée se rembourse ; une dette promise s'oublie* — celle-ci
 * était comptée, par une fiche que la CI joue.
 *
 * **Les deux règles d'offre ne sont pas réécrites ici : elles sont APPELÉES**
 * (`offrirLaSaisieManuelle`, `mettreEnAvantLaSaisieManuelle`), les mêmes que
 * `CityAutocomplete` et que le téléphone. *Une source de vérité qu'on
 * n'importe pas est un commentaire* (D110).
 */
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MapPin, Pencil } from "lucide-react";

import SaisieManuelleDuLieu from "@/components/search/SaisieManuelleDuLieu";
import {
  MIN_CARACTERES,
  detailDuLieu,
  nouveauJetonDeSession,
  suggererDesLieux,
  type SuggestionDeLieu,
} from "@/lib/places-relay";
import {
  mettreEnAvantLaSaisieManuelle,
  offrirLaSaisieManuelle,
  type AdresseSaisie,
  type EtatDeLAutocompletion,
} from "@/lib/adresse-saisie";
import type { CreateTripCopy } from "./create-trip.types";

/** Ce que le parent reçoit d'un choix — exactement ce que le lieu stocke. */
export type LieuChoisi = {
  label: string;
  placeId: string | null;
  addressLine: string | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
};

/** Le temps qu'on laisse à une frappe avant de demander (ms). */
const ATTENTE_MS = 250;

export function AdresseDuLieu({
  valeurInitiale,
  copy,
  onPickAction,
}: {
  valeurInitiale: string;
  copy: CreateTripCopy;
  onPickAction: (choix: LieuChoisi) => void;
}) {
  const langue = useLocale();
  // D261 — les MÊMES clés que l'autre autocomplétion du site et que le
  // téléphone : la porte ne peut pas se nommer autrement d'un écran à l'autre.
  const tPlaces = useTranslations("common.places");
  const [saisie, setSaisie] = useState(valeurInitiale);
  const [items, setItems] = useState<SuggestionDeLieu[]>([]);
  const [indisponible, setIndisponible] = useState(false);
  const [ouvert, setOuvert] = useState(false);
  /**
   * **D261 — LE CHARGEMENT N'ÉTAIT PAS UN ÉTAT, ET IL LE DEVIENT.**
   *
   * `offrirLaSaisieManuelle` ferme la porte pendant le chargement — *la
   * réponse arrive dans un instant, et l'offrir serait inviter à abandonner*.
   * Sans ce drapeau, ce composant n'aurait jamais pu atteindre cet état et
   * aurait offert la porte pendant l'attente : **la règle aurait été appelée
   * et son cas le plus utile n'aurait jamais été atteint.**
   */
  const [chargement, setChargement] = useState(false);
  const [modeManuel, setModeManuel] = useState(false);

  /** ① Le jeton vit toute la saisie et meurt au choix. */
  const jeton = useRef(nouveauJetonDeSession());
  /** ② Le numéro de la dernière requête lancée. */
  const dernier = useRef(0);

  useEffect(() => {
    const texte = saisie.trim();
    if (!ouvert || texte.length < MIN_CARACTERES) {
      setItems([]);
      setIndisponible(false);
      setChargement(false);
      return;
    }
    const numero = dernier.current + 1;
    dernier.current = numero;
    setChargement(true);
    const minuteur = setTimeout(() => {
      void suggererDesLieux(texte, {
        langue,
        jetonDeSession: jeton.current,
        genre: "adresses",
      }).then((resultat) => {
        // ② La réponse d'une frappe ANCIENNE est jetée — et elle n'éteint pas
        // le chargement d'une frappe plus récente qui, elle, attend encore.
        if (dernier.current !== numero) return;
        setChargement(false);
        setIndisponible(resultat.statut === "indisponible");
        setItems(resultat.statut === "ok" ? resultat.items : []);
      });
    }, ATTENTE_MS);
    return () => clearTimeout(minuteur);
  }, [langue, ouvert, saisie]);

  const choisir = (item: SuggestionDeLieu) => {
    // Le NOM d'abord : c'est ce que l'utilisateur vient de lire et de toucher.
    setSaisie(item.nom);
    setOuvert(false);
    setItems([]);
    onPickAction({
      label: item.nom,
      placeId: item.placeId || null,
      addressLine: null,
      city: null,
      lat: null,
      lng: null,
    });

    if (!item.placeId) return;
    const jetonDeCeChoix = jeton.current;
    // ① Le jeton meurt ici : la saisie suivante en ouvre un autre.
    jeton.current = nouveauJetonDeSession();
    void detailDuLieu(item.placeId, { langue, jetonDeSession: jetonDeCeChoix }).then((detail) => {
      // Un détail indisponible garde ce qu'on a déjà : *on n'efface pas ce que
      // l'utilisateur vient de choisir parce qu'un réseau a hésité.*
      if (detail === null) return;
      onPickAction({
        label: item.nom,
        placeId: item.placeId,
        addressLine: detail.formattedAddress,
        city: detail.city || null,
        lat: detail.lat,
        lng: detail.lng,
      });
    });
  };

  /**
   * **D261 — CE QUE REND UNE ADRESSE TAPÉE À LA MAIN.**
   *
   * Pas de `placeId`, et **pas de coordonnées** : `adresse-saisie.ts` l'écrit
   * noir sur blanc — *une adresse est tapée parce que Google ne la connaît
   * pas ; la géocoder rendrait le centre de la ville, c'est-à-dire une
   * coordonnée plausible et FAUSSE. Mieux vaut une absence qu'une valeur qui a
   * l'air juste.* Le parent reçoit donc `lat`/`lng` à `null`, et c'est une
   * information, pas un trou.
   */
  const validerLaSaisieManuelle = (adresse: AdresseSaisie, libelle: string) => {
    setSaisie(libelle);
    setModeManuel(false);
    setOuvert(false);
    setItems([]);
    onPickAction({
      label: libelle,
      placeId: null,
      addressLine: adresse.formattedAddress || null,
      city: adresse.city,
      lat: null,
      lng: null,
    });
  };

  /**
   * L'état de l'autocompletion, dit avec les mots de D240 — et les deux règles
   * d'offre sont APPELÉES, pas réécrites.
   */
  const etat: EtatDeLAutocompletion =
    saisie.trim().length < MIN_CARACTERES
      ? "repos"
      : chargement
        ? "charge"
        : indisponible
          ? "indisponible"
          : items.length > 0
            ? "resultats"
            : "aucun";
  const misEnAvant = mettreEnAvantLaSaisieManuelle(etat);

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <MapPin size={13} className="flex-shrink-0 text-mango" aria-hidden />
        <input
          type="text"
          value={saisie}
          onChange={(e) => {
            setSaisie(e.target.value);
            setOuvert(true);
          }}
          onFocus={() => setOuvert(true)}
          // Le repli est différé : un clic sur une proposition doit pouvoir
          // arriver avant que la liste ne disparaisse.
          onBlur={() => setTimeout(() => setOuvert(false), 150)}
          placeholder={copy.pickAddressPlaceholder}
          aria-label={copy.pickAddress}
          className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-900 placeholder:text-slate-400 focus:border-mango focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
          maxLength={80}
        />
      </div>

      {ouvert && saisie.trim().length >= MIN_CARACTERES && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {/* **D261 — LE FORMULAIRE MANUEL EST CELUI DU SITE**, pas un second.
              `SaisieManuelleDuLieu` sert déjà `CityAutocomplete` : en écrire un
              ici aurait fait DEUX formulaires d'adresse sur le même front —
              exactement la divergence que R16.2 demande de fermer. */}
          {modeManuel ? (
            <SaisieManuelleDuLieu
              genre="adresses"
              langue={langue}
              villeInitiale={saisie.trim()}
              paysImpose={null}
              onValiderAction={validerLaSaisieManuelle}
            />
          ) : null}
          {/* ③ Deux situations, deux phrases. */}
          {!modeManuel && indisponible ? (
            <p className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
              {copy.pickAddressUnavailable}
            </p>
          ) : !modeManuel && items.length === 0 ? (
            <p className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
              {copy.pickAddressNoResult}
            </p>
          ) : modeManuel ? null : (
            <ul>
              {items.map((item) => (
                <li key={`${item.placeId}-${item.nom}`}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choisir(item)}
                    className="block w-full px-3 py-2 text-left text-[12px] text-slate-900 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none dark:text-white dark:hover:bg-slate-800 dark:focus-visible:bg-slate-800"
                  >
                    <span className="font-medium">{item.nom}</span>
                    {item.contexte && (
                      <span className="ml-1 text-slate-500 dark:text-slate-400">
                        {item.contexte}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* **D261 — LA PORTE, SOUS LES SUGGESTIONS.**
              Elle doit exister SOUS une liste non vide : la bonne adresse peut
              manquer alors même que Google en propose d'autres — c'est le cas
              le plus fréquent pour un lieu de rendez-vous. Offerte en
              permanence SAUF pendant le chargement, mise en avant seulement
              quand la question vient d'être posée : *une invitation permanente
              n'est plus une invitation, c'est un deuxième bouton* (D240 ②).

              Le libellé garde le poids d'une suggestion dans les DEUX régimes
              — c'est la leçon de D250 bis, trouvée en recette sur un iPhone
              puis retrouvée sur le site : au repos, un libellé en gris de
              légende n'était pas VU. */}
          {!modeManuel && offrirLaSaisieManuelle(etat) ? (
            <div className="border-t border-slate-100 px-3 py-2 dark:border-slate-800">
              {misEnAvant ? (
                <p className="mb-1 text-[11px] font-semibold text-slate-900 dark:text-white">
                  {tPlaces("notFound")}
                </p>
              ) : null}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setModeManuel(true)}
                className={[
                  "inline-flex items-center gap-1.5 rounded-lg text-left transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600",
                  misEnAvant
                    ? "text-[12px] font-semibold text-teal-700 dark:text-teal-300"
                    : "text-[12px] font-semibold text-slate-900 hover:text-teal-700 dark:text-white dark:hover:text-teal-300",
                ].join(" ")}
              >
                <Pencil size={13} aria-hidden />
                {tPlaces("manual")}
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
