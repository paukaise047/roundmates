import { BrowserRouter, Routes, Route } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import ProfilePage from "./pages/ProfilePage";
import DiscoverPage from "./pages/DiscoverPage";
import JoinGamePage from "./pages/JoinGamePage";
import GamesPage from "./pages/GamesPage";
import FriendsPage from "./pages/FriendsPage";
import SettingsPage from "./pages/SettingsPage";
import LandingLayout from "./layouts/LandingLayout";
import MainLayout from "./layouts/MainLayout";
import LoginPage from "./pages/LoginPage";
import CreateAccountPage from "./pages/CreateAccountPage";
import ChooseSubscriptionPage from "./pages/ChooseSubscriptionPage";
import TermsAndServicesPage from "./pages/TermsAndServicesPage";
import SuccessfulSubscriptionPage from "./pages/SuccessfulSubscriptionPage";
import SignUpLayout from "./layouts/SignUpLayout";
import InformationLayout from "./layouts/InformationLayout";
import SubscriptionLayout from "./layouts/SubscriptionLayout";
import ScrollToTop from "./components/ScrollToTop";
import { UserProvider } from "./components/UserProvider";
import { ToastProvider } from "./hooks/useToast";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import Leaderboard from "./pages/Leaderboard";
import FAQPage from "./pages/FAQPage";
import AboutPage from "./pages/AboutPage";
import PrivacyPage from "./pages/PrivacyPage";
import ContactPage from "./pages/ContactPage";
import ProtectedRoute from "./components/routes/ProtectedRoute";
import PublicRouteOnly from "./components/routes/PublicOnlyRoute";

export default function App() {
  return (
    <BrowserRouter>
      <UserProvider>
        <ToastProvider>
          <ScrollToTop />
          <Routes>
            <Route element={<LandingLayout />}>
              <Route path="/" element={<LandingPage />} />
            </Route>
            {/* Public shared game link. It decides for itself: logged-in
                visitors are sent to Discover's real Join popup, logged-out ones
                see a blurred preview. No layout — the modal is full-screen. */}
            <Route path="/join/:id" element={<JoinGamePage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<MainLayout />}>
                <Route path="/discover" element={<DiscoverPage />} />
                <Route path="/games" element={<GamesPage />} />
                <Route path="/friends" element={<FriendsPage />} />
                <Route path="/leaderboard" element={<Leaderboard />} />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
              <Route element={<SubscriptionLayout />}>
                <Route
                  path="/choose-subscription"
                  element={<ChooseSubscriptionPage />}
                />
                <Route
                  path="/successful-premium-subscription"
                  element={<SuccessfulSubscriptionPage />}
                />
              </Route>
            </Route>
            <Route element={<PublicRouteOnly />}>
              <Route element={<SignUpLayout />}>
                <Route path="/login" element={<LoginPage />} />
              </Route>
              <Route path="/create-account" element={<CreateAccountPage />} />
            </Route>
            <Route element={<InformationLayout />}>
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/terms" element={<TermsAndServicesPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/faq" element={<FAQPage />} />
            </Route>
          </Routes>
        </ToastProvider>
      </UserProvider>
    </BrowserRouter>
  );
}
