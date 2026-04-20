import { useEffect, useState, useCallback } from "react";
import { profilesService } from "@/services/profiles";
import { useAuth } from "../AuthProvider";
import type { Profile } from "@/shared/types/database";

/**
 * Loads (and caches in state) the current user's profile.
 * Returns null while loading; explicit `loading` flag for UX states.
 */
export const useProfile = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setProfile(await profilesService.getById(user.id));
      setError(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { profile, loading, error, refresh };
};
