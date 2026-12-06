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
 */
import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { MapPin } from "lucide-react";

import {
  MIN_CARACTERES,
  detailDuLieu,
  nouveauJetonDeSession,
  suggererDesLieux,
  type SuggestionDeLieu,
} from "@/lib/places-relay";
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
  const [saisie, setSaisie] = useState(valeurInitiale);
  const [items, setItems] = useState<SuggestionDeLieu[]>([]);
  const [indisponible, setIndisponible] = useState(false);
  const [ouvert, setOuvert] = useState(false);

  /** ① Le jeton vit toute la saisie et meurt au choix. */
  const jeton = useRef(nouveauJetonDeSession());
  /** ② Le numéro de la dernière requête lancée. */
  const dernier = useRef(0);

  useEffect(() => {
    const texte = saisie.trim();
    if (!ouvert || texte.length < MIN_CARACTERES) {
      setItems([]);
      setIndisponible(false);
      return;
    }
    const numero = dernier.current + 1;
    dernier.current = numero;
    const minuteur = setTimeout(() => {
      void suggererDesLieux(texte, {
        langue,
        jetonDeSession: jeton.current,
        genre: "adresses",
      }).then((resultat) => {
        // ② La réponse d'une frappe ANCIENNE est jetée.
        if (dernier.current !== numero) return;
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
          {/* ③ Deux situations, deux phrases. */}
          {indisponible ? (
            <p className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
              {copy.pickAddressUnavailable}
            </p>
          ) : items.length === 0 ? (
            <p className="px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
              {copy.pickAddressNoResult}
            </p>
          ) : (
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
        </div>
      )}
    </div>
  );
}
