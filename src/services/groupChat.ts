import { supabase } from "@/lib/supabase";
import type { Profile } from "@/shared/types/database";

export type GroupMessageStatus = "visible" | "deleted_by_admin" | "deleted_by_author";
export const GROUP_MESSAGE_PAGE_SIZE = 30;
export const GROUP_MESSAGE_HARD_CAP = 120;

export interface GroupConversation {
  id: string;
  wasal_id: string;
  title: string;
  topic: string | null;
  created_by: string;
  is_locked: boolean;
  locked_at: string | null;
  locked_by: string | null;
  created_at: string;
}

export interface GroupMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  status: GroupMessageStatus;
  deleted_by: string | null;
  deleted_at: string | null;
  created_at: string;
}

export interface GroupConversationSummary extends GroupConversation {
  last_message: string | null;
  last_at: string | null;
}

export const groupChatService = {
  async listForWasal(wasalId: string): Promise<GroupConversationSummary[]> {
    const { data: convs, error } = await supabase
      .from("group_conversations")
      .select("*")
      .eq("wasal_id", wasalId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    const list = (convs ?? []) as GroupConversation[];
    if (list.length === 0) return [];

    const ids = list.map((c) => c.id);
    const { data: msgs, error: mErr } = await supabase
      .from("group_messages")
      .select("conversation_id, body, created_at, status")
      .in("conversation_id", ids)
      .order("created_at", { ascending: false });
    if (mErr) throw mErr;
    const lastByConv = new Map<string, { body: string; at: string }>();
    for (const m of msgs ?? []) {
      if (!lastByConv.has(m.conversation_id)) {
        lastByConv.set(m.conversation_id, {
          body: m.status === "visible" ? m.body : "[Message removed]",
          at: m.created_at,
        });
      }
    }
    return list.map((c) => ({
      ...c,
      last_message: lastByConv.get(c.id)?.body ?? null,
      last_at: lastByConv.get(c.id)?.at ?? null,
    }));
  },

  async create(input: {
    wasal_id: string;
    title: string;
    topic?: string | null;
    created_by: string;
  }): Promise<GroupConversation> {
    const { data, error } = await supabase
      .from("group_conversations")
      .insert({
        wasal_id: input.wasal_id,
        title: input.title,
        topic: input.topic ?? null,
        created_by: input.created_by,
      })
      .select()
      .single();
    if (error) throw error;
    return data as GroupConversation;
  },

  async getById(id: string): Promise<GroupConversation | null> {
    const { data, error } = await supabase
      .from("group_conversations")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data ?? null) as GroupConversation | null;
  },

  async listMessages(
    conversationId: string,
    options: { before?: Pick<GroupMessage, "created_at" | "id">; pageSize?: number } = {},
  ): Promise<GroupMessage[]> {
    let query = supabase
      .from("group_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(Math.min(options.pageSize ?? GROUP_MESSAGE_PAGE_SIZE, GROUP_MESSAGE_HARD_CAP));

    if (options.before) {
      query = query.or(`created_at.lt.${options.before.created_at},and(created_at.eq.${options.before.created_at},id.lt.${options.before.id})`);
    }

    const { data, error } = await query;
    if (error) throw error;
    return [...((data ?? []) as GroupMessage[])].reverse();
  },

  async send(conversationId: string, senderId: string, body: string): Promise<GroupMessage> {
    const { data, error } = await supabase
      .from("group_messages")
      .insert({ conversation_id: conversationId, sender_id: senderId, body })
      .select()
      .single();
    if (error) throw error;
    return data as GroupMessage;
  },

  async deleteMessage(messageId: string, reason?: string): Promise<void> {
    const { error } = await supabase.rpc("delete_group_message", {
      _message_id: messageId,
      _reason: reason ?? null,
    });
    if (error) throw error;
  },

  async setLock(conversationId: string, locked: boolean): Promise<void> {
    const { error } = await supabase.rpc("set_group_lock", {
      _conv_id: conversationId,
      _locked: locked,
    });
    if (error) throw error;
  },

  /** Fetch sender profiles for the given message senders. */
  async senderProfiles(senderIds: string[]): Promise<Map<string, Pick<Profile, "id" | "display_name" | "avatar_url">>> {
    if (senderIds.length === 0) return new Map();
    const ids = Array.from(new Set(senderIds));
    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_url")
      .in("id", ids);
    if (error) throw error;
    return new Map((data ?? []).map((p) => [p.id, p]));
  },
};
