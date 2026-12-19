/**
 * membres-bloques.tsx — la liste de ceux avec qui on ne fait plus affaire (D245).
 * ===============================================================================
 * **Pourquoi cet écran existe** : un état qu'on peut poser et qu'on ne peut pas
 * RELIRE n'est pas un réglage, c'est un piège. D244 a servi `GET /auth/me/blocks`
 * dès le premier lot ; sans écran, un membre bloqué il y a trois mois reste
 * bloqué sans que personne puisse le retrouver.
 *
 * *Une liste que l'on sait remplir et pas lire est une promesse à sens unique*
 * — c'est le constat de D141 1D sur le suivi, dans l'autre sens.
 *
 * TROIS DÉCISIONS QUI SE LISENT À L'ÉCRAN
 * ---------------------------------------
 * ① **Le plus récent d'abord** (`ordonnerLesBlocages`, module partagé) : on
 *    vient ici pour défaire ce qu'on vient de faire.
 * ② **Le déblocage est IMMÉDIAT**, sans confirmation — réversible et sans
 *    effet de bord (`DEBLOCAGE_DEMANDE_CONFIRMATION` vaut `false`). Et on RELIT
 *    la liste après : l'état appartient au serveur.
 * ③ **La liste vide ne s'excuse pas.** N'avoir bloqué personne est l'état
 *    normal, pas un réglage à finir — d'où une phrase neutre et le chemin pour
 *    le faire, plutôt qu'un vide muet.
 *
 * **Écran POUSSÉ, donc la porte d'identité porte la sortie** (D104) : quatre
 * onglets gardent la barre comme issue, celui-ci n'en a pas — `onDismiss` est
 * obligatoire, et une fiche balaie `src/app` dans les deux sens.
 */
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from 'use-intl';

