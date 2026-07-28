import { Outlet } from "react-router-dom";
import SignUpNav from "../components/layout/SignUpNav"

export default function SignUpLayout(){
    return(
        <div className="min-h-screen flex flex-col">
            <SignUpNav />
            <main className="flex-1 flex flex-col">
                <Outlet />
            </main>
        </div>

    )
}