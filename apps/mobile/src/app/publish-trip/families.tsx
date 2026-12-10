/**
 * publish-trip/families.tsx — ④ CE QUE TU ACCEPTES (phase « Conditions »)
 * ========================================================================
 * Les huit familles de risque (D14 / CAT-02) et les deux forfaits « bagage
 * entier » (PRC-04), sur un écran.
 *
 * LE GESTE. Le site plie tout cela dans un accordéon « Ajuster » qui s'ouvre
 * sur un tableau. Au pouce, un tableau de huit lignes × trois choix est
 * injouable s'il faut viser une case ; mais un contrôle qui CYCLE entre trois
 * états au tap (accepté → surtaxé → refusé) serait pire : rien à l'écran ne
 * dit qu'il cycle, et il faut taper deux fois pour revenir. Chaque ligne
 * porte donc ses TROIS choix, visibles, en pastilles de 44 pt.
 *
 * LE DÉFAUT PAR DÉFAUT. Les huit familles partent ACCEPTÉES : refuser est un
 * choix, pas un état initial — un Voyageur qui ne touche à rien publie une
 * annonce ouverte, et c'est ce que le serveur comprend d'une liste vide
 * (`familyConditions` : seules les familles ≠ ACCEPT voyagent).
 *
 * LES LIBELLÉS NE SONT PAS RECOPIÉS. Ils vivent déjà dans le dictionnaire
 * `search.families.*` (et la fiche de D102 les compare mot pour mot à ceux du
 * site). Une quatrième copie ici, c'est une quatrième occasion de diverger —
 * on lit l'espace de noms voisin.
 *
 * RG-B-29 — un forfait dont la franchise dépasse la capacité est SUSPENDU :
 * ni envoyé, ni effacé. L'écran le DIT, avec les deux nombres, au lieu de
 * griser un champ sans raison.
 *
 * D228 — TROIS CORRECTIONS VENUES DE LA RECETTE DU 05/12.
 *
 * ① LES MOTS DU BAGAGE SUIVENT LE MODE. « Soute » et « cabine » sont le
 *    vocabulaire de l'AVION : un trajet Toulouse → Lyon en voiture proposait
 *    « Soute 23 kg ». Les franchises (23 et 12 kg) ne bougent pas — ce sont
 *    des produits vendus, figés dans le contrat et le snapshot —, seuls les
 *    mots changent (`bagLabelKey`). *Avant de créer une donnée, on vérifie si
 *    ce qui manque n'est pas un MOT.*
 *
 * ② « TOUT ACCEPTÉ » NE DIT PAS CE QU'ON ACCEPTE. La ligne nomme désormais ce
 *    qui est transporté et porte le lien vers ce qui est INTERDIT — lequel
 *    existe déjà dans le dépôt, donc on le lit au lieu d'en écrire une
 *    onzième copie. **D259 : la source qu'il lisait était elle-même une copie,
 *    plus courte de trois entrées dans l'écran qui la fait signer. Elle vient
 *    désormais de `lib/ce-qui-ne-voyage-pas.ts`.**
 *
 * ③ « SUPPLÉMENT » N'ÉTAIT PAS COUPÉ PAR SA LARGEUR mais par un `flex: 1` :
 *    les trois pastilles se partageaient le tiers exact de la rangée, soit
 *    ~76 pt de texte pour un mot qui en mesure 78. La rangée se répartit
 *    maintenant par le CONTENU et retourne à la ligne. *Un gabarit qui divise
 *    par trois impose au texte le plus long la largeur du plus court.*
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useLocale, useTranslations } from 'use-intl';

import { NumberStepper } from '@/components/publish/number-stepper';
import { PublishStepFrame } from '@/components/publish/publish-step-frame';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { intlTagFor } from '@/lib/number-format';
import {
  PRICING_EXAMPLE_PARAMS,
  familySurchargeExtraCents,
  formatMoneyFromCents,
  formatPerKg,
} from '@/lib/pricing-example';
import { bagLabelKey } from '@/lib/bag-products';
import { setPublishDraft, usePublishDraft } from '@/lib/publish-draft';
import { sauvegarderLeBrouillon } from '@/lib/publish-sauvegarde';
import {
  FRANCHISE_CABINE_KG,
  FRANCHISE_SOUTE_KG,
  cranSurcharge,
  forfaitActif,
  forfaitParKilo,
  gainSiToutPartCents,
  peutCranerSurcharge,
} from '@/lib/publish-pricing';
import { FAMILLES, SURCHARGE_PAR_DEFAUT, type FamilyMode, type ParcelFamily } from '@/lib/publish-trip';
import { NAMESPACE_DES_INTERDITS, ligneDesInterdits } from '@/lib/ce-qui-ne-voyage-pas';

const MODES_DE_FAMILLE: readonly FamilyMode[] = ['ACCEPT', 'SURCHARGE', 'REFUSE'];
const CLE_DE_MODE: Record<FamilyMode, string> = {
  ACCEPT: 'accept',
  SURCHARGE: 'surcharge',
  REFUSE: 'refuse',
};

export default function PublishFamiliesScreen() {
  const t = useTranslations('publish');
  const tFamilles = useTranslations('search');
  // La liste des interdits vit déjà dans la fiche publique du trajet : on la
  // LIT, on n'en écrit pas une onzième copie (même pratique que les familles,
  // lues dans `search.families.*` depuis D102).
  const tTrajet = useTranslations('tripDetail');
  // D259 — la liste des interdits a sa source, et son dictionnaire.
  const tInterdits = useTranslations(NAMESPACE_DES_INTERDITS);
  const locale = useLocale();
  const tag = intlTagFor(locale);
  const theme = useTheme();
  const draft = usePublishDraft();

  const onContinue = useCallback(() => {
    // Rien n'est obligatoire ici : tout accepter EST une réponse valable.
    // D111 quater — l'état part au serveur à chaque écran franchi, SANS
    // attendre : la navigation ne dépend pas du réseau (le brouillon local
    // reste la copie de travail).
    void sauvegarderLeBrouillon();
    router.push('/publish-trip/places');
  }, []);

  const changerMode = useCallback(
    (famille: ParcelFamily, mode: FamilyMode) => {
      const courant = draft.familles[famille];
      setPublishDraft({
        familles: {
          ...draft.familles,
          // Le pourcentage est MÉMORISÉ même hors du mode « supplément » :
          // rebasculer ne doit pas effacer ce qu'on avait réglé.
          [famille]: { mode, surchargePct: courant?.surchargePct ?? SURCHARGE_PAR_DEFAUT },
        },
      });
    },
    [draft.familles]
  );

  const changerSurcharge = useCallback(
    (famille: ParcelFamily, pct: number) => {
      setPublishDraft({
        familles: { ...draft.familles, [famille]: { mode: 'SURCHARGE', surchargePct: pct } },
      });
    },
    [draft.familles]
  );

  const refusees = FAMILLES.filter((f) => draft.familles[f].mode === 'REFUSE').length;
  const surtaxees = FAMILLES.filter((f) => draft.familles[f].mode === 'SURCHARGE').length;

  /**
   * HUIT CARTES REPLIÉES PAR DÉFAUT.
   *
   * Le cas courant est « je prends tout » : dérouler huit cartes identiques
   * pour ne rien y changer, c'est un écran de défilement pour rien. Le site
   * plie d'ailleurs la même chose derrière « Ajuster ».
   *
   * Replié ne veut pas dire caché : la ligne au-dessus DIT l'état (« Tout
   * accepté », ou le compte des exceptions), et tout écart déplie d'office —
   * on ne replie jamais une décision déjà prise.
   */
  const [deplie, setDeplie] = useState(refusees > 0 || surtaxees > 0);
  const [montreInterdits, setMontreInterdits] = useState(false);
  const gainCents = gainSiToutPartCents(draft.prixParKiloEur, draft.capaciteKg);

  const souteActif = forfaitActif(draft.forfaitSouteEur, FRANCHISE_SOUTE_KG, draft.capaciteKg);
  const cabineActif = forfaitActif(draft.forfaitCabineEur, FRANCHISE_CABINE_KG, draft.capaciteKg);

  return (
    <PublishStepFrame
      title={t('families.title')}
      step={4}
      valueLabel={
        gainCents === null ? t('bar.newTrip') : formatMoneyFromCents(gainCents, tag)
      }
      valueHint={gainCents === null ? undefined : t('price.gainBarHint')}
      ctaLabel={t('bar.continue')}
      onContinueAction={onContinue}>
      {/* Un compte s'écrit au pluriel de sa langue, pas avec « (s) » —
          « 1 refusée(s), 1 avec supplément » était la phrase d'un formulaire
          administratif. Deux clés ICU, jointes seulement si les deux comptent.

          D228 — « Tout accepté » ne disait pas ce qu'on accepte : la phrase
          nomme ce qui est transporté. Ce n'est PAS un choix à cocher, c'est le
          résumé de l'état des huit familles — le cadrage l'avait pris pour un
          choix, ce qui est la preuve qu'il ne se comprenait pas. */}
      <ThemedText type="small" themeColor="textSecondary">
        {refusees === 0 && surtaxees === 0
          ? t('families.allAccepted', { count: FAMILLES.length })
          : [
              refusees > 0 ? t('families.refusedCount', { count: refusees }) : null,
              surtaxees > 0 ? t('families.surchargedCount', { count: surtaxees }) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
      </ThemedText>

      {/* Le lien vers ce qui est INTERDIT. Il n'ouvre pas une page : l'écran de
          création est un tunnel, et en sortir perdrait le brouillon de vue. Le
          texte est déplié sur place, lu dans l'espace de noms voisin — la même
          liste que la fiche publique du trajet, jamais une copie. */}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: montreInterdits }}
        onPress={() => setMontreInterdits((ouvert) => !ouvert)}
        style={({ pressed }) => [styles.bascule, pressed && styles.pressed]}>
        <Ionicons name="information-circle-outline" size={15} color={Brand.mango} />
        <ThemedText type="small" style={{ color: Brand.mango }}>
          {t('families.prohibitedLink')}
        </ThemedText>
      </Pressable>
      {montreInterdits ? (
        /* **D259 — le commentaire en tête de ce fichier disait déjà « on le lit
           au lieu d'en écrire une onzième copie », et il lisait une copie.**
           La phrase vient maintenant du module, comme partout ailleurs. */
        <ThemedText type="small" themeColor="textSecondary">
          {ligneDesInterdits(tInterdits)}
        </ThemedText>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: deplie }}
        onPress={() => setDeplie((ouvert) => !ouvert)}
        style={({ pressed }) => [styles.bascule, pressed && styles.pressed]}>
        <ThemedText type="smallBold" style={{ color: Brand.mango }}>
          {deplie ? t('families.hide') : t('families.adjust')}
        </ThemedText>
        <Ionicons name={deplie ? 'chevron-up' : 'chevron-down'} size={15} color={Brand.mango} />
      </Pressable>

      <View style={[styles.liste, deplie ? null : styles.replie]}>
        {deplie ? FAMILLES.map((famille) => {
          const condition = draft.familles[famille];
          return (
            <View
              key={famille}
              style={[styles.carteFamille, { borderColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">{tFamilles(`families.${famille}`)}</ThemedText>
              <View style={styles.choix}>
                {MODES_DE_FAMILLE.map((mode) => {
                  const actif = condition.mode === mode;
                  return (
                    <Pressable
                      key={mode}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: actif }}
                      accessibilityLabel={`${tFamilles(`families.${famille}`)} — ${t(
                        `families.${CLE_DE_MODE[mode]}`
                      )}`}
                      onPress={() => changerMode(famille, mode)}
                      style={({ pressed }) => [
                        styles.pastille,
                        {
                          borderColor: actif ? Brand.mango : theme.backgroundElement,
                          backgroundColor: actif ? theme.backgroundElement : 'transparent',
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}>
                      <ThemedText type={actif ? 'smallBold' : 'small'}>
                        {mode === 'SURCHARGE' && actif
                          ? t('families.surchargeValue', { pct: condition.surchargePct })
                          : t(`families.${CLE_DE_MODE[mode]}`)}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
              {condition.mode === 'SURCHARGE' ? (
                <>
                  {/* D228 — un pourcentage ne se décide pas, il se constate en
                      monnaie : le MÊME nombre que l'Expéditeur verra. */}
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('families.surchargeInMoney', {
                      kg: PRICING_EXAMPLE_PARAMS.exampleWeightKg,
                      amount: formatMoneyFromCents(
                        familySurchargeExtraCents(
                          Math.round((draft.prixParKiloEur ?? 0) * 100),
                          condition.surchargePct
                        ),
                        tag
                      ),
                    })}
                  </ThemedText>
                  <NumberStepper
                  valeur={t('families.surchargeValue', { pct: condition.surchargePct })}
                  unite=""
                  peutMonter={peutCranerSurcharge(condition.surchargePct, 1)}
                  peutDescendre={peutCranerSurcharge(condition.surchargePct, -1)}
                  labelMoins={t('families.stepDownSurcharge')}
                  labelPlus={t('families.stepUpSurcharge')}
                  nomDeLaValeur={t('families.surchargeName', { pct: condition.surchargePct })}
                  onStepAction={(sens) =>
                      changerSurcharge(famille, cranSurcharge(condition.surchargePct, sens))
                    }
                  />
                </>
              ) : null}
            </View>
          );
        }) : null}
      </View>

      <View style={styles.group}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {t('families.bagsTitle')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('families.bagsSubtitle')}
        </ThemedText>
        <View style={[styles.carteFamille, { borderColor: theme.backgroundElement }]}>
          <LigneForfait
            tag={tag}
            nom={t(`families.bagNames.${bagLabelKey('CHECKED_BAG_23KG', draft.mode)}`)}
            franchiseKg={FRANCHISE_SOUTE_KG}
            valeur={draft.forfaitSouteEur}
            actif={souteActif}
            onChangeAction={(forfaitSouteEur) => setPublishDraft({ forfaitSouteEur })}
          />
          <View style={[styles.filet, { backgroundColor: theme.backgroundElement }]} />
          <LigneForfait
            tag={tag}
            nom={t(`families.bagNames.${bagLabelKey('CABIN_BAG_12KG', draft.mode)}`)}
            franchiseKg={FRANCHISE_CABINE_KG}
            valeur={draft.forfaitCabineEur}
            actif={cabineActif}
            onChangeAction={(forfaitCabineEur) => setPublishDraft({ forfaitCabineEur })}
          />
        </View>
      </View>
    </PublishStepFrame>
  );

}

/**
 * **D148 1B — SORTI DU CORPS DE L'ÉCRAN.** Il porte un champ de prix : imbriqué,
 * il changeait d'identité à chaque rendu, donc le champ était détruit et recréé
 * et le focus partait à chaque caractère.
 *
 * **Ce site-là, la lecture à l'œil ne l'avait PAS trouvé** — c'est le balayage
 * de `un-composant-par-module.spec.ts` qui l'a signalé, en couvrant
 * `src/components` que ma première mesure ignorait. *Un détecteur vaut mieux
 * qu'un regard attentif, parce qu'il ne se lasse pas au douzième fichier.*
 */
function LigneForfait({
  nom,
  franchiseKg,
  valeur,
  actif,
  tag,
  onChangeAction,
}: {
  nom: string;
  franchiseKg: number;
  valeur: number | null;
  actif: boolean;
  /** L'étiquette i18n du nombre, CALCULÉE par l'écran : un composant ne
   *  redérive pas ce que son parent a déjà sous la main. */
  tag: string;
  onChangeAction: (prix: number | null) => void;
}) {
  const t = useTranslations('publish');
  const theme = useTheme();
  const parKilo = forfaitParKilo(valeur, franchiseKg);
  // Capacité insuffisante : le forfait est SUSPENDU, pas fautif (RG-B-29).
  const suspendu = valeur !== null && valeur > 0 && !actif;

  return (
    <View style={styles.ligneForfait}>
      <View style={styles.ligneForfaitTetes}>
        <View style={styles.ligneForfaitTextes}>
          <ThemedText type="smallBold">{nom}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('families.bagFranchise', { kg: franchiseKg })}
          </ThemedText>
        </View>
        <TextInput
          style={[styles.prix, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          value={valeur === null ? '' : String(valeur)}
          onChangeText={(saisie) => {
            const chiffres = saisie.replace(/[^0-9]/g, '').slice(0, 4);
            onChangeAction(chiffres === '' ? null : Number(chiffres));
          }}
          placeholder={t('families.bagPlaceholder')}
          placeholderTextColor={theme.textSecondary}
          keyboardType="number-pad"
          accessibilityLabel={nom}
        />
      </View>
      {parKilo !== null && !suspendu ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('families.bagPerKg', { value: formatPerKg(parKilo, tag) })}
        </ThemedText>
      ) : null}
      {suspendu ? (
        <View style={styles.manque}>
          <Ionicons name="alert-circle-outline" size={15} color={Brand.mango} />
          <ThemedText type="small" style={{ color: Brand.mango }}>
            {t('families.bagSuspended', { kg: franchiseKg })}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  liste: {
    gap: Spacing.two,
  },
  replie: {
    display: 'none',
  },
  bascule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 44,
    marginTop: -Spacing.three,
  },
  pressed: {
    opacity: 0.6,
  },
  group: {
    gap: Spacing.two,
  },
  carteFamille: {
    borderWidth: 1,
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  choix: {
    flexDirection: 'row',
    // D228 — la rangée RETOURNE À LA LIGNE. À grande police, la troisième
    // pastille passe dessous, entière, au lieu de couper « Supplément » en
    // « Supplémen / t ».
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  pastille: {
    // D228 — `flex: 1` divisait la rangée en tiers EXACTS : ~76 pt de texte
    // pour un mot qui en mesure 78 à la taille de corps par défaut, et le
    // rapport empire à chaque cran de Dynamic Type. `flexGrow` répartit la
    // place RESTANTE, `flexBasis: 'auto'` laisse le contenu dire sa largeur,
    // et `flexShrink: 0` interdit de l'écraser sous sa taille naturelle —
    // c'est ce dernier qui remplace la coupure par un retour à la ligne.
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: 'auto',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filet: {
    height: StyleSheet.hairlineWidth,
  },
  ligneForfait: {
    gap: Spacing.one,
    paddingVertical: Spacing.two,
  },
  ligneForfaitTetes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  ligneForfaitTextes: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  prix: {
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    minWidth: 96,
    minHeight: 44,
    textAlign: 'center',
    fontSize: 17,
    lineHeight: 24,
  },
  manque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
