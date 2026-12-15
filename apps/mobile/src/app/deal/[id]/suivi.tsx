import { useLocalSearchParams } from 'expo-router';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { laDemande } from '@/lib/api/my-deals.api';
import { jalonsConfirmes } from '@/lib/jalons';
import { demandeDeLApi, type DemandeDeLaListe } from '@/lib/mes-demandes';
import {
  acteCourant,
  actesFaits,
  parcoursDuColis,
  type ActeAffiche,
} from '@/lib/parcours-du-colis';
import { formatLongDate } from '@/lib/trip-format';

/**
 * suivi.tsx — LE JOURNAL DU COLIS (R43.4 / D329)
 * ===============================================
 * **Demandé mot pour mot** : *« la frise part dans une autre page pour montrer
 * aussi tout le suivi de bout en bout, toutes les actions, avec qui doit le
 * faire ou qui l'a fait »*.
 *
 * ── POURQUOI UNE PAGE, ET PAS LA FRISE DE L'ÉCRAN DE REMISE ─────────────────
 * L'écran de remise porte une contrainte **chiffrée** : il tient sans défiler,
 * plafond **627 pt** (D242, la hauteur utile d'un iPhone SE). Mesuré le 15/12 :
 * deux de ses quatre états **débordent déjà**, et une frise verticale à cinq
 * étapes y coûterait **+170 pt**. Ici, la hauteur n'est plus un budget : la page
 * **défile**, et c'est son seul sujet.
 *
 * ── ELLE MONTRE, ELLE N'OFFRE PAS ──────────────────────────────────────────
 * Poser un cran reste sur la page du deal (D219) : *un écran qui agit à deux
 * endroits sur la même donnée finit par en avoir deux vérités.* Aucun geste
 * ici — rien que le récit.
 *
 * Toute la règle vit dans `lib/parcours-du-colis.ts` ; cet écran ne décide rien
 * et n'écrit aucun mot : il traduit des clés.
 */

type Etat =
  | { phase: 'chargement' }
  | { phase: 'erreur' }
  | { phase: 'prete'; demande: DemandeDeLaListe };

export default function SuiviDuColis() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('parcours');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();

  const [etat, setEtat] = useState<Etat>({ phase: 'chargement' });

  /**
   * **AU FOCUS, et non au seul montage.** Un acte peut être posé pendant qu'on
   * regarde ailleurs : revenir sur ce journal doit le relire. Même raison que
   * l'écran du bilan.
   */
  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      setEtat({ phase: 'chargement' });
      void laDemande(id ?? '')
        .then((brut) => {
          if (!vivant) return;
          const demande = demandeDeLApi(brut);
          setEtat(demande === null ? { phase: 'erreur' } : { phase: 'prete', demande });
        })
        .catch(() => {
          if (vivant) setEtat({ phase: 'erreur' });
        });
      return () => {
        vivant = false;
      };
    }, [id])
  );

  return (
    <ThemedView style={styles.ecran}>
      <SafeAreaView style={styles.zone} edges={['top', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.contenu}>
          <EnTeteDePage retour={t('retour')} titre={t('titre')} />

          {etat.phase === 'chargement' ? (
            <ActivityIndicator color={Brand.mango} style={styles.attente} />
          ) : etat.phase === 'erreur' ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.centre}>
              {t('aucun')}
            </ThemedText>
          ) : (
            <Journal demande={etat.demande} locale={locale} theme={theme} t={t} />
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

function Journal({
  demande,
  locale,
  theme,
  t,
}: {
  demande: DemandeDeLaListe;
  locale: SupportedLocale;
  theme: ReturnType<typeof useTheme>;
  t: ReturnType<typeof useTranslations<'parcours'>>;
}) {
  const parcours = parcoursDuColis({
    statut: demande.statut,
    demandeLe: demande.demandeLe,
    accepteLe: demande.accepteLe,
    debiteLe: demande.debiteLe,
    remisLe: demande.remisLe,
    livreLe: demande.livreLe,
    termineLe: demande.termineLe,
    verseLe: demande.verseLe,
    cransConfirmes: jalonsConfirmes(demande.jalons),
  });

  /**
   * **Un parcours vide est une réponse, pas une erreur.** Le colis n'est jamais
   * parti (refus, expiration, annulation) : *un parcours qui n'a pas eu lieu ne
   * se dessine pas.*
   */
  if (parcours.length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary" style={styles.centre}>
        {t('aucun')}
      </ThemedText>
    );
  }

  const faits = actesFaits(parcours);
  const gele = acteCourant(parcours) === null && faits < parcours.length;

  return (
    <View style={styles.journal}>
      <View style={styles.enTete}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('resume', { faits, total: parcours.length })}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('aide')}
        </ThemedText>
      </View>

      {gele ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.gele}>
          {t('gele')}
        </ThemedText>
      ) : null}

      {parcours.map((acte, rang) => (
        <Ligne
          key={acte.acte}
          acte={acte}
          dernier={rang === parcours.length - 1}
          locale={locale}
          theme={theme}
          t={t}
        />
      ))}
    </View>
  );
}

