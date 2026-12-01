/**
 * rangee-d-envoi.tsx — un envoi, en rangée d'une liste groupée (D150 1G)
 * ======================================================================
 * **CE COMPOSANT VIVAIT DANS LE CORPS DE `shipments/mine.tsx`**, et c'est le
 * défaut que D148 1B a nommé : un composant déclaré dans un render change
 * d'identité à chaque rendu et fait remonter son sous-arbre. Il ne portait pas
 * de champ de saisie, donc le balayage le TOLÉRAIT — mais *on ne laisse pas la
 * moitié d'un fichier suivre une règle que l'autre moitié enfreint*, et ce lot
 * réécrit l'écran de toute façon.
 *
 * **Il prend ses propres hooks** plutôt que de fermer sur ceux de l'écran :
 * c'est ce qui rend l'extraction possible — *un composant qui ne ferme sur rien
 * peut vivre n'importe où.*
 *
 * ── CE QUE LE PASSAGE EN RANGÉE CHANGE, ET CE QU'IL NE CHANGE PAS ───────────
 * Change : le conteneur. La bordure, le `borderRadius: 16` et le fond de chaque
 * carte disparaissent — c'est le BLOC qui les porte maintenant, une fois pour
 * toute la section, avec ses séparateurs en retrait (D149).
 *
 * **Ne change pas** : la hiérarchie de D133 4A (le corridor est l'objet du
 * regard, le reste descend d'un rang) et le ton de statut de D133 1A. *Ce lot
 * change la forme du conteneur, pas ce qu'il met en avant.*
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useLocale, useTranslations } from 'use-intl';

import type { SupportedLocale } from '@packages/api-contracts/locale';

import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { countryName } from '@/lib/country-name';
import { actionMiseEnAvant, type EnvoiDeLaListe } from '@/lib/mes-envois';
import { intlTagFor } from '@/lib/number-format';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { remainingLabel, remainingUntil } from '@/lib/shipment-view';
import { habillageDuTon, tonDeLEnvoi } from '@/lib/ton-du-statut';
import { formatDayMonth } from '@/lib/trip-format';
import { libelleVilleEtPays } from '@/lib/ville-et-pays';

/** Le pays dans la langue du LECTEUR ; vide si le code est inconnu. */
function paysDe(code: string | null, locale: string): string {
  return countryName(code, locale) ?? '';
}

export function RangeeDEnvoi({ envoi }: { envoi: EnvoiDeLaListe }) {
  const t = useTranslations('myShipments');
  // Le décompte parle le dictionnaire de l'écran de suivi : un même délai ne
  // s'écrit pas de deux façons selon l'écran qui le montre.
  const tc = useTranslations('shipment');
  const locale = useLocale() as SupportedLocale;
  const tag = intlTagFor(locale);
  const theme = useTheme();
  const sombre = useColorScheme() === 'dark';

  const enAvant = actionMiseEnAvant(envoi);

  const route =
    envoi.depart.length > 0 && envoi.arrivee.length > 0
      ? t('route', {
          from: libelleVilleEtPays(envoi.depart, paysDe(envoi.paysDepart, locale)),
          to: libelleVilleEtPays(envoi.arrivee, paysDe(envoi.paysArrivee, locale)),
        })
      : t('noRoute');

  const quand =
    envoi.dateDepart === null
      ? t('noDate')
      : `${formatDayMonth(new Date(`${envoi.dateDepart}T12:00:00`), locale)}${
          envoi.heureDepart.length > 0 ? ` · ${envoi.heureDepart}` : ''
        }`;

  // La demande en attente est la seule qui MEURT toute seule (DEA-01) : c'est la
  // seule qui mérite un décompte. Recalculé au rendu, pas à la seconde — un
  // délai en heures n'a pas besoin d'une horloge.
  const habillage = habillageDuTon(tonDeLEnvoi(envoi.statut), sombre);
  const left = envoi.expireLe ? remainingUntil(envoi.expireLe, Date.now()) : null;
  const attente = envoi.expireLe
    ? left
      ? t('expiresIn', {
          remaining: tc(`countdown.${remainingLabel(left).key}`, remainingLabel(left).values),
        })
      : t('expired')
    : null;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/shipment/[id]', params: { id: envoi.id } })}
      style={({ pressed }) => [styles.rangee, pressed && styles.pressee]}>
      <View style={styles.corps}>
        <View style={styles.enTete}>
          {/* D133 — DEUX lignes depuis que le pays est là. Vu à l'écran :
              « Bruxelles, Belgique → Kinshasa, C… » — un corridor tronqué ne dit
              plus où va le colis, et c'est précisément ce que le pays venait
              ajouter. */}
          <ThemedText type="smallBold" style={styles.route} numberOfLines={2}>
            {route}
          </ThemedText>
          {/* D133 — LE STATUT SE VOIT AVANT D'ÊTRE LU. Le MOT reste : la couleur
              accélère la lecture, elle ne la remplace pas (WCAG 1.4.1). */}
          <View style={[styles.badge, { backgroundColor: habillage.fond }]}>
            <ThemedText type="small" style={{ color: habillage.encre }}>
              {t(`status.${envoi.statut}`)}
            </ThemedText>
          </View>
        </View>

        <ThemedText type="small" themeColor="textSecondary">
          {quand}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {envoi.voyageur.length > 0 ? t('carrier', { name: envoi.voyageur }) : t('noCarrier')}
          {envoi.totalCents === null
            ? ''
            : ` · ${formatMoneyFromCents(envoi.totalCents, tag, envoi.devise ?? undefined)}`}
        </ThemedText>

        {attente === null ? null : (
          <ThemedText type="small" themeColor="textSecondary">
            {attente}
          </ThemedText>
        )}

        {enAvant === null ? null : (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                enAvant === 'noter'
                  ? router.push({ pathname: '/shipment/[id]/rate', params: { id: envoi.id } })
                  : router.push({ pathname: '/shipment/[id]', params: { id: envoi.id } })
              }
              style={({ pressed }) => [
                styles.bouton,
                { borderColor: Brand.mango, opacity: pressed ? 0.7 : 1 },
              ]}>
              <ThemedText type="smallBold">{t(`actions.${enAvant}`)}</ThemedText>
            </Pressable>
          </View>
        )}
      </View>
      {/* Le chevron est à la rangée, une seule fois — avant, il n'apparaissait
          qu'à côté du bouton d'action, donc les rangées sans action n'annonçaient
          pas qu'elles menaient quelque part. */}
      <Icone nom="chevron-avant" taille="petite" couleur={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rangee: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  pressee: { opacity: 0.6 },
  corps: { flex: 1, gap: Spacing.one },
  enTete: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  route: { flex: 1 },
  badge: { paddingHorizontal: Spacing.two, paddingVertical: 2, borderRadius: 999 },
  actions: { flexDirection: 'row', alignItems: 'center', marginTop: Spacing.one },
  bouton: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: 6,
  },
});
