import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Lock, Send } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { messagesService } from "@/services/messages";
import { supabase } from "@/lib/supabase";
import { toast } from "@/hooks/use-toast";
import type { DirectMessage } from "@/shared/types/database";

type LocalDirectMessage = DirectMessage & { tempId?: string; pending?: boolean };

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

const mergeDirectMessage = (prev: LocalDirectMessage[], msg: DirectMessage) => {
  const existing = prev.findIndex((m) => m.id === msg.id);
  if (existing !== -1) {
    const next = [...prev];
    next[existing] = msg;
    return next;
  }

  const optimistic = prev.findIndex(
    (m) => m.pending && m.sender_id === msg.sender_id && m.body === msg.body && m.conversation_id === msg.conversation_id,
  );
  if (optimistic !== -1) {
    const next = [...prev];
    next[optimistic] = msg;
    return next;
  }

  return [...prev, msg];
};

const ChatThread = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [messages, setMessages] = useState<LocalDirectMessage[]>([]);
  const [input, setInput] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Load + realtime
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const loadMessages = async () => {
      try {
        setLoadError(null);
        const rows = await messagesService.listMessages(id);
        if (!cancelled) setMessages(rows);
      } catch (error) {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : "Couldn't load messages";
          setLoadError(message);
          toast({ title: "Couldn't load messages", description: message, variant: "destructive" });
        }
      }
    };
    void loadMessages();

    const channel = supabase
      .channel(`chat:${id}`)
      .on("postgres_changes",
        { event: "*", schema: "public", table: "direct_messages", filter: `conversation_id=eq.${id}` },
        (payload) => {
          if (payload.eventType === "INSERT" && isDirectMessage(payload.new)) {
            const msg = payload.new;
            setMessages((prev) => mergeDirectMessage(prev, msg));
          } else if (payload.eventType === "UPDATE" && isDirectMessage(payload.new)) {
            const msg = payload.new;
            setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
          } else if (payload.eventType === "DELETE" && isDirectMessage(payload.old)) {
            const msg = payload.old;
            setMessages((prev) => prev.filter((m) => m.id !== msg.id));
          }
        },
      )
      .subscribe();
    return () => { cancelled = true; void supabase.removeChannel(channel); };
  }, [id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || !id || !user) return;
    const tempId = `temp:${crypto.randomUUID()}`;
    const optimistic: LocalDirectMessage = {
      id: tempId,
      tempId,
      pending: true,
      conversation_id: id,
      sender_id: user.id,
      body: text,
      created_at: new Date().toISOString(),
    };
    setInput("");
    setMessages((prev) => mergeDirectMessage(prev, optimistic));
    try {
      const sent = await messagesService.send(id, user.id, text);
      if (!isMountedRef.current) return;
      setMessages((prev) => mergeDirectMessage(prev, sent));
    } catch (error) {
      if (!isMountedRef.current) return;
      setMessages((prev) => prev.filter((m) => m.tempId !== tempId));
      setInput(text);
      const message = error instanceof Error ? error.message : "Couldn't send message";
      toast({ title: "Couldn't send", description: message, variant: "destructive" });
    }
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Direct Message" showBack />
      <div className="px-4 py-2 bg-primary/5 border-b border-border flex items-center gap-1.5">
        <Lock size={11} className="text-primary flex-shrink-0" />
        <p className="text-[11px] text-muted-foreground leading-tight">
          Private — only you and the other person can read this conversation.
        </p>
      </div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-2 scrollbar-hide">
        {loadError && (
          <div className="py-8 text-center">
            <p className="text-xs text-destructive">Couldn't load messages</p>
            <button type="button" onClick={() => window.location.reload()} className="mt-2 text-xs font-medium text-primary">
              Retry
            </button>
          </div>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === user?.id;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[75%] rounded-2xl px-4 py-2 ${
                mine ? "bg-primary text-primary-foreground rounded-br-md" : "bg-card border border-border text-foreground rounded-bl-md"
              }`}>
                <p className="text-sm whitespace-pre-wrap">{m.body}</p>
                <p className={`text-[10px] mt-1 ${mine ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                  {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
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
          placeholder="Type a message..."
          className="flex-1 h-10 px-4 rounded-full bg-secondary text-sm outline-none"
        />
        <button onClick={send} className="w-10 h-10 bg-primary rounded-full flex items-center justify-center" aria-label="Send">
          <Send size={16} className="text-primary-foreground" />
        </button>
      </div>
    </div>
  );
};

export default ChatThread;
