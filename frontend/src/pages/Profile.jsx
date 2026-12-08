import { Navigate } from "react-router-dom"
import { useAuth } from "../context/useAuth";
import PlayerInformation from "../components/profile/PlayerInformation";
import PlayerProfile from "../components/profile/PlayerProfile";
import { use, useEffect, useState } from "react";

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
        return <div>Loading....</div>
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
                    {/* <img src="/imgs/profilebg.jpg" alt="" /> */}
                    {player? (
                        <div>
                            <PlayerProfile mode = {mode} user = {player} />
                            <PlayerInformation  user = {player} />
                        </div>)
                        : (<div>Loading player details......</div>) 
                    }   
                </div>
            </main>
        </>
    )
}