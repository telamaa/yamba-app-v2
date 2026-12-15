// apps/user-ui/src/components/layout/header/menu-items.ts

import {
  LayoutDashboard,
  Wallet,
  Settings,
  Shield,
  Inbox,
  Zap,
  Bell,
  MessageSquare,
  HelpCircle,
  Info,
  Compass,
  Heart,
  type LucideIcon,
} from "lucide-react";
import { destinationServie } from "@/lib/layout/destinations-du-pied"; // R55.1

export type MenuItem =
  | {
  type: "link";
  labelKey: string;
  href: string;
  icon: LucideIcon;
  /** Clé optionnelle de translation pour un badge count (ex: "3"). */
  badge?: "notifications" | "messages";
}
  | { type: "separator" };

/**
 * Items du bottom sheet / dropdown utilisateur connecté.
 * Les `labelKey` sont résolues via `useTranslations("common.userMenu")`.
 */
export const AUTHENTICATED_MENU_ITEMS: MenuItem[] = [
  /**
   * D149 ter — **CETTE ENTRÉE S'APPELAIT « MON COMPTE » ET OUVRAIT L'ACCUEIL DU
   * TABLEAU DE BORD.** Deux choses la rendaient fausse : la carte juste
   * au-dessus mène DÉJÀ au compte (`/dashboard/profile`), et
   * `/dashboard/home` est une page d'atterrissage, pas un compte. *Un libellé
   * qui nomme une chose et en ouvre une autre est la famille de D100.* Elle
   * garde sa destination — le raccourci est utile depuis n'importe quelle page
   * du site — et prend le nom de ce qu'elle ouvre.
   */
  { type: "link", labelKey: "dashboard", href: "/dashboard/home", icon: LayoutDashboard },
  { type: "link", labelKey: "myShipments", href: "/dashboard/shipments", icon: Inbox },
  { type: "link", labelKey: "myTrips", href: "/dashboard/trips", icon: Zap },
  { type: "link", labelKey: "myFavorites", href: "/dashboard/favorites", icon: Heart }, // D46
  {
    type: "link",
    labelKey: "notifications",
    href: "/dashboard/notifications",
    icon: Bell,
    badge: "notifications",
  },
  {
    type: "link",
    labelKey: "messages",
    href: "/dashboard/messages",
    icon: MessageSquare,
    badge: "messages",
  },
];

/**
 * LES DESTINATIONS DU COMPTE (D149 ter).
 * ======================================
 * **Sur le téléphone, l'avatar mène au compte ; sur le site, il menait à
 * l'activité.** Mesuré : ce menu ne portait ni Paramètres, ni Sécurité, ni
 * Finances — un membre sur ordinateur ne pouvait donc pas atteindre les
 * réglages de son compte par le geste qui, partout ailleurs, les ouvre. Il lui
 * fallait aller au tableau de bord et chercher dans la colonne de gauche.
 *
 * *Le même geste doit vouloir dire la même chose sur les deux fronts.*
 *
 * L'ordre suit celui de la page Paramètres du téléphone (D149) : **l'argent
 * d'abord** — arbitrage de produit, c'est ce qu'un Voyageur vient vérifier le
 * plus souvent —, puis les réglages, puis ce qui garde l'accès.
 *
 * `Sécurité` contient déjà la Confidentialité (`Security.tsx` importe
 * `PrivacySection`) : **le site avait fait l'arbitrage ③ de D149 avant qu'il ne
 * soit écrit**, et il n'y a donc rien à y fusionner.
 */
export const ACCOUNT_MENU_ITEMS: MenuItem[] = [
  { type: "link", labelKey: "finances", href: "/dashboard/finances", icon: Wallet },
  { type: "link", labelKey: "settings", href: "/dashboard/settings", icon: Settings },
  { type: "link", labelKey: "security", href: "/dashboard/security", icon: Shield },
];

/**
 * Items "Découvrir Yamba" — visibles dans le bottom sheet anonyme.
 * Les `labelKey` sont résolues via `useTranslations("common.discover")`.
 */
export const DISCOVER_MENU_ITEMS: MenuItem[] = ([
  { type: "link", labelKey: "howItWorks", href: "/how-it-works", icon: Info },
  { type: "link", labelKey: "becomeYamber", href: "/carrier/onboarding", icon: Compass },
  { type: "link", labelKey: "helpFaq", href: "/help", icon: HelpCircle },
  /**
   * **R55.1 — le même filtre QUE LE PIED DE PAGE, et c'est le point.** Masquer un
   * lien mort d'un côté en le laissant vivant de l'autre serait pire que rien :
   * *un visiteur qui le trouve quand même apprend que le produit se contredit.*
   *
   * ⚠️ Seul `/help` (la page PUBLIQUE) est masquée ici. `/dashboard/help`, le
   * centre d'aide des membres, **existe et répond 200** — mesuré dans Chrome.
   */
] as MenuItem[]).filter((item) => item.type !== "link" || destinationServie(item.href));

/**
 * Item "Centre d'aide" — section Support du bottom sheet authentifié.
 */
export const SUPPORT_MENU_ITEM: MenuItem = {
  type: "link",
  labelKey: "helpCenter",
  href: "/dashboard/help",
  icon: HelpCircle,
};
