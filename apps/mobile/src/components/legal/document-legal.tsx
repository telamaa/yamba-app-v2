/**
 * document-legal.tsx — peindre un document légal, en natif (D179 lot 3b)
 * =======================================================================
 * Le site rend ces textes avec `react-markdown` + `remark-gfm`, qui sont du
 * DOM. Le téléphone reçoit les mêmes caractères (`@packages/legal/documents`,
 * source unique) et les peint avec ses propres composants, à partir des blocs
 * rendus par l'analyseur **pur** (`@packages/legal/markdown`).
 *
 * *Deux rendus, un seul texte* — c'est la même répartition que l'autocomplétion
 * de villes (le site par la bibliothèque du navigateur, le téléphone par le
 * relais) : ce qui doit être unique est la DONNÉE, pas le chemin.
 *
 * ── CE QUI EST ADAPTÉ, ET POURQUOI ──────────────────────────────────────────
 * **Le tableau à deux colonnes devient des définitions.** Sur un téléphone,
 * deux colonnes de texte n'ont pas la largeur, et un tableau qui défile
 * horizontalement est illisible. Une paire « étiquette → valeur » empilée dit
 * exactement la même chose — c'est l'analyseur qui fait la conversion, pas ce
 * composant, afin que la règle soit éprouvable sans rendre un écran.
 *
 * ── CE QUI EST REFUSÉ EST VISIBLE EN DÉVELOPPEMENT ──────────────────────────
 * Une construction non couverte (image, bloc de code, tableau à trois colonnes)
 * remonte dans `refus`. En développement, l'écran l'AFFICHE ; en production il
 * se tait, parce qu'un membre n'a rien à faire d'un message d'outillage — mais
 * une fiche exige que les quatre documents n'en produisent AUCUN, donc le cas ne
 * doit jamais arriver à un membre.
 *
 * *Un analyseur qui ignore ce qu'il ne comprend pas fait disparaître du texte
 * juridique en silence*, et c'est le pire défaut qu'un tel module puisse avoir.
 */
import { Linking, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { blocsDuMarkdown, texteNu, type Morceau } from '@packages/legal/markdown';

/**
 * **UN LIEN EST TAPABLE, et c'est une fiche qui l'a exigé.**
 *
 * Le premier jet COLORAIT le lien avec la teinte d'accent et ne l'ouvrait pas :
 * exactement le défaut A205 que ce lot dénonce chez le site — *une porte sans
 * destination n'est pas une porte* — commis dans le composant qui le corrige.
 *
 * La fiche « aucun caractère du document n'est perdu » l'a trouvé toute seule :
 * l'URL du seul lien des quatre documents (celle de la CNIL) n'apparaissait
 * nulle part dans le rendu, parce que rien ne s'en servait.
 */
function Ligne({ morceaux }: { morceaux: readonly Morceau[] }) {
  return (
    <>
      {morceaux.map((m, i) => (
        <ThemedText
          key={`${i}-${m.texte.slice(0, 8)}`}
          type={m.gras === true ? 'smallBold' : m.code === true ? 'code' : 'small'}
          // `tint` est la couleur que le design system réserve à ce qui se
          // touche : elle n'est posée que là où il y a VRAIMENT un geste.
          themeColor={m.lien !== undefined ? 'tint' : undefined}
          {...(m.lien !== undefined
            ? {
                accessibilityRole: 'link' as const,
                accessibilityHint: m.lien,
                onPress: () => void Linking.openURL(m.lien as string),
              }
            : {})}>
          {m.texte}
        </ThemedText>
      ))}
    </>
  );
}

export function DocumentLegal({ markdown }: { markdown: string }) {
  const { blocs, refus } = blocsDuMarkdown(markdown);
  // Le filet d'une citation vient du THÈME : un littéral ne suivrait ni le
  // clair ni le sombre, et `favorites.tsx` en porte déjà un (`#94A3B8`) qu'il
  // ne faut pas recopier.
  const theme = useTheme();

  return (
    <View style={styles.document}>
      {blocs.map((bloc, index) => {
        if (bloc.type === 'titre') {
          return (
            <ThemedText
              key={index}
              type={bloc.niveau === 2 ? 'subtitle' : 'smallBold'}
              style={bloc.niveau === 2 ? styles.titre2 : styles.titre3}
              // Un titre est annoncé comme tel : un lecteur d'écran navigue par
              // en-têtes, et un document de 5 000 caractères sans structure est
              // un document qu'on ne peut pas parcourir.
              accessibilityRole="header">
              {texteNu(bloc.morceaux)}
            </ThemedText>
          );
        }
        if (bloc.type === 'liste') {
          return (
            <View key={index} style={styles.liste}>
              {bloc.items.map((item, i) => (
                <View key={i} style={styles.item}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {'•'}
                  </ThemedText>
                  <View style={styles.itemTexte}>
                    <ThemedText type="small">
                      <Ligne morceaux={item} />
                    </ThemedText>
                  </View>
                </View>
              ))}
            </View>
          );
        }
        if (bloc.type === 'citation') {
          return (
            <View
              key={index}
              style={[styles.citation, { borderLeftColor: theme.backgroundSelected }]}>
              <ThemedText type="small" themeColor="textSecondary">
                <Ligne morceaux={bloc.morceaux} />
              </ThemedText>
            </View>
          );
        }
        if (bloc.type === 'definitions') {
          return (
            <View key={index} style={styles.definitions}>
              {bloc.lignes.map(([etiquette, valeur], i) => (
                <View key={i} style={styles.definition}>
                  <ThemedText type="smallBold">{etiquette}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {valeur}
                  </ThemedText>
                </View>
              ))}
            </View>
          );
        }
        return (
          <ThemedText key={index} type="small" style={styles.paragraphe}>
            <Ligne morceaux={bloc.morceaux} />
          </ThemedText>
        );
      })}

      {__DEV__ && refus.length > 0 ? (
        <View style={[styles.citation, { borderLeftColor: theme.backgroundSelected }]}>
          <ThemedText type="code" themeColor="textSecondary">
            {`[markdown] ${refus.length} construction(s) non couverte(s) : ${refus
              .map((r) => `l.${r.ligne} ${r.motif}`)
              .join(', ')}`}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  document: { gap: Spacing.three, paddingHorizontal: Spacing.four },
  titre2: { paddingTop: Spacing.three },
  titre3: { paddingTop: Spacing.two },
  paragraphe: { lineHeight: 21 },
  liste: { gap: Spacing.one },
  item: { flexDirection: 'row', gap: Spacing.two },
  itemTexte: { flex: 1 },
  citation: {
    borderLeftWidth: 2,
    // La couleur vient du THÈME, posée à l'usage : un littéral ne suivrait ni
    // le clair ni le sombre.
    paddingLeft: Spacing.three,
    paddingVertical: Spacing.one,
  },
  definitions: { gap: Spacing.two },
  definition: { gap: 2 },
});
