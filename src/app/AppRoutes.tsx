import { Route, Routes } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";

import Index from "@/pages/Index";
import NotFound from "@/pages/NotFound";

import Welcome from "@/features/onboarding/pages/Welcome";
import EmailEntry from "@/features/onboarding/pages/EmailEntry";
import OTPVerify from "@/features/onboarding/pages/OTPVerify";
import OnboardingSuccess from "@/features/onboarding/pages/OnboardingSuccess";

import FindWasal from "@/features/community/pages/FindWasal";
import GeoDiscovery from "@/features/community/pages/GeoDiscovery";
import JoinWasal from "@/features/community/pages/JoinWasal";
import CreateWasal from "@/features/community/pages/CreateWasal";
import AskQuestion from "@/features/community/pages/AskQuestion";

import HomePage from "@/features/home/pages/HomePage";
import FeedPostDetail from "@/features/home/pages/FeedPostDetail";
import MembersPage from "@/features/members/pages/MembersPage";
import MemberProfile from "@/features/members/pages/MemberProfile";
import EventsPage from "@/features/events/pages/EventsPage";
import CreateEvent from "@/features/events/pages/CreateEvent";
import ChatPage from "@/features/chat/pages/ChatPage";
import ChatThread from "@/features/chat/pages/ChatThread";
import GroupChatThread from "@/features/chat/pages/GroupChatThread";
import CreateGroupChat from "@/features/chat/pages/CreateGroupChat";
import ServicesPage from "@/features/services/pages/ServicesPage";
import CreateService from "@/features/services/pages/CreateService";
import MediaPage from "@/features/media/pages/MediaPage";
import MediaModeration from "@/features/media/pages/MediaModeration";
import WelfarePage from "@/features/welfare/pages/WelfarePage";
import MarketplacePage from "@/features/marketplace/pages/MarketplacePage";
import ListingForm from "@/features/marketplace/pages/ListingForm";
import ListingDetailPage from "@/features/marketplace/pages/ListingDetailPage";
import AdminPage from "@/features/admin/pages/AdminPage";
import AdminAnnounce from "@/features/admin/pages/AdminAnnounce";
import AdminUpdate from "@/features/admin/pages/AdminUpdate";
import AdminPoll from "@/features/admin/pages/AdminPoll";
import ModerationAlertsPage from "@/features/admin/pages/ModerationAlertsPage";
import ManageAdminsPage from "@/features/admin/pages/ManageAdminsPage";
import ActivityLogPage from "@/features/admin/pages/ActivityLogPage";
import PollsListPage from "@/features/polls/pages/PollsListPage";
import ProfilePage from "@/features/profile/pages/ProfilePage";

import MosqueSchedule from "@/features/mosque/pages/MosqueSchedule";
import NewScheduleEntry from "@/features/mosque/pages/NewScheduleEntry";
import PrayerNotificationsPage from "@/features/mosque/pages/PrayerNotificationsPage";
import MosqueAdminSettings from "@/features/mosque/pages/MosqueAdminSettings";

import RequireAuth from "@/features/auth/RequireAuth";
import RequireWasalRole from "@/features/auth/RequireWasalRole";
import { AppErrorBoundary } from "@/components/system/AppErrorBoundary";

/**
 * All routes in one table. Routes that require a logged-in user are
 * wrapped in <RequireAuth>. Routes restricted to admins / main admin
 * are additionally wrapped in <RequireWasalRole> for a consistent UI
 * gate on top of the server-side RLS / RPC checks.
 */
const page = (el: JSX.Element) => <AppErrorBoundary>{el}</AppErrorBoundary>;
const guarded = (el: JSX.Element) => page(<RequireAuth>{el}</RequireAuth>);
const adminOnly = (el: JSX.Element, title: string) =>
  guarded(<RequireWasalRole level="admin" title={title}>{el}</RequireWasalRole>);
const mainAdminOnly = (el: JSX.Element, title: string) =>
  guarded(<RequireWasalRole level="main_admin" title={title}>{el}</RequireWasalRole>);

