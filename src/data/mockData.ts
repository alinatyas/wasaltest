export const mockMembers = [
  { id: "1", name: "Ahmed Al-Rashid", role: "Admin", skills: ["Plumbing", "Electrical"], avatar: "AR", status: "active", phone: "+966 50 123 4567", type: "Resident" },
  { id: "2", name: "Fatima Hassan", role: "Member", skills: ["Medical", "First Aid"], avatar: "FH", status: "active", phone: "+966 50 234 5678", type: "Resident" },
  { id: "3", name: "Omar Khalid", role: "Member", skills: ["Legal", "Accounting"], avatar: "OK", status: "active", phone: "+966 50 345 6789", type: "Resident" },
  { id: "4", name: "Aisha Mohammed", role: "Member", skills: ["Teaching", "Childcare"], avatar: "AM", status: "inactive", phone: "+966 50 456 7890", type: "Resident" },
  { id: "5", name: "Yusuf Ibrahim", role: "Member", skills: ["Carpentry", "Painting"], avatar: "YI", status: "active", phone: "+966 50 567 8901", type: "Business Owner" },
  { id: "6", name: "Mariam Ali", role: "Moderator", skills: ["Cooking", "Event Planning"], avatar: "MA", status: "active", phone: "+966 50 678 9012", type: "Resident" },
  { id: "7", name: "Hassan Noor", role: "Member", skills: ["IT Support", "Networking"], avatar: "HN", status: "active", phone: "+966 50 789 0123", type: "Resident" },
  { id: "8", name: "Layla Qasim", role: "Member", skills: ["Nursing", "Elder Care"], avatar: "LQ", status: "inactive", phone: "+966 50 890 1234", type: "Resident" },
];

export const mockAnnouncements = [
  { id: "1", title: "Community Iftar Tonight", body: "Join us at the community hall at 6:30 PM for the weekly community Iftar. Everyone is welcome!", pinned: true, date: "2026-04-08", author: "Ahmed Al-Rashid" },
  { id: "2", title: "Water Supply Maintenance", body: "Scheduled water maintenance on April 10th from 9 AM to 2 PM. Please store water in advance.", pinned: true, date: "2026-04-07", author: "Admin" },
  { id: "3", title: "New Playground Equipment", body: "The children's playground has been upgraded with new equipment. Thank you to all who donated!", pinned: false, date: "2026-04-06", author: "Mariam Ali" },
  { id: "4", title: "Lost Cat Found", body: "A grey tabby cat was found near Block 7. Contact Fatima if this is your pet.", pinned: false, date: "2026-04-05", author: "Fatima Hassan" },
];

export const mockEvents = [
  { id: "1", title: "Community Clean-up Day", date: "2026-04-12", time: "8:00 AM", location: "Main Park", type: "Community", attendees: 23, description: "Monthly neighborhood cleanup. Gloves and bags provided." },
  { id: "2", title: "Friday Prayer & Lecture", date: "2026-04-10", time: "12:30 PM", location: "Al-Noor Mosque", type: "Religious", attendees: 85, description: "Sheikh Abdul Rahman on community bonds." },
  { id: "3", title: "Kids Football Tournament", date: "2026-04-15", time: "4:00 PM", location: "Sports Field", type: "Sports", attendees: 40, description: "Ages 8-14. Register at the community office." },
  { id: "4", title: "Women's Crafts Workshop", date: "2026-04-18", time: "10:00 AM", location: "Community Hall", type: "Social", attendees: 15, description: "Learn traditional embroidery techniques." },
];

export const mockPrayerTimes = {
  fajr: "4:45 AM",
  dhuhr: "12:15 PM",
  asr: "3:35 PM",
  maghrib: "6:25 PM",
  isha: "7:55 PM",
};

export const mockServices = [
  { id: "1", title: "Need Help Moving Furniture", type: "help", author: "Omar Khalid", date: "2026-04-08", description: "Moving to a new apartment in Block 3. Need 2-3 helpers on Saturday morning.", urgent: false },
  { id: "2", title: "Free Children's Books", type: "giveaway", author: "Aisha Mohammed", date: "2026-04-07", description: "30+ books for ages 4-10. Pick up from Block 5, Apt 12.", urgent: false },
  { id: "3", title: "Elderly Neighbor Needs Groceries", type: "help", author: "Fatima Hassan", date: "2026-04-08", description: "Uncle Mahmoud in Block 2 needs grocery delivery. He's recovering from surgery.", urgent: true },
  { id: "4", title: "Drill & Tool Set Available", type: "exchange", author: "Yusuf Ibrahim", date: "2026-04-06", description: "Bosch drill set available for borrowing. Return within 3 days.", urgent: false },
];

export const mockChats = [
  { id: "1", name: "General Discussion", lastMessage: "See you all tonight!", lastTime: "2:30 PM", unread: 3, members: 45 },
  { id: "2", name: "Maintenance & Repairs", lastMessage: "The electrician is available tomorrow", lastTime: "1:15 PM", unread: 0, members: 28 },
  { id: "3", name: "Parents & Kids", lastMessage: "Football practice cancelled due to rain", lastTime: "11:00 AM", unread: 5, members: 32 },
  { id: "4", name: "Marketplace", lastMessage: "Selling a used bicycle, good condition", lastTime: "Yesterday", unread: 0, members: 50 },
];

export const mockMessages = [
  { id: "1", sender: "Ahmed Al-Rashid", text: "Assalamu alaikum everyone! Don't forget about tonight's Iftar.", time: "2:25 PM", isMe: false },
  { id: "2", sender: "Fatima Hassan", text: "Wa alaikum assalam! I'm bringing dessert 🍰", time: "2:27 PM", isMe: false },
  { id: "3", sender: "You", text: "See you all tonight!", time: "2:30 PM", isMe: true },
  { id: "4", sender: "Mariam Ali", text: "JazakAllah khair for organizing this Ahmed!", time: "2:32 PM", isMe: false },
];

export const mockMediaItems = [
  { id: "1", type: "photo", caption: "Community Iftar last Friday", date: "2026-04-04", approved: true },
  { id: "2", type: "photo", caption: "New playground equipment", date: "2026-04-03", approved: true },
  { id: "3", type: "photo", caption: "Eid celebration 2026", date: "2026-03-31", approved: true },
  { id: "4", type: "photo", caption: "Kids art competition", date: "2026-03-28", approved: true },
  { id: "5", type: "photo", caption: "Garden cleanup volunteers", date: "2026-03-25", approved: true },
  { id: "6", type: "photo", caption: "Pending: Block party", date: "2026-04-07", approved: false },
];

export const mockWasals = [
  { id: "1", name: "Al-Noor Community", type: "Mosque", members: 120, zone: "District 5", lat: 24.72, lng: 46.68 },
  { id: "2", name: "Green Valley Residences", type: "Residential", members: 85, zone: "District 3", lat: 24.73, lng: 46.69 },
  { id: "3", name: "Al-Majlis Center", type: "Majlis", members: 45, zone: "District 5", lat: 24.71, lng: 46.67 },
  { id: "4", name: "Sunrise Social Hub", type: "Social Center", members: 65, zone: "District 7", lat: 24.74, lng: 46.70 },
];

export const mockWelfareAlerts = [
  { id: "1", member: "Aisha Mohammed", lastActive: "3 days ago", status: "no_response", contacted: false },
  { id: "2", member: "Layla Qasim", lastActive: "5 days ago", status: "no_response", contacted: true },
];

export const mockAdminStats = {
  pendingMembers: 3,
  pendingMedia: 2,
  welfareAlerts: 2,
  totalMembers: 120,
  activeToday: 78,
};
