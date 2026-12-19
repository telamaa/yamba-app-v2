/**
 * formulaire-de-rib.tsx — LE RIB SE CHANGE DANS YAMBA (R77.9).
 * ==============================================================
 * **Demandé trois fois, après deux refus argumentés de ma part.** L'arbitrage
 * est pris ; ce formulaire l'exécute par la voie la plus sûre qui existe.
 *
 * ── CE QUI EST GARANTI, ET CE QUI NE L'EST PAS ─────────────────────────────
 * ✅ **L'IBAN ne traverse jamais les serveurs de Yamba** : le SDK natif de
 *    Stripe le tokenise **sur l'appareil** (`lib/rib-tokenise.ts`), et le
 *    serveur ne reçoit qu'un jeton à usage unique.
 * ✅ Il n'est **jamais journalisé** : aucune trace, pas même en développement.
 * ✅ L'état est **effacé dès l'enregistrement** — rien ne survit à l'écran.
 *
 * ⚠️ **Ce qui reste vrai** : entre la frappe et la tokenisation, l'IBAN vit
 * dans l'état de l'application. Stripe publie une vue NATIVE pour les cartes
 * (`CardForm`), **aucune pour l'IBAN** — vérifié dans les composants du SDK
 * installé. C'était la raison de mon refus (D373) ; il est levé, et tracé.
 *
 * ── ⛔ POURQUOI IL N'Y A PAS DE CHAMP « BIC » ──────────────────────────────
 * **Les maquettes en dessinent un, annoté « si nécessaire ». Il ne l'est
 * jamais ici, donc il n'existe pas.** La tokenisation envoie à Stripe
 * `accountNumber`, `country`, `currency`, `accountHolderName` — et rien
 * d'autre : le pays se DÉDUIT de l'IBAN (`paysDeLIban`), et l'établissement se
 * déduit du pays et du code banque. Un BIC saisi n'irait nulle part.
 *
 * > *Un contrôle qui affiche une valeur qu'il n'applique pas est pire qu'un
 * > contrôle absent* (D100, le poids du colis affiché mais jamais envoyé). Un
 * > champ qui collecte une donnée que personne ne lit est la même faute, et
 * > elle coûte plus cher sur une donnée bancaire : on demande au membre de
 * > confier quelque chose pour rien.
 *
 * Le jour où Yamba verse hors SEPA, Stripe réclamera `routingNumber` — pas un
 * BIC — et le champ naîtra avec son destinataire. **Dette nommée, pas glissée.**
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
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { RAYON_DE_BLOC } from '@/lib/gabarit-de-reglages';
import { useTheme } from '@/hooks/use-theme';
import {
  normaliserLIban, paysDeLIban, refusDeLIban, titulaireEstPlausible,
} from '@/lib/versements/iban';

export type SaisieDuRib = { titulaire: string; iban: string; pays: string };

type Mots = {
  titre: string;
  titulaire: string;
  titulairePlaceholder: string;
  iban: string;
  ibanPlaceholder: string;
  continuer: string;
  fermer: string;
  jamaisStocke: string;
  ibanInvalide: string;
  titulaireManquant: string;
};

export function FormulaireDeRib({
  occupe, mots, onEnregistreAction, onFermerAction,
}: {
  occupe: boolean;
  mots: Mots;
  /** Rend `true` si l'enregistrement a réussi — l'appelant efface alors. */
  onEnregistreAction: (saisie: SaisieDuRib) => Promise<boolean>;
  /**
   * La croix des maquettes. *Annuler ne modifie pas le compte existant* —
   * critère d'acceptation §3, et la seule sortie d'un formulaire ouvert.
   */
  onFermerAction: () => void;
}) {
  const theme = useTheme();
  const [titulaire, setTitulaire] = useState('');
  const [iban, setIban] = useState('');
  const [erreurDuTitulaire, setErreurDuTitulaire] = useState<string | null>(null);
  const [erreurDeLIban, setErreurDeLIban] = useState<string | null>(null);

  const champ = {
    backgroundColor: theme.background,
    borderColor: theme.backgroundSelected,
    color: theme.text,
  };

  const envoyer = async () => {
    const nomValide = titulaireEstPlausible(titulaire);
    const refus = refusDeLIban(iban);
    setErreurDuTitulaire(nomValide ? null : mots.titulaireManquant);
    setErreurDeLIban(refus === null ? null : mots.ibanInvalide);
    if (!nomValide || refus !== null) return;

    const pays = paysDeLIban(iban);
    if (pays === null) { setErreurDeLIban(mots.ibanInvalide); return; }

    const reussi = await onEnregistreAction({
      titulaire: titulaire.trim(),
      iban: normaliserLIban(iban),
      pays,
    });
    // ⛔ **L'état s'efface dès que c'est parti.** *Une donnée bancaire qui
    // survit à son usage est une donnée qu'on n'a pas besoin de garder.*
    if (reussi) { setTitulaire(''); setIban(''); }
  };

  return (
    <View style={[styles.formulaire, { backgroundColor: theme.backgroundElement }]}>
      {/* L'en-tête des maquettes : le titre du geste, et sa sortie. */}
      <View style={styles.entete}>
        <ThemedText type="subtitle" style={styles.titre}>{mots.titre}</ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mots.fermer}
          onPress={onFermerAction}
          style={styles.croix}>
          <Icone nom="fermer" taille="petite" couleur={theme.textSecondary} />
        </Pressable>
      </View>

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
        <TextInput
          value={iban}
          onChangeText={setIban}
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

      {/* ⛔ **La promesse est écrite SOUS le champ**, pas dans un accordéon :
          c'est à l'instant où l'on tape son IBAN qu'on veut savoir où il va. */}
      <ThemedText type="small" themeColor="textSecondary">{mots.jamaisStocke}</ThemedText>

      <BoutonPrincipal libelle={mots.continuer} onPressAction={() => void envoyer()} enCours={occupe} />
    </View>
  );
}

const styles = StyleSheet.create({
  formulaire: { borderRadius: RAYON_DE_BLOC, paddingHorizontal: 12, paddingVertical: 12, gap: Spacing.two },
  entete: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  titre: { flex: 1 },
  croix: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  champ: { gap: Spacing.half },
  saisie: {
    minHeight: 44, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three, fontSize: 16,
  },
  ibanSaisi: { fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
});
