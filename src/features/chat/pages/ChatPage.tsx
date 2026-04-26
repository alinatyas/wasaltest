import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MessageCircle, Users, Lock, Plus } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { useActiveWasal } from "@/features/community/hooks/useActiveWasal";
import { messagesService, type ConversationSummary } from "@/services/messages";
import { groupChatService, type GroupConversationSummary } from "@/services/groupChat";
import { membershipsService } from "@/services/memberships";
import { supabase } from "@/lib/supabase";
import { toChatThread, toGroupChatThread, ROUTES } from "@/shared/constants/routes";
import type { DirectMessage } from "@/shared/types/database";

type GroupMessageSummary = Pick<DirectMessage, "id" | "conversation_id" | "body" | "created_at"> & {
  status?: string;
};

const isDirectMessage = (value: unknown): value is DirectMessage => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.conversation_id === "string" &&
    typeof row.sender_id === "string" &&
    typeof row.body === "string" &&
    typeof row.created_at === "string"
  );
};

const isGroupMessageSummary = (value: unknown): value is GroupMessageSummary => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.conversation_id === "string" && typeof row.body === "string" && typeof row.created_at === "string";
};

const isGroupConversationSummary = (value: unknown): value is GroupConversationSummary => {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === "string" && typeof row.wasal_id === "string" && typeof row.title === "string";
};

const sortByLastAt = <T extends { last_at: string | null; created_at?: string }>(rows: T[]) =>
  [...rows].sort((a, b) => {
    const ax = a.last_at ?? a.created_at ?? "";
    const bx = b.last_at ?? b.created_at ?? "";
    return bx.localeCompare(ax);
  });

const ChatPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wasal } = useActiveWasal();

  const [tab, setTab] = useState<"groups" | "direct">("groups");
  const [direct, setDirect] = useState<ConversationSummary[]>([]);
  const [groups, setGroups] = useState<GroupConversationSummary[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const groupIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    const loadAll = async () => {
      try {
        const [dms, gs, mine] = await Promise.all([
          messagesService.listMyConversations(user.id),
          wasal ? groupChatService.listForWasal(wasal.id) : Promise.resolve([]),
          wasal ? membershipsService.getMyMembership(wasal.id, user.id) : Promise.resolve(null),
        ]);
        if (cancelled) return;
        setDirect(sortByLastAt(dms));
        setGroups(sortByLastAt(gs));
        groupIdsRef.current = new Set(gs.map((g) => g.id));
        setIsAdmin(!!mine && (mine.role === "main_admin" || mine.role === "deputy_admin"));
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadAll();

    const dmChannel = supabase
      .channel(`inbox:${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages" },
        (payload) => {
          if (!isDirectMessage(payload.new)) return;
          const msg = payload.new;
          setDirect((prev) => {
            const idx = prev.findIndex((c) => c.id === msg.conversation_id);
            if (idx === -1) {
              return prev;
            }
            const next = [...prev];
            next[idx] = { ...next[idx], last_message: msg.body, last_at: msg.created_at };
            return sortByLastAt(next);
          });
        },
      )
      .subscribe();

    const groupChannel = wasal
      ? supabase
          .channel(`groups:${wasal.id}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "group_conversations", filter: `wasal_id=eq.${wasal.id}` },
            (payload) => {
              if (payload.eventType === "DELETE" && isGroupConversationSummary(payload.old)) {
                const deleted = payload.old;
                groupIdsRef.current.delete(deleted.id);
                setGroups((prev) => prev.filter((g) => g.id !== deleted.id));
                return;
              }
              if (!isGroupConversationSummary(payload.new)) return;
              const row = payload.new;
              groupIdsRef.current.add(row.id);
              setGroups((prev) => {
                const idx = prev.findIndex((g) => g.id === row.id);
                if (idx === -1) return sortByLastAt([...prev, { ...row, last_message: null, last_at: null }]);
                const next = [...prev];
                next[idx] = { ...next[idx], ...row };
                return sortByLastAt(next);
              });
            },
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "group_messages" },
            (payload) => {
              const row = isGroupMessageSummary(payload.new) ? payload.new : isGroupMessageSummary(payload.old) ? payload.old : null;
              if (!row || !groupIdsRef.current.has(row.conversation_id)) return;
              setGroups((prev) => {
                const idx = prev.findIndex((g) => g.id === row.conversation_id);
                if (idx === -1) return prev;
                const next = [...prev];
                next[idx] = {
                  ...next[idx],
                  last_message: row.status && row.status !== "visible" ? "[Message removed]" : row.body,
                  last_at: row.created_at,
                };
                return sortByLastAt(next);
              });
            },
          )
          .subscribe()
      : null;

    return () => {
      cancelled = true;
      void supabase.removeChannel(dmChannel);
      if (groupChannel) void supabase.removeChannel(groupChannel);
    };
  }, [user, wasal]);

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Chats" />

      <div className="px-4 pt-3 flex gap-2">
        <button
          onClick={() => setTab("groups")}
          className={`flex-1 py-2 rounded-full text-xs font-medium transition-colors ${
            tab === "groups" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
          }`}
        >
          <Users size={12} className="inline mr-1" /> Group ({groups.length})
        </button>
        <button
          onClick={() => setTab("direct")}
          className={`flex-1 py-2 rounded-full text-xs font-medium transition-colors ${
            tab === "direct" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
          }`}
        >
          <MessageCircle size={12} className="inline mr-1" /> Direct ({direct.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-hide mt-3">
        {loading && <p className="text-sm text-muted-foreground py-8 text-center">Loading…</p>}
        {!loading && error && (
          <div className="px-8 pt-10 text-center">
            <p className="text-sm font-medium text-destructive">Couldn't load chats</p>
            <p className="text-xs text-muted-foreground mt-1">{error}</p>
          </div>
        )}

        {!loading && !error && tab === "groups" && (
          <>
            {isAdmin && (
              <button
                onClick={() => navigate(ROUTES.groupChatCreate)}
                className="mx-4 mb-3 w-[calc(100%-2rem)] flex items-center justify-center gap-2 py-3 rounded-xl border-2 border-dashed border-primary/40 text-primary text-sm font-medium"
              >
                <Plus size={16} /> Create Group Chat
              </button>
            )}
            {groups.length === 0 && (
              <div className="flex flex-col items-center justify-center pt-10 px-8 text-center">
                <Users size={36} className="text-muted-foreground mb-3" />
                <p className="text-sm font-medium">No group chats yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {isAdmin ? "Create one to get the conversation started." : "Admins can start group chats around topics."}
                </p>
              </div>
            )}
            {groups.map((g) => (
              <button
                key={g.id}
                onClick={() => navigate(toGroupChatThread(g.id))}
                className="w-full flex items-center gap-3 px-4 py-3 border-b border-border text-left active:bg-secondary/50 transition-colors"
              >
                <div className="w-12 h-12 bg-accent/15 rounded-full flex items-center justify-center text-accent flex-shrink-0">
                  <Users size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground truncate flex items-center gap-1.5">
                      {g.title}
                      {g.is_locked && <Lock size={10} className="text-muted-foreground" />}
                    </p>
                    {g.last_at && (
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(g.last_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">
                    {g.last_message ?? g.topic ?? "No messages yet"}
                  </p>
                </div>
              </button>
            ))}
          </>
        )}

        {!loading && !error && tab === "direct" && (
          <>
            {direct.length === 0 && (
              <div className="flex flex-col items-center justify-center pt-20 px-8 text-center">
                <MessageCircle size={36} className="text-muted-foreground mb-3" />
                <p className="text-sm font-medium">No direct messages yet</p>
                <p className="text-xs text-muted-foreground mt-1">Start a chat from a member's profile.</p>
              </div>
            )}
            {direct.map((c) => (
              <button
                key={c.id}
                onClick={() => navigate(toChatThread(c.id))}
                className="w-full flex items-center gap-3 px-4 py-3 border-b border-border text-left active:bg-secondary/50 transition-colors"
              >
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
                  {(c.other?.display_name ?? "?").charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-foreground truncate">{c.other?.display_name ?? "Member"}</p>
                    {c.last_at && <span className="text-[10px] text-muted-foreground">{new Date(c.last_at).toLocaleDateString()}</span>}
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{c.last_message ?? "No messages yet"}</p>
                </div>
              </button>
            ))}
          </>
        )}
      </div>
      <BottomNav />
    </div>
  );
};

export default ChatPage;
