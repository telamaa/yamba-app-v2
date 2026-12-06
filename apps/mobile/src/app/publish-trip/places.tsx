/**
 * publish-trip/places.tsx — ⑤ OÙ SE FAIT L'ÉCHANGE (phase « Conditions »)
 * ========================================================================
 * Le Voyageur dit où on lui REMET le colis au départ, et où on le RÉCUPÈRE à
 * l'arrivée. C'est l'écran jumeau de `booking/places.tsx` côté Expéditeur,
 * qui lit ces mêmes cartes pour en choisir une — d'où la même grammaire :
 * une carte bordée par lieu, la ligne entière cliquable, rien à viser.
 *
 * TROIS CHOSES QUE LE SITE NE FAIT PAS.
 *
 * ① Les souplesses dépendent du LIEU. « Exact » sur une zone de ville ne veut
 *    rien dire (une zone n'a pas de point), et « toute la ville » sur un
 *    aéroport non plus. Un choix qui ne veut rien dire se choisit quand même.
 *
 *    **D230 (3a) — la règle a déménagé** dans `@/lib/exchange-radius.ts`,
 *    dupliqué à l'octet près avec le site : les deux fronts ne proposaient pas
 *    les mêmes rayons (le site avait un 15 km que le téléphone ignorait), et
 *    les valeurs ont été revues avec leur justification.
 *
 * ② Les titres nomment les VILLES du trajet (« À Paris, on te remet le
 *    colis ») : les deux groupes sont autrement indiscernables, et c'est
 *    l'erreur la plus facile à commettre ici — régler l'arrivée en croyant
 *    régler le départ.
 *
 * ③ Un lieu ÉTEINT garde ses précisions. Rallumer ne doit pas faire
 *    retaper ce qu'on avait écrit (le brouillon garde les cartes éteintes,
 *    `lieuxParDefaut`).
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useLocale, useTranslations } from 'use-intl';

import { PublishStepFrame } from '@/components/publish/publish-step-frame';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { intlTagFor } from '@/lib/number-format';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { setPublishDraft, usePublishDraft } from '@/lib/publish-draft';
import { sauvegarderLeBrouillon } from '@/lib/publish-sauvegarde';
import { gainSiToutPartCents } from '@/lib/publish-pricing';
import { peutAjouterUnLieu, villeIncoherente } from '@/lib/exchange-places';
import {
  flexibilitesPour,
  lieuxParDefaut,
  manquesLieux,
  memeFlexibilite,
  type LieuBrouillon,
} from '@/lib/publish-trip';

export default function PublishPlacesScreen() {
  const t = useTranslations('publish');
  const locale = useLocale();
  const tag = intlTagFor(locale);
  const theme = useTheme();
  const draft = usePublishDraft();
  const [montreLesManques, setMontreLesManques] = useState(false);

  const manques = manquesLieux(draft);

  /**
   * LES CARTES VIENNENT DU MODE, et le mode est choisi à l'écran ①.
   *
   * Dans le tunnel, `choisirMode` les a déjà posées. Mais un écran qui PEUT
   * se rendre vide doit savoir quoi dire : arrivé ici sans mode (lien
   * profond, brouillon effacé d'un autre écran), le premier jet affichait
   * deux titres et RIEN — un écran vide qui ne dit pas pourquoi il est vide.
   * On repose donc les cartes si le mode est connu, et sinon on le DIT, avec
   * la porte pour y aller.
   */
  useEffect(() => {
    if (draft.mode === null) return;
    const valeurs: { lieuxRemise?: LieuBrouillon[]; lieuxLivraison?: LieuBrouillon[] } = {};
    if (draft.lieuxRemise.length === 0) valeurs.lieuxRemise = lieuxParDefaut(draft.mode);
    if (draft.lieuxLivraison.length === 0) valeurs.lieuxLivraison = lieuxParDefaut(draft.mode);
    if (Object.keys(valeurs).length > 0) setPublishDraft(valeurs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.mode]);

  const onContinue = useCallback(() => {
    if (manques.length > 0) {
      setMontreLesManques(true);
      return;
    }
    setMontreLesManques(false);
    // D111 quater — l'état part au serveur à chaque écran franchi, SANS
    // attendre : la navigation ne dépend pas du réseau (le brouillon local
    // reste la copie de travail).
    void sauvegarderLeBrouillon();
    router.push('/publish-trip/review');
  }, [manques.length]);

  const modifier = useCallback(
    (contexte: 'lieuxRemise' | 'lieuxLivraison', index: number, patch: Partial<LieuBrouillon>) => {
      const liste = draft[contexte].map((lieu, rang) => (rang === index ? { ...lieu, ...patch } : lieu));
      setPublishDraft({ [contexte]: liste } as Partial<typeof draft>);
    },
    [draft]
  );

  const gainCents = gainSiToutPartCents(draft.prixParKiloEur, draft.capaciteKg);

  return (
    <PublishStepFrame
      title={t('places.title')}
      step={5}
      valueLabel={
        gainCents === null ? t('bar.newTrip') : formatMoneyFromCents(gainCents, tag)
      }
      valueHint={gainCents === null ? undefined : t('price.gainBarHint')}
      ctaLabel={t('bar.continue')}
      onContinueAction={onContinue}>
      <Groupe
        titre={
          draft.depart === null
            ? t('places.pickupTitleFallback')
            : t('places.pickupTitle', { city: draft.depart.ville })
        }
        bloc="remise"
        villeDuTrajet={draft.depart?.ville ?? null}
        lieux={draft.lieuxRemise}
        onChangeLieuAction={(index, patch) => modifier('lieuxRemise', index, patch)}
        manque={montreLesManques && manques.includes('lieuRemise')}
        messageDeManque={t('missing.lieuRemise')}
      />

      <Groupe
        titre={
          draft.arrivee === null
            ? t('places.deliveryTitleFallback')
            : t('places.deliveryTitle', { city: draft.arrivee.ville })
        }
        bloc="livraison"
        villeDuTrajet={draft.arrivee?.ville ?? null}
        lieux={draft.lieuxLivraison}
        onChangeLieuAction={(index, patch) => modifier('lieuxLivraison', index, patch)}
        manque={montreLesManques && manques.includes('lieuLivraison')}
        messageDeManque={t('missing.lieuLivraison')}
      />
    </PublishStepFrame>
  );

}

