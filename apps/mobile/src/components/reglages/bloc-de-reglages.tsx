/**
 * bloc-de-reglages.tsx — un bloc arrondi, des séparateurs EN RETRAIT (D149)
 * =========================================================================
 * Le détail qui décide si une liste « ressemble » au système : un séparateur
 * pleine largeur découpe le bloc en tranches ; **en retrait**, il laisse le bloc
 * se lire comme un tout dont les lignes se suivent.
 *
 * Son retrait n'est pas écrit, il est **dérivé** de la taille de l'icône
 * (`gabarit-de-reglages.ts`) : si l'icône grandit un jour, le séparateur suit.
 *
 * Et **la dernière rangée n'en porte pas** — sinon une ligne flotte au-dessus du
 * bord arrondi. C'est un pixel, et c'est lui qui trahit une liste dessinée.
 */
import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import {
  ESPACE_ENTRE_BLOCS,
  RAYON_DE_BLOC,
  RETRAIT_DE_SEPARATEUR,
  porteUnSeparateur,
} from '@/lib/gabarit-de-reglages';

/**
 * `pied` — LA PHRASE SOUS LE BLOC, ET C'EST LA GRAMMAIRE DU SYSTEME.
 * Les listes groupees d'iOS mettent l'explication d'un reglage SOUS son bloc,
 * en petit, hors du cadre : elle appartient au groupe, pas a une rangee. Sans
 * elle, les deux phrases que D147 doit au membre (« Automatique » suit le
 * telephone ; la langue suit le compte) n'auraient nulle part ou vivre — et
 * **une regle asymetrique que le produit n'enonce pas se lit comme un bug.**
 */
/**
 * `retrait` — OÙ COMMENCE LE SÉPARATEUR, ET POURQUOI C'EST UNE PROP (D150 1G).
 * Dans une liste de réglages, il s'aligne sur le LIBELLÉ, donc après le carré
 * d'icône : d'où le défaut, dérivé de la taille de cette icône. Une liste
 * d'Activité n'a pas d'icône de tête — son séparateur doit donc partir du bord
 * du contenu, et lui imposer un retrait de 41 px le ferait flotter au milieu
 * de rien. *Un gabarit se généralise par une prop nommée, jamais par un second
 * composant qui recopie les neuf dixièmes du premier* (D110).
 */
export function BlocDeReglages({
  titre,
  pied,
  retrait = RETRAIT_DE_SEPARATEUR,
  children,
}: {
  titre?: string;
  pied?: string;
  retrait?: number;
  children: ReactNode;
}) {
  const theme = useTheme();
  // `Children.toArray` écarte les `null` et les `false` : un bloc dont une
  // rangée est conditionnelle ne doit pas garder un séparateur fantôme pour
  // elle. C'est ce qui permet d'écrire `{peutDevenirVoyageur && <Rangee…/>}`
  // sans que le bloc compte une rangée qui n'existe pas.
  const rangees = Children.toArray(children);

  if (rangees.length === 0) return null;

  return (
    <View style={styles.espace}>
      {titre ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.titre}>
          {titre.toUpperCase()}
        </ThemedText>
      ) : null}
      <View style={[styles.bloc, { backgroundColor: theme.backgroundElement }]}>
        {rangees.map((rangee, index) => (
          <Fragment key={index}>
            {rangee}
            {porteUnSeparateur(index, rangees.length) ? (
              <View
                style={[
                  styles.separateur,
                  { marginLeft: retrait, backgroundColor: theme.backgroundSelected },
                ]}
              />
            ) : null}
          </Fragment>
        ))}
      </View>
      {pied ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.pied}>
          {pied}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  espace: { marginBottom: ESPACE_ENTRE_BLOCS },
  // Le titre de section est hors du bloc, en capitales et en petit : c'est la
  // grammaire du système, et elle dit « ce qui suit va ensemble ».
  titre: { marginBottom: 8, marginLeft: 4, letterSpacing: 0.6 },
  bloc: { borderRadius: RAYON_DE_BLOC, paddingHorizontal: 12, overflow: 'hidden' },
  separateur: { height: StyleSheet.hairlineWidth },
  // Aligne sur le titre (4 px), pas sur le bloc : le titre au-dessus et le pied
  // en dessous encadrent le groupe, et ils doivent partager la meme marge.
  pied: { marginTop: 8, marginLeft: 4, marginRight: 4 },
});
