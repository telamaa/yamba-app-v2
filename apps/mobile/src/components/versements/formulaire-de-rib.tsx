/**
 * formulaire-de-rib.tsx — LE RIB SE CHANGE DANS YAMBA (R77.9, R78.1).
 * =====================================================================
 * **Demandé trois fois, après deux refus argumentés de ma part.** L'arbitrage
 * est pris ; ce formulaire l'exécute par la voie la plus sûre qui existe.
 *
 * ── CE QUI EST GARANTI, ET CE QUI NE L'EST PAS ─────────────────────────────
 * ✅ **L'IBAN ne traverse jamais les serveurs de Yamba** : le SDK natif de
 *    Stripe le tokenise **sur l'appareil** (`lib/rib-tokenise.ts`), et le
 *    serveur ne reçoit qu'un jeton à usage unique.
 * ✅ **Le PDF non plus** : il est lu en mémoire par `extraction-du-rib`, qui
 *    est pur, et rien n'en sort. *Ce qu'on ne transporte pas ne fuit pas.*
 * ✅ L'état est **effacé dès l'enregistrement** — rien ne survit à l'écran.
 *
 * ⚠️ **Ce qui reste vrai** : entre la frappe et la tokenisation, l'IBAN vit
 * dans l'état de l'application. C'était la raison de mon refus (D373) ; il est
 * levé par décision de l'utilisateur, et tracé.
 *
 * ── ⛔ POURQUOI IL N'Y A PAS DE CHAMP « BIC » À SAISIR ─────────────────────
 * La tokenisation envoie `accountNumber`, `country`, `currency`,
 * `accountHolderName` — et rien d'autre : le pays se DÉDUIT de l'IBAN. Un BIC
 * saisi n'irait nulle part. *Un contrôle qui affiche une valeur qu'il
 * n'applique pas est pire qu'un contrôle absent* (D100).
 *
 * **Il est en revanche AFFICHÉ quand un PDF en contient un**, en lecture
 * seule, sous « lu dans ton document » : là, il ne collecte rien — il aide à
 * reconnaître qu'on a bien lu le bon relevé. *Montrer ce qu'on a compris n'est
 * pas demander une donnée.*
 *
 * ── TROIS DÉTAILS DE SAISIE QUI COMPTENT ───────────────────────────────────
 * ① `autoComplete="off"` et `autoCorrect={false}` : un IBAN ne se corrige pas
 *    tout seul, et on ne l'offre pas au dictionnaire du clavier ;
 * ② `autoCapitalize="characters"` sur l'IBAN : il s'écrit en capitales, et le
 *    membre n'a pas à y penser ;
 * ③ l'erreur s'affiche **sous le champ** concerné, jamais en haut de page —
 *    *une erreur loin de sa cause oblige à chercher.*
 */
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { RAYON_DE_BLOC } from '@/lib/gabarit-de-reglages';
import { useTheme } from '@/hooks/use-theme';
import { choisirUnRibPdf, lImportDeRibEstPossible } from '@/lib/choisir-un-rib-pdf';
import {
  grouperLIban, normaliserLIban, paysDeLIban, refusDeLIban, titulaireEstPlausible,
} from '@/lib/versements/iban';
import type { RefusDIban } from '@/lib/versements/iban';

export type SaisieDuRib = { titulaire: string; iban: string; pays: string };

export type MotsDuRib = {
  titre: string;
  fermer: string;
  ongletManuel: string;
  ongletPdf: string;
  choisirPdf: string;
  extraites: string;
  rienLu: string;
  /** Le BIC vit DANS ce composant : l'écran fournit la phrase, pas la valeur. */
  bicLu: (bic: string) => string;
  retirerLeFichier: string;
  refusDuPdf: (cle: 'type' | 'taille' | 'lecture' | 'indisponible') => string;
  titulaire: string;
  titulairePlaceholder: string;
  iban: string;
  ibanPlaceholder: string;
  continuer: string;
  /**
   * ⛔ **UN MESSAGE PAR MOTIF, et c'est tout l'objet de R78.7.** La règle
   * distingue quatre refus depuis R77.9 ; l'écran les écrasait en un seul
   * — *« cet IBAN ne semble pas valide » n'est pas un diagnostic, c'est un
   * haussement d'épaules.* Celui qui a tapé 24 caractères au lieu de 27 doit
   * l'apprendre de l'écran, pas en comptant.
   */
  refusDeLIban: (refus: RefusDIban, saisi: string) => string;
  titulaireManquant: string;
};

