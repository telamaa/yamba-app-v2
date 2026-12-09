/**
 * city-picker.tsx — choisir une ville, en page pleine. UN SEUL exemplaire.
 * =========================================================================
 * L'écran existait déjà pour la RECHERCHE (`app/search/city.tsx`, réf. capture
 * 13/10 21h23). La publication demande exactement le même geste — une page qui
 * glisse depuis la droite, un en-tête aligné à gauche, la saisie NUE (une
 * épingle, un champ, rien autour), les suggestions dessous, le clavier déjà
 * levé —, et c'est précisément là que ce dépôt a l'habitude de se faire mal :
 * on recopie, les deux copies divergent, et une fiche qui compare des RÈGLES
 * ne voit rien parce que les deux fichiers sont justes séparément (D110 :
 * une source de vérité qu'on n'importe pas est un commentaire).
 *
 * Le composant porte donc le GESTE et les règles de l'autocomplétion, les
 * deux routes ne portent plus que leurs mots et ce qu'elles font du choix.
 *
 * Les règles, reprises du site mot pour mot (`CityAutocomplete.tsx`) :
 *   • 2 caractères minimum, anti-rebond de 220 ms, 8 propositions au plus ;
 *   • jeton de session neuf PAR OUVERTURE (facturation Google) ;
 *   • une réponse en retard est jetée (la frappe qui l'a demandée est
 *     comparée à la frappe courante) ;
 *   • le choix est normalisé en « Ville, Pays » (`placeLabel`, WEB-ACC-9).
 *
 * Sans clé ou API muette, la page reste une saisie LIBRE : la touche de
 * recherche du clavier valide le texte tapé, ET une ligne de sortie le dit à
 * l'écran — une issue qui n'existe que sur une touche de clavier n'est pas
 * une issue (D103 3A).
 */
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useLocale, useTranslations } from 'use-intl';

import { BackButton } from '@/components/back-button';
import { SaisieManuelleAdresse } from '@/components/saisie-manuelle-adresse';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Icone } from '@/components/ui/icone';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  adresseEnUneLigneLocalisee,
  mettreEnAvantLaSaisieManuelle,
  offrirLaSaisieManuelle,
  type AdresseSaisie,
  type EtatDeLAutocompletion,
  type GenreDeLieu,
} from '@/lib/adresse-saisie';
import { suggestCities, type CitySuggestion } from '@/lib/api/places.api';
import { countryName } from '@/lib/country-name';
import { placeCountry, placeLabel } from '@/lib/place-label';

const DEBOUNCE_MS = 220;
const MIN_CHARS = 2;

/**
 * Ce qu'une page rend à celle qui l'a ouverte : la ville, son pays, le
 * libellé — et l'identifiant Google du lieu quand il y en a un (D111 ter).
 *
 * `placeId` est vide pour une saisie LIBRE (texte tapé sans suggestion) :
 * on ne connaîtra alors ni code pays ni coordonnées, et la fourchette de
 * prix retombera sur sa base de repli. C'est le prix d'une saisie libre, et
 * il est explicitement accepté — l'autocomplétion reste un confort (A207).
 */
export type VilleSaisie = {
  ville: string;
  pays: string;
  libelle: string;
  placeId: string;
  /**
   * **D250 — l'adresse ENTIÈRE, et seulement en saisie manuelle.**
   *
   * `null` pour une suggestion ou une saisie libre : le détail d'un lieu
   * choisi se demande au relais par l'appelant, avec le jeton de session, et
   * le composant ne l'a pas. *Un champ qu'une source remplit et une autre non
   * se documente, il ne se devine pas* — c'est `source` de D240, remonté au
   * contrat de l'écran : `adresse !== null` veut dire « le membre l'a tapée,
   * il n'y a ni `placeId` ni coordonnées, et le code pays est CHOISI ».
   */
  adresse: AdresseSaisie | null;
};

