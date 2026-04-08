import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import PhoneFrame from "@/components/PhoneFrame";

import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Welcome from "./pages/onboarding/Welcome";
import PhoneEntry from "./pages/onboarding/PhoneEntry";
import OTPVerify from "./pages/onboarding/OTPVerify";
import OnboardingSuccess from "./pages/onboarding/OnboardingSuccess";
import FindWasal from "./pages/FindWasal";
import GeoDiscovery from "./pages/GeoDiscovery";
import JoinWasal from "./pages/JoinWasal";
import CreateWasal from "./pages/CreateWasal";
import HomePage from "./pages/HomePage";
import MembersPage from "./pages/MembersPage";
import MemberProfile from "./pages/MemberProfile";
import EventsPage from "./pages/EventsPage";
import CreateEvent from "./pages/CreateEvent";
import ChatPage from "./pages/ChatPage";
import ChatThread from "./pages/ChatThread";
import ServicesPage from "./pages/ServicesPage";
import CreateService from "./pages/CreateService";
import MediaPage from "./pages/MediaPage";
import WelfarePage from "./pages/WelfarePage";
import AdminPage from "./pages/AdminPage";
import AdminAnnounce from "./pages/AdminAnnounce";
import AdminPoll from "./pages/AdminPoll";
import ProfilePage from "./pages/ProfilePage";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <PhoneFrame>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/welcome" element={<Welcome />} />
            <Route path="/onboarding/phone" element={<PhoneEntry />} />
            <Route path="/onboarding/otp" element={<OTPVerify />} />
            <Route path="/onboarding/success" element={<OnboardingSuccess />} />
            <Route path="/find-wasal" element={<FindWasal />} />
            <Route path="/geo-discovery" element={<GeoDiscovery />} />
            <Route path="/join-wasal/:id" element={<JoinWasal />} />
            <Route path="/create-wasal" element={<CreateWasal />} />
            <Route path="/home" element={<HomePage />} />
            <Route path="/members" element={<MembersPage />} />
            <Route path="/members/:id" element={<MemberProfile />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/events/create" element={<CreateEvent />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/chat/:id" element={<ChatThread />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/services/create" element={<CreateService />} />
            <Route path="/media" element={<MediaPage />} />
            <Route path="/welfare" element={<WelfarePage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/announce" element={<AdminAnnounce />} />
            <Route path="/admin/poll" element={<AdminPoll />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </PhoneFrame>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