type Onglet = 'manuel' | 'pdf';

export function FormulaireDeRib({
  occupe, mots, onEnregistreAction, onFermerAction,
}: {
  occupe: boolean;
  mots: MotsDuRib;
  /** Rend `true` quand la saisie peut être effacée — pas « c'est enregistré ». */
  onEnregistreAction: (saisie: SaisieDuRib) => Promise<boolean>;
  /**
   * La croix des maquettes. *Annuler ne modifie pas le compte existant* —
   * critère d'acceptation §3, et la seule sortie d'un formulaire ouvert.
   */
  onFermerAction: () => void;
}) {
  const theme = useTheme();
  const [onglet, setOnglet] = useState<Onglet>('manuel');
  const [titulaire, setTitulaire] = useState('');
  const [iban, setIban] = useState('');
  const [erreurDuTitulaire, setErreurDuTitulaire] = useState<string | null>(null);
  const [erreurDeLIban, setErreurDeLIban] = useState<string | null>(null);
  const [fichier, setFichier] = useState<string | null>(null);
  const [bicLu, setBicLu] = useState<string | null>(null);
  const [refusDuPdf, setRefusDuPdf] = useState<string | null>(null);
  const [lecture, setLecture] = useState(false);

  const champ = {
    backgroundColor: theme.background,
    borderColor: theme.backgroundSelected,
    color: theme.text,
  };

  /**
   * ⛔ **CHANGER D'ONGLET NE JETTE PAS CE QUI A ÉTÉ LU.** Le membre qui importe
   * un PDF puis passe en saisie manuelle pour corriger une lettre retrouve ses
   * champs remplis : *un onglet est une façon d'ENTRER une donnée, pas un
   * endroit où elle vit.*
   */
  const choisirLeFichier = async () => {
    setRefusDuPdf(null);
    setLecture(true);
    const issue = await choisirUnRibPdf();
    setLecture(false);
    if (!issue.ok) {
      // ⛔ `annule` n'est pas une erreur : c'est un geste. L'écran se tait.
      if (issue.cle !== 'annule') setRefusDuPdf(mots.refusDuPdf(issue.cle));
      return;
    }
    setFichier(issue.nom);
    setBicLu(issue.extrait.bic);
    if (issue.extrait.titulaire !== null) setTitulaire(issue.extrait.titulaire);
    if (issue.extrait.iban !== null) setIban(issue.extrait.iban);
    // Rien de lu : on le DIT, au lieu de laisser trois champs vides sans raison.
    if (issue.extrait.titulaire === null && issue.extrait.iban === null) setRefusDuPdf(mots.rienLu);
  };

  const retirerLeFichier = () => {
    setFichier(null);
    setBicLu(null);
    setRefusDuPdf(null);
  };

  const envoyer = async () => {
    const nomValide = titulaireEstPlausible(titulaire);
    const refus = refusDeLIban(iban);
    setErreurDuTitulaire(nomValide ? null : mots.titulaireManquant);
    setErreurDeLIban(refus === null ? null : mots.refusDeLIban(refus, iban));
    if (!nomValide || refus !== null) return;

    const pays = paysDeLIban(iban);
    if (pays === null) { setErreurDeLIban(mots.refusDeLIban('forme', iban)); return; }

    const reussi = await onEnregistreAction({
      titulaire: titulaire.trim(),
      iban: normaliserLIban(iban),
      pays,
    });
    // ⛔ **L'état s'efface dès que c'est parti.** *Une donnée bancaire qui
    // survit à son usage est une donnée qu'on n'a pas besoin de garder.*
    if (reussi) { setTitulaire(''); setIban(''); retirerLeFichier(); }
  };

  /** Les champs, partagés : remplis à la main ou par le document. */
  const champs = (
    <>
      <View style={styles.champ}>
        <ThemedText type="small" themeColor="textSecondary">{mots.titulaire}</ThemedText>
        <TextInput
          value={titulaire}
          onChangeText={setTitulaire}
          placeholder={mots.titulairePlaceholder}
          placeholderTextColor={theme.textSecondary}
          autoComplete="off"
          autoCorrect={false}
          accessibilityLabel={mots.titulaire}
          style={[styles.saisie, champ]}
        />
        {erreurDuTitulaire !== null ? (
          <ThemedText type="small" style={{ color: theme.refus }}>{erreurDuTitulaire}</ThemedText>
        ) : null}
      </View>

      <View style={styles.champ}>
        <ThemedText type="small" themeColor="textSecondary">{mots.iban}</ThemedText>
        {/* ⛔ R78.7 — l'IBAN est groupé par quatre à la frappe : *vingt-sept
            caractères d'un seul tenant ne se vérifient pas à l'œil.* La valeur
            stockée reste la saisie telle quelle ; c'est `normaliserLIban` qui
            tranche au moment d'envoyer.

            ⚠️ Et le commentaire est ICI, pas entre deux attributs : un
            commentaire de bloc dans une liste d'attributs JSX donne `TS1003`
            — **troisième fois dans la même journée.** Celui-ci en portait la
            syntaxe en exemple, et **il se terminait donc lui-même** : on ne
            cite pas une fin de commentaire à l'intérieur d'un commentaire. */}
        <TextInput
          value={iban}
          onChangeText={(v) => setIban(grouperLIban(v))}
          placeholder={mots.ibanPlaceholder}
          placeholderTextColor={theme.textSecondary}
          autoComplete="off"
          autoCorrect={false}
          autoCapitalize="characters"
          accessibilityLabel={mots.iban}
          style={[styles.saisie, styles.ibanSaisi, champ]}
        />
        {erreurDeLIban !== null ? (
          <ThemedText type="small" style={{ color: theme.refus }}>{erreurDeLIban}</ThemedText>
        ) : null}
      </View>
    </>
  );

  return (
    <View style={[styles.formulaire, { backgroundColor: theme.backgroundElement }]}>
      {/* L'en-tête des maquettes : le titre du geste, et sa sortie. */}
      <View style={styles.entete}>
        {/* R78.3 — `smallBold`, comme tout en-tête de carte de cet écran :
            *deux titres de même rang se lisent à la même taille.* Il était en
            `subtitle` (20 pt), c'est-à-dire plus gros que « Mon compte
            bancaire » juste au-dessus de lui. */}
        <ThemedText type="smallBold" style={styles.titre}>{mots.titre}</ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mots.fermer}
          onPress={onFermerAction}
          style={styles.croix}>
          <Icone nom="fermer" taille="petite" couleur={theme.textSecondary} />
        </Pressable>
      </View>

      {/**
        * ⛔ **LE SÉLECTEUR N'APPARAÎT QUE SI LES DEUX VOIES EXISTENT.** Sans le
        * module de sélection de fichiers, un onglet « Importer un PDF » serait
        * *un contrôle qui affirme ce que le produit ne fait pas* (D100) — et
        * c'est exactement la faute pour laquelle R77.10 avait refusé de le
        * dessiner. Ici il disparaît, et la saisie manuelle reste entière.
        */}
      {lImportDeRibEstPossible() ? (
        <View style={[styles.onglets, { borderColor: theme.backgroundSelected }]}>
          {(['manuel', 'pdf'] as const).map((cle) => {
            const actif = onglet === cle;
            return (
              <Pressable
                key={cle}
                accessibilityRole="tab"
                accessibilityState={{ selected: actif }}
                onPress={() => setOnglet(cle)}
                style={[
                  styles.onglet,
                  actif ? { backgroundColor: theme.backgroundSelected } : null,
                ]}>
                <Icone
                  nom={cle === 'manuel' ? 'crayon' : 'document'}
                  taille="dansLeTexte"
                  couleur={actif ? theme.tint : theme.textSecondary}
                />
                <ThemedText
                  type="small"
                  style={{ color: actif ? theme.tint : theme.textSecondary }}>
                  {cle === 'manuel' ? mots.ongletManuel : mots.ongletPdf}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {onglet === 'pdf' && fichier === null ? (
        /* La zone d'appel des maquettes : un cadre en pointillé, un verbe. */
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mots.choisirPdf}
          accessibilityState={{ busy: lecture }}
          disabled={lecture}
          onPress={() => void choisirLeFichier()}
          style={[styles.zone, { borderColor: theme.backgroundSelected }]}>
          {lecture ? (
            <ActivityIndicator color={theme.tint} />
          ) : (
            <Icone nom="document" taille="moyenne" couleur={theme.tint} />
          )}
          {/* ⛔ **R78.4 — LA LIGNE D'AIDE A ÉTÉ RETIRÉE.** Elle disait « Ton
              relevé d'identité bancaire, en PDF. Il reste sur ton téléphone. »
              — une explication sous un verbe qui se suffit. *Un bouton qui dit
              « Choisir un fichier PDF » n'a pas besoin qu'on lui explique ce
              qu'est un PDF.*

              ℹ️ La promesse de confidentialité, elle, est portée par
              « Informations et sécurité » : *« ton IBAN ne passe jamais par
              les serveurs de Yamba »* — et le contenu d'un relevé, c'est
              l'IBAN. */}
          <ThemedText type="smallBold">{mots.choisirPdf}</ThemedText>
        </Pressable>
      ) : null}

      {onglet === 'pdf' && fichier !== null ? (
        <>
          <View style={styles.fichier}>
            <Icone nom="document" taille="petite" couleur={theme.tint} />
            <ThemedText type="smallBold" style={styles.nomDuFichier} numberOfLines={1}>
              {fichier}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mots.retirerLeFichier}
              onPress={retirerLeFichier}
              hitSlop={12}>
              <Icone nom="fermer" taille="petite" couleur={theme.textSecondary} />
            </Pressable>
          </View>
          {/* ⛔ **« à vérifier », et ce n'est pas une politesse.** Un relevé
              scanné ne rend rien ; un relevé exotique rend parfois le mauvais
              nom. *Le membre valide, toujours* — c'est la condition qui rend
              l'extraction acceptable. */}
          <ThemedText type="micro" themeColor="textSecondary">{mots.extraites}</ThemedText>
        </>
      ) : null}

      {refusDuPdf !== null ? (
        <ThemedText type="small" style={{ color: theme.refus }} accessibilityRole="alert">
          {refusDuPdf}
        </ThemedText>
      ) : null}

      {onglet === 'manuel' || fichier !== null ? champs : null}

      {/* ⛔ Le BIC n'est pas un CHAMP : il est AFFICHÉ, en lecture seule, parce
          qu'il aide à reconnaître le bon relevé. *Montrer ce qu'on a compris
          n'est pas demander une donnée* — et rien ne l'envoie. */}
      {bicLu !== null ? (
        <ThemedText type="micro" themeColor="textSecondary">{mots.bicLu(bicLu)}</ThemedText>
      ) : null}

      {onglet === 'manuel' || fichier !== null ? (
        <>
          {/* ⛔ **LA PROMESSE A QUITTÉ CE FORMULAIRE** (R78.3). Elle y était
              écrite sous les champs — *« c'est à l'instant où l'on confie son
              IBAN qu'on veut savoir où il va »*, disais-je. La recette a
              tranché : quatre lignes de rassurance au-dessus du bouton, sur un
              écran dont elle reproche le trop-plein depuis treize tours.

              ⚠️ **Elle n'est pas supprimée du produit** : « Informations et
              sécurité » la porte (`compteBancaire.pourquoiStripeTexte`), et une
              garde du dépôt l'y exige dans les deux langues
              (`le-rib-reste-chez-stripe`). *Une promesse qu'on déplace reste
              une promesse ; une promesse qu'on efface devient un silence.* */}
          <BoutonPrincipal libelle={mots.continuer} onPressAction={() => void envoyer()} enCours={occupe} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  formulaire: { borderRadius: RAYON_DE_BLOC, paddingHorizontal: 12, paddingVertical: 12, gap: Spacing.two },
  entete: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  titre: { flex: 1 },
  croix: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  /** Le sélecteur des maquettes : un cadre, deux moitiés, l'active éclaircie. */
  onglets: {
    flexDirection: 'row',
    borderRadius: RAYON_DE_BLOC,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  onglet: {
    flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: Spacing.one,
  },
  zone: {
    borderRadius: RAYON_DE_BLOC, borderWidth: 1, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center', gap: Spacing.half,
    paddingVertical: Spacing.four,
  },
  fichier: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  nomDuFichier: { flex: 1 },
  champ: { gap: Spacing.half },
  saisie: {
    minHeight: 44, borderRadius: RAYON_DE_BLOC, borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three, fontSize: 16,
  },
  ibanSaisi: { fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
});
