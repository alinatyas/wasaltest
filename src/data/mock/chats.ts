import type { Chat, ChatMessage } from "@/shared/types";

export const mockChats: Chat[] = [
  { id: "1", name: "General Discussion", lastMessage: "See you all tonight!", lastTime: "2:30 PM", unread: 3, members: 45 },
  { id: "2", name: "Maintenance & Repairs", lastMessage: "The electrician is available tomorrow", lastTime: "1:15 PM", unread: 0, members: 28 },
  { id: "3", name: "Parents & Kids", lastMessage: "Football practice cancelled due to rain", lastTime: "11:00 AM", unread: 5, members: 32 },
  { id: "4", name: "Marketplace", lastMessage: "Selling a used bicycle, good condition", lastTime: "Yesterday", unread: 0, members: 50 },
];

export const mockMessages: ChatMessage[] = [
  { id: "1", sender: "Ahmed Al-Rashid", text: "Assalamu alaikum everyone! Don't forget about tonight's Iftar.", time: "2:25 PM", isMe: false },
  { id: "2", sender: "Fatima Hassan", text: "Wa alaikum assalam! I'm bringing dessert 🍰", time: "2:27 PM", isMe: false },
  { id: "3", sender: "You", text: "See you all tonight!", time: "2:30 PM", isMe: true },
  { id: "4", sender: "Mariam Ali", text: "JazakAllah khair for organizing this Ahmed!", time: "2:32 PM", isMe: false },
];
