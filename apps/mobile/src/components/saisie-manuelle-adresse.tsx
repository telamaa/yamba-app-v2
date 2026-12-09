/**
 * saisie-manuelle-adresse.tsx — TAPER UNE ADRESSE QUE GOOGLE NE CONNAÎT PAS (D250).
 * ===================================================================================
 * **D240 a écrit la règle ; personne ne l'importait.** `adresse-saisie.ts` —
 * 358 lignes, dupliquées à l'octet entre les deux fronts, gardées par 41
 * fiches — n'avait **aucun importeur hors de ses propres fiches**. *Quarante
 * et une fiches qui gardent une règle qu'aucun écran n'exerce certifient
 * qu'un module est d'accord avec lui-même.* Ce composant est son premier
 * lecteur côté téléphone.
 *
 * ── CE QU'IL NE DÉCIDE PAS, ET C'EST LE PLUS IMPORTANT ──────────────────────
 * Ni les champs requis, ni les champs affichés, ni la validité d'un code
 * postal, ni la forme rendue. Tout cela vient de `@/lib/adresse-saisie` :
 * `champsDuFormulaire`, `manquesDeLAdresse`, `adresseManuelle`. *Un écran qui
 * recopie une règle en devient la seconde source de vérité* (D110) — et ici la
 * règle existait AVANT l'écran, ce qui est l'ordre sain.
 *
 * ── LE PAYS SE CHOISIT, IL NE SE TAPE PAS ───────────────────────────────────
 * C'est la différence entre ce formulaire et la « saisie libre » du sélecteur :
 * un texte tapé n'a pas de code ISO, et le serveur en exige un
 * (`validateSavedRoutePayload` : ville + nom du pays + code sur deux lettres,
 * rien d'autre). Un code **choisi** satisfait les trois. La liste est une liste
 * de CODES, les noms viennent du système (`countryName`, doctrine D140) : le
 * pays s'écrit donc dans la langue de celui qui le lit, ce que les 182 noms
 * français en dur de `PhoneInput.tsx` côté site ne font pas.
 *
 * ── ET LA RESTRICTION DE PAYS VAUT ICI AUSSI ────────────────────────────────
 * Quand l'écran appelant restreint les suggestions à un pays (`pays=` du
 * sélecteur : le champ « ta ville » du profil le fait toujours), la saisie
 * manuelle **ne rouvre pas la porte** : le pays est affiché, non modifiable.
 * *Une restriction qui ne vaut que pour l'autocomplétion n'est pas une
 * restriction, c'est une préférence* — et le défaut serait invisible, puisque
 * les deux chemins sont justes séparément (la forme de D104).
 */
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import { ThemedText } from '@/components/themed-text';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  adresseManuelle,
  champsDuFormulaire,
  codePaysPropre,
  manquesDeLAdresse,
  paysQuiCorrespondent,
  type AdresseSaisie,
  type ChampDAdresse,
  type GenreDeLieu,
  type SaisieManuelle,
} from '@/lib/adresse-saisie';
import { countryName } from '@/lib/country-name';

/** Les champs qui se tapent — le pays, lui, se choisit. */
const TAPABLES: readonly ChampDAdresse[] = ['streetLine1', 'complement', 'postalCode', 'city'];

