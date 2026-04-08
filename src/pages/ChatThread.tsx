import { useState } from "react";
import { Send } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { mockMessages } from "@/data/mockData";

const ChatThread = () => {
  const [messages, setMessages] = useState(mockMessages);
  const [input, setInput] = useState("");

  const sendMessage = () => {
    if (!input.trim()) return;
    setMessages([...messages, { id: String(messages.length + 1), sender: "You", text: input, time: "Now", isMe: true }]);
    setInput("");
  };

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="General Discussion" showBack />
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 scrollbar-hide">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.isMe ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
              msg.isMe ? "bg-primary text-primary-foreground rounded-br-md" : "bg-card border border-border text-foreground rounded-bl-md"
            }`}>
              {!msg.isMe && <p className="text-[10px] font-semibold text-accent mb-0.5">{msg.sender}</p>}
              <p className="text-sm">{msg.text}</p>
              <p className={`text-[10px] mt-1 ${msg.isMe ? "text-primary-foreground/60" : "text-muted-foreground"}`}>{msg.time}</p>
            </div>
          </div>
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
        <button onClick={sendMessage} className="w-10 h-10 bg-primary rounded-full flex items-center justify-center">
          <Send size={16} className="text-primary-foreground" />
        </button>
      </div>
    </div>
  );
};

export default ChatThread;
