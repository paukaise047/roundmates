import { BrowserRouter, Routes, Route } from "react-router-dom";
import LandingPage from './pages/LandingPage';
import ProfilePage from './pages/ProfilePage';
import DiscoverPage from './pages/DiscoverPage';
import GamesPage from './pages/GamesPage';
import FriendsPage from './pages/FriendsPage';
import LandingLayout from "./layouts/LandingLayout";
import MainLayout from "./layouts/MainLayout";

export default function App() {
  return(
    <BrowserRouter>
      <Routes>
        <Route element={<LandingLayout />}>
          <Route path="/" element={<LandingPage />} />
        </Route>
        <Route element={<MainLayout />}>
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/games" element={<GamesPage />} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
