import { Route, Routes } from "react-router-dom";
import { ROUTES } from "@/shared/constants/routes";

import Index from "@/pages/Index";
import NotFound from "@/pages/NotFound";

import Welcome from "@/features/onboarding/pages/Welcome";
import PhoneEntry from "@/features/onboarding/pages/PhoneEntry";
import OTPVerify from "@/features/onboarding/pages/OTPVerify";
import OnboardingSuccess from "@/features/onboarding/pages/OnboardingSuccess";

import FindWasal from "@/features/community/pages/FindWasal";
import GeoDiscovery from "@/features/community/pages/GeoDiscovery";
import JoinWasal from "@/features/community/pages/JoinWasal";
import CreateWasal from "@/features/community/pages/CreateWasal";

import HomePage from "@/features/home/pages/HomePage";
import MembersPage from "@/features/members/pages/MembersPage";
import MemberProfile from "@/features/members/pages/MemberProfile";
import EventsPage from "@/features/events/pages/EventsPage";
import CreateEvent from "@/features/events/pages/CreateEvent";
import ChatPage from "@/features/chat/pages/ChatPage";
import ChatThread from "@/features/chat/pages/ChatThread";
import ServicesPage from "@/features/services/pages/ServicesPage";
import CreateService from "@/features/services/pages/CreateService";
import MediaPage from "@/features/media/pages/MediaPage";
import WelfarePage from "@/features/welfare/pages/WelfarePage";
import AdminPage from "@/features/admin/pages/AdminPage";
import AdminAnnounce from "@/features/admin/pages/AdminAnnounce";
import AdminPoll from "@/features/admin/pages/AdminPoll";
import ProfilePage from "@/features/profile/pages/ProfilePage";

/**
 * Single source of truth for the app's route table.
 * All paths reference {@link ROUTES} so we never duplicate route strings.
 */
const AppRoutes = () => (
  <Routes>
    <Route path={ROUTES.index} element={<Index />} />

    {/* Onboarding */}
    <Route path={ROUTES.welcome} element={<Welcome />} />
    <Route path={ROUTES.onboardingPhone} element={<PhoneEntry />} />
    <Route path={ROUTES.onboardingOtp} element={<OTPVerify />} />
    <Route path={ROUTES.onboardingSuccess} element={<OnboardingSuccess />} />

    {/* Community discovery */}
    <Route path={ROUTES.findWasal} element={<FindWasal />} />
    <Route path={ROUTES.geoDiscovery} element={<GeoDiscovery />} />
    <Route path={ROUTES.joinWasal} element={<JoinWasal />} />
    <Route path={ROUTES.createWasal} element={<CreateWasal />} />

    {/* Main bottom-tab pages */}
    <Route path={ROUTES.home} element={<HomePage />} />
    <Route path={ROUTES.members} element={<MembersPage />} />
    <Route path={ROUTES.memberProfile} element={<MemberProfile />} />
    <Route path={ROUTES.events} element={<EventsPage />} />
    <Route path={ROUTES.createEvent} element={<CreateEvent />} />
    <Route path={ROUTES.chat} element={<ChatPage />} />
    <Route path={ROUTES.chatThread} element={<ChatThread />} />
    <Route path={ROUTES.profile} element={<ProfilePage />} />

    {/* Secondary */}
    <Route path={ROUTES.services} element={<ServicesPage />} />
    <Route path={ROUTES.createService} element={<CreateService />} />
    <Route path={ROUTES.media} element={<MediaPage />} />
    <Route path={ROUTES.welfare} element={<WelfarePage />} />

    {/* Admin */}
    <Route path={ROUTES.admin} element={<AdminPage />} />
    <Route path={ROUTES.adminAnnounce} element={<AdminAnnounce />} />
    <Route path={ROUTES.adminPoll} element={<AdminPoll />} />

    {/* Catch-all */}
    <Route path="*" element={<NotFound />} />
  </Routes>
);

export default AppRoutes;