/**
 * Une ligne du journal : la pastille et son trait **vertical**, le libellé de
 * l'acte, son acteur décliné selon l'état, et l'instant quand il est servi.
 *
 * Le trait descend d'une pastille à la suivante — il montre **le chemin
 * parcouru**, donc il n'existe pas sous la dernière.
 */
function Ligne({
  acte,
  dernier,
  locale,
  theme,
  t,
}: {
  acte: ActeAffiche;
  dernier: boolean;
  locale: SupportedLocale;
  theme: ReturnType<typeof useTheme>;
  t: ReturnType<typeof useTranslations<'parcours'>>;
}) {
  /**
   * Trois états, trois traitements — et le troisième n'est pas « le deuxième en
   * plus pâle » : un acte à venir n'est pas un acte en cours qu'on aurait grisé
   * (la règle de `ruban-du-parcours.tsx`, reprise ici plutôt que réinventée).
   */
  const couleur =
    acte.etat === 'fait' ? theme.tint : acte.etat === 'courant' ? Brand.mango : theme.textSecondary;
  const icone = acte.etat === 'fait' ? ('coche-cercle' as const) : ('cercle' as const);
  const instant = acte.instant === null ? null : formatLongDate(acte.instant, locale);

  return (
    <View
      style={styles.ligne}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${t(acte.cleDeLibelle)}, ${t(`etats.${acte.etat}`)}, ${t(
        acte.cleDActeur
      )}${instant === null ? '' : `, ${instant}`}`}>
      <View style={styles.rail}>
        <Icone nom={icone} taille="petite" couleur={couleur} />
        {dernier ? null : (
          <View
            style={[
              styles.trait,
              { backgroundColor: acte.etat === 'fait' ? theme.tint : theme.backgroundSelected },
            ]}
          />
        )}
      </View>
      <View style={styles.texte}>
        <ThemedText
          type={acte.etat === 'a-venir' ? 'small' : 'smallBold'}
          themeColor={acte.etat === 'a-venir' ? 'textSecondary' : undefined}>
          {t(acte.cleDeLibelle)}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t(acte.cleDActeur)}
        </ThemedText>
        {instant === null ? null : (
          <ThemedText type="small" themeColor="textSecondary">
            {instant}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1 },
  zone: { flex: 1 },
  contenu: { ...ContenuDePagePoussee },
  attente: { marginTop: Spacing.five },
  centre: { textAlign: 'center', marginTop: Spacing.four },
  journal: { marginTop: Spacing.three, gap: Spacing.two },
  enTete: { gap: Spacing.one, marginBottom: Spacing.two },
  gele: { marginBottom: Spacing.two },
  ligne: { flexDirection: 'row', gap: Spacing.three },
  // Le rail porte la pastille ET le trait : c'est lui qui fait la verticale.
  rail: { alignItems: 'center', width: 24 },
  trait: { flex: 1, width: 2, marginTop: Spacing.one, minHeight: Spacing.four },
  texte: { flex: 1, gap: 2, paddingBottom: Spacing.three },
});
