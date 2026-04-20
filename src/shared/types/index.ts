/**
 * Shared domain types used across features.
 * Keep this file flat — one source of truth for entity shapes.
 */

export type MemberStatus = "active" | "inactive";
export type MemberRole = "Admin" | "Moderator" | "Member";
export type MemberType = "Resident" | "Business Owner" | "Religious Leader" | "Visitor";

export interface Member {
  id: string;
  name: string;
  role: MemberRole;
  skills: string[];
  avatar: string;
  status: MemberStatus;
  phone: string;
  type: MemberType | string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  date: string;
  author: string;
}

export type EventType = "Community" | "Religious" | "Sports" | "Social";

export interface CommunityEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
  type: EventType | string;
  attendees: number;
  description: string;
}

export type PrayerName = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";
export type PrayerTimes = Record<PrayerName, string>;

export type ServiceType = "help" | "giveaway" | "exchange";

export interface ServicePost {
  id: string;
  title: string;
  type: ServiceType;
  author: string;
  date: string;
  description: string;
  urgent: boolean;
}

export interface Chat {
  id: string;
  name: string;
  lastMessage: string;
  lastTime: string;
  unread: number;
  members: number;
}

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  isMe: boolean;
}

export interface MediaItem {
  id: string;
  type: "photo" | "video";
  caption: string;
  date: string;
  approved: boolean;
}

export type WasalType = "Mosque" | "Residential" | "Majlis" | "Social Center";

export interface Wasal {
  id: string;
  name: string;
  type: WasalType | string;
  members: number;
  zone: string;
  lat: number;
  lng: number;
}

export interface WelfareAlert {
  id: string;
  member: string;
  lastActive: string;
  status: "no_response" | "responded";
  contacted: boolean;
}

export interface AdminStats {
  pendingMembers: number;
  pendingMedia: number;
  welfareAlerts: number;
  totalMembers: number;
  activeToday: number;
}