export function SaisieManuelleAdresse({
  genre,
  paysImpose,
  villeInitiale,
  onValiderAction,
}: {
  genre: GenreDeLieu;
  /** D178 — le pays auquel l'appelant restreint le champ, ou `null`. */
  paysImpose: string | null;
  /**
   * Ce que le membre avait déjà tapé dans la recherche. *On ne fait pas
   * retaper ce qui est déjà à l'écran* : c'est la frappe qui n'a rien trouvé
   * qui amène ici, et c'est le plus souvent la bonne ville.
   */
  villeInitiale: string;
  onValiderAction: (adresse: AdresseSaisie) => void;
}) {
  const theme = useTheme();
  const locale = useLocale();
  const t = useTranslations('adresse');

  const impose = codePaysPropre(paysImpose);
  const [saisie, setSaisie] = useState<SaisieManuelle>({
    city: villeInitiale,
    countryCode: impose,
  });
  const [listeOuverte, setListeOuverte] = useState(false);
  const [recherche, setRecherche] = useState('');
  /**
   * **On n'affiche ce qui manque qu'APRÈS une tentative.** A209 : on n'offre
   * pas un geste pour le refuser ensuite — et souligner en rouge un champ
   * qu'on n'a pas encore atteint est la version passive du même défaut.
   */
  const [tentative, setTentative] = useState(false);

  const champs = champsDuFormulaire(genre, saisie.countryCode ?? null);
  const manques = manquesDeLAdresse(saisie);

  const nomDuPays = useCallback((code: string) => countryName(code, locale), [locale]);
  const pays = useMemo(
    () =>
      paysQuiCorrespondent(recherche, nomDuPays, {
        // Le tri d'une liste de pays dépend de la langue : `Intl.Collator`
        // classe « Éthiopie » avec les E, ce qu'un tri d'octets ne fait pas.
        comparer: new Intl.Collator(locale).compare,
      }),
    [recherche, nomDuPays, locale]
  );

  const nomChoisi = saisie.countryCode !== null ? nomDuPays(saisie.countryCode ?? '') : null;

  const valider = useCallback(() => {
    setTentative(true);
    if (manquesDeLAdresse(saisie).length > 0) return;
    onValiderAction(adresseManuelle(saisie));
  }, [saisie, onValiderAction]);

  if (listeOuverte) {
    return (
      <View style={styles.remplit}>
        <View style={styles.rangeeDeRecherche}>
          <Icone nom="recherche" taille="petite" couleur={theme.textSecondary} />
          <TextInput
            style={[styles.champNu, { color: theme.text }]}
            placeholder={t('rechercherUnPays')}
            placeholderTextColor={theme.textSecondary}
            value={recherche}
            onChangeText={setRecherche}
            autoFocus
            autoCorrect={false}
            accessibilityLabel={t('rechercherUnPays')}
          />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.liste}>
          {pays.length === 0 ? (
            <ThemedText type="small" themeColor="textSecondary">
              {t('aucunPays')}
            </ThemedText>
          ) : null}
          {pays.map((p) => (
            <Pressable
              key={p.code}
              onPress={() => {
                setSaisie((avant) => ({ ...avant, countryCode: p.code }));
                setListeOuverte(false);
                setRecherche('');
              }}
              accessibilityRole="button"
              accessibilityLabel={p.nom}
              style={({ pressed }) => [styles.rangeeDePays, pressed && styles.enfonce]}>
              <ThemedText numberOfLines={1} style={styles.remplit}>
                {p.nom}
              </ThemedText>
              {saisie.countryCode === p.code ? (
                <Icone nom="coche" taille="petite" couleur={theme.tint} />
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.formulaire}
      keyboardDismissMode="on-drag">
      {champs.map((champ) =>
        TAPABLES.includes(champ) ? (
          <View key={champ} style={styles.bloc}>
            <ThemedText type="small" themeColor="textSecondary">
              {t(`champs.${champ}`)}
              {champ !== 'city' ? ` · ${t('facultatif')}` : ''}
            </ThemedText>
            <TextInput
              style={[
                styles.champ,
                {
                  color: theme.text,
                  backgroundColor: theme.backgroundElement,
                  borderColor: tentative && manques.includes(champ) ? theme.refus : 'transparent',
                },
              ]}
              value={saisie[champ] ?? ''}
              onChangeText={(valeur) => setSaisie((avant) => ({ ...avant, [champ]: valeur }))}
              placeholder={t(`indices.${champ}`)}
              placeholderTextColor={theme.textSecondary}
              autoCapitalize={champ === 'postalCode' ? 'characters' : 'words'}
              autoCorrect={false}
              /**
               * L'autocomplétion du SYSTÈME (iOS et Android remplissent depuis
               * le carnet d'adresses). D240 la demande explicitement : *la
               * saisie manuelle n'est pas une punition, c'est l'autre chemin.*
               */
              autoComplete={
                champ === 'streetLine1'
                  ? 'street-address'
                  : champ === 'postalCode'
                    ? 'postal-code'
                    : champ === 'city'
                      ? 'postal-address-locality'
                      : 'off'
              }
              accessibilityLabel={t(`champs.${champ}`)}
            />
          </View>
        ) : (
          <View key={champ} style={styles.bloc}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('champs.countryCode')}
            </ThemedText>
            {impose !== null ? (
              /* La restriction de l'appelant vaut ici aussi : le pays s'affiche,
                 il ne se change pas — et l'écran DIT pourquoi. */
              <View style={[styles.champ, styles.rangee, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText style={styles.remplit} numberOfLines={1}>
                  {nomChoisi ?? impose}
                </ThemedText>
                <Icone nom="cadenas" taille="petite" couleur={theme.textSecondary} />
              </View>
            ) : (
              <Pressable
                onPress={() => setListeOuverte(true)}
                accessibilityRole="button"
                accessibilityLabel={t('choisirLePays')}
                style={({ pressed }) => [
                  styles.champ,
                  styles.rangee,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor:
                      tentative && manques.includes('countryCode') ? theme.refus : 'transparent',
                  },
                  pressed && styles.enfonce,
                ]}>
                <ThemedText
                  style={styles.remplit}
                  numberOfLines={1}
                  themeColor={nomChoisi === null ? 'textSecondary' : 'text'}>
                  {nomChoisi ?? t('choisirLePays')}
                </ThemedText>
                <Icone nom="chevron-avant" taille="petite" couleur={theme.textSecondary} />
              </Pressable>
            )}
          </View>
        )
      )}

      {tentative && manques.length > 0 ? (
        <ThemedText type="small" style={{ color: theme.refus }}>
          {/* Ce qui manque est NOMMÉ, pas signalé par une couleur seule : une
              couleur n'est pas lue par tout le monde, et un lecteur d'écran
              n'en annonce aucune. */}
          {t('ilManque', {
            champs: manques.map((champ) => t(`champs.${champ}`)).join(', '),
          })}
        </ThemedText>
      ) : null}

      <BoutonPrincipal libelle={t('valider')} onPressAction={valider} style={styles.valider} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  remplit: { flex: 1, minWidth: 0 },
  formulaire: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.six,
    gap: Spacing.three,
  },
  bloc: { gap: Spacing.one },
  champ: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  rangee: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  valider: { marginTop: Spacing.two },
  rangeeDeRecherche: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  champNu: { flex: 1, fontSize: 17, paddingVertical: 0 },
  liste: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.six },
  rangeeDePays: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  enfonce: { opacity: 0.6 },
});