import { Image } from 'expo-image';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { IdentityGate } from '@/components/identity-gate';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { EnTeteDePage } from '@/components/ui/en-tete-de-page';
import { Icone } from '@/components/ui/icone';
import { ContenuDePagePoussee, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { debloquerLeMembre, listerLesMembresBloques, type MembreBloque } from '@/lib/api/blocks.api';
import { ordonnerLesBlocages } from '@/lib/blocage-de-membre';
import { revenir } from '@/lib/revenir';
import { formatDayMonthYear, getInitials } from '@/lib/trip-format';

import { ESPACE_ENTRE_BLOCS } from '@/lib/gabarit-de-reglages';
/**
 * Le `displayName` du serveur est d'une seule pièce (« Marven M. ») et
 * `getInitials` attend deux morceaux : on découpe ici, au bord, et une seule
 * fois. *Adapter une donnée au bord de l'écran vaut mieux que de changer la
 * signature d'une fonction que six autres écrans appellent correctement.*
 */
function initialesDe(nomAffiche: string): string {
  const morceaux = nomAffiche.trim().split(/\s+/);
  return getInitials(morceaux[0] ?? '', morceaux.length > 1 ? (morceaux[morceaux.length - 1] ?? '') : '');
}

type Etat =
  | { kind: 'loading' }
  | { kind: 'loaded'; membres: MembreBloque[] }
  | { kind: 'error' };

function Contenu() {
  const t = useTranslations('blocage');
  const locale = useLocale() as SupportedLocale;
  const theme = useTheme();

  const [etat, setEtat] = useState<Etat>({ kind: 'loading' });
  const [enCours, setEnCours] = useState<string | null>(null);
  /**
   * Un déblocage qui échoue DOIT se dire. La liste se recharge et la personne
   * y est encore, ce qui est déjà vrai — mais *une liste qui ne change pas se
   * lit comme une liste qui n'a pas entendu le geste.* Le recensement des
   * textes (D125 2B) a trouvé cette clé déclarée et jamais lue : c'était le
   * signe qu'il manquait ce message, pas qu'il fallait retirer la clé.
   */
  const [echecDeblocage, setEchecDeblocage] = useState(false);

  const charger = useCallback(async () => {
    try {
      setEtat({ kind: 'loaded', membres: ordonnerLesBlocages(await listerLesMembresBloques(), (m) => m.bloqueLe) });
    } catch {
      setEtat({ kind: 'error' });
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const debloquer = async (slug: string) => {
    if (enCours !== null) return;
    setEnCours(slug);
    setEchecDeblocage(false);
    try {
      await debloquerLeMembre(slug);
    } catch {
      setEchecDeblocage(true);
    } finally {
      // On RELIT dans les deux cas : un échec ne doit pas laisser croire que
      // c'est fait, et un succès ne doit pas être deviné côté écran.
      await charger();
      setEnCours(null);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.enTete}>
          <EnTeteDePage retour={t('liste.retour')} titre={t('liste.titre')} />
        </View>

        {etat.kind === 'loading' ? (
          <View style={styles.centre}>
            <ActivityIndicator />
          </View>
        ) : etat.kind === 'error' ? (
          <View style={styles.centre}>
            <ThemedText type="small" style={styles.centered}>
              {t('liste.echec')}
            </ThemedText>
            <Pressable onPress={() => void charger()} hitSlop={12} accessibilityRole="button">
              <ThemedText type="linkPrimary">{t('liste.reessayer')}</ThemedText>
            </Pressable>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.contenu} showsVerticalScrollIndicator={false}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('liste.description')}
            </ThemedText>

            {echecDeblocage ? (
              <ThemedText type="small" themeColor="refus">
                {t('echecDeblocage')}
              </ThemedText>
            ) : null}

            {etat.membres.length === 0 ? (
              <View style={styles.vide}>
                <Icone nom="bloquer" taille="grande" couleur={theme.textSecondary} />
                <ThemedText type="smallBold" style={styles.centered}>
                  {t('liste.vide')}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
                  {t('liste.videAide')}
                </ThemedText>
              </View>
            ) : (
              etat.membres.map((membre) => (
                <View
                  key={membre.slug}
                  style={[styles.rangee, { borderTopColor: theme.backgroundElement }]}>
                  {membre.avatarUrl ? (
                    <Image source={{ uri: membre.avatarUrl }} style={styles.avatar} contentFit="cover" />
                  ) : (
                    <View style={[styles.avatar, styles.pastille, { backgroundColor: theme.backgroundElement }]}>
                      {/* D88 — `getInitials` attend un PRÉNOM et un NOM (ou
                          son initiale), pas un nom complet : lui passer
                          « Marven MABIALA » d'un bloc rendait `MMABIALA`. Le
                          serveur sert ici un `displayName` d'une seule pièce,
                          donc on le DÉCOUPE au lieu de le lui donner entier. */}
                      <ThemedText type="smallBold">{initialesDe(membre.nom)}</ThemedText>
                    </View>
                  )}
                  <View style={styles.rangeeTexte}>
                    <ThemedText type="smallBold" numberOfLines={1}>
                      {membre.nom}
                    </ThemedText>
                    {/* `formatDayMonthYear` — et NON `formatMemberSince`,
                        qui rend « décembre 2026 » : un blocage se date au
                        JOUR, on vient de le poser. Elle rend "" sur une date
                        illisible (A224 lot 3), donc la ligne DISPARAÎT au lieu
                        d'écrire « Bloqué·e le undefined ». */}
                    {formatDayMonthYear(membre.bloqueLe, locale) ? (
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('liste.bloqueLe', { date: formatDayMonthYear(membre.bloqueLe, locale) })}
                      </ThemedText>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={() => void debloquer(membre.slug)}
                    disabled={enCours !== null}
                    hitSlop={12}
                    accessibilityRole="button">
                    <ThemedText type="linkPrimary">
                      {enCours === membre.slug ? t('enCours') : t('debloquer')}
                    </ThemedText>
                  </Pressable>
                </View>
              ))
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

export default function MembresBloquesEcran() {
  // D104 — écran POUSSÉ : la porte porte la sortie, sinon un visiteur
  // déconnecté verrait la porte sans aucun moyen de revenir.
  return (
    <IdentityGate onDismiss={() => revenir()}>
      <Contenu />
    </IdentityGate>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  enTete: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two, padding: Spacing.four },
  centered: { textAlign: 'center' },
  contenu: { ...ContenuDePagePoussee, gap: ESPACE_ENTRE_BLOCS },
  vide: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.six },
  rangee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 56,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rangeeTexte: { flex: 1, minWidth: 0, gap: 2 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  pastille: { alignItems: 'center', justifyContent: 'center' },
});
