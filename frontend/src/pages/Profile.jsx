import { Navigate } from "react-router-dom"
import { useAuth } from "../context/useAuth";
import PlayerInformation from "../components/profile/PlayerInformation";
import PlayerProfile from "../components/profile/PlayerProfile";
import SkeletonLoader from "../components/ui/SkeletonLoader";
import { useEffect, useState } from "react";

export default function Profile({ mode = "self", user = null}) {
    const { user: authUser, isAuthenticated, loading } = useAuth()
    const [ player, setPlayer ] = useState(null)
    const isOwnProfile = mode === "self"

    useEffect(() => {
        if (isOwnProfile) {
            if (authUser) {
                setPlayer(authUser)
            }
        } else if( mode === "other") {
            //  fetch the details of player using playerID
            setPlayer(user)
        }
    }, [isOwnProfile, user, authUser, mode])

    if (loading) {
        return (
            <main className="player-page-main">
                <div className="player-page-info-container player-page-info-container--loading">
                    <SkeletonLoader variant="profile" />
                    <SkeletonLoader variant="card" count={3} />
                </div>
            </main>
        )
    }

    if (isOwnProfile && !isAuthenticated) {
        return <Navigate to="/auth" replace />;
    }

    if (!isOwnProfile && mode !== "other") {
    return <Navigate to="/auth" replace />;
    }

    return (
        <>
            <main className="player-page-main">
                <div className="player-page-info-container">
                    {player ? (
                        <div className="player-page-content">
                            <PlayerProfile mode={mode} user={player} />
                            <PlayerInformation user={player} />
                        </div>)
                        : (
                            <div className="player-page-content">
                                <SkeletonLoader variant="profile" />
                                <SkeletonLoader variant="card" count={3} />
                            </div>
                        )
                    }
                </div>
            </main>
        </>
    )
}