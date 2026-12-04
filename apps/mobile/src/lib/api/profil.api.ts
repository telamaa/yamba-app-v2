/**
 * profil.api.ts — le profil éditable, côté téléphone (D178 lot 2b)
 * =================================================================
 * `/auth/me/profile` existait depuis D67 et **aucun client mobile ne l'appelait** :
 * l'app savait lire un profil PUBLIC (`/public/users/:slug`) et pas modifier le
 * sien. L'en-tête des Réglages menait donc à la fiche publique — *une page qui
 * montre ce qu'on est, là où on venait changer ce qu'on est.*
 *
 * Quatre routes, toutes déjà servies par auth-service : rien de neuf au serveur
 * dans ce sous-lot.
 */
import { apiFetch } from '@/lib/api/client';

/**
 * Ce que le serveur sert. **`countryCode` est la SOURCE** du pays ; `country` et
 * `city` sont des textes figés à la saisie, dans la langue de celui qui a saisi —
 * le code permet de retraduire le pays pour le lecteur (règle D131).
 */
export type MonProfil = {
  firstName: string;
  lastName: string;
  publicSlug: string | null;
  avatarUrl: string | null;
  birthDate: string | null;
  profilePublic: boolean;
  showCity: boolean;
  countryCode: string | null;
  country: string | null;
  city: string | null;
  carrier: { displayName: string; bio: string | null } | null;
};

/**
 * Ce qu'on envoie. Tout est optionnel : on n'envoie QUE ce qui a changé — un
 * `PATCH` qui renvoie l'intégralité du formulaire écrase ce qu'un autre appareil
 * vient de modifier.
 *
 * **`countryCode: null` efface le lieu ENTIER**, et c'est le seul geste
 * d'effacement : le serveur refuse une ville sans pays et un pays sans ville.
 */
export type MiseAJourDuProfil = {
  firstName?: string;
  lastName?: string;
  birthDate?: string | null;
  /**
   * D182 — les deux champs du Voyageur. Le serveur répond `NO_CARRIER_PAGE`
   * sans page Voyageur, donc l'écran ne les propose qu'à qui en a une : *on ne
   * montre pas un champ dont l'envoi sera refusé.*
   */
  displayName?: string;
  bio?: string | null;
  profilePublic?: boolean;
  showCity?: boolean;
  countryCode?: string | null;
  country?: string | null;
  city?: string | null;
  cityPlaceId?: string | null;
};

export function lireMonProfil(): Promise<MonProfil> {
  return apiFetch<MonProfil>('/auth/me/profile');
}

export function enregistrerMonProfil(corps: MiseAJourDuProfil): Promise<MonProfil> {
  return apiFetch<MonProfil>('/auth/me/profile', { method: 'PATCH', body: corps });
}

/**
 * L'avatar, après un téléversement ImageKit signé par le serveur
 * (`uploadAvatar` dans `upload.api.ts`). Le serveur revérifie que l'URL
 * appartient à NOTRE compte ImageKit (D42) : le client ne peut pas déclarer
 * n'importe quelle image.
 */
export function poserMonAvatar(fileId: string, url: string): Promise<MonProfil> {
  return apiFetch<MonProfil>('/auth/me/avatar', { method: 'POST', body: { fileId, url } });
}

export function retirerMonAvatar(): Promise<MonProfil> {
  return apiFetch<MonProfil>('/auth/me/avatar', { method: 'DELETE' });
}
