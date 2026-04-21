import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { messagesService, type ConversationSummary } from "@/services/messages";
import { supabase } from "@/lib/supabase";
import { toChatThread } from "@/shared/constants/routes";
import type { DirectMessage } from "@/shared/types/database";

const sortByLastAt = (rows: ConversationSummary[]) =>
  [...rows].sort((a, b) => (b.last_at ?? "").localeCompare(a.last_at ?? ""));

const ChatPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [convs, setConvs] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    const load = () =>
      messagesService
        .listMyConversations(user.id)
        .then((rows) => {
          if (cancelled) return;
          setConvs(sortByLastAt(rows));
        })
        .catch((err) => {
          if (cancelled) return;
          console.error("[ChatPage] failed to load conversations", err);
          setError(err?.message ?? "Failed to load conversations");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });

    load();

    // Realtime: listen for any new DM, then bump the matching conversation.
    // If the message belongs to a conversation we don't have yet (e.g. a brand
    // new chat someone just started with us), refetch the list.
    const channel = supabase
      .channel(`inbox:${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages" },
        (payload) => {
          const msg = payload.new as DirectMessage;
          setConvs((prev) => {
            const idx = prev.findIndex((c) => c.id === msg.conversation_id);
            if (idx === -1) {
              // Unknown conversation — could be a new one for us. Refetch.
              load();
              return prev;
            }
            const next = [...prev];
            next[idx] = {
              ...next[idx],
              last_message: msg.body,
              last_at: msg.created_at,
            };
            return sortByLastAt(next);
          });
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [user]);

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Chats" />
      <div className="flex-1 overflow-y-auto scrollbar-hide">
        {loading && <p className="text-sm text-muted-foreground py-8 text-center">Loading…</p>}
        {!loading && error && (
          <div className="px-8 pt-10 text-center">
            <p className="text-sm font-medium text-destructive">Couldn't load chats</p>
            <p className="text-xs text-muted-foreground mt-1">{error}</p>
          </div>
        )}
        {!loading && !error && convs.length === 0 && (
          <div className="flex flex-col items-center justify-center pt-20 px-8 text-center">
            <MessageCircle size={36} className="text-muted-foreground mb-3" />
            <p className="text-sm font-medium">No conversations yet</p>
            <p className="text-xs text-muted-foreground mt-1">Start a chat from a member's profile.</p>
          </div>
        )}
        {convs.map((c) => (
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
      </div>
      <BottomNav />
    </div>
  );
};

export default ChatPage;