export type CityPickerTextes = {
  back: string;
  clear: string;
  noResult: string;
  /**
   * **DEUX PHRASES, PARCE QU'IL Y A DEUX SITUATIONS (D209).**
   *
   * `unavailable` promet une sortie : « tape la ville, la recherche fonctionne
   * quand même ». Elle est VRAIE là où la saisie libre est acceptée, et FAUSSE
   * là où `accepteLaSaisieLibre={false}` (l'écran d'alerte, D197) — où elle
   * demandait au membre de faire exactement ce que l'écran refuse, sans lui
   * laisser aucun autre geste.
   *
   * C'est le composant qui choisit, parce que c'est lui qui SAIT si la sortie
   * existe. *Une phrase qui décrit une sortie est choisie par ce qui sait si
   * la sortie existe* — passée toute faite par l'appelant, elle est juste sur
   * un écran et fausse sur l'autre.
   */
  unavailable: string;
  /** La même, quand la saisie libre est refusée : elle ne promet rien. */
  unavailableStrict: string;
  /** Le geste de réessai — une indisponibilité est le plus souvent passagère. */
  retry: string;
  /** « Utiliser « Paris » » — la ligne de sortie quand rien ne correspond. */
  useTyped: (ville: string) => string;
};

function nouveauJeton(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CityPicker({
  title,
  placeholder,
  initial,
  textes,
  topInset,
  onCloseAction,
  onPickAction,
  accepteLaSaisieLibre = true,
  pays = null,
  genre,
}: {
  /** Le titre de l'ÉTAPE (« Départ »), aligné à gauche — pas celui d'une modale. */
  title: string;
  placeholder: string;
  initial: string;
  textes: CityPickerTextes;
  /** La marge haute de l'écran poussé — `useTopInset`, jamais l'inset seul (D107). */
  topInset: number;
  onCloseAction: () => void;
  /**
   * Le second argument porte le jeton de SESSION de cette saisie : qui veut
   * le détail du lieu doit le relayer, sinon Google facture deux requêtes
   * au lieu d'une session.
   */
  onPickAction: (ville: VilleSaisie, contexte: { jetonDeSession: string }) => void;
  /**
   * D178 — RESTREINT les propositions à ce pays (ISO alpha-2). La recherche de
   * trajets ne le passe pas : un trajet traverse les frontières. Le champ
   * « ta ville » du profil, lui, le passe toujours.
   */
  pays?: string | null;
  /** D178 — `villes` pour un lieu de vie, `pays` pour le champ qui filtre. */
  /** D233 (3d) — `adresses` pour un LIEU D'ÉCHANGE (rue, gare, point d'intérêt). */
  /**
   * D250 — le type vient de `@/lib/adresse-saisie`, qui le déclare pour les
   * DEUX fronts : l'union était écrite ici et une autre, plus courte d'une
   * valeur, dans le composant du site. *Deux unions littérales d'une même
   * énumération sont deux énumérations.*
   */
  genre?: GenreDeLieu;
  /**
   * **D197 — la sortie « utiliser ce que j'ai tapé » est-elle une vraie sortie ?**
   *
   * Elle l'est pour une RECHERCHE : le serveur cherche sur un nom de ville et
   * rend ce qu'il trouve. Elle ne l'est pas pour une ALERTE : le serveur exige
   * un code pays ISO (`validateSavedRoutePayload`) et les trois paliers
   * d'appariement reposent dessus — une ville tapée à la main n'en a aucun, et
   * la création partirait pour revenir en `ROUTE_ALERT_INVALID`.
   *
   * *Une sortie qui mène à un refus n'est pas une sortie*, c'est le dead-end
   * de D103 à l'envers : là, l'issue existait et rien ne le disait ; ici elle
   * s'affiche et ne mène nulle part. L'appelant le déclare donc, et le défaut
   * (`true`) laisse les deux appelants d'origine inchangés.
   * @default true
   */
  accepteLaSaisieLibre?: boolean;
}) {
  const theme = useTheme();
  const locale = useLocale();
  /**
   * D250 — les mots de la saisie manuelle sont traduits PAR le composant, et
   * non passés par les cinq appelants comme l'est `textes`. *Une chaîne passée
   * par cinq appelants est une chaîne qui va diverger* (D241 4A) — et la
   * recopier cinq fois pour l'ajouter était justement l'occasion de ne pas le
   * faire. Les phrases de `textes` restent passées : les migrer n'est pas
   * l'objet de ce lot, et l'asymétrie est nommée ici plutôt que subie.
   */
  const tAdresse = useTranslations('adresse');

  const [query, setQuery] = useState(initial);
  const [suggestions, setSuggestions] = useState<CitySuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [available, setAvailable] = useState(true);
  /** D250 — l'autre mode de saisie. Même page, même en-tête, autre geste. */
  const [modeManuel, setModeManuel] = useState(false);
  const jeton = useRef(nouveauJeton());
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  // La frappe qui a déclenché la requête : une réponse en retard est jetée.
  const frappeDemandee = useRef('');

  useEffect(
    () => () => {
      if (minuteur.current !== null) clearTimeout(minuteur.current);
    },
    []
  );

  const onChange = useCallback(
    (text: string) => {
      setQuery(text);
      frappeDemandee.current = text;
      if (minuteur.current !== null) clearTimeout(minuteur.current);
      if (text.trim().length < MIN_CHARS) {
        setSuggestions([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      minuteur.current = setTimeout(() => {
        void suggestCities(text, locale, jeton.current, { pays, genre }).then((result) => {
          if (frappeDemandee.current !== text) return;
          setAvailable(result.status === 'ok');
          setSuggestions(result.status === 'ok' ? result.items : []);
          setLoading(false);
        });
      }, DEBOUNCE_MS);
    },
    // D178 — `pays` et `genre` sont dans les dépendances. Sans eux, le rappel
    // garderait le filtre de son premier rendu : changer de pays ne changerait
    // les propositions qu'au prochain caractère tapé, ce qui se lit comme une
    // lenteur et non comme un défaut.
    [locale, pays, genre]
  );

  /** Le texte tapé, sans suggestion : on n'invente ni pays ni contexte. */
  const commitTexte = useCallback(
    (texte: string) => {
      const ville = texte.trim();
      if (ville.length === 0) return;
      // `adresse: null` — une saisie LIBRE n'est pas une saisie MANUELLE : elle
      // n'a pas de code pays, et c'est toute la différence (D250 1C).
      onPickAction({ ville, pays: '', libelle: ville, placeId: '', adresse: null }, {
        jetonDeSession: jeton.current,
      });
    },
    [onPickAction]
  );

  const commitSuggestion = useCallback(
    (item: CitySuggestion) => {
      onPickAction(
        {
          ville: item.main,
          pays: placeCountry(item),
          libelle: placeLabel(item),
          placeId: item.placeId,
          // Le détail (coordonnées, code pays) se demande au relais par
          // l'appelant, avec le jeton : le composant ne l'a pas.
          adresse: null,
        },
        { jetonDeSession: jeton.current }
      );
    },
    [onPickAction]
  );

  /**
   * D250 — ce que le membre a sous les yeux, dit avec les mots de D240. La
   * règle « quand propose-t-on la saisie manuelle ? » n'est PAS réécrite ici :
   * elle est appelée (`offrirLaSaisieManuelle`, `mettreEnAvantLaSaisieManuelle`).
   */
  const commitManuelle = useCallback(
    (adresse: AdresseSaisie) => {
      const nomDuPays = (code: string) => countryName(code, locale);
      onPickAction(
        {
          ville: adresse.city ?? '',
          // Le NOM, pas le code : c'est ce que les appelants enregistrent, et
          // le serveur l'exige non vide à côté du code (`validateSavedRoutePayload`).
          pays: (adresse.countryCode === null ? null : nomDuPays(adresse.countryCode)) ?? '',
          libelle: adresseEnUneLigneLocalisee(adresse, nomDuPays),
          placeId: '',
          adresse,
        },
        { jetonDeSession: jeton.current }
      );
    },
    [onPickAction, locale]
  );

  const typing = query.trim().length >= MIN_CHARS;
  const etat: EtatDeLAutocompletion = !typing
    ? 'repos'
    : loading
      ? 'charge'
      : !available
        ? 'indisponible'
        : suggestions.length > 0
          ? 'resultats'
          : 'aucun';
  const misEnAvant = mettreEnAvantLaSaisieManuelle(etat);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['left', 'right']}>
        {/* D107 — le bord HAUT ne passe PAS par `SafeAreaView` : son inset rend
            ZÉRO dans une pile présentée en `transparentModal`. On prend le
            maximum de l'inset et de la hauteur de barre d'état de l'appareil. */}
        <View
          style={[
            styles.header,
            { borderBottomColor: theme.backgroundElement, paddingTop: topInset + Spacing.two },
          ]}>
          {/* **D250 — en mode manuel, le retour RAMÈNE À LA RECHERCHE.**
              Fermer l'écran depuis le formulaire ferait perdre la frappe et
              reviendrait deux étapes en arrière pour un seul geste. *Un retour
              aboutit à l'étape précédente, pas à celle d'avant* (D104/D105). */}
          <BackButton
            label={modeManuel ? tAdresse('retourALaRecherche') : textes.back}
            onPress={modeManuel ? () => setModeManuel(false) : onCloseAction}
          />
          <ThemedText type="subtitle" style={styles.title}>
            {modeManuel ? tAdresse('titre') : title}
          </ThemedText>
        </View>

        {modeManuel ? (
          <SaisieManuelleAdresse
            genre={genre ?? 'villes'}
            paysImpose={pays}
            villeInitiale={query.trim()}
            onValiderAction={commitManuelle}
          />
        ) : (
          <>

        <View style={styles.inputRow}>
          <Ionicons name="location-outline" size={18} color={theme.textSecondary} />
          <TextInput
            style={[styles.input, { color: theme.text }]}
            placeholder={placeholder}
            placeholderTextColor={theme.textSecondary}
            autoFocus
            autoCapitalize="words"
            autoCorrect={false}
            value={query}
            onChangeText={onChange}
            returnKeyType="search"
            onSubmitEditing={() => commitTexte(query)}
            accessibilityLabel={title}
          />
          {loading && <ActivityIndicator size="small" color={theme.textSecondary} />}
          {!loading && query.length > 0 && (
            <Pressable
              onPress={() => onChange('')}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={textes.clear}>
              <View style={[styles.clear, { backgroundColor: theme.backgroundElement }]}>
                <Ionicons name="close" size={12} color={theme.textSecondary} />
              </View>
            </Pressable>
          )}
        </View>

        <FlatList<CitySuggestion>
          data={suggestions}
          keyExtractor={(s) => `${s.main}·${s.secondary}`}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => (
            <View style={[styles.rowSeparator, { backgroundColor: theme.backgroundElement }]} />
          )}
          ListEmptyComponent={
            // Rien tant qu'on n'a pas assez tapé : un écran vide invite à
            // écrire. Ensuite, DEUX messages distincts — « aucune ville »
            // parle de la saisie, « indisponibles » parle du service.
            typing && !loading ? (
              <View>
                <ThemedText type="small" themeColor="textSecondary" style={styles.noResult}>
                  {available
                    ? textes.noResult
                    : accepteLaSaisieLibre
                      ? textes.unavailable
                      : textes.unavailableStrict}
                </ThemedText>
                {/* **UN ÉTAT D'ÉCHEC SANS GESTE EST UN CUL-DE-SAC POLI (D209).**
                    Le service indisponible l'est le plus souvent pour une
                    minute ; sans ce bouton, il fallait sortir de l'écran et y
                    revenir pour rejouer la même frappe. */}
                {!available ? (
                  <Pressable
                    onPress={() => onChange(query)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
                    <View style={[styles.pin, { backgroundColor: theme.backgroundElement }]}>
                      <Ionicons name="refresh" size={18} color={theme.text} />
                    </View>
                    <ThemedText numberOfLines={1} style={styles.useTyped}>
                      {textes.retry}
                    </ThemedText>
                  </Pressable>
                ) : null}
                {accepteLaSaisieLibre ? (
                <Pressable
                  onPress={() => commitTexte(query)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
                  <View style={[styles.pin, { backgroundColor: theme.backgroundElement }]}>
                    <Ionicons name="search" size={18} color={theme.text} />
                  </View>
                  <ThemedText numberOfLines={1} style={styles.useTyped}>
                    {textes.useTyped(query.trim())}
                  </ThemedText>
                </Pressable>
                ) : null}
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => commitSuggestion(item)}
              accessibilityRole="button"
              accessibilityLabel={placeLabel(item)}
              style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
              <View style={[styles.pin, { backgroundColor: theme.backgroundElement }]}>
                <Ionicons name="location-outline" size={16} color={theme.textSecondary} />
              </View>
              <View style={styles.suggestionTexts}>
                <ThemedText type="smallBold" style={styles.suggestionMain} numberOfLines={1}>
                  {item.main}
                </ThemedText>
                {item.secondary.length > 0 && (
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {item.secondary}
                  </ThemedText>
                )}
              </View>
              <Ionicons name="chevron-forward" size={16} color={theme.backgroundSelected} />
            </Pressable>
          )}
          /**
           * **D250 — LA PORTE DE LA SAISIE MANUELLE, en PIED et non dans le
           * vide.** `ListEmptyComponent` ne s'affiche que sur une liste vide :
           * la porte doit exister aussi SOUS des suggestions, parce que la
           * bonne adresse peut être absente d'une liste qui n'est pas vide —
           * c'est même le cas le plus fréquent pour un lieu d'échange.
           *
           * Elle est offerte en permanence sauf pendant le chargement
           * (`offrirLaSaisieManuelle`), et MISE EN AVANT seulement quand la
           * question vient d'être posée (`mettreEnAvantLaSaisieManuelle`) :
           * *une invitation permanente n'est plus une invitation, c'est un
           * deuxième bouton* (D240 ②).
           */
          ListFooterComponent={
            offrirLaSaisieManuelle(etat) ? (
              <View>
                {misEnAvant ? (
                  <ThemedText type="smallBold" style={styles.question}>
                    {tAdresse('questionIntrouvable')}
                  </ThemedText>
                ) : null}
                <Pressable
                  onPress={() => setModeManuel(true)}
                  accessibilityRole="button"
                  accessibilityLabel={tAdresse('porte')}
                  style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
                  <View
                    style={[
                      styles.pin,
                      { backgroundColor: misEnAvant ? theme.backgroundSelected : theme.backgroundElement },
                    ]}>
                    <Icone nom="crayon" taille="petite" couleur={misEnAvant ? theme.tint : theme.text} />
                  </View>
                  {/* **D250 bis — LA PORTE SE LIT DANS LES DEUX RÉGIMES.**
                      Trouvé en recette sur un iPhone physique (09/12) : au repos,
                      le libellé était rendu en `small` + `textSecondary`, c'est-à-dire
                      au poids d'un INDICE, et il n'a pas été vu — alors que l'état
                      mis en avant, lui, l'a été immédiatement. *Une action qui ne se
                      distingue de rien que par sa discrétion passe sous le seuil du
                      regard*, symétrique de D99 5C et D103 (un indice au poids de la
                      valeur). Le libellé porte donc le MÊME poids qu'une suggestion
                      (`smallBold`, cf. `styles.suggestionMain`) dans les deux cas.
                      Ce qui distingue les régimes n'est pas la lisibilité du libellé
                      mais le fait de le DÉSIGNER : la question au-dessus, la pastille
                      teintée et la couleur d'accent. D240 ② tient — l'invitation
                      permanente reste discrète, elle n'est plus illisible. */}
                  <ThemedText
                    numberOfLines={1}
                    type="smallBold"
                    themeColor={misEnAvant ? 'tint' : 'text'}
                    style={styles.useTyped}>
                    {tAdresse('porte')}
                  </ThemedText>
                </Pressable>
              </View>
            ) : undefined
          }
        />
          </>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 20,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  input: {
    flex: 1,
    fontSize: 17,
    paddingVertical: 0,
  },
  clear: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: Spacing.four,
  },
  rowSeparator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 36 + Spacing.three,
  },
  noResult: {
    paddingTop: Spacing.three,
  },
  /** La question qui n'apparaît que quand elle vient d'être posée (D250). */
  question: {
    paddingTop: Spacing.three,
  },
  useTyped: {
    flex: 1,
    minWidth: 0,
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  pin: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestionTexts: {
    flex: 1,
    gap: 1,
  },
  suggestionMain: {
    fontSize: 15,
    lineHeight: 21,
  },
  pressed: {
    opacity: 0.6,
  },
});
