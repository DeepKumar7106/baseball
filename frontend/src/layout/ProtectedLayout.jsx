import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import GlobalInviteListener from "../components/GlobalInviteListener";

export default function ProtectedLayout() {
    const { isAuthenticated } = useAuth()

    if (!isAuthenticated) return <Navigate to="/auth" replace />

    return (
        <>
            <GlobalInviteListener />
            <Outlet />
        </>
    )
}