import { supabase } from "@/lib/supabase";

export const rolesService = {
  async promoteToDeputy(wasalId: string, userId: string): Promise<void> {
    const { error } = await supabase.rpc("promote_to_deputy", {
      _wasal_id: wasalId,
      _user_id: userId,
    });
    if (error) throw error;
  },

  async demoteToMember(wasalId: string, userId: string): Promise<void> {
    const { error } = await supabase.rpc("demote_to_member", {
      _wasal_id: wasalId,
      _user_id: userId,
    });
    if (error) throw error;
  },

  async transferMainAdmin(wasalId: string, toUserId: string): Promise<void> {
    const { error } = await supabase.rpc("transfer_main_admin", {
      _wasal_id: wasalId,
      _to_user_id: toUserId,
    });
    if (error) throw error;
  },
};
