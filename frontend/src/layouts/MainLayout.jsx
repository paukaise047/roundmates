import { Outlet } from "react-router-dom";
import AppNav from "../components/layout/AppNav"
import Footer from "../components/layout/Footer";

export default function MainLayout(){
    return(
        <div className="min-h-screen flex flex-col">
            <AppNav />
            <main className="flex-1">
                <Outlet />
            </main>
            <Footer />
        </div>
    )
}