/**
 * activity.tsx — l'onglet « Activité », CARREFOUR des deux faces (D114).
 * ========================================================================
 * Il listait des PORTES. Une porte dit où aller ; elle ne dit pas ce qu'il
 * faut faire, ni dans quel ordre. Quelqu'un qui avait un colis à confirmer,
 * une demande expirant dans deux heures et un Voyageur à noter devait
 * ouvrir trois écrans pour l'apprendre.
 *
 * Il montre donc d'abord CE QUI L'ATTEND, les deux rôles confondus et
 * ordonnés (`lib/carrefour.ts`), puis les portes, puis l'invitation à
 * publier. Et quand rien n'attend, il le DIT — « tout est à jour » est une
 * bonne nouvelle, pas un écran vide.
 *
 * ── ancien en-tête ──────────────────────────────────────────────────────
 * activity.tsx — l'onglet « Activité » (ex-« Trajets », A210).
 * ============================================================
 * Il sert les DEUX faces : les envois de l'Expéditeur, les trajets publiés
 * et les demandes reçues du Voyageur. « Trajets » ne parlait qu'à une face
 * et laissait croire à des résultats de recherche — d'où le renommage.
 *
 * Derrière la porte d'identité. La coquille montre des chiffres VRAIS (les
 * mêmes que le badge d'onglet) ; le détail est un lot à part.
 *
 * C'est aussi la PORTE UNIQUE de « Publier » depuis qu'il a quitté la barre
 * (A210 e) : le domicile du Voyageur, le seul endroit où il revient. La
 * carte dit honnêtement que le parcours arrive — elle ne renvoie NULLE PART,
 * l'app est full native (A210 b).
 *
 * ── D163 (03/12) — LA GRAMMAIRE DU SYSTÈME, ENFIN ICI ───────────────────
 * D150 1G avait fait passer **les trois listes** qu'ouvre cet écran des
 * cartes dessinées à la main aux **blocs arrondis à séparateurs en retrait**
 * (`BlocDeReglages`, la brique D149). **Cet écran-ci avait été oublié** : on
 * traversait donc deux grammaires en un geste — un carrefour dessiné à la
 * main qui ouvre des listes natives.
 *
 * DEUX blocs, et la frontière est celle du SENS : ① ce qui t'attend (des
 * gestes, urgents, qui disparaissent quand il n'y en a pas), ② les portes
 * (stables, toujours là). *Un bloc groupé dit « ces lignes vont ensemble » ;
 * mettre une urgence et une porte dans le même groupe dit le contraire.*
 *
 * L'invitation à publier RESTE une carte : c'est une proposition, pas une
 * rangée de liste — *ce qui appelle une action se distingue de ce qui se
 * parcourt.*
 *
 * Et rien d'autre ne bouge : destinations, ordre (D134 1A), compteurs à
 * partir de un (D134 1B) et règle de disparition sont INTACTS.
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTranslations } from 'use-intl';

import { Ionicons } from '@expo/vector-icons';

import { BlocDeReglages } from '@/components/reglages/bloc-de-reglages';
import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { IdentityGate } from '@/components/identity-gate';
import { HeaderActions } from '@/components/header-actions';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Brand, MaxContentWidth, ReserveBasse, Spacing } from '@/constants/theme';
import { useActivite, useTabBadges } from '@/lib/activite-context';
import type { NomDIcone } from '@/lib/icones';
import { choseQuiAttendent, teteDePile, type ChoseQuiAttend } from '@/lib/carrefour';
import { remainingLabel, remainingUntil } from '@/lib/shipment-view';
import { useSession } from '@/lib/session-context';

function ActivityContent() {
  const t = useTranslations('tabs');
  // Le décompte parle le dictionnaire de l'écran de suivi : un même délai ne
  // s'écrit pas de deux façons selon l'écran qui le montre.
  const tc = useTranslations('shipment');
  const { user } = useSession();
  const badges = useTabBadges();
  const { envois, demandes, pret } = useActivite();
  const isCarrier = user?.roles.includes('CARRIER') ?? false;

  const attendent = choseQuiAttendent(envois, demandes);
  const { visibles, reste } = teteDePile(attendent);

  /** Une ligne du carrefour : ce qu'il y a à faire, et où cela mène. */
  function Attente({ chose }: { chose: ChoseQuiAttend }) {
    const nom =
      chose.type === 'repondre' || chose.type === 'prendre' || chose.type === 'remettre'
        ? chose.demande.expediteur
        : chose.type === 'noter'
          ? chose.envoi.voyageur
          : '';
    const quelquun = nom || t('activity.waitingSomeone');
    const libelle =
      chose.type === 'repondre'
        ? t('activity.waitingRepondre', { name: quelquun })
        : chose.type === 'prendre'
          ? t('activity.waitingPrendre', { name: quelquun })
          : chose.type === 'remettre'
            ? t('activity.waitingRemettre', { name: quelquun })
            : chose.type === 'noter'
              ? t('activity.waitingNoter', { name: quelquun })
              : t('activity.waitingConfirmer');

    // Recalculé au rendu, pas à la seconde.
    const left = chose.echeance ? remainingUntil(chose.echeance, Date.now()) : null;

    const aller = () => {
      if (chose.type === 'repondre')
        router.push({ pathname: '/deal/[id]', params: { id: chose.id } });
      // La prise en charge mène à l'INSPECTION, pas à la demande : le geste
      // se fait colis en main, et un écran de plus à traverser est un geste
      // de trop quand quelqu'un attend debout.
      else if (chose.type === 'prendre')
        router.push({ pathname: '/deal/[id]/pickup', params: { id: chose.id } });
      else if (chose.type === 'remettre')
        router.push({ pathname: '/deal/[id]/deliver', params: { id: chose.id } });
      else if (chose.type === 'noter')
        router.push({ pathname: '/shipment/[id]/rate', params: { id: chose.id } });
      else router.push({ pathname: '/shipment/[id]', params: { id: chose.id } });
    };

    return (
      <RangeeDeReglage
        icone={ICONE_DE_LATTENTE[chose.type] ?? 'coche-cercle-contour'}
        libelle={libelle}
        // L'échéance passe à DROITE, là où une rangée du système met sa valeur :
        // « dans 2 h » qualifie le geste, il ne le réexplique pas.
        valeur={
          left !== null
            ? t('activity.waitingIn', {
                remaining: tc(`countdown.${remainingLabel(left).key}`, remainingLabel(left).values),
              })
            : undefined
        }
        // `attire` passe l'icône au mangue : c'est le SEUL signal de l'écran, et
        // il est réservé à ce qui demande un geste (jamais aux portes).
        attire
        onPressAction={aller}
      />
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.titleRow}>
          {/* `title` et non `subtitle` : le même cran que la porte
              d'identité, pour que le nom de la page ne saute pas d'une taille
              à l'autre au moment où la session s'ouvre. */}
          <ThemedText type="title" style={styles.title}>
            {t('activity.title')}
          </ThemedText>
          <HeaderActions />
        </View>

        {/* ① CE QUI T'ATTEND. En tête, parce que c'est la seule chose de cet
            écran qui soit URGENTE — les portes, elles, ne bougent pas. La
            section DISPARAÎT quand rien n'attend : un bandeau « 0 » posé en
            permanence n'est pas un signal, et ce dépôt l'a déjà payé trois
            fois. */}
        {attendent.length > 0 ? (
          <BlocDeReglages
            titre={t('activity.waitingTitle')}
            // « et 3 autres » sous le bloc, en petit : c'est la grammaire des listes
            // groupées du système — l'explication appartient au GROUPE, pas à une rangée.
            pied={reste > 0 ? t('activity.waitingMore', { count: reste }) : undefined}>
            {visibles.map((chose) => (
              <Attente key={`${chose.type}-${chose.id}`} chose={chose} />
            ))}
          </BlocDeReglages>
        ) : (
          pret && (
            <ThemedText type="small" themeColor="textSecondary">
              {t('activity.nothingWaiting')}
            </ThemedText>
          )
        )}

        <BlocDeReglages titre={t('activity.doorsTitle')}>

        {/* D134 1A — L'ORDRE DU WEB : trajets, demandes, envois. Le membre qui
            passe d'un écran à l'autre ne doit pas réapprendre où regarder.
            La porte « Demandes reçues » n'a pas de jumelle sur le site (où
            elle est une BANDE dans le module trajets, A44) : elle reste,
            parce que D113 l'a ouverte pour une raison qui tient — un
            compteur qui ne menait nulle part, sur des demandes qui meurent
            en 24 h.

            D134 1B — UN COMPTEUR À ZÉRO NE S'AFFICHE PAS. L'écran disait
            QUATRE fois qu'il n'y avait rien : la phrase d'état en haut, puis
            trois compteurs toujours présents — donc trois non-signaux (« un
            signal toujours là n'est pas un signal », D100/D101). La porte
            reste ouverte, le nombre n'apparaît qu'à partir de un. */}
        {/* D134 1A — l'ordre du web : trajets, demandes, envois. `Children.toArray`
            de la brique écarte les rangées conditionnelles, donc un compte sans rôle
            Voyageur ne laisse aucun séparateur fantôme derrière lui. */}
        {isCarrier && (
          <RangeeDeReglage
            icone="calendrier"
            libelle={t('activity.myTrips')}
            valeur={
              badges.draftTrips > 0 ? t('activity.draftTrips', { count: badges.draftTrips }) : undefined
            }
            onPressAction={() => router.push('/trips/mine')}
          />
        )}
        {isCarrier && (
          <RangeeDeReglage
            icone="message"
            libelle={t('activity.myDeals')}
            valeur={
              badges.pendingDeals > 0
                ? t('activity.pendingDeals', { count: badges.pendingDeals })
                : undefined
            }
            onPressAction={() => router.push('/deals/mine')}
          />
        )}

        {/* D112 — LA FACE EXPÉDITEUR, qui n'existait pas. `isCarrier &&`
            masquait les seuls compteurs de l'écran : un compte sans rôle
            Voyageur ne voyait qu'une phrase d'attente et une invitation à
            devenir Voyageur, sur l'onglet censé servir « les deux faces ».
            Cette porte est ouverte à TOUT LE MONDE — tout compte peut
            envoyer, et c'est par ici qu'on retrouve le suivi d'un colis. */}
        <RangeeDeReglage
          icone="colis"
          libelle={t('activity.myShipments')}
          valeur={
            badges.shipmentsToHandle > 0
              ? t('activity.shipmentsToHandle', { count: badges.shipmentsToHandle })
              : undefined
          }
          onPressAction={() => router.push('/shipments/mine')}
        />
        </BlocDeReglages>

        {/* La porte de « Publier ». Le bouton est né AVEC le formulaire, et
            actif du premier jour — c'est ce que cette carte promettait depuis
            le lot « onglets » : « le bouton naîtra avec le formulaire ». La
            ligne « arrive dans un prochain lot » a disparu le même jour : une
            coquille honnête cesse de l'être le jour où elle ment. */}
        <ThemedView type="backgroundElement" style={styles.publishCard}>
          <View style={[styles.publishIcon, { backgroundColor: 'rgba(255,153,0,0.16)' }]}>
            <Ionicons name="airplane-outline" size={22} color={Brand.mango} />
          </View>
          <ThemedText type="smallBold">{t('activity.publishTitle')}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('activity.publishBody')}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/publish-trip')}
            style={({ pressed }) => [styles.publishCta, { opacity: pressed ? 0.85 : 1 }]}>
            <ThemedText type="smallBold" style={styles.publishCtaLabel}>
              {t('activity.publishCta')}
            </ThemedText>
          </Pressable>
        </ThemedView>
      </SafeAreaView>
    </ThemedView>
  );
}

