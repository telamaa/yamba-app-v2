/**
 * ecran-de-verrou.tsx — ce que l'on voit quand Yamba est verrouillé (D154)
 * ========================================================================
 * Posé APRÈS la pile dans `_layout.tsx`, comme `LaunchGate` : un calque opaque
 * qui peint par-dessus tout, **barre d'onglets comprise**. Masquer le contenu
 * en gardant la barre laisserait lire les pastilles de notification — c'est-à-
 * dire une partie de ce que le verrou protège.
 *
 * ── LE GESTE PART TOUT SEUL, UNE SEULE FOIS ─────────────────────────────────
 * Le membre vient d'ouvrir son app : lui faire appuyer sur « Déverrouiller »
 * avant de montrer Face ID ajoute un geste à une intention déjà exprimée.
 * L'invite part donc à l'apparition — **une fois**, et jamais en boucle : un
 * refus suivi d'un nouvel appel automatique serait un harcèlement dont on ne
 * sort pas, et sur Android un enchaînement d'invites mène au verrouillage
 * système (`lockout`).
 *
 * ── TROIS SORTIES, ET LA TROISIÈME EXISTE TOUJOURS ──────────────────────────
 * ① le geste réussit ;
 * ② on réessaie (sauf après un `lockout` : le système, pas nous, a dit stop) ;
 * ③ **« Me connecter autrement »** — on désarme le verrou et on referme la
 *    session, donc le mot de passe ou le code e-mail (D96, D97) rouvrent la
 *    porte. *Le repli doit toujours exister, sinon un capteur en panne vaut une
 *    perte de compte.* C'est aussi la seule sortie quand la biométrie de
 *    l'appareil a changé : la sentinelle n'existe plus, rien ne peut la lire.
 */
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { Brand, MaxContentWidth, Spacing } from '@/constants/theme';
import { Font } from '@/constants/typography';
import { useInviteColors } from '@/components/invite-kit';
import type { NomDIcone } from '@/lib/icones';
import { ICONE_DU_GENRE, peutReessayer } from '@/lib/verrou-biometrique';
import { useSession } from '@/lib/session-context';
import { useVerrou, type IssueDeDeverrouillage } from '@/lib/verrou-context';

export function EcranDeVerrou() {
  const { verrouille, genre, ouvrir, abandonner } = useVerrou();
  const { signOut } = useSession();
  const t = useTranslations('tabs');
  const c = useInviteColors();

  const [issue, setIssue] = useState<IssueDeDeverrouillage | null>(null);
  const [enCours, setEnCours] = useState(false);
  /** Le geste automatique n'a lieu qu'UNE fois par verrouillage (voir l'en-tête). */
  const dejaTente = useRef(false);

  const tenter = useCallback(async () => {
    if (enCours) return;
    setEnCours(true);
    const resultat = await ouvrir(t('verrou.invite'));
    setIssue(resultat);
    setEnCours(false);
  }, [enCours, ouvrir, t]);

  useEffect(() => {
    if (!verrouille) {
      // Rearmé pour le PROCHAIN verrouillage, et l'ardoise des messages est
      // effacée : un « Essaie encore » survivant au déverrouillage s'afficherait
      // au retour suivant sans qu'il se soit rien passé.
      dejaTente.current = false;
      setIssue(null);
      return;
    }
    if (dejaTente.current) return;
    dejaTente.current = true;
    void tenter();
    // `tenter` change à chaque rendu (il dépend de `enCours`) : l'inclure
    // relancerait l'invite en boucle. Le garde `dejaTente` est ce qui tient la
    // promesse « une seule fois », pas la liste de dépendances.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verrouille]);

  const sortir = useCallback(async () => {
    // **Désarmer AVANT de déconnecter** : sinon la sentinelle survit à la
    // session et le visiteur suivant trouve un verrou armé pour un compte qui
    // n'est plus là.
    await abandonner();
    await signOut();
    router.replace('/login');
  }, [abandonner, signOut]);

  if (!verrouille) return null;

  const invalide = issue === 'invalide';
  const bloque = issue === 'bloque';
  const corps =
    issue === null
      ? t('verrou.corps')
      : invalide
        ? t('verrou.invalide')
        : bloque
          ? t('verrou.bloque')
          : issue === 'indisponible'
            ? t('verrou.indisponible')
            : t('verrou.reessaie');

  return (
    <View
      style={[styles.calque, { backgroundColor: c.background }]}
      /* VoiceOver et TalkBack ne doivent pas lire l'écran du dessous : il est
         masqué visuellement, il doit l'être aussi à la voix. */
      accessibilityViewIsModal
      importantForAccessibility="yes">
      <SafeAreaView style={styles.zone} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.bloc}>
          {/* `as NomDIcone` est un RÉTRÉCISSEMENT justifié par une fiche :
              `verrou-biometrique.spec.ts` prouve que les quatre valeurs de
              `ICONE_DU_GENRE` sont dans le catalogue. La table reste typée
              `string` dans le fichier pur, qui n'importe rien (frontière A223). */}
          <Icone nom={ICONE_DU_GENRE[genre] as NomDIcone} taille="grande" couleur={Brand.mango} />

          <ThemedText type="title" style={styles.titre}>
            {t('verrou.titre')}
          </ThemedText>
          <ThemedText type="default" style={[styles.corps, { color: c.headline }]}>
            {corps}
          </ThemedText>

          <View style={styles.gestes}>
            {/* Après un `lockout`, le système a dit stop : proposer « réessayer »
                ferait appuyer sur un bouton qui ne peut pas marcher. */}
            {!invalide && peutReessayer(issue ?? 'echoue') && (
              <Pressable
                onPress={() => void tenter()}
                disabled={enCours}
                accessibilityRole="button"
                accessibilityState={{ disabled: enCours }}
                style={({ pressed }) => [styles.cta, styles.ctaPrincipal, pressed && styles.presse]}>
                <ThemedText numberOfLines={1} style={[styles.ctaLibelle, { color: c.onMango }]}>
                  {t('verrou.deverrouiller')}
                </ThemedText>
              </Pressable>
            )}

            <Pressable
              onPress={() => void sortir()}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.cta,
                { borderWidth: 1, borderColor: c.hairline },
                pressed && styles.presse,
              ]}>
              <ThemedText numberOfLines={1} style={[styles.ctaLibelle, { color: c.headline }]}>
                {t('verrou.autrement')}
              </ThemedText>
            </Pressable>
          </View>
        </View>
        <View style={styles.ressort} />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  /** `zIndex` au-dessus du splash (10) : le verrou est DÉJÀ en place quand le
   *  splash se dissipe, donc l'écran ne se montre jamais en clair. */
  calque: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 20 },
  zone: { flex: 1, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' },
  // Même grammaire que la porte d'identité : le contenu EN HAUT, le vide en bas.
  bloc: { paddingHorizontal: Spacing.four, paddingTop: Spacing.five },
  titre: { marginTop: Spacing.four },
  corps: { marginTop: Spacing.two },
  gestes: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.five },
  cta: {
    borderRadius: 12,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaPrincipal: { backgroundColor: Brand.mango },
  ctaLibelle: { fontSize: 15, fontFamily: Font.bold },
  presse: { opacity: 0.75 },
  ressort: { flex: 1 },
});
