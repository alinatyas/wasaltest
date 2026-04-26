import { supabase } from "@/lib/supabase";
import type { DirectMessage, Profile } from "@/shared/types/database";
import { validateDirectMessage } from "@/services/schemas/supabaseSchemas";

export const DIRECT_MESSAGE_PAGE_SIZE = 30;
export const DIRECT_MESSAGE_HARD_CAP = 120;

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

  async listMessages(
    conversationId: string,
    options: { before?: Pick<DirectMessage, "created_at" | "id">; pageSize?: number } = {},
  ): Promise<DirectMessage[]> {
    let query = supabase
      .from("direct_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(Math.min(options.pageSize ?? DIRECT_MESSAGE_PAGE_SIZE, DIRECT_MESSAGE_HARD_CAP));

    if (options.before) {
      query = query.or(`created_at.lt.${options.before.created_at},and(created_at.eq.${options.before.created_at},id.lt.${options.before.id})`);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map(validateDirectMessage).reverse();
  },

  async send(conversationId: string, senderId: string, body: string): Promise<DirectMessage> {
    const { data, error } = await supabase
      .from("direct_messages")
      .insert({ conversation_id: conversationId, sender_id: senderId, body })
      .select()
      .single();
    if (error) throw error;
    return validateDirectMessage(data);
  },

  async listMyConversations(userId: string): Promise<ConversationSummary[]> {
    // 1) Conversations the user participates in (+ wasal_id via embed on PK FK)
    const { data: parts, error: pErr } = await supabase
      .from("direct_conversation_participants")
      .select("conversation_id")
      .eq("user_id", userId);
    if (pErr) throw pErr;

    const convIds = Array.from(new Set((parts ?? []).map((p) => p.conversation_id)));
    if (convIds.length === 0) return [];

    // 2) Conversation rows (for wasal_id)
    const { data: convs, error: cErr } = await supabase
      .from("direct_conversations")
      .select("id, wasal_id")
      .in("id", convIds);
    if (cErr) throw cErr;
    const wasalByConv = new Map((convs ?? []).map((c) => [c.id, c.wasal_id]));

    // 3) Other participants in those conversations
    const { data: others, error: oErr } = await supabase
      .from("direct_conversation_participants")
      .select("conversation_id, user_id")
      .in("conversation_id", convIds)
      .neq("user_id", userId);
    if (oErr) throw oErr;

    // 4) Profiles for the other participants — explicit lookup, no FK embed
    const otherIds = Array.from(new Set((others ?? []).map((o) => o.user_id)));
    const { data: profiles, error: prErr } = otherIds.length
      ? await supabase
          .from("profiles")
          .select("id, display_name, avatar_url")
          .in("id", otherIds)
      : { data: [], error: null };
    if (prErr) throw prErr;
    const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));

    const otherByConv = new Map<string, ConversationSummary["other"]>();
    for (const o of others ?? []) {
      otherByConv.set(o.conversation_id, profileById.get(o.user_id) ?? null);
    }

    // 5) Last message per conversation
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

    return convIds.map((id) => {
      const last = lastByConv.get(id);
      return {
        id,
        wasal_id: wasalByConv.get(id) ?? "",
        other: otherByConv.get(id) ?? null,
        last_message: last?.body ?? null,
        last_at: last?.at ?? null,
      };
    });
  },
};
