import type { Member } from "@/shared/types";

export const mockMembers: Member[] = [
  { id: "1", name: "Ahmed Al-Rashid", role: "Admin", skills: ["Plumbing", "Electrical"], avatar: "AR", status: "active", phone: "+966 50 123 4567", type: "Resident" },
  { id: "2", name: "Fatima Hassan", role: "Member", skills: ["Medical", "First Aid"], avatar: "FH", status: "active", phone: "+966 50 234 5678", type: "Resident" },
  { id: "3", name: "Omar Khalid", role: "Member", skills: ["Legal", "Accounting"], avatar: "OK", status: "active", phone: "+966 50 345 6789", type: "Resident" },
  { id: "4", name: "Aisha Mohammed", role: "Member", skills: ["Teaching", "Childcare"], avatar: "AM", status: "inactive", phone: "+966 50 456 7890", type: "Resident" },
  { id: "5", name: "Yusuf Ibrahim", role: "Member", skills: ["Carpentry", "Painting"], avatar: "YI", status: "active", phone: "+966 50 567 8901", type: "Business Owner" },
  { id: "6", name: "Mariam Ali", role: "Moderator", skills: ["Cooking", "Event Planning"], avatar: "MA", status: "active", phone: "+966 50 678 9012", type: "Resident" },
  { id: "7", name: "Hassan Noor", role: "Member", skills: ["IT Support", "Networking"], avatar: "HN", status: "active", phone: "+966 50 789 0123", type: "Resident" },
  { id: "8", name: "Layla Qasim", role: "Member", skills: ["Nursing", "Elder Care"], avatar: "LQ", status: "inactive", phone: "+966 50 890 1234", type: "Resident" },
];
