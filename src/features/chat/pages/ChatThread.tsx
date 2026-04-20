import { useState } from "react";
import { Send } from "lucide-react";
import { AppHeader } from "@/shared/components/layout";
import { mockMessages } from "@/data/mock";
import type { ChatMessage } from "@/shared/types";

const ChatThread = () => {
  const [messages, setMessages] = useState<ChatMessage[]>(mockMessages);
  const [input, setInput] = useState("");

  const sendMessage = () => {
    const text = input.trim();
    if (!text) return;
    const newMsg: ChatMessage = {
      id: String(messages.length + 1),
      sender: "You",
      text,
      time: "Now",
      isMe: true,
    };
    setMessages([...messages, newMsg]);
    setInput("");
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="General Discussion" showBack />
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 scrollbar-hide">
        {messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
      </div>
      <div className="p-3 border-t border-border flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && sendMessage()}
          placeholder="Type a message..."
          className="flex-1 h-10 px-4 rounded-full bg-secondary text-sm outline-none"
        />
        <button
          onClick={sendMessage}
          className="w-10 h-10 bg-primary rounded-full flex items-center justify-center"
          aria-label="Send message"
        >
          <Send size={16} className="text-primary-foreground" />
        </button>
      </div>
    </div>
  );
};

const MessageBubble = ({ message }: { message: ChatMessage }) => (
  <div className={`flex ${message.isMe ? "justify-end" : "justify-start"}`}>
    <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
      message.isMe
        ? "bg-primary text-primary-foreground rounded-br-md"
        : "bg-card border border-border text-foreground rounded-bl-md"
    }`}>
      {!message.isMe && <p className="text-[10px] font-semibold text-accent mb-0.5">{message.sender}</p>}
      <p className="text-sm">{message.text}</p>
      <p className={`text-[10px] mt-1 ${message.isMe ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
        {message.time}
      </p>
    </div>
  </div>
);

export default ChatThread;
