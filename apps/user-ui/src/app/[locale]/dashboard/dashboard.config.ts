import { Bell, BellRing, Globe, Heart, HelpCircle, Home, Inbox, Landmark, MessageSquare, Package, Settings, Shield, User, UserPlus, Wallet, Zap, type LucideIcon } from "lucide-react";

export type SectionKey =
  | "home"
  | "trips"
  | "shipments"
  /**
   * D180 lot 4a — **« Demandes reçues », la troisième porte du groupe
   * « Activité ».** D169 l'avait NOMMÉE comme un écart web/mobile non fait :
   * sur le site, les demandes d'un Voyageur n'étaient visibles que par TRAJET
   * (une bande dans la fiche, A44), donc quatre trajets demandaient quatre
   * pages pour savoir ce qu'on attend de vous.
   */
  | "deals"
  | "create" // ⚠️ hors nav (action, pas destination) — segment conservé pour compat
  | "messages"
  | "notifications"
  | "savedRoutes"
  | "following"
  | "favorites" // D46
  // D149 ter — `payments` et `wallet` SORTENT de l'union. Ils étaient typés
  // comme des sections vivantes alors qu'ils sont aliasés vers `finances`
  // depuis la fusion, et leurs deux composants (`Payments.tsx`,
  // `WalletSection.tsx`) n'avaient **aucun importeur** — mesuré. *Un segment
  // déprécié typé comme une section vivante est une invitation à le réutiliser.*
  // Les ALIAS D'URL, eux, restent : ils servent la compatibilité ascendante, et
  // `BecomeYamber` pointe encore sur `/dashboard/wallet`.
  | "finances" // ✨ fusion Paiements + Portefeuille (chantier Stripe backend)
  /**
   * D168 lot 1b — **« Versements » est une destination PERMANENTE**, et c'est la
   * correction d'une page inatteignable, pas un ajout de confort. La seule porte
   * vers la configuration du compte Stripe était le bouton de `WalletTab`, situé
   * APRÈS son `if (data.items.length === 0) return <EmptyState …>` : un Voyageur
   * sans aucun versement passé — exactement celui qui doit configurer — ne le
   * voyait jamais. *Une porte placée derrière un retour anticipé conditionné par
   * l'usage de ce qu'elle ouvre est inatteignable par construction.*
   *
   * Elle ne dépend donc d'AUCUNE donnée : ni rôle, ni compte Stripe, ni
   * historique. L'état « compte à créer » est un état légitime de la page, pas
   * une raison de la cacher.
   */
  | "payouts"
  | "profile"
  | "yamber"
  | "security"
  | "settings"
  | "help";

export type NavGroup = {
  labelKey: string;
  items: NavItem[];
};

export type NavItem = {
  key: SectionKey;
  icon: LucideIcon;
  labelKey: string;
  badge?: number;
  standalone?: boolean;
  /**
   * Slug URL optionnel (override le segment de path par défaut).
   * Utile pour les sections multi-mots : key "savedRoutes" → slug "saved-routes".
   * Si non défini, le path utilisé est /dashboard/{key}.
   */
  slug?: string;
};

export const HOME_ITEM: NavItem = {
  key: "home",
  icon: Home,
  labelKey: "home",
  standalone: true,
};

