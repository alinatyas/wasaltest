import type { Profile } from "@/shared/types/database";

/**
 * Privacy helper — applies a member's name/avatar visibility flags to the
 * profile fields shown in any community-facing UI.
 *
 * Backend invariant: profiles SELECT is already restricted to self +
 * co-Wasal members (RLS policy `profiles_select_co_members`). These flags
 * add a *display* layer on top of that — when a user opts out, even
 * co-members see a neutral label / placeholder.
 *
 * - `is_name_visible = false` → display_name becomes "Community Member"
 * - `is_avatar_visible = false` → avatar_url is dropped, initials become "•"
 *
 * Self always sees their own real name & avatar.
 */
export const HIDDEN_NAME_LABEL = "Community Member";
export const HIDDEN_INITIALS = "•";

export interface VisibleIdentity {
  display_name: string;
  avatar_url: string | null;
  initials: string;
  isNameHidden: boolean;
  isAvatarHidden: boolean;
}

export const getInitials = (name: string | null | undefined): string =>
  (name ?? "?")
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

/**
 * Resolves the identity that should be displayed to the current viewer.
 * Pass `viewerId === profileId` to bypass masking (self always sees self).
 */
export const resolveVisibleIdentity = (
  profile: Pick<Profile, "id" | "display_name" | "avatar_url" | "is_name_visible" | "is_avatar_visible"> | null,
  viewerId?: string | null,
): VisibleIdentity => {
  if (!profile) {
    return {
      display_name: HIDDEN_NAME_LABEL,
      avatar_url: null,
      initials: HIDDEN_INITIALS,
      isNameHidden: true,
      isAvatarHidden: true,
    };
  }

  const isSelf = viewerId != null && viewerId === profile.id;

  // Treat undefined flags (older profiles before migration 0020) as visible.
  const nameVisible = isSelf || profile.is_name_visible !== false;
  const avatarVisible = isSelf || profile.is_avatar_visible !== false;

  const display_name = nameVisible ? profile.display_name : HIDDEN_NAME_LABEL;

  return {
    display_name,
    avatar_url: avatarVisible ? profile.avatar_url : null,
    initials: avatarVisible ? getInitials(profile.display_name) : HIDDEN_INITIALS,
    isNameHidden: !nameVisible,
    isAvatarHidden: !avatarVisible,
  };
};
