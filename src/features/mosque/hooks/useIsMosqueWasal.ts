import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";

/**
 * Single source of truth for "should mosque-only features render?".
 * Returns isMosque=true ONLY when there is an active wasal AND its
 * gathering_point_type is 'mosque'. Loading state is forwarded so callers
 * can suspend rendering until the wasal is known.
 */
export const useIsMosqueWasal = () => {
  const { wasal, loading } = useActiveWasal();
  const isMosque = !!wasal && wasal.gathering_point_type === "mosque";
  return { isMosque, wasal, loading };
};
