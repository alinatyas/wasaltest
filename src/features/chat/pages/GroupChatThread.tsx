import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Send, Lock, Unlock, Trash2, Flag, MoreVertical } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import {
  groupChatService,
  type GroupConversation,
  type GroupMessage,
} from "@/services/groupChat";
import { moderationService } from "@/services/moderation";
import { membershipsService } from "@/services/memberships";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";
import type { Profile } from "@/shared/types/database";

const GroupChatThread = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();
  const [conv, setConv] = useState<GroupConversation | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [profiles, setProfiles] = useState<
    Map<string, Pick<Profile, "id" | "display_name" | "avatar_url">>
  >(new Map());
  const [isAdmin, setIsAdmin] = useState(false);
  const [input, setInput] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Initial load + admin check
  useEffect(() => {
    if (!id || !user) return;
    let cancelled = false;
    void (async () => {
      const c = await groupChatService.getById(id);
      if (cancelled) return;
      setConv(c);
      if (!c) return;
      const [msgs, mine] = await Promise.all([
        groupChatService.listMessages(id),
        membershipsService.getMyMembership(c.wasal_id, user.id),
      ]);
      if (cancelled) return;
      setMessages(msgs);
      setIsAdmin(!!mine && (mine.role === "main_admin" || mine.role === "deputy_admin"));
      const p = await groupChatService.senderProfiles(msgs.map((m) => m.sender_id));
      if (!cancelled) setProfiles(p);
    })();
    return () => {
      cancelled = true;
    };
  }, [id, user]);

  // Realtime
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`group:${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "group_messages", filter: `conversation_id=eq.${id}` },
        async (payload) => {
          if (payload.eventType === "INSERT") {
            const msg = payload.new as GroupMessage;
            setMessages((prev) => [...prev, msg]);
            if (!profiles.has(msg.sender_id)) {
              const p = await groupChatService.senderProfiles([msg.sender_id]);
              setProfiles((prev) => new Map([...prev, ...p]));
            }
          } else if (payload.eventType === "UPDATE") {
            const msg = payload.new as GroupMessage;
            setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "group_conversations", filter: `id=eq.${id}` },
        (payload) => setConv(payload.new as GroupConversation),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, profiles]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const canSend = useMemo(
    () => !!conv && (!conv.is_locked || isAdmin),
    [conv, isAdmin],
  );

  const send = async () => {
    const text = input.trim();
    if (!text || !id || !user || !canSend) return;
    setInput("");
    try {
      await groupChatService.send(id, user.id, text);
    } catch (e) {
      setInput(text);
      toast({ title: "Couldn't send", description: (e as Error).message, variant: "destructive" });
    }
  };

  const toggleLock = async () => {
    if (!conv) return;
    try {
      await groupChatService.setLock(conv.id, !conv.is_locked);
      toast({ title: conv.is_locked ? "Chat unlocked" : "Chat locked" });
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  const remove = async (mid: string) => {
    setOpenMenuId(null);
    try {
      await groupChatService.deleteMessage(mid);
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  const report = async (m: GroupMessage) => {
    setOpenMenuId(null);
    if (!user || !conv || !wasal) return;
    try {
      await moderationService.reportMessage({
        message_id: m.id,
        conversation_id: conv.id,
        wasal_id: conv.wasal_id,
        reported_by: user.id,
        reason: "Reported from group chat",
      });
      toast({ title: "Reported", description: "Admins have been notified." });
    } catch (e) {
      const msg = (e as Error).message;
      // Unique-violation on (message_id, reported_by) — already reported
      if (msg.toLowerCase().includes("duplicate") || msg.includes("23505")) {
        toast({ title: "Already reported" });
      } else {
        toast({ title: "Couldn't report", description: msg, variant: "destructive" });
      }
    }
  };

  if (!conv) {
    return (
      <div className="flex flex-col h-full bg-background">
        <AppHeader title="Group Chat" showBack />
        <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">Loading…</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader
        title={conv.title}
        showBack
        rightAction={
          isAdmin ? (
            <button onClick={toggleLock} className="p-1" aria-label={conv.is_locked ? "Unlock" : "Lock"}>
              {conv.is_locked ? <Unlock size={18} /> : <Lock size={18} />}
            </button>
          ) : undefined
        }
      />
      {conv.topic && (
        <div className="px-4 py-2 bg-secondary/40 border-b border-border">
          <p className="text-[11px] text-muted-foreground">Topic: {conv.topic}</p>
        </div>
      )}
      {conv.is_locked && (
        <div className="px-4 py-2 bg-destructive/10 border-b border-destructive/20 flex items-center gap-2">
          <Lock size={12} className="text-destructive" />
          <p className="text-[11px] text-destructive font-medium">
            Chat locked by an admin{!isAdmin && " — read-only"}
          </p>
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-2 scrollbar-hide">
        {messages.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-8">No messages yet — say hello.</p>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === user?.id;
          const removed = m.status !== "visible";
          const profile = profiles.get(m.sender_id);
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className="max-w-[75%] relative">
                {!mine && !removed && (
                  <p className="text-[10px] font-medium text-muted-foreground mb-0.5 ml-1">
                    {profile?.display_name ?? "Member"}
                  </p>
                )}
                <div
                  className={`rounded-2xl px-4 py-2 ${
                    removed
                      ? "bg-muted text-muted-foreground italic"
                      : mine
                        ? "bg-primary text-primary-foreground rounded-br-md"
                        : "bg-card border border-border text-foreground rounded-bl-md"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{m.body}</p>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <p
                      className={`text-[10px] ${
                        mine ? "text-primary-foreground/60" : "text-muted-foreground"
                      }`}
                    >
                      {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </p>
                    {!removed && (
                      <button
                        onClick={() => setOpenMenuId(openMenuId === m.id ? null : m.id)}
                        className={`${mine ? "text-primary-foreground/70" : "text-muted-foreground"}`}
                        aria-label="Message actions"
                      >
                        <MoreVertical size={12} />
                      </button>
                    )}
                  </div>
                </div>
                {openMenuId === m.id && (
                  <div className={`absolute z-10 mt-1 ${mine ? "right-0" : "left-0"} bg-card border border-border rounded-lg shadow-lg overflow-hidden`}>
                    {!mine && (
                      <button
                        onClick={() => report(m)}
                        className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-secondary w-full text-left"
                      >
                        <Flag size={12} /> Report
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        onClick={() => remove(m.id)}
                        className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-secondary w-full text-left text-destructive"
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-3 border-t border-border flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={canSend ? "Type a message..." : "Chat is locked"}
          disabled={!canSend}
          className="flex-1 h-10 px-4 rounded-full bg-secondary text-sm outline-none disabled:opacity-50"
        />
        <button
          onClick={send}
          disabled={!canSend}
          className="w-10 h-10 bg-primary rounded-full flex items-center justify-center disabled:opacity-50"
          aria-label="Send"
        >
          <Send size={16} className="text-primary-foreground" />
        </button>
      </div>
    </div>
  );
};

export default GroupChatThread;
