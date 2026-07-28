import { Outlet } from "react-router-dom"
import LandingNav from "../components/layout/LandingNav"
import Footer from "../components/layout/Footer"

export default function LandingLayout(){
    return(
        <div className="min-h-screen flex flex-col">
            <LandingNav />
            <main className="flex-1">
                <Outlet />
            </main>
            <Footer />
        </div>
    )
}