const AppRoutes = () => (
  <Routes>
    <Route path={ROUTES.index} element={page(<Index />)} />

    {/* Public onboarding */}
    <Route path={ROUTES.welcome} element={page(<Welcome />)} />
    <Route path={ROUTES.onboardingPhone} element={page(<EmailEntry />)} />
    <Route path={ROUTES.onboardingOtp} element={page(<OTPVerify />)} />

    {/* Authenticated onboarding (profile setup) */}
    <Route path={ROUTES.onboardingSuccess} element={guarded(<OnboardingSuccess />)} />

    {/* Community discovery — requires auth */}
    <Route path={ROUTES.findWasal} element={guarded(<FindWasal />)} />
    <Route path={ROUTES.geoDiscovery} element={guarded(<GeoDiscovery />)} />
    <Route path={ROUTES.joinWasal} element={guarded(<JoinWasal />)} />
    <Route path={ROUTES.createWasal} element={guarded(<CreateWasal />)} />
    <Route path={ROUTES.askQuestion} element={guarded(<AskQuestion />)} />

    {/* Main bottom-tab pages */}
    <Route path={ROUTES.home} element={guarded(<HomePage />)} />
    <Route path={ROUTES.feedPost} element={guarded(<FeedPostDetail />)} />
    <Route path={ROUTES.members} element={guarded(<MembersPage />)} />
    <Route path={ROUTES.memberProfile} element={guarded(<MemberProfile />)} />
    <Route path={ROUTES.events} element={guarded(<EventsPage />)} />
    <Route path={ROUTES.createEvent} element={guarded(<CreateEvent />)} />
    <Route path={ROUTES.chat} element={guarded(<ChatPage />)} />
    <Route path={ROUTES.chatThread} element={guarded(<ChatThread />)} />
    <Route path={ROUTES.groupChatCreate} element={guarded(<CreateGroupChat />)} />
    <Route path={ROUTES.groupChatThread} element={guarded(<GroupChatThread />)} />
    <Route path={ROUTES.profile} element={guarded(<ProfilePage />)} />

    {/* Secondary (still mock for now) */}
    <Route path={ROUTES.services} element={guarded(<ServicesPage />)} />
    <Route path={ROUTES.createService} element={guarded(<CreateService />)} />
    <Route path={ROUTES.media} element={guarded(<MediaPage />)} />
    <Route path={ROUTES.mediaModerate} element={adminOnly(<MediaModeration />, "Moderate Media")} />
    <Route path={ROUTES.welfare} element={guarded(<WelfarePage />)} />
    <Route path={ROUTES.marketplace} element={guarded(<MarketplacePage />)} />
    <Route path={ROUTES.marketplaceCreate} element={guarded(<ListingForm />)} />
    <Route path={ROUTES.marketplaceDetail} element={guarded(<ListingDetailPage />)} />
    <Route path={ROUTES.marketplaceEdit} element={guarded(<ListingForm />)} />

    {/* Admin */}
    <Route path={ROUTES.admin} element={adminOnly(<AdminPage />, "Admin Panel")} />
    <Route path={ROUTES.adminAnnounce} element={adminOnly(<AdminAnnounce />, "New Announcement")} />
    <Route path={ROUTES.adminUpdate} element={adminOnly(<AdminUpdate />, "Post Update")} />
    <Route path={ROUTES.adminPoll} element={adminOnly(<AdminPoll />, "Create Poll")} />
    <Route path={ROUTES.moderationAlerts} element={adminOnly(<ModerationAlertsPage />, "Moderation Alerts")} />
    <Route path={ROUTES.adminManageAdmins} element={mainAdminOnly(<ManageAdminsPage />, "Manage Admins")} />
    <Route path={ROUTES.adminActivityLog} element={adminOnly(<ActivityLogPage />, "Activity Log")} />
    <Route path={ROUTES.pollsList} element={guarded(<PollsListPage />)} />

    {/* Mosque-only religious services */}
    <Route path={ROUTES.mosqueSchedule} element={guarded(<MosqueSchedule />)} />
    <Route path={ROUTES.mosqueScheduleNew} element={adminOnly(<NewScheduleEntry />, "New Schedule Entry")} />
    <Route path={ROUTES.mosqueNotifications} element={guarded(<PrayerNotificationsPage />)} />
    <Route path={ROUTES.mosqueAdminSettings} element={adminOnly(<MosqueAdminSettings />, "Mosque Settings")} />

    <Route path="*" element={page(<NotFound />)} />
  </Routes>
);

export default AppRoutes;
