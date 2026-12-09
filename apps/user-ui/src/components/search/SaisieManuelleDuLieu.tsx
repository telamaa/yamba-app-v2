"use client";

/**
 * SaisieManuelleDuLieu.tsx — TAPER UN LIEU QUE GOOGLE NE CONNAÎT PAS (D250).
 * ===========================================================================
 * **Le site PROMETTAIT ce formulaire depuis D233, dans les deux langues.**
 * `common.places.unavailable` dit — et disait déjà avant ce lot : « La
 * recherche de lieux est indisponible. **Tu peux saisir le lieu à la main.** »
 * Aucun des dix montages de `CityAutocomplete` n'offrait ce geste : un lieu ne
 * sortait que d'un clic sur une suggestion. *Une phrase traduite pour un geste
 * qu'aucun écran n'offre dit, à qui la lit, qu'il manque un écran* — et ici
 * elle le disait au membre, au moment exact où il est bloqué.
 *
 * ── CE QU'IL NE DÉCIDE PAS ──────────────────────────────────────────────────
 * Rien des règles : `champsDuFormulaire`, `manquesDeLAdresse`,
 * `adresseManuelle` et `paysQuiCorrespondent` viennent de
 * `@/lib/adresse-saisie` (D240), dupliqué à l'octet avec le téléphone. *Un
 * écran qui recopie une règle en devient la seconde source de vérité* (D110).
 *
 * ── LE PAYS PASSE PAR LE CONTRÔLE DE LA PLATEFORME ──────────────────────────
 * Un `<select>` natif, et c'est un choix, pas une facilité : il se cherche au
 * clavier dans tous les navigateurs, s'annonce correctement aux lecteurs
 * d'écran, et sur un téléphone c'est le sélecteur du système qui s'ouvre.
 * Le jumeau natif, lui, sert une liste cherchable — même règle, même liste de
 * codes, **geste de la plateforme** : doctrine A207/D143, celle qui a fait
 * préférer un pas-à-pas de 44 pt à la glissière du site pour le poids d'un
 * colis (D101).
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";

import {
  adresseEnUneLigneLocalisee,
  adresseManuelle,
  champsDuFormulaire,
  codePaysPropre,
  manquesDeLAdresse,
  paysQuiCorrespondent,
  type AdresseSaisie,
  type ChampDAdresse,
  type GenreDeLieu,
  type SaisieManuelle,
} from "@/lib/adresse-saisie";
import { countryName } from "@/lib/country-name";

/** Les champs qui se tapent — le pays, lui, se choisit. */
const TAPABLES: readonly ChampDAdresse[] = ["streetLine1", "complement", "postalCode", "city"];

const CHAMP = [
  "w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 outline-none",
  "placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-teal-600",
  "dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500",
].join(" ");

