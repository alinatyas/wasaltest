/**
 * Centralized route definitions.
 * Use these constants instead of hard-coded strings to keep navigation safe.
 *
 * For dynamic routes use the helper functions (e.g. memberProfile(id)).
 */

export const ROUTES = {
  index: "/",

  // Onboarding
  welcome: "/welcome",
  onboardingPhone: "/onboarding/phone",
  onboardingOtp: "/onboarding/otp",
  onboardingSuccess: "/onboarding/success",

  // Community discovery
  findWasal: "/find-wasal",
  geoDiscovery: "/geo-discovery",
  joinWasal: "/join-wasal/:id",
  createWasal: "/create-wasal",
  askQuestion: "/ask",

  // Main app (bottom-nav)
  home: "/home",
  feedPost: "/feed/:id",
  members: "/members",
  memberProfile: "/members/:id",
  events: "/events",
  createEvent: "/events/create",
  chat: "/chat",
  chatThread: "/chat/:id",
  groupChatThread: "/chat/group/:id",
  groupChatCreate: "/chat/group/new",
  moderationAlerts: "/admin/alerts",
  profile: "/profile",

  // Secondary
  services: "/services",
  createService: "/services/create",
  media: "/media",
  mediaModerate: "/media/moderate",
  welfare: "/welfare",
  marketplace: "/marketplace",
  marketplaceCreate: "/marketplace/new",
  marketplaceDetail: "/marketplace/:id",
  marketplaceEdit: "/marketplace/:id/edit",

  // Admin
  admin: "/admin",
  adminAnnounce: "/admin/announce",
  adminUpdate: "/admin/update",
  adminPoll: "/admin/poll",
  adminManageAdmins: "/admin/admins",
  adminActivityLog: "/admin/activity",
  pollsList: "/polls",

  // Mosque-only religious services
  mosqueSchedule: "/mosque/schedule",
  mosqueScheduleNew: "/mosque/schedule/new",
  mosqueNotifications: "/mosque/notifications",
  mosqueAdminSettings: "/mosque/admin",
} as const;

/** Helpers for dynamic params */
export const toJoinWasal = (id: string) => `/join-wasal/${id}`;
export const toMemberProfile = (id: string) => `/members/${id}`;
export const toChatThread = (id: string) => `/chat/${id}`;
export const toGroupChatThread = (id: string) => `/chat/group/${id}`;
export const toFeedPost = (id: string) => `/feed/${id}`;
export const toMarketplaceDetail = (id: string) => `/marketplace/${id}`;
export const toMarketplaceEdit = (id: string) => `/marketplace/${id}/edit`;
