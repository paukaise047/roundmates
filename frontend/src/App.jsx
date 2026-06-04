import { BrowserRouter, Routes, Route } from "react-router-dom";
import LandingPage from './pages/LandingPage'
import ProfilePage from './pages/ProfilePage'
import LandingLayout from "./layouts/LandingLayout";
import MainLayout from "./layouts/MainLayout"

export default function App() {
  return(
    <BrowserRouter>
      <Routes>
        <Route element={<LandingLayout />}>
          <Route path="/" element={<LandingPage />} />
        </Route>
        <Route element={<MainLayout />}>
          <Route path="/discover" element="hi"/>
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