/**
 * D143 — **une icône se nomme par ce qu'elle VEUT DIRE**, jamais par un glyphe
 * d'Apple ou de Google. La table est ici, en un seul endroit : un sixième type
 * d'attente ajouté à `carrefour.ts` et oublié ici retombe sur la coche de
 * confirmation, jamais sur une case vide.
 */
const ICONE_DE_LATTENTE: Partial<Record<ChoseQuiAttend['type'], NomDIcone>> = {
  repondre: 'message',
  prendre: 'colis',
  remettre: 'echanger',
  noter: 'etoile',
};

export default function ActivityScreen() {
  return (
    <IdentityGate destination="activity">
      <ActivityContent />
    </IdentityGate>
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
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
    // La barre d'onglets FLOTTE au-dessus du contenu (D88) : cet écran ne
    // défile pas, c'est donc ici qu'il lui réserve sa place — sans quoi son
    // bas se centrerait SOUS la pilule.
    paddingBottom: ReserveBasse,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  title: {
    flexShrink: 1,
    paddingTop: Spacing.two,
  },
  publishCta: {
    backgroundColor: Brand.mango,
    borderRadius: 12,
    paddingHorizontal: Spacing.four,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  publishCtaLabel: {
    color: '#1A1A1A',
    fontSize: 15,
  },
  publishCard: {
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
  },
  publishIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
