/**
 * use-animations-reduites.ts — « Réduire les animations », un seul domicile (D152)
 * ================================================================================
 * Ce hook **ne décide de rien** : il LIT le réglage du système et rend son état.
 * La décision vit dans `lib/moment-de-reussite.ts`, pur et éprouvé — c'est la
 * forme de D110 : *une source de vérité que l'on n'importe pas est un
 * commentaire.*
 *
 * ── POURQUOI IL EXISTE ──────────────────────────────────────────────────────
 * Ce motif était écrit **DANS `welcome.tsx`** : lecture asynchrone, garde-fou de
 * démontage, `catch` qui conserve le défaut. Correct, et prisonnier d'un écran —
 * exactement le défaut de D93 et D110. D152 lui donne un second consommateur
 * (l'écran de fin de publication), donc il sort.
 *
 * ── TROIS DÉTAILS QUI NE SE LISENT PAS ──────────────────────────────────────
 *
 * **① `null` TANT QU'ON NE SAIT PAS.** La lecture est asynchrone : rendre
 * `false` par défaut ferait animer pendant une image un écran dont le membre a
 * demandé le calme. `null` dit « pas encore », et `devraitAnimer` en fait « on
 * n'anime pas ».
 *
 * **② LE GARDE-FOU DE DÉMONTAGE.** Une promesse qui se résout après le démontage
 * appellerait `setState` sur un composant parti.
 *
 * **③ LE `catch` EST SILENCIEUX, ET C'EST UNE DÉCISION.** Un réglage
 * d'accessibilité qu'on n'arrive pas à lire ne doit pas casser un écran : on
 * garde `null`, donc on n'anime pas. *Dans le doute, l'option qui reste juste si
 * la réponse est l'inverse.*
 *
 * **④ ON ÉCOUTE LE CHANGEMENT.** Le membre peut activer le réglage pendant que
 * l'app tourne — iOS comme Android émettent `reduceMotionChanged`. Sans cet
 * abonnement, l'app ne l'apprendrait qu'au prochain montage de l'écran.
 */
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useAnimationsReduites(): boolean | null {
  const [reduites, setReduites] = useState<boolean | null>(null);

  useEffect(() => {
    let monte = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then((valeur) => {
        if (monte) setReduites(valeur);
      })
      .catch(() => {
        /* Réglage illisible : on reste à `null`, donc on n'anime pas. */
      });

    const abonnement = AccessibilityInfo.addEventListener('reduceMotionChanged', (valeur) => {
      if (monte) setReduites(valeur);
    });

    return () => {
      monte = false;
      abonnement.remove();
    };
  }, []);

  return reduites;
}