/**
 * Nav = destinations uniquement. Les actions (créer un trajet) vivent dans
 * les CTA contextuels (Mes trajets, header, raccourcis home).
 *
 * Badges : "trips" est calculé dynamiquement dans DashboardSidebar
 * (demandes reçues + brouillons/pauses). "shipments" viendra avec le
 * backend bookings. "messages"/"notifications" viendront avec leurs
 * chantiers respectifs (messagerie V2 / événements state machine).
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: "activity",
    items: [
      { key: "trips", icon: Zap, labelKey: "trips" },
      // D180 lot 4a — l'ordre du TÉLÉPHONE : trajets, demandes, envois. *Le
      // membre qui passe d'un écran à l'autre ne doit pas réapprendre où
      // regarder* (D134 1A, qui avait aligné le mobile sur le site ; cette
      // fois c'est le site qui s'aligne).
      { key: "deals", icon: Inbox, labelKey: "deals" },
      { key: "shipments", icon: Package, labelKey: "shipments" },
      /**
       * **D199 — L'ARGENT REJOINT LE SUIVI, et c'est le téléphone qui mène.**
       *
       * Les deux rangées vivaient dans « Compte », et sur le téléphone elles
       * ouvraient l'écran « Réglages » — par l'arbitrage de D149 1B, dont
       * l'importance était juste et la MAISON ne l'était pas : *« Réglages »
       * est l'endroit où l'on CONFIGURE, « Suivi » celui où l'on regarde ce
       * qui se passe*, et « combien vais-je recevoir » est une question
       * hebdomadaire.
       *
       * Elles arrivent APRÈS les trois destinations d'activité : cet espace
       * répond d'abord « qu'est-ce qui m'attend », puis « où sont mes
       * affaires », et l'argent est la troisième question. *Le membre qui
       * passe d'un écran à l'autre ne doit pas réapprendre où regarder*
       * (D134 1A, D180 lot 4a).
       */
      { key: "finances", icon: Wallet, labelKey: "finances" },
      // Juste après l'argent, parce que c'est la même question posée dans
      // l'autre sens : « Finances » dit COMBIEN, « Versements » dit PAR OÙ
      // (D179 lot 3a, repris tel quel).
      { key: "payouts", icon: Landmark, labelKey: "payouts" },
    ],
  },
  {
    labelKey: "communication",
    items: [
      { key: "messages", icon: MessageSquare, labelKey: "messages" },
      { key: "notifications", icon: Bell, labelKey: "notifications" },
    ],
  },
  /**
   * D149 ter — **TROIS SOUHAITS PERMANENTS ÉTAIENT ÉCLATÉS SUR DEUX GROUPES.**
   * « Mes favoris » vivait dans Activité, « Alertes route » et « Voyageurs
   * suivis » dans Alertes. Or un favori, une alerte de route et un Voyageur
   * suivi sont la MÊME chose pour le membre : *ce que j'attends sans rien
   * faire.* Le téléphone l'avait déjà compris — ses trois segments de l'onglet
   * Favoris sont exactement ces trois-là (D46).
   */
  {
    labelKey: "lists",
    items: [
      { key: "favorites", icon: Heart, labelKey: "favorites" }, // D46
      {
        key: "savedRoutes",
        icon: BellRing,
        labelKey: "savedRoutes",
        slug: "saved-routes",
      },
      {
        key: "following",
        icon: UserPlus,
        labelKey: "following",
      },
    ],
  },
  /**
   * D149 ter — **AUCUN GROUPE NE COMPTE UNE SEULE ENTRÉE.** *Un groupe d'un
   * n'est pas un groupe, c'est un libellé qui coûte une ligne.*
   *
   * **D199 — « COMPTE » A FUSIONNÉ ICI, et c'est cette règle qui l'a décidé.**
   * Privé de « Finances » et « Versements », partis rejoindre « Suivi », il
   * tombait à Profil + Devenir Voyageur — et « Devenir Voyageur » **se masque
   * dès que le membre est Voyageur** (`isCarrier`, `DashboardSidebar`). Le
   * groupe aurait donc valu UNE entrée pour tous les Voyageurs : exactement le
   * défaut que D149 ter avait corrigé, recréé par le lot qui le cite.
   *
   * Cinq entrées, quatre une fois le masquage appliqué. Et l'ordre dit quelque
   * chose : qui je suis, ce que je peux devenir, puis comment je me protège et
   * comment je règle.
   */
  {
    labelKey: "settingsGroup",
    items: [
      { key: "profile", icon: User, labelKey: "profile" },
      // "yamber" : masqué dans DashboardSidebar si l'utilisateur est déjà carrier
      { key: "yamber", icon: Globe, labelKey: "yamber" },
      { key: "security", icon: Shield, labelKey: "security" },
      { key: "settings", icon: Settings, labelKey: "settings" },
      { key: "help", icon: HelpCircle, labelKey: "help" },
    ],
  },
];

/**
 * Aliases de segments URL → SectionKey.
 * Compat ascendante : les anciennes URLs /dashboard/payments et
 * /dashboard/wallet (utilisée par BecomeYamber) rendent la section
 * finances. /dashboard/create reste résolvable (hors nav).
 */
const SEGMENT_ALIASES: Record<string, SectionKey> = {
  // Les deux segments dépréciés ne sont plus des `SectionKey` (D149 ter) — ils
  // restent des CHAÎNES d'URL que l'on résout. C'est exactement ce que ce
  // tableau sait faire : `Record<string, SectionKey>`, et non
  // `Record<SectionKey, …>`.
  payments: "finances",
  wallet: "finances",
  create: "create",
};

export type MobileTab = "home" | "activity" | "messages" | "finances" | "more";

export const MOBILE_TABS: {
  key: MobileTab;
  icon: LucideIcon;
  labelKey: string;
}[] = [
  { key: "home", icon: Home, labelKey: "home" },
  { key: "activity", icon: Zap, labelKey: "activity" },
  { key: "messages", icon: MessageSquare, labelKey: "messages" },
  { key: "finances", icon: Wallet, labelKey: "finances" },
  { key: "more", icon: Settings, labelKey: "more" },
];

export const MOBILE_TAB_SECTIONS: Record<MobileTab, SectionKey[]> = {
  home: ["home"],
  activity: ["trips", "shipments", "favorites", "savedRoutes", "following"],
  messages: ["messages"],
  // **L'onglet mobile du site, et c'est la moitié de la correction que l'on
  // oublie.** `MOBILE_TAB_SECTIONS` est la nav sous 1024 px : une section
  // absente de cette table n'a aucun onglet qui la contienne et redevient
  // inatteignable — le défaut que cette section vient réparer, recommis une
  // ligne plus bas. Un groupe d'un ne vaut pas mieux ici : « Versements »
  // rejoint « Finances », parce que c'est l'argent.
  finances: ["finances", "payouts"],
  more: ["security", "settings", "help", "notifications", "profile", "yamber"],
};

export const DEFAULT_SECTION: SectionKey = "home";

/**
 * Construit le segment d'URL pour un NavItem (utilise slug si défini, sinon key).
 * Permet de centraliser la logique slug-or-key pour tous les composants nav.
 */
export function getNavItemPath(item: NavItem): string {
  return item.slug ?? item.key;
}

/**
 * Résout un segment d'URL (ex: "saved-routes") vers sa SectionKey (ex: "savedRoutes").
 * Ordre : aliases (compat) → home → nav groups → défaut.
 */
export function resolveSectionKey(segment: string): SectionKey {
  if (segment in SEGMENT_ALIASES) {
    return SEGMENT_ALIASES[segment];
  }
  if (HOME_ITEM.slug === segment || HOME_ITEM.key === segment) {
    return HOME_ITEM.key;
  }
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.slug === segment || item.key === segment) {
        return item.key;
      }
    }
  }
  return DEFAULT_SECTION;
}
