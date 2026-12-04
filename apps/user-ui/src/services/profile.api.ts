/** profile.api.ts — le profil que le membre tient lui-même (D67). */
import apiClient from "@/lib/api-client";

/**
 * D178 — le lieu déclaré (pays + ville) rejoint le profil. Jamais une adresse
 * postale : *la précision qu'on ne demande pas est la fuite qu'on n'aura pas.*
 */
export type MyProfile = { firstName: string; lastName: string; publicSlug: string | null; avatarUrl: string | null; birthDate: string | null; profilePublic: boolean; showCity: boolean; countryCode: string | null; country: string | null; city: string | null; carrier: { displayName: string; bio: string | null } | null };
/** `countryCode: null` efface le lieu ENTIER — c'est le seul geste d'effacement. */
export type UpdateMyProfile = { firstName?: string; lastName?: string; displayName?: string; bio?: string | null; birthDate?: string | null; profilePublic?: boolean; showCity?: boolean; countryCode?: string | null; country?: string | null; city?: string | null; cityPlaceId?: string | null };

export const fetchMyProfile = async (): Promise<MyProfile> => (await apiClient.get<MyProfile>("/auth/me/profile", { requireAuth: true })).data;
export const updateMyProfile = async (body: UpdateMyProfile): Promise<MyProfile> => (await apiClient.patch<MyProfile>("/auth/me/profile", body, { requireAuth: true })).data;
export const setMyAvatar = async (fileId: string, url: string): Promise<MyProfile> => (await apiClient.post<MyProfile>("/auth/me/avatar", { fileId, url }, { requireAuth: true })).data;
export const deleteMyAvatar = async (): Promise<MyProfile> => (await apiClient.delete<MyProfile>("/auth/me/avatar", { requireAuth: true })).data;
export function fieldErrors(e: unknown): Record<string, string> {
  return (e as { response?: { data?: { details?: { errors?: Record<string, string> } } } })?.response?.data?.details?.errors ?? {};
}