export default function SaisieManuelleDuLieu({
  genre,
  langue,
  villeInitiale,
  paysImpose,
  onValiderAction,
}: {
  genre: GenreDeLieu;
  langue: string;
  /** Ce qui était déjà tapé : *on ne fait pas retaper ce qui est à l'écran.* */
  villeInitiale: string;
  /** D178 — le pays auquel l'appelant restreint le champ, ou `null`. */
  paysImpose: string | null;
  onValiderAction: (adresse: AdresseSaisie, libelle: string) => void;
}) {
  const t = useTranslations("common.places");
  const impose = codePaysPropre(paysImpose);
  const [saisie, setSaisie] = useState<SaisieManuelle>({
    city: villeInitiale,
    countryCode: impose,
  });
  /** A209 — on n'affiche ce qui manque qu'APRÈS une tentative. */
  const [tentative, setTentative] = useState(false);

  const nomDuPays = (code: string) => countryName(code, langue);
  const champs = champsDuFormulaire(genre, saisie.countryCode ?? null);
  const manques = manquesDeLAdresse(saisie);
  const pays = useMemo(
    () =>
      paysQuiCorrespondent("", (code) => countryName(code, langue), {
        // Le tri d'une liste de pays dépend de la langue : « Éthiopie » se
        // classe avec les E, ce qu'un tri d'octets ne fait pas.
        comparer: new Intl.Collator(langue).compare,
      }),
    [langue]
  );

  const valider = () => {
    setTentative(true);
    if (manquesDeLAdresse(saisie).length > 0) return;
    const adresse = adresseManuelle(saisie);
    onValiderAction(adresse, adresseEnUneLigneLocalisee(adresse, nomDuPays));
  };

  const libelleDuChamp = (champ: ChampDAdresse) => t(`fields.${champ}`);

  return (
    <div className="space-y-3 px-4 py-3">
      {champs.map((champ) =>
        TAPABLES.includes(champ) ? (
          <label key={champ} className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {libelleDuChamp(champ)}
              {champ !== "city" ? ` · ${t("optional")}` : ""}
            </span>
            <input
              type="text"
              value={saisie[champ] ?? ""}
              onChange={(e) => setSaisie((avant) => ({ ...avant, [champ]: e.target.value }))}
              placeholder={t(`hints.${champ}`)}
              /**
               * L'autocomplétion du NAVIGATEUR (et du système sur un
               * téléphone) : D240 la demande explicitement — *la saisie
               * manuelle n'est pas une punition, c'est l'autre chemin.*
               */
              autoComplete={
                champ === "streetLine1"
                  ? "address-line1"
                  : champ === "complement"
                    ? "address-line2"
                    : champ === "postalCode"
                      ? "postal-code"
                      : "address-level2"
              }
              className={[
                CHAMP,
                tentative && manques.includes(champ)
                  ? "border-red-600 dark:border-red-400"
                  : "border-slate-200 dark:border-slate-700",
              ].join(" ")}
            />
          </label>
        ) : (
          <label key={champ} className="block space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {t("fields.countryCode")}
            </span>
            {impose !== null ? (
              /* La restriction de l'appelant vaut ici aussi : le pays s'affiche,
                 il ne se change pas. *Une restriction qui ne vaut que pour
                 l'autocomplétion n'est pas une restriction.* */
              <input
                type="text"
                readOnly
                value={nomDuPays(impose) ?? impose}
                aria-label={t("fields.countryCode")}
                className={`${CHAMP} border-slate-200 text-slate-500 dark:border-slate-700 dark:text-slate-400`}
              />
            ) : (
              <select
                value={saisie.countryCode ?? ""}
                onChange={(e) => setSaisie((avant) => ({ ...avant, countryCode: e.target.value }))}
                aria-label={t("fields.countryCode")}
                className={[
                  CHAMP,
                  tentative && manques.includes("countryCode")
                    ? "border-red-600 dark:border-red-400"
                    : "border-slate-200 dark:border-slate-700",
                ].join(" ")}
              >
                <option value="">{t("choose")}</option>
                {pays.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.nom}
                  </option>
                ))}
              </select>
            )}
          </label>
        )
      )}

      {tentative && manques.length > 0 ? (
        /* Ce qui manque est NOMMÉ, pas signalé par une couleur seule : une
           couleur n'est lue ni par tout le monde ni par un lecteur d'écran. */
        <p role="status" className="text-xs text-red-600 dark:text-red-400">
          {t("missing", { fields: manques.map(libelleDuChamp).join(", ") })}
        </p>
      ) : null}

      <button
        type="button"
        onClick={valider}
        /* La mangue PAR SON NOM (D184/D185) : `bg-mango` vient de
           `charte-de-couleurs.ts`, lu par la configuration Tailwind. Écrire
           `#FF9900` ici serait la 710ᵉ occurrence de la famille en dur. */
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-mango px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-mango-hover"
      >
        <Check size={16} aria-hidden />
        {t("use")}
      </button>
    </div>
  );
}
