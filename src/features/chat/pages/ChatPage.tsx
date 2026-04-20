import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { AppHeader, BottomNav } from "@/shared/components/layout";
import { mockChats } from "@/data/mock";
import { toChatThread } from "@/shared/constants/routes";

const ChatPage = () => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col h-full bg-background">
      <AppHeader title="Chats" rightAction={<Plus size={20} />} />
      <div className="flex-1 overflow-y-auto scrollbar-hide">
        {mockChats.map((chat) => (
          <button
            key={chat.id}
            onClick={() => navigate(toChatThread(chat.id))}
            className="w-full flex items-center gap-3 px-4 py-3 border-b border-border text-left active:bg-secondary/50 transition-colors"
          >
            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center text-primary font-bold text-sm flex-shrink-0">
              {chat.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-foreground truncate">{chat.name}</p>
                <span className="text-[10px] text-muted-foreground">{chat.lastTime}</span>
              </div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-muted-foreground truncate">{chat.lastMessage}</p>
                {chat.unread > 0 && (
                  <span className="w-5 h-5 bg-primary rounded-full text-primary-foreground text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                    {chat.unread}
                  </span>
                )}
              </div>
            </div>
          </button>
        ))}
      </div>
      <BottomNav />
    </div>
  );
};

export default ChatPage;