/**
 * **D148 1B — CES DEUX COMPOSANTS VIVAIENT DANS LE CORPS DE L'ÉCRAN.** À chaque
 * rendu, ils étaient de NOUVELLES identités de fonction : React comparant les
 * types par identité, il concluait « autre composant » et **démontait le
 * sous-arbre** — le `TextInput` était détruit puis recréé, et le focus partait.
 * `usePublishDraft()` faisant re-rendre l'écran à chaque frappe, le remontage
 * avait lieu à **chaque caractère**.
 *
 * *Les deux faits sont nécessaires, aucun ne suffit seul* — ce qui explique
 * pourquoi le défaut ne touchait pas tous les écrans à store.
 *
 * Ils prennent désormais leurs propres hooks (`useTranslations`, `useTheme`)
 * plutôt que de fermer sur ceux de l'écran, et la fermeture sur `contexte` +
 * `modifier` est devenue une prop. *Un composant qui ne ferme sur rien peut
 * vivre n'importe où ; c'est la fermeture qui le retenait prisonnier.*
 */
function Groupe({
  titre,
  bloc,
  villeDuTrajet,
  lieux,
  onChangeLieuAction,
  manque,
  messageDeManque,
}: {
  titre: string;
  /** D233 (3d) — lequel des deux bouts, pour rouvrir le bon lieu. */
  bloc: 'remise' | 'livraison';
  /** D233 (3d) — la ville du trajet à ce bout, pour l'avertissement. */
  villeDuTrajet: string | null;
  lieux: LieuBrouillon[];
  onChangeLieuAction: (index: number, patch: Partial<LieuBrouillon>) => void;
  manque: boolean;
  messageDeManque: string;
}) {
  const t = useTranslations('publish');
  const theme = useTheme();
  // Le premier lieu RETIRÉ que l'on peut rallumer — et `null` quand il n'y en
  // a pas, ce qui est le cas d'un trajet en voiture (un seul lieu proposé).
  const indexAAjouter = lieux.findIndex((lieu) => !lieu.actif);
  const peutAjouter = peutAjouterUnLieu(lieux);
  return (
    <View style={styles.group}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        {titre}
      </ThemedText>
      {lieux.length === 0 ? (
        <View style={[styles.carte, { borderColor: theme.backgroundElement }]}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('places.noMode')}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.dismissTo('/publish-trip')}
            hitSlop={8}
            style={styles.lienVersLeMode}>
            <ThemedText type="smallBold" style={{ color: Brand.mango }}>
              {t('places.noModeCta')}
            </ThemedText>
          </Pressable>
        </View>
      ) : (
        <>
          {/* D231 (3b) — LE PREMIER EST LE PRINCIPAL, et il n'a pas de sortie :
              publier sans lui est refusé, donc lui offrir un bouton « Retirer »
              serait offrir un chemin qui ne mène qu'à un refus. */}
          {lieux.map((lieu, index) =>
            lieu.actif ? (
              <Carte
                key={`${lieu.kind}-${index}`}
                lieu={lieu}
                bloc={bloc}
                index={index}
                autreVille={
                  villeIncoherente(villeDuTrajet, lieu.city)
                    ? { lieu: lieu.city ?? '', trajet: villeDuTrajet ?? '' }
                    : null
                }
                retirable={index > 0}
                onRetirerAction={() => onChangeLieuAction(index, { actif: false })}
                onChangeAction={(patch) => onChangeLieuAction(index, patch)}
              />
            ) : null
          )}

          {/* L'ALTERNATIF s'AJOUTE. L'interrupteur d'avant laissait une carte
              entière à l'écran pour un lieu que la plupart ne proposent pas :
              deux blocs à lire pour un seul à régler. Le bouton dit la même
              chose en une ligne — et *retirer ne perd rien* : le brouillon
              garde les précisions, les rajouter les retrouve. */}
          {indexAAjouter >= 0 && peutAjouter ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onChangeLieuAction(indexAAjouter, { actif: true })}
              style={({ pressed }) => [styles.ajouter, pressed && styles.pressed]}>
              <Ionicons name="add-circle-outline" size={18} color={Brand.mango} />
              <ThemedText type="smallBold" style={{ color: Brand.mango }}>
                {t('places.addAlternate')}
              </ThemedText>
            </Pressable>
          ) : null}
        </>
      )}
      {manque ? (
        <View style={styles.manque}>
          <Ionicons name="alert-circle-outline" size={15} color={Brand.mango} />
          <ThemedText type="small" style={{ color: Brand.mango }}>
            {messageDeManque}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

function Carte({
  lieu,
  bloc,
  index,
  autreVille,
  retirable,
  onRetirerAction,
  onChangeAction,
}: {
  lieu: LieuBrouillon;
  /** D233 (3d) — de quel bloc et de quel rang, pour rouvrir le bon lieu. */
  bloc: 'remise' | 'livraison';
  index: number;
  /** D233 (3d) — non nul quand le lieu est dans une autre ville que le trajet. */
  autreVille: { lieu: string; trajet: string } | null;
  /** D231 (3b) — seul l'ALTERNATIF se retire : le principal est obligatoire. */
  retirable: boolean;
  onRetirerAction: () => void;
  onChangeAction: (patch: Partial<LieuBrouillon>) => void;
}) {
  const t = useTranslations('publish');
  const theme = useTheme();
  const nom = t(`places.${lieu.kind}`);
  return (
    <View
      style={[
        styles.carte,
        { borderColor: lieu.actif ? Brand.mango : theme.backgroundElement },
      ]}>
      <View style={styles.entete}>
        <Ionicons
          name={lieu.kind === 'CITY_AREA' ? 'business-outline' : lieu.kind === 'AIRPORT' ? 'airplane-outline' : 'train-outline'}
          size={18}
          color={lieu.actif ? Brand.mango : theme.textSecondary}
        />
        <ThemedText type="smallBold" style={styles.enteteTexte}>
          {nom}
        </ThemedText>
        {retirable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('places.remove')} — ${nom}`}
            onPress={onRetirerAction}
            hitSlop={8}
            style={({ pressed }) => [styles.retirer, pressed && styles.pressed]}>
            <Ionicons name="close" size={16} color={theme.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {/* La carte n'est rendue QUE lorsqu'elle est proposée : l'interrupteur
          d'avant laissait une carte entière à l'écran pour un lieu éteint. */}
      {lieu.actif ? (
        <>
          {/* D233 (3d) — L'ADRESSE SE CHOISIT, elle ne se tape plus. Le nom et
              la ville viennent du relais Places, donc la cohérence devient
              vérifiable — ce que D231 avait nommé et reporté. */}
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/publish-trip/place',
                params: { bloc, index: String(index) },
              })
            }
            style={({ pressed }) => [
              styles.adresse,
              { borderColor: theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="location-outline" size={16} color={Brand.mango} />
            <View style={styles.adresseTextes}>
              <ThemedText type="smallBold">
                {lieu.label.trim().length > 0 ? lieu.label : t('places.pickCta')}
              </ThemedText>
              {lieu.addressLine !== null ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {lieu.addressLine}
                </ThemedText>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={16} color={theme.textSecondary} />
          </Pressable>

          {/* D233 — L'AVERTISSEMENT NE BLOQUE PAS : un aéroport est souvent dans
              une autre commune que la ville qu'il dessert. */}
          {autreVille !== null ? (
            <View style={styles.manque}>
              <Ionicons name="information-circle-outline" size={15} color={Brand.mango} />
              <ThemedText type="small" themeColor="textSecondary" style={styles.manqueTexte}>
                {t('places.otherCity', { city: autreVille.lieu, expected: autreVille.trajet })}
              </ThemedText>
            </View>
          ) : null}

          {/* D232 (3c) — DEUX CHAMPS, DEUX PORTÉES, et chacun le DIT.
              Le texte libre d'avant était SERVI DANS L'ANNONCE PUBLIQUE : un
              Voyageur qui y écrivait son adresse la publiait sans le savoir.
              *Un champ qui ne dit pas qui le lira est un champ qu'on remplit à
              l'aveugle.* */}
          <TextInput
            style={[styles.details, { color: theme.text, borderColor: theme.backgroundElement }]}
            value={lieu.label}
            onChangeText={(label) => onChangeAction({ label })}
            placeholder={t('places.labelPlaceholder')}
            placeholderTextColor={theme.textSecondary}
            maxLength={80}
            accessibilityLabel={`${nom} — ${t('places.labelPlaceholder')}`}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {t('places.labelScope')}
          </ThemedText>

          <TextInput
            style={[styles.details, { color: theme.text, borderColor: theme.backgroundElement }]}
            value={lieu.details}
            onChangeText={(details) => onChangeAction({ details })}
            placeholder={t('places.detailsPlaceholder')}
            placeholderTextColor={theme.textSecondary}
            maxLength={120}
            accessibilityLabel={`${nom} — ${t('places.detailsPlaceholder')}`}
          />
          <ThemedText type="small" themeColor="textSecondary">
            {t('places.detailsScope')}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('places.flexibility')}
          </ThemedText>
          <View style={styles.chips}>
            {/* D230 (3a) — la souplesse COURANTE est passée à la liste : un
                trajet publié avec 20 km (un rayon que le catalogue ne propose
                plus) doit rester sélectionné et lisible, sinon le premier cran
                poserait silencieusement une autre valeur. */}
            {flexibilitesPour(lieu.kind, lieu).map((option) => {
              const actif = memeFlexibilite(option, lieu);
              const libelle =
                option.flexibility === 'RADIUS'
                  ? t('places.RADIUS', { km: option.radiusKm ?? 0 })
                  : t(`places.${option.flexibility}`);
              return (
                <Pressable
                  key={`${option.flexibility}-${option.radiusKm ?? 0}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: actif }}
                  accessibilityLabel={`${nom} — ${libelle}`}
                  onPress={() =>
                    onChangeAction({
                      flexibility: option.flexibility,
                      radiusKm: option.radiusKm,
                    })
                  }
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      borderColor: actif ? Brand.mango : theme.backgroundElement,
                      backgroundColor: actif ? theme.backgroundElement : 'transparent',
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}>
                  <ThemedText type={actif ? 'smallBold' : 'small'}>{libelle}</ThemedText>
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
  },
  carte: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 44,
  },
  enteteTexte: {
    flex: 1,
    minWidth: 0,
  },
  details: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    minHeight: 48,
    fontSize: 15,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    minHeight: 44,
    justifyContent: 'center',
  },
  lienVersLeMode: {
    minHeight: 44,
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
  adresse: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    minHeight: 56,
  },
  adresseTextes: {
    flex: 1,
    minWidth: 0,
    gap: 2,
    paddingVertical: Spacing.two,
  },
  manqueTexte: {
    flex: 1,
    minWidth: 0,
  },
  ajouter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 44,
  },
  retirer: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
