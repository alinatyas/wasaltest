import { supabase } from "@/lib/supabase";
import type { DirectMessage, Profile } from "@/shared/types/database";

export interface ConversationSummary {
  id: string;
  wasal_id: string;
  other: Pick<Profile, "id" | "display_name" | "avatar_url"> | null;
  last_message: string | null;
  last_at: string | null;
}

export const messagesService = {
  /** Returns (or creates) the 1:1 conversation between current user and `otherUserId`. */
  async openConversation(wasalId: string, otherUserId: string): Promise<string> {
    const { data, error } = await supabase.rpc("get_or_create_dm", {
      _wasal_id: wasalId,
      _other_user: otherUserId,
    });
    if (error) throw error;
    return data as unknown as string;
  },

  async listMessages(conversationId: string): Promise<DirectMessage[]> {
    const { data, error } = await supabase
      .from("direct_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },

  async send(conversationId: string, senderId: string, body: string): Promise<DirectMessage> {
    const { data, error } = await supabase
      .from("direct_messages")
      .insert({ conversation_id: conversationId, sender_id: senderId, body })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async listMyConversations(userId: string): Promise<ConversationSummary[]> {
    // Fetch conversations the user participates in
    const { data: parts, error: pErr } = await supabase
      .from("direct_conversation_participants")
      .select("conversation_id, direct_conversations!inner(id, wasal_id)")
      .eq("user_id", userId);
    if (pErr) throw pErr;

    const convIds = (parts ?? []).map((p) => p.conversation_id);
    if (convIds.length === 0) return [];

    // Other participants
    const { data: others, error: oErr } = await supabase
      .from("direct_conversation_participants")
      .select("conversation_id, user_id, profile:profiles!direct_conversation_participants_user_id_fkey(id,display_name,avatar_url)")
      .in("conversation_id", convIds)
      .neq("user_id", userId);
    if (oErr) throw oErr;

    // Last message per conversation
    const { data: msgs, error: mErr } = await supabase
      .from("direct_messages")
      .select("conversation_id, body, created_at")
      .in("conversation_id", convIds)
      .order("created_at", { ascending: false });
    if (mErr) throw mErr;

    const lastByConv = new Map<string, { body: string; at: string }>();
    for (const m of msgs ?? []) {
      if (!lastByConv.has(m.conversation_id)) {
        lastByConv.set(m.conversation_id, { body: m.body, at: m.created_at });
      }
    }

    return (parts ?? []).map((p) => {
      const wasalId = (p as unknown as { direct_conversations: { wasal_id: string } }).direct_conversations.wasal_id;
      const other = (others ?? []).find((o) => o.conversation_id === p.conversation_id) as unknown as
        | { profile: ConversationSummary["other"] }
        | undefined;
      const last = lastByConv.get(p.conversation_id);
      return {
        id: p.conversation_id,
        wasal_id: wasalId,
        other: other?.profile ?? null,
        last_message: last?.body ?? null,
        last_at: last?.at ?? null,
      };
    });
  },
};
