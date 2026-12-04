import { Navigate } from "react-router-dom"
import { useAuth } from "../../context/useAuth"

export default function PlayerProfile() {
    const { user, isAuthenticated } = useAuth()

    if (!isAuthenticated) {
        return <Navigate to="/auth" replace />
    }

    return (
        <>
            <section className="player-profile-section">
                <div className="player-profile-section__nav">
                    <button>
                        -home
                    </button>
                </div>
                <div className="player-profile-section__profile">
                    <div className="player-profile-section__profile-img-box"></div>
                    <div className="player-profile-section__player-details">
                        <div className="player-profile-section__player-details__text">
                            <h2>{user.username}</h2>
                            <h3>{user.playerTag ? `#${user.playerTag}` : "#unknown"}</h3>
                        </div>
                        <div className="player-profile-section__player-details__button-wrapper">
                            <button className="player-profile-section__player-details__button button-1">add friend</button>
                            <button className="player-profile-section__player-details__button button-2">match</button>
                        </div>
                    </div>
                    <div className="player-profile-section__player-share">
                        {/* could use a map */}
                        <button>copy link</button>
                        <div>
                            <div className="twitch"></div>
                            <div className="discord"></div>
                            <div className="insta"></div>
                            <div className="yt"></div>
                        </div>
                    </div>
                </div>
            </section>
        </>
    )
}
