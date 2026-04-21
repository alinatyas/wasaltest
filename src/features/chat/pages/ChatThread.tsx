import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Lock, Send } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { useAuth } from "@/features/auth/AuthProvider";
import { messagesService } from "@/services/messages";
import { supabase } from "@/lib/supabase";
import type { DirectMessage } from "@/shared/types/database";

const ChatThread = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load + realtime
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    messagesService.listMessages(id).then((rows) => { if (!cancelled) setMessages(rows); });

    const channel = supabase
      .channel(`dm:${id}`)
      .on("postgres_changes",
        { event: "INSERT", schema: "public", table: "direct_messages", filter: `conversation_id=eq.${id}` },
        (payload) => setMessages((prev) => [...prev, payload.new as DirectMessage]),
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
    setInput("");
    try {
      await messagesService.send(id, user.id, text);
    } catch {
      setInput(text);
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